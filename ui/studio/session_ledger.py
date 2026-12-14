"""Incremental SQLite-backed token ledger for Vibing Studio local sessions.

Stores ONLY numeric token counters and file stat checkpoints (never message text)
in ~/Library/Application Support/Vibing Studio/session-ledger.sqlite3 (WAL mode).
Unchanged files cost a single stat() call; append-only logs seek directly to the
last committed byte offset and deduplicate per step_index / message.id.
"""
from __future__ import annotations

from contextlib import closing, contextmanager
from datetime import datetime, timezone
import errno
import io
import json
import os
from pathlib import Path
import re
import shutil
import sqlite3
import subprocess
import sys
import time

SCHEMA_VERSION = 4
HOME = Path.home()
DEFAULT_DB = Path(
    os.environ.get("VIBING_LEDGER_DB")
    or (HOME / "Library" / "Application Support" / "Vibing Studio" / "session-ledger.sqlite3")
)
UUID_PAT = r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
UUID_RE = re.compile(rf"({UUID_PAT})$")
CODEX_ROLLOUT_RE = re.compile(rf"-({UUID_PAT})(?:_({UUID_PAT}))?\.jsonl(?:\.zst)?$", re.I)
_ZSTD_DCTX = None


@contextmanager
def try_sync_lock(path: Path):
    """One background indexer per ledger. Readers can still use cached rows."""
    with path.open("a+b") as handle:
        if os.name == "nt":
            import msvcrt
            # Lock the same byte even if the file is empty or was used before.
            handle.seek(0)
        else:
            import fcntl
        try:
            if os.name == "nt":
                msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError as exc:
            if exc.errno not in (errno.EAGAIN, errno.EACCES, errno.EDEADLK):
                raise
            yield False
            return
        try:
            yield True
        finally:
            if os.name == "nt":
                handle.seek(0)
                msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
            else:
                fcntl.flock(handle, fcntl.LOCK_UN)


def _find_zstd_bin() -> str | None:
    found = shutil.which("zstd")
    if found:
        return found
    for cand in ("/opt/homebrew/bin/zstd", "/usr/local/bin/zstd", "/usr/bin/zstd"):
        if os.path.isfile(cand) and os.access(cand, os.X_OK):
            return cand
    return None


def _iter_journal_lines(path: Path):
    """Yield raw byte lines from a .jsonl or multi-frame .jsonl.zst file."""
    if str(path).endswith(".zst"):
        try:
            from compression import zstd as _py_zstd  # type: ignore[import-not-found]
        except ImportError:
            _py_zstd = None
        if _py_zstd is not None:
            with _py_zstd.open(path, "rb") as fh:
                for line in fh:
                    yield line
            return
        try:
            import zstandard as _zstd  # type: ignore[import-not-found]
        except ImportError:
            _zstd = None
        if _zstd is not None:
            global _ZSTD_DCTX
            if _ZSTD_DCTX is None:
                _ZSTD_DCTX = _zstd.ZstdDecompressor()
            # Read chunks directly (avoid io.BufferedReader stopping at zstd frame boundaries).
            with open(path, "rb") as raw, _ZSTD_DCTX.stream_reader(raw, read_across_frames=True) as reader:
                rem = b""
                while True:
                    chunk = reader.read(262144)
                    if not chunk:
                        break
                    buf = rem + chunk
                    lines = buf.split(b"\n")
                    rem = lines.pop()
                    for line in lines:
                        if line:
                            yield line
                if rem:
                    yield rem
            return
        zbin = _find_zstd_bin()
        if not zbin:
            raise OSError("zstd decompressor unavailable")
        proc = subprocess.Popen(
            [zbin, "-dc", "--", str(path)],
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
        )
        assert proc.stdout is not None
        try:
            for line in proc.stdout:
                yield line
        finally:
            try:
                proc.stdout.close()
            except OSError:
                pass
            if proc.poll() is None:
                proc.terminate()
            proc.wait()
        return
    with open(path, "rb") as fh:
        for line in fh:
            yield line


def open_db(db_path: Path) -> sqlite3.Connection:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(str(db_path), timeout=2.0)
    con.execute("PRAGMA journal_mode=WAL")
    con.execute("PRAGMA synchronous=NORMAL")
    con.execute("PRAGMA temp_store=MEMORY")
    con.execute("PRAGMA busy_timeout=2000")
    con.execute("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)")
    row = con.execute("SELECT v FROM meta WHERE k='schema_version'").fetchone()
    try:
        cur_ver = int(row[0]) if row else 0
    except (TypeError, ValueError):
        cur_ver = 0
    if cur_ver < 3:
        con.executescript(
            """
            DROP TABLE IF EXISTS dedup;
            DROP TABLE IF EXISTS sessions;
            CREATE TABLE sessions (
                session_key TEXT PRIMARY KEY,
                connector TEXT NOT NULL,
                sid TEXT NOT NULL,
                path TEXT NOT NULL,
                inode INTEGER NOT NULL,
                mtime_ns INTEGER NOT NULL,
                size INTEGER NOT NULL,
                offset INTEGER NOT NULL,
                in_tok INTEGER NOT NULL DEFAULT 0,
                out_tok INTEGER NOT NULL DEFAULT 0,
                cache_tok INTEGER NOT NULL DEFAULT 0,
                cache_write_tok INTEGER NOT NULL DEFAULT 0,
                novel_tok INTEGER NOT NULL DEFAULT 0,
                steps INTEGER NOT NULL DEFAULT 0,
                updated_at REAL NOT NULL
            );
            CREATE TABLE dedup (
                session_key TEXT NOT NULL,
                item_id TEXT NOT NULL,
                in_tok INTEGER NOT NULL,
                out_tok INTEGER NOT NULL,
                cache_tok INTEGER NOT NULL,
                cache_write_tok INTEGER NOT NULL,
                PRIMARY KEY (session_key, item_id)
            ) WITHOUT ROWID;
            """
        )
    if cur_ver < 4:
        con.executescript(
            """
            CREATE TABLE IF NOT EXISTS api_errors (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ts_ms INTEGER NOT NULL,
                connector TEXT NOT NULL,
                session_id TEXT NOT NULL DEFAULT '',
                model TEXT NOT NULL DEFAULT '',
                status_code INTEGER NOT NULL DEFAULT 0,
                error_id TEXT NOT NULL DEFAULT '',
                message TEXT NOT NULL DEFAULT '',
                created_at INTEGER NOT NULL DEFAULT 0,
                UNIQUE(connector, session_id, ts_ms, error_id, status_code, message)
            );
            CREATE INDEX IF NOT EXISTS idx_api_errors_ts ON api_errors(ts_ms DESC);
            CREATE INDEX IF NOT EXISTS idx_api_errors_conn ON api_errors(connector, ts_ms DESC);
            CREATE TABLE IF NOT EXISTS error_scans (
                scan_key TEXT PRIMARY KEY,
                connector TEXT NOT NULL,
                path TEXT NOT NULL,
                inode INTEGER NOT NULL,
                mtime_ns INTEGER NOT NULL,
                size INTEGER NOT NULL,
                offset INTEGER NOT NULL DEFAULT 0,
                last_step INTEGER NOT NULL DEFAULT -1,
                updated_at REAL NOT NULL
            );
            CREATE TABLE IF NOT EXISTS notifications (
                id TEXT PRIMARY KEY,
                source_type TEXT NOT NULL DEFAULT 'system',
                source_id TEXT NOT NULL DEFAULT '',
                source_name TEXT NOT NULL DEFAULT '',
                connector TEXT NOT NULL DEFAULT '',
                kind TEXT NOT NULL DEFAULT 'notice',
                level TEXT NOT NULL DEFAULT 'info',
                title TEXT NOT NULL,
                body TEXT NOT NULL DEFAULT '',
                detail TEXT NOT NULL DEFAULT '',
                meta_json TEXT NOT NULL DEFAULT '{}',
                created_at INTEGER NOT NULL,
                read_at INTEGER NOT NULL DEFAULT 0,
                hidden_at INTEGER NOT NULL DEFAULT 0
            );
            CREATE INDEX IF NOT EXISTS idx_notif_created ON notifications(created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_notif_unread ON notifications(read_at, hidden_at, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_notif_source ON notifications(source_type, source_id, created_at DESC);
            """
        )
    if cur_ver < SCHEMA_VERSION:
        con.execute("INSERT OR REPLACE INTO meta (k, v) VALUES ('schema_version', ?)", (str(SCHEMA_VERSION),))
        con.commit()
    return con


def _int(v) -> int:
    if isinstance(v, bool) or v is None:
        return 0
    try:
        n = int(v)
        return n if n > 0 else 0
    except (TypeError, ValueError):
        return 0


def discover_sources() -> tuple[dict[str, tuple[str, str, Path]], dict[str, list[Path]]]:
    """Return ({session_key: (connector, sid, primary_path)}, {session_key: [fallback_paths]})."""
    found: dict[str, tuple[str, str, Path]] = {}
    fallbacks: dict[str, list[Path]] = {}

    # 1. Google Antigravity (~/.gemini/antigravity-cli/brain/<uuid>/.system_generated/logs/transcript.jsonl)
    agy_root = Path(os.environ.get("AGY_HOME") or (HOME / ".gemini" / "antigravity-cli")) / "brain"
    try:
        with os.scandir(agy_root) as it:
            for entry in it:
                if not entry.is_dir(follow_symlinks=False):
                    continue
                sid = entry.name
                p = Path(entry.path) / ".system_generated" / "logs" / "transcript.jsonl"
                if os.path.isfile(p):
                    found["agy:" + sid] = ("agy", sid, p)
    except OSError:
        pass

    # 2. Claude Code (~/.claude/projects/<proj>/<uuid>.jsonl, skipping /subagents/)
    cc_root = Path(os.environ.get("CLAUDE_CONFIG_DIR") or (HOME / ".claude")) / "projects"
    try:
        with os.scandir(cc_root) as projects:
            for proj in projects:
                if not proj.is_dir(follow_symlinks=False):
                    continue
                try:
                    with os.scandir(proj.path) as files:
                        for f in files:
                            nm = f.name
                            if not nm.endswith(".jsonl") or not f.is_file(follow_symlinks=False):
                                continue
                            sid = nm[:-6]
                            found["cc:" + sid] = ("cc", sid, Path(f.path))
                except OSError:
                    continue
    except OSError:
        pass

    # 3. Codex (~/.codex/sessions/YYYY/MM/DD/rollout-...-<threadUuid>[_<segUuid>].jsonl[.zst] + archived_sessions)
    codex_home = Path(os.environ.get("CODEX_HOME") or (HOME / ".codex"))
    cx_groups: dict[str, list[tuple[int, int, int, str, Path]]] = {}
    for sub in ("sessions", "archived_sessions"):
        cx_root = codex_home / sub
        if not cx_root.is_dir():
            continue
        in_live = 1 if sub == "sessions" else 0
        for dp, _dn, fn in os.walk(cx_root):
            for nm in fn:
                is_zst = nm.endswith(".jsonl.zst")
                if not is_zst and not nm.endswith(".jsonl"):
                    continue
                m = CODEX_ROLLOUT_RE.search(nm)
                if m:
                    sid = m.group(1)
                else:
                    stem = nm[:-10] if is_zst else nm[:-6]
                    m2 = UUID_RE.search(stem)
                    sid = m2.group(1) if m2 else stem
                p = Path(dp) / nm
                try:
                    mt = os.stat(p).st_mtime_ns
                except OSError:
                    continue
                key = "cx:" + sid
                cx_groups.setdefault(key, []).append((in_live, mt, 0 if is_zst else 1, sid, p))
    for key, cands in cx_groups.items():
        if len(cands) > 1:
            cands.sort(key=lambda item: (item[0], item[1], item[2]), reverse=True)
            fallbacks[key] = [item[4] for item in cands[1:]]
        best = cands[0]
        found[key] = ("cx", best[3], best[4])

    # 4. pi (~/.pi/agent/sessions/<dir>/<ts>_<uuid>.jsonl)
    pi_root = Path(os.environ.get("PI_CODING_AGENT_DIR") or (HOME / ".pi" / "agent")) / "sessions"
    try:
        with os.scandir(pi_root) as dirs:
            for d in dirs:
                if not d.is_dir(follow_symlinks=False):
                    continue
                try:
                    with os.scandir(d.path) as files:
                        for f in files:
                            nm = f.name
                            if not nm.endswith(".jsonl") or not f.is_file(follow_symlinks=False):
                                continue
                            stem = nm[:-6]
                            m = UUID_RE.search(stem)
                            sid = m.group(1) if m else (stem.split("_", 1)[1] if "_" in stem else stem)
                            found["pi:" + sid] = ("pi", sid, Path(f.path))
                except OSError:
                    continue
    except OSError:
        pass

    # 5. DeepSeek Harness (~/.dsh/storages/session_projcache/sessions/<sid>.json)
    dsh_root = Path(os.environ.get("DSH_HOME") or (HOME / ".dsh")) / "storages" / "session_projcache" / "sessions"
    try:
        with os.scandir(dsh_root) as files:
            for f in files:
                nm = f.name
                if not nm.endswith(".json") or not f.is_file(follow_symlinks=False):
                    continue
                sid = nm[:-5]
                found["dsh:" + sid] = ("dsh", sid, Path(f.path))
    except OSError:
        pass

    # 6. Teyvat (~/.teyvat/MemoryData/<id>/tokenmaxxed.json)
    ty_root = Path(os.environ.get("TY_HOME") or (HOME / ".teyvat")) / "MemoryData"
    try:
        with os.scandir(ty_root) as dirs:
            for d in dirs:
                if not d.is_dir(follow_symlinks=False):
                    continue
                p = Path(d.path) / "tokenmaxxed.json"
                if os.path.isfile(p):
                    found["ty:" + d.name] = ("ty", d.name, p)
    except OSError:
        pass

    return found, fallbacks


def _apply_dedup_updates(
    con: sqlite3.Connection,
    key: str,
    updates: dict[str, tuple[int, int, int, int]],
    totals: list[int],
    reset: bool,
) -> None:
    if reset:
        con.execute("DELETE FROM dedup WHERE session_key=?", (key,))
        if updates:
            con.executemany(
                "INSERT INTO dedup (session_key, item_id, in_tok, out_tok, cache_tok, cache_write_tok) VALUES (?,?,?,?,?,?)",
                [(key, iid, v[0], v[1], v[2], v[3]) for iid, v in updates.items()],
            )
            for v in updates.values():
                totals[0] += v[0]
                totals[1] += v[1]
                totals[2] += v[2]
                totals[3] += v[3]
            totals[4] = len(updates)
        return
    if not updates:
        return
    cur = con.cursor()
    to_write = []
    for iid, (n_in, n_out, n_cache, n_cw) in updates.items():
        prev = cur.execute(
            "SELECT in_tok, out_tok, cache_tok, cache_write_tok FROM dedup WHERE session_key=? AND item_id=?",
            (key, iid),
        ).fetchone()
        if prev is None:
            totals[0] += n_in
            totals[1] += n_out
            totals[2] += n_cache
            totals[3] += n_cw
            totals[4] += 1
            to_write.append((key, iid, n_in, n_out, n_cache, n_cw))
        elif prev != (n_in, n_out, n_cache, n_cw):
            totals[0] += n_in - prev[0]
            totals[1] += n_out - prev[1]
            totals[2] += n_cache - prev[2]
            totals[3] += n_cw - prev[3]
            to_write.append((key, iid, n_in, n_out, n_cache, n_cw))
    if to_write:
        con.executemany(
            "INSERT OR REPLACE INTO dedup (session_key, item_id, in_tok, out_tok, cache_tok, cache_write_tok) VALUES (?,?,?,?,?,?)",
            to_write,
        )


def _sync_agy(con: sqlite3.Connection, key: str, path: Path, offset: int, totals: list[int], reset: bool) -> int:
    pos = offset
    updates: dict[str, tuple[int, int, int, int]] = {}
    with open(path, "rb") as f:
        if offset:
            f.seek(offset)
        for line in f:
            if not line.endswith(b"\n"):
                break
            pos += len(line)
            if b'"input_tokens"' not in line and b'"output_tokens"' not in line:
                continue
            try:
                row = json.loads(line)
            except (ValueError, UnicodeError):
                continue
            if not isinstance(row, dict):
                continue
            in_t = _int(row.get("input_tokens"))
            out_t = _int(row.get("output_tokens"))
            cache_t = _int(row.get("cache_read_tokens"))
            cw_t = _int(row.get("cache_creation_tokens") or row.get("cache_write_tokens"))
            if not (in_t or out_t or cache_t or cw_t):
                continue
            step_idx = row.get("step_index")
            iid = str(step_idx) if step_idx is not None else f"off:{pos}"
            # Keep the latest usage triple reported for each step_index (handles retries/status updates).
            updates[iid] = (in_t + cw_t, out_t, cache_t, cw_t)
    _apply_dedup_updates(con, key, updates, totals, reset)
    return pos


def _sync_claude(con: sqlite3.Connection, key: str, path: Path, offset: int, totals: list[int], reset: bool) -> int:
    pos = offset
    updates: dict[str, tuple[int, int, int, int]] = {}
    with open(path, "rb") as f:
        if offset:
            f.seek(offset)
        for line in f:
            if not line.endswith(b"\n"):
                break
            pos += len(line)
            if b'"assistant"' not in line or b'"usage"' not in line:
                continue
            try:
                ev = json.loads(line)
            except (ValueError, UnicodeError):
                continue
            if not isinstance(ev, dict) or ev.get("type") != "assistant":
                continue
            msg = ev.get("message")
            if not isinstance(msg, dict):
                continue
            model = msg.get("model")
            usage = msg.get("usage")
            if not model or model == "<synthetic>" or not isinstance(usage, dict):
                continue
            mid = msg.get("id") or ev.get("uuid")
            if not mid:
                continue
            raw_in = _int(usage.get("input_tokens"))
            cw_t = _int(usage.get("cache_creation_input_tokens"))
            cache_t = _int(usage.get("cache_read_input_tokens"))
            out_t = _int(usage.get("output_tokens"))
            if not (raw_in or cw_t or cache_t or out_t):
                continue
            iid = str(mid)
            prev = updates.get(iid)
            cand = (raw_in + cw_t, out_t, cache_t, cw_t)
            if prev is None or cand[1] >= prev[1]:
                updates[iid] = cand
    _apply_dedup_updates(con, key, updates, totals, reset)
    return pos


def _tail_codex_total(path: Path, size: int) -> tuple[int, int, int] | None:
    """Fast backwards scan for the final cumulative info.total_token_usage."""
    chunk_size = min(size, 262144)
    if chunk_size <= 0:
        return None
    with open(path, "rb") as f:
        start = max(0, size - chunk_size)
        f.seek(start)
        buf = f.read(chunk_size)
    if b'"total_token_usage"' not in buf:
        return None
    for line in reversed(buf.splitlines()):
        if b'"total_token_usage"' not in line:
            continue
        try:
            ev = json.loads(line)
        except (ValueError, UnicodeError):
            continue
        if not isinstance(ev, dict):
            continue
        payload = ev.get("payload") if isinstance(ev.get("payload"), dict) else ev
        if payload.get("type") != "token_count":
            continue
        info = payload.get("info")
        if not isinstance(info, dict):
            continue
        tot = info.get("total_token_usage")
        if not isinstance(tot, dict):
            continue
        raw_in = _int(tot.get("input_tokens"))
        cached = min(raw_in, _int(tot.get("cached_input_tokens")))
        out_t = _int(tot.get("output_tokens"))
        return (raw_in - cached, out_t, cached)
    return None


def _scan_codex_compressed(path: Path) -> tuple[int, int, int] | None:
    """Stream a .jsonl.zst rollout once and return its last cumulative usage (or summed delta usage)."""
    last_tot: tuple[int, int, int] | None = None
    sum_in = sum_out = sum_cache = 0
    saw_last = False
    try:
        for line in _iter_journal_lines(path):
            if b'"token_count"' not in line:
                continue
            try:
                ev = json.loads(line)
            except (ValueError, UnicodeError):
                continue
            if not isinstance(ev, dict):
                continue
            payload = ev.get("payload") if isinstance(ev.get("payload"), dict) else ev
            if payload.get("type") != "token_count":
                continue
            info = payload.get("info")
            if not isinstance(info, dict):
                continue
            tot = info.get("total_token_usage")
            if isinstance(tot, dict):
                raw_in = _int(tot.get("input_tokens"))
                cached = min(raw_in, _int(tot.get("cached_input_tokens")))
                last_tot = (raw_in - cached, _int(tot.get("output_tokens")), cached)
                continue
            lu = info.get("last_token_usage")
            if isinstance(lu, dict):
                raw_in = _int(lu.get("input_tokens"))
                cached = min(raw_in, _int(lu.get("cached_input_tokens")))
                out_t = _int(lu.get("output_tokens"))
                if raw_in or out_t:
                    sum_in += raw_in - cached
                    sum_out += out_t
                    sum_cache += cached
                    saw_last = True
    except Exception:
        return None
    if last_tot is not None:
        return last_tot
    if saw_last:
        return (sum_in, sum_out, sum_cache)
    return None


def _sync_codex(
    con: sqlite3.Connection,
    key: str,
    path: Path,
    size: int,
    offset: int,
    totals: list[int],
    reset: bool,
    fallback_paths: list[Path] | None = None,
) -> int:
    is_zst = str(path).endswith(".zst")
    if is_zst:
        res = _scan_codex_compressed(path)
        if res is None and fallback_paths:
            for fb in fallback_paths:
                if str(fb).endswith(".zst"):
                    res = _scan_codex_compressed(fb)
                else:
                    try:
                        res = _tail_codex_total(fb, os.path.getsize(fb)) or _scan_codex_compressed(fb)
                    except OSError:
                        res = None
                if res is not None:
                    break
        if reset:
            con.execute("DELETE FROM dedup WHERE session_key=?", (key,))
        if res is not None:
            totals[0], totals[1], totals[2], totals[3] = res[0], res[1], res[2], 0
            if totals[4] == 0 and (res[0] or res[1] or res[2]):
                totals[4] = 1
        return size
    # Prefer the cumulative total_token_usage near EOF: O(1) I/O even for huge rollouts.
    fast = _tail_codex_total(path, size)
    if fast is not None:
        if reset:
            con.execute("DELETE FROM dedup WHERE session_key=?", (key,))
        totals[0], totals[1], totals[2], totals[3] = fast[0], fast[1], fast[2], 0
        if totals[4] == 0 and (fast[0] or fast[1] or fast[2]):
            totals[4] = 1
        return size
    pos = offset
    last_tot = None
    updates: dict[str, tuple[int, int, int, int]] = {}
    with open(path, "rb") as f:
        if offset:
            f.seek(offset)
        for line in f:
            if not line.endswith(b"\n"):
                break
            pos += len(line)
            if b'"token_count"' not in line:
                continue
            try:
                ev = json.loads(line)
            except (ValueError, UnicodeError):
                continue
            if not isinstance(ev, dict):
                continue
            payload = ev.get("payload") if isinstance(ev.get("payload"), dict) else ev
            if payload.get("type") != "token_count":
                continue
            info = payload.get("info")
            if not isinstance(info, dict):
                continue
            tot = info.get("total_token_usage")
            if isinstance(tot, dict):
                raw_in = _int(tot.get("input_tokens"))
                cached = min(raw_in, _int(tot.get("cached_input_tokens")))
                last_tot = (raw_in - cached, _int(tot.get("output_tokens")), cached)
                continue
            lu = info.get("last_token_usage")
            if isinstance(lu, dict):
                raw_in = _int(lu.get("input_tokens"))
                cached = min(raw_in, _int(lu.get("cached_input_tokens")))
                out_t = _int(lu.get("output_tokens"))
                if raw_in or out_t:
                    updates[f"off:{pos}"] = (raw_in - cached, out_t, cached, 0)
    if last_tot is not None:
        totals[0], totals[1], totals[2], totals[3] = last_tot[0], last_tot[1], last_tot[2], 0
        totals[4] = max(totals[4], 1)
    elif updates:
        _apply_dedup_updates(con, key, updates, totals, reset)
    elif reset and fallback_paths and not (totals[0] or totals[1] or totals[2]):
        con.execute("DELETE FROM dedup WHERE session_key=?", (key,))
        for fb in fallback_paths:
            try:
                res = _scan_codex_compressed(fb) if str(fb).endswith(".zst") else (_tail_codex_total(fb, os.path.getsize(fb)) or _scan_codex_compressed(fb))
            except OSError:
                res = None
            if res is not None:
                totals[0], totals[1], totals[2], totals[3] = res[0], res[1], res[2], 0
                totals[4] = max(totals[4], 1)
                break
    return pos


def _sync_pi(con: sqlite3.Connection, key: str, path: Path, offset: int, totals: list[int], reset: bool) -> int:
    pos = offset
    updates: dict[str, tuple[int, int, int, int]] = {}
    with open(path, "rb") as f:
        if offset:
            f.seek(offset)
        for line in f:
            if not line.endswith(b"\n"):
                break
            pos += len(line)
            if b'"usage"' not in line:
                continue
            try:
                ev = json.loads(line)
            except (ValueError, UnicodeError):
                continue
            if not isinstance(ev, dict):
                continue
            msg = ev.get("message") if isinstance(ev.get("message"), dict) else ev
            if msg.get("role") not in (None, "assistant"):
                continue
            usage = msg.get("usage")
            if not isinstance(usage, dict):
                continue
            raw_in = _int(usage.get("input"))
            cw_t = _int(usage.get("cacheWrite"))
            cache_t = _int(usage.get("cacheRead"))
            out_t = _int(usage.get("output"))
            if not (raw_in or cw_t or cache_t or out_t):
                continue
            iid = str(ev.get("id") or msg.get("id") or f"off:{pos}")
            updates[iid] = (raw_in + cw_t, out_t, cache_t, cw_t)
    _apply_dedup_updates(con, key, updates, totals, reset)
    return pos


def _sync_dsh(path: Path, size: int, totals: list[int]) -> int:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        usage = data["record"]["rows"]["tokenUsage"]["val"]["totals"]
    except (OSError, ValueError, KeyError, TypeError):
        return size
    if not isinstance(usage, dict):
        return size
    raw_in = _int(usage.get("uncachedInputTokens"))
    cw_t = _int(usage.get("cacheWriteTokens"))
    cache_t = _int(usage.get("cacheReadTokens"))
    out_t = _int(usage.get("outputTokens"))
    totals[0], totals[1], totals[2], totals[3], totals[4] = raw_in + cw_t, out_t, cache_t, cw_t, 1
    return size


def _sync_teyvat(path: Path, size: int, totals: list[int]) -> tuple[int, int]:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError, TypeError):
        return size, 0
    if not isinstance(data, dict):
        return size, 0
    inh = data.get("inherited") if isinstance(data.get("inherited"), dict) else {}
    in_t = _int(data.get("input")) + _int(inh.get("input"))
    out_t = _int(data.get("output")) + _int(inh.get("output"))
    cache_t = _int(data.get("cache_read"))
    novel = _int(data.get("tokenmaxxed")) + _int(inh.get("tokenmaxxed"))
    totals[0], totals[1], totals[2], totals[3], totals[4] = in_t, out_t, cache_t, 0, _int(data.get("sessions")) or 1
    return size, novel


def sync(db_path: Path, priority: set[str], budget_ms: int, cached_only: bool) -> dict:
    t0 = time.monotonic()
    con = open_db(db_path)
    try:
        existing = {
            r[0]: r[1:]
            for r in con.execute(
                "SELECT session_key, path, inode, mtime_ns, size, offset, in_tok, out_tok, cache_tok, cache_write_tok, novel_tok, steps FROM sessions"
            )
        }
        updated = 0
        pending = 0
        if not cached_only:
            with try_sync_lock(db_path.with_suffix(".lock")) as got_lock:
                if got_lock:
                    sources, fallbacks = discover_sources()
                    stale_keys = [k for k in existing if k not in sources]
                    if stale_keys:
                        con.executemany("DELETE FROM dedup WHERE session_key=?", [(k,) for k in stale_keys])
                        con.executemany("DELETE FROM sessions WHERE session_key=?", [(k,) for k in stale_keys])
                        for k in stale_keys:
                            existing.pop(k, None)
                    dirty: list[tuple[int, int, str, str, str, Path, os.stat_result]] = []
                    for key, (conn, sid, path) in sources.items():
                        try:
                            st = os.stat(path)
                        except OSError:
                            continue
                        rec = existing.get(key)
                        if (
                            rec is not None
                            and rec[0] == str(path)
                            and rec[1] == st.st_ino
                            and rec[2] == st.st_mtime_ns
                            and rec[3] == st.st_size
                        ):
                            continue
                        prio = 0 if key in priority else 1
                        dirty.append((prio, -st.st_mtime_ns, key, conn, sid, path, st))
                    dirty.sort(key=lambda item: (item[0], item[1]))
                    deadline = t0 + max(0.05, budget_ms / 1000.0) if budget_ms > 0 else float("inf")
                    now_ts = time.time()
                    for idx, (prio, _neg_mt, key, conn, sid, path, st) in enumerate(dirty):
                        # Always process at least 1 dirty file and all priority files up to 2x budget.
                        now_m = time.monotonic()
                        if updated > 0 and ((prio > 0 and now_m >= deadline) or (prio == 0 and now_m >= deadline + 0.8)):
                            pending = len(dirty) - idx
                            break
                        rec = existing.get(key)
                        same_file = rec is not None and rec[0] == str(path) and rec[1] == st.st_ino and st.st_size >= rec[4]
                        reset = not same_file
                        offset = rec[4] if same_file else 0
                        totals = [rec[5], rec[6], rec[7], rec[8], rec[10]] if same_file else [0, 0, 0, 0, 0]
                        novel = rec[9] if same_file else 0
                        try:
                            if conn == "agy":
                                new_off = _sync_agy(con, key, path, offset, totals, reset)
                            elif conn == "cc":
                                new_off = _sync_claude(con, key, path, offset, totals, reset)
                            elif conn == "cx":
                                new_off = _sync_codex(con, key, path, st.st_size, offset, totals, reset, fallbacks.get(key))
                            elif conn == "pi":
                                new_off = _sync_pi(con, key, path, offset, totals, reset)
                            elif conn == "dsh":
                                new_off = _sync_dsh(path, st.st_size, totals)
                            elif conn == "ty":
                                new_off, novel = _sync_teyvat(path, st.st_size, totals)
                            else:
                                continue
                        except OSError:
                            continue
                        for j in range(5):
                            if totals[j] < 0:
                                totals[j] = 0
                        con.execute(
                            """
                            INSERT OR REPLACE INTO sessions
                                (session_key, connector, sid, path, inode, mtime_ns, size, offset,
                                 in_tok, out_tok, cache_tok, cache_write_tok, novel_tok, steps, updated_at)
                            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                            """,
                            (
                                key, conn, sid, str(path), st.st_ino, st.st_mtime_ns, st.st_size, new_off,
                                totals[0], totals[1], totals[2], totals[3], novel, totals[4], now_ts,
                            ),
                        )
                        existing[key] = (
                            str(path), st.st_ino, st.st_mtime_ns, st.st_size, new_off,
                            totals[0], totals[1], totals[2], totals[3], novel, totals[4],
                        )
                        updated += 1
                    con.commit()

        rows = {}
        for k, rec in existing.items():
            in_t, out_t, cache_t, cw_t, novel = rec[5], rec[6], rec[7], rec[8], rec[9]
            if in_t or out_t or cache_t or novel:
                rows[k] = [in_t, out_t, cache_t, cw_t, novel]
        return {
            "rows": rows,
            "updated": updated,
            "pending": pending,
            "total": len(existing),
            "ms": int((time.monotonic() - t0) * 1000),
        }
    finally:
        con.close()


_MAC_USER_RE = re.compile(r"/Users/[^/\s\"'`<>:;,)\]]+")
_LIN_USER_RE = re.compile(r"/home/[^/\s\"'`<>:;,)\]]+")
_WIN_USER_RE = re.compile(r"[A-Za-z]:\\Users\\[^\\\s\"'`<>:;,)\]]+")
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b")
_BEARER_RE = re.compile(r"\b(Bearer\s+)[A-Za-z0-9._\-+/=]{8,}", re.I)
_TOKEN_RE = re.compile(
    r"\b(?:sk|pk|rk|ghp|gho|ghu|ghs|glpat|xox[baprs])-[A-Za-z0-9_\-]{10,}\b|\bAIza[0-9A-Za-z_\-]{20,}\b"
)
_STATUS_CTX_RE = re.compile(r"(?:status(?:_code)?|http(?:/\d(?:\.\d)?)?|code)\s*[=:]?\s*(4\d\d|5\d\d)\b", re.I)
_STATUS_NUM_RE = re.compile(r"\b(400|401|402|403|404|408|409|413|422|429|500|502|503|504|520|522|524|529)\b")
_USER_ABORT_RE = re.compile(r"\b(?:interrupted|user[_\s-]?cancel(?:led|ed)?|aborted by user|cancelled by user)\b", re.I)


def _redact_text(text: str | None, max_len: int = 220) -> str:
    if not text:
        return ""
    s = str(text)
    s = _MAC_USER_RE.sub("~", s)
    s = _LIN_USER_RE.sub("~", s)
    s = _WIN_USER_RE.sub(r"C:\\Users\\~", s)
    s = _EMAIL_RE.sub("<email>", s)
    s = _BEARER_RE.sub(r"\1<redacted>", s)
    s = _TOKEN_RE.sub("<redacted>", s)
    s = re.sub(r"\s+", " ", s).strip()
    if max_len > 0 and len(s) > max_len:
        s = s[: max_len - 1].rstrip() + "…"
    return s


def _infer_status_code(text: str | None, explicit=None) -> int:
    try:
        n = int(explicit) if explicit is not None and not isinstance(explicit, bool) else 0
    except (TypeError, ValueError):
        n = 0
    if 400 <= n <= 599:
        return n
    if not text:
        return 0
    m = _STATUS_CTX_RE.search(text) or _STATUS_NUM_RE.search(text)
    return int(m.group(1)) if m else 0


def _parse_ts_ms(val, fallback_ms: int = 0) -> int:
    if isinstance(val, (int, float)) and not isinstance(val, bool) and val > 0:
        return int(val * 1000) if val < 10_000_000_000 else int(val)
    if isinstance(val, str) and val.strip():
        s = val.strip()
        try:
            if s.endswith("Z"):
                s = s[:-1] + "+00:00"
            dt = datetime.fromisoformat(s)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            return int(dt.timestamp() * 1000)
        except (ValueError, OverflowError, OSError):
            pass
    return fallback_ms


def _wire_fields(data: bytes):
    offset = 0
    n = len(data)

    def varint() -> int:
        nonlocal offset
        value = 0
        for shift in range(0, 70, 7):
            if offset >= n:
                raise ValueError("eof")
            byte = data[offset]
            offset += 1
            value |= (byte & 127) << shift
            if byte < 128:
                return value
        raise ValueError("varint")

    while offset < n:
        tag = varint()
        wire = tag & 7
        if wire == 0:
            yield tag >> 3, varint()
        elif wire == 2:
            length = varint()
            end = offset + length
            if end > n:
                raise ValueError("incomplete")
            yield tag >> 3, data[offset:end]
            offset = end
        elif wire in (1, 5):
            offset += 8 if wire == 1 else 4
        else:
            raise ValueError("wire")


def _insert_api_errors(con: sqlite3.Connection, rows: list[tuple]) -> int:
    if not rows:
        return 0
    before = con.total_changes
    con.executemany(
        """
        INSERT OR IGNORE INTO api_errors
            (ts_ms, connector, session_id, model, status_code, error_id, message, created_at)
        VALUES (?,?,?,?,?,?,?,?)
        """,
        rows,
    )
    return con.total_changes - before


def _scan_agy_errors(db_file: Path, sid: str, last_step: int, fallback_ms: int, now_ms: int) -> tuple[int, list[tuple]]:
    out: list[tuple] = []
    max_step = last_step
    try:
        with closing(sqlite3.connect(db_file.as_uri() + "?mode=ro", uri=True, timeout=0.45)) as src:
            for idx, payload, meta in src.execute(
                "SELECT idx, step_payload, substr(metadata, 1, 48) FROM steps WHERE step_type=17 AND idx>? ORDER BY idx",
                (last_step,),
            ):
                if idx > max_step:
                    max_step = idx
                try:
                    top = dict(_wire_fields(payload or b""))
                    envelope = dict(_wire_fields(top[24]))
                    detail = dict(_wire_fields(envelope[3]))
                    raw_msg = next(
                        (detail[k].decode("utf-8", "replace") for k in (9, 2, 1) if isinstance(detail.get(k), bytes) and detail[k]),
                        "",
                    )
                    if not raw_msg:
                        continue
                    err_id_b = detail.get(6, b"")
                    err_id = err_id_b.decode("utf-8", "replace").strip()[:80] if isinstance(err_id_b, bytes) else ""
                except (KeyError, ValueError, TypeError, IndexError, AttributeError):
                    continue
                ts_ms = fallback_ms
                try:
                    k, v = next(_wire_fields(meta or b""))
                    if k == 1 and isinstance(v, bytes):
                        sec = dict(_wire_fields(v)).get(1)
                        if isinstance(sec, int) and sec > 0:
                            ts_ms = sec * 1000
                except (StopIteration, ValueError, TypeError, KeyError, IndexError):
                    pass
                msg = _redact_text(raw_msg, 220)
                code = _infer_status_code(raw_msg)
                out.append((ts_ms, "agy", sid[:64], "", code, err_id, msg, now_ms))
    except (sqlite3.Error, OSError):
        pass
    return max_step, out


def _scan_claude_errors(path: Path, sid: str, offset: int, fallback_ms: int, now_ms: int) -> tuple[int, list[tuple]]:
    pos = offset
    out: list[tuple] = []
    try:
        with open(path, "rb") as f:
            if offset:
                f.seek(offset)
            for line in f:
                if not line.endswith(b"\n"):
                    break
                pos += len(line)
                if b"api_error" not in line and b"isApiErrorMessage" not in line:
                    continue
                try:
                    ev = json.loads(line)
                except (ValueError, UnicodeError):
                    continue
                if not isinstance(ev, dict):
                    continue
                is_sys_err = ev.get("type") == "system" and ev.get("subtype") == "api_error"
                is_flag = bool(ev.get("isApiErrorMessage"))
                if not (is_sys_err or is_flag):
                    continue
                err = ev.get("error")
                raw_msg = ""
                explicit_code = ev.get("status") or ev.get("statusCode") or ev.get("status_code")
                err_id = str(ev.get("requestId") or ev.get("request_id") or ev.get("errorId") or "")[:80]
                if isinstance(err, dict):
                    explicit_code = explicit_code or err.get("status") or err.get("statusCode") or err.get("code")
                    err_id = err_id or str(err.get("requestID") or err.get("request_id") or "")[:80]
                    inner = err.get("error")
                    if isinstance(inner, dict):
                        raw_msg = str(inner.get("message") or inner.get("type") or "")
                    if not raw_msg:
                        raw_msg = str(err.get("message") or err.get("cause") or "")
                elif isinstance(err, str):
                    raw_msg = err
                if not raw_msg:
                    m_obj = ev.get("message")
                    if isinstance(m_obj, dict):
                        content = m_obj.get("content")
                        if isinstance(content, list):
                            raw_msg = " ".join(
                                str(c.get("text") or "") for c in content if isinstance(c, dict) and c.get("type") == "text"
                            )
                        elif isinstance(content, str):
                            raw_msg = content
                    elif isinstance(ev.get("content"), str):
                        raw_msg = ev["content"]
                msg = _redact_text(raw_msg or "API error", 220)
                code = _infer_status_code(raw_msg, explicit_code)
                model = ""
                if isinstance(ev.get("message"), dict):
                    model = str(ev["message"].get("model") or "")[:64]
                if not model:
                    model = str(ev.get("model") or "")[:64]
                ts_ms = _parse_ts_ms(ev.get("timestamp") or ev.get("ts"), fallback_ms)
                out.append((ts_ms, "cc", sid[:64], model, code, err_id, msg, now_ms))
    except OSError:
        pass
    return pos, out


def _scan_codex_errors(path: Path, sid: str, offset: int, fallback_ms: int, now_ms: int) -> tuple[int, list[tuple]]:
    out: list[tuple] = []
    if str(path).endswith(".zst"):
        try:
            for line in _iter_journal_lines(path):
                if b'"error"' not in line and b'"turn_aborted"' not in line:
                    continue
                _collect_codex_err_line(line, sid, fallback_ms, now_ms, out)
        except OSError:
            pass
        return 0, out
    pos = offset
    try:
        with open(path, "rb") as f:
            if offset:
                f.seek(offset)
            for line in f:
                if not line.endswith(b"\n"):
                    break
                pos += len(line)
                if b'"error"' not in line and b'"turn_aborted"' not in line:
                    continue
                _collect_codex_err_line(line, sid, fallback_ms, now_ms, out)
    except OSError:
        pass
    return pos, out


def _collect_codex_err_line(line: bytes, sid: str, fallback_ms: int, now_ms: int, out: list[tuple]) -> None:
    try:
        ev = json.loads(line)
    except (ValueError, UnicodeError):
        return
    if not isinstance(ev, dict):
        return
    payload = ev.get("payload") if isinstance(ev.get("payload"), dict) else ev
    ptype = payload.get("type")
    if ptype not in ("error", "turn_aborted"):
        return
    reason = str(payload.get("reason") or payload.get("message") or payload.get("error") or "")
    if ptype == "turn_aborted" and (not reason or _USER_ABORT_RE.search(reason)):
        return
    if not reason and isinstance(payload.get("error"), dict):
        reason = str(payload["error"].get("message") or payload["error"].get("code") or "")
    if not reason:
        return
    if _USER_ABORT_RE.search(reason):
        return
    code = _infer_status_code(reason, payload.get("status_code") or payload.get("http_status"))
    err_id = str(payload.get("request_id") or payload.get("error_id") or "")[:80]
    model = str(payload.get("model") or "")[:64]
    ts_ms = _parse_ts_ms(ev.get("timestamp") or payload.get("timestamp"), fallback_ms)
    out.append((ts_ms, "cx", sid[:64], model, code, err_id, _redact_text(reason, 220), now_ms))


def sync_errors(con: sqlite3.Connection, budget_ms: int = 450) -> tuple[int, int]:
    t0 = time.monotonic()
    deadline = t0 + max(0.08, budget_ms / 1000.0) if budget_ms > 0 else float("inf")
    now_ts = time.time()
    now_ms = int(now_ts * 1000)
    existing: dict[str, tuple[str, int, int, int, int, int]] = {}
    for row in con.execute("SELECT scan_key, path, inode, mtime_ns, size, offset, last_step FROM error_scans"):
        existing[row[0]] = (row[1], row[2], row[3], row[4], row[5], row[6])

    cands: list[tuple[int, str, str, str, Path, os.stat_result]] = []
    # 1. AGY conversations/<sid>.db
    agy_conv = Path(os.environ.get("AGY_HOME") or (HOME / ".gemini" / "antigravity-cli")) / "conversations"
    try:
        with os.scandir(agy_conv) as it:
            for e in it:
                if not e.name.endswith(".db") or not e.is_file(follow_symlinks=False):
                    continue
                p = Path(e.path)
                try:
                    st = os.stat(p)
                except OSError:
                    continue
                key = "agy:" + e.name[:-3]
                rec = existing.get(key)
                if rec and rec[0] == str(p) and rec[1] == st.st_ino and rec[2] == st.st_mtime_ns and rec[3] == st.st_size:
                    continue
                cands.append((-st.st_mtime_ns, key, "agy", e.name[:-3], p, st))
    except OSError:
        pass

    # 2. Claude Code JSONL
    cc_root = Path(os.environ.get("CLAUDE_CONFIG_DIR") or (HOME / ".claude")) / "projects"
    try:
        with os.scandir(cc_root) as projs:
            for proj in projs:
                if not proj.is_dir(follow_symlinks=False):
                    continue
                try:
                    with os.scandir(proj.path) as files:
                        for f in files:
                            if not f.name.endswith(".jsonl") or not f.is_file(follow_symlinks=False):
                                continue
                            p = Path(f.path)
                            try:
                                st = os.stat(p)
                            except OSError:
                                continue
                            key = "cc:" + f.name[:-6]
                            rec = existing.get(key)
                            if rec and rec[0] == str(p) and rec[1] == st.st_ino and rec[2] == st.st_mtime_ns and rec[3] == st.st_size:
                                continue
                            cands.append((-st.st_mtime_ns, key, "cc", f.name[:-6], p, st))
                except OSError:
                    continue
    except OSError:
        pass

    # 3. Codex JSONL (skip huge old archives until reached under budget)
    cx_home = Path(os.environ.get("CODEX_HOME") or (HOME / ".codex"))
    for sub in ("sessions", "archived_sessions"):
        cx_root = cx_home / sub
        if not cx_root.is_dir():
            continue
        for dp, _dn, fn in os.walk(cx_root):
            for nm in fn:
                if not nm.endswith(".jsonl") and not nm.endswith(".jsonl.zst"):
                    continue
                p = Path(dp) / nm
                try:
                    st = os.stat(p)
                except OSError:
                    continue
                m = CODEX_ROLLOUT_RE.search(nm)
                sid = m.group(1) if m else nm.split(".")[0]
                key = "cx:" + sid + ":" + nm
                rec = existing.get(key)
                if rec and rec[0] == str(p) and rec[1] == st.st_ino and rec[2] == st.st_mtime_ns and rec[3] == st.st_size:
                    continue
                cands.append((-st.st_mtime_ns, key, "cx", sid, p, st))

    cands.sort(key=lambda x: x[0])
    inserted = 0
    pending = 0
    scanned = 0
    for idx, (_nmt, key, conn, sid, p, st) in enumerate(cands):
        if scanned > 0 and time.monotonic() >= deadline:
            pending = len(cands) - idx
            break
        rec = existing.get(key)
        same = rec is not None and rec[0] == str(p) and rec[1] == st.st_ino and st.st_size >= rec[4]
        off = rec[4] if same else 0
        last_step = rec[5] if same else -1
        fb_ms = int(st.st_mtime_ns // 1_000_000)
        if conn == "agy":
            new_step, rows = _scan_agy_errors(p, sid, last_step, fb_ms, now_ms)
            new_off = 0
        elif conn == "cc":
            new_off, rows = _scan_claude_errors(p, sid, off, fb_ms, now_ms)
            new_step = -1
        else:
            new_off, rows = _scan_codex_errors(p, sid, off, fb_ms, now_ms)
            new_step = -1
        inserted += _insert_api_errors(con, rows)
        con.execute(
            """
            INSERT OR REPLACE INTO error_scans
                (scan_key, connector, path, inode, mtime_ns, size, offset, last_step, updated_at)
            VALUES (?,?,?,?,?,?,?,?,?)
            """,
            (key, conn, str(p), st.st_ino, st.st_mtime_ns, st.st_size, new_off, new_step, now_ts),
        )
        scanned += 1
    if scanned:
        con.commit()
    return inserted, pending


def record_error_cmd(db_path: Path, raw_json: str) -> dict:
    try:
        rec = json.loads(raw_json)
    except ValueError:
        return {"ok": False, "error": "invalid json"}
    if not isinstance(rec, dict):
        return {"ok": False, "error": "expected object"}
    now_ms = int(time.time() * 1000)
    conn = str(rec.get("connector") or "unknown").strip().lower()[:24]
    sid = str(rec.get("session_id") or rec.get("sid") or "").strip()[:64]
    model = str(rec.get("model") or "").strip()[:64]
    raw_msg = str(rec.get("message") or rec.get("error") or "")
    msg = _redact_text(raw_msg, 220)
    if not msg:
        return {"ok": False, "error": "empty message"}
    code = _infer_status_code(raw_msg, rec.get("status_code"))
    err_id = _redact_text(str(rec.get("error_id") or ""), 80)
    ts_ms = _parse_ts_ms(rec.get("ts_ms") or rec.get("at"), now_ms)
    con = open_db(db_path)
    try:
        added = _insert_api_errors(con, [(ts_ms, conn, sid, model, code, err_id, msg, now_ms)])
        con.commit()
        return {"ok": True, "inserted": added}
    finally:
        con.close()


def error_summary_cmd(
    db_path: Path,
    days: int = 30,
    limit: int = 30,
    connector: str = "",
    cached_only: bool = False,
    budget_ms: int = 450,
    rows_only: bool = False,
) -> dict:
    t0 = time.monotonic()
    con = open_db(db_path)
    try:
        inserted = 0
        pending = 0
        if not cached_only:
            with try_sync_lock(db_path.with_suffix(".err.lock")) as got:
                if got:
                    inserted, pending = sync_errors(con, budget_ms)
        cutoff = int((time.time() - max(1, days) * 86400) * 1000) if days > 0 else 0
        where = "WHERE ts_ms >= ?"
        params: list = [cutoff]
        if connector:
            where += " AND connector = ?"
            params.append(connector)
        recent = [
            {
                "id": r[0],
                "ts_ms": r[1],
                "connector": r[2],
                "session_id": r[3],
                "model": r[4],
                "status_code": r[5],
                "error_id": r[6],
                "message": r[7],
            }
            for r in con.execute(
                f"SELECT id, ts_ms, connector, session_id, model, status_code, error_id, message "
                f"FROM api_errors {where} ORDER BY ts_ms DESC, id DESC LIMIT ?",
                params + [max(1, min(500, limit))],
            )
        ]
        if rows_only:
            return {"rows": recent, "inserted": inserted, "pending": pending, "ms": int((time.monotonic() - t0) * 1000)}
        total = con.execute(f"SELECT COUNT(*) FROM api_errors {where}", params).fetchone()[0]
        all_time = con.execute("SELECT COUNT(*) FROM api_errors").fetchone()[0]
        by_conn = {
            r[0]: r[1]
            for r in con.execute(
                f"SELECT connector, COUNT(*) FROM api_errors {where} GROUP BY connector ORDER BY 2 DESC", params
            )
        }
        by_code = {
            str(r[0]): r[1]
            for r in con.execute(
                f"SELECT status_code, COUNT(*) FROM api_errors {where} GROUP BY status_code ORDER BY 2 DESC LIMIT 12",
                params,
            )
        }
        return {
            "total": total,
            "allTime": all_time,
            "days": days,
            "byConnector": by_conn,
            "byStatus": by_code,
            "recent": recent,
            "inserted": inserted,
            "pending": pending,
            "ms": int((time.monotonic() - t0) * 1000),
        }
    finally:
        con.close()


def _normalize_notif(rec: dict, now_ms: int) -> tuple | None:
    if not isinstance(rec, dict):
        return None
    nid = str(rec.get("id") or "").strip()[:160]
    title = str(rec.get("title") or "").strip()[:180]
    if not nid or not title:
        return None
    stype = "session" if rec.get("source_type") == "session" or rec.get("sourceType") == "session" else "system"
    sid = str(rec.get("source_id") or rec.get("sourceId") or ("system:app" if stype == "system" else "")).strip()[:120]
    sname = str(rec.get("source_name") or rec.get("sourceName") or "").strip()[:120]
    conn = str(rec.get("connector") or ("system" if stype == "system" else "")).strip()[:32]
    kind = str(rec.get("kind") or "notice").strip()[:32]
    level = str(rec.get("level") or "info").strip().lower()[:16]
    if level not in ("info", "success", "warn", "error"):
        level = "info"
    body = _redact_text(str(rec.get("body") or ""), 400) if kind == "api_error" else str(rec.get("body") or "").strip()[:400]
    detail = _redact_text(str(rec.get("detail") or ""), 320) if kind == "api_error" else str(rec.get("detail") or "").strip()[:320]
    meta = rec.get("meta")
    meta_json = "{}"
    if isinstance(meta, dict):
        try:
            meta_json = json.dumps(meta, separators=(",", ":"), ensure_ascii=False)[:600]
        except (TypeError, ValueError):
            meta_json = "{}"
    created_at = _parse_ts_ms(rec.get("created_at") or rec.get("createdAt") or rec.get("at"), now_ms)
    read_at = _parse_ts_ms(rec.get("read_at") or rec.get("readAt"), 0)
    if not read_at and rec.get("read") is True:
        read_at = created_at
    hidden_at = _parse_ts_ms(rec.get("hidden_at") or rec.get("hiddenAt"), 0)
    return (nid, stype, sid, sname, conn, kind, level, title, body, detail, meta_json, created_at, read_at, hidden_at)


def _notif_stats(con: sqlite3.Connection) -> dict:
    row = con.execute(
        """
        SELECT
            COUNT(*) AS stored_total,
            SUM(CASE WHEN hidden_at = 0 THEN 1 ELSE 0 END) AS visible_total,
            SUM(CASE WHEN hidden_at = 0 AND read_at = 0 THEN 1 ELSE 0 END) AS unread,
            SUM(CASE WHEN hidden_at = 0 AND read_at = 0 AND level = 'error' THEN 1 ELSE 0 END) AS unread_err,
            SUM(CASE WHEN hidden_at = 0 AND source_type = 'session' THEN 1 ELSE 0 END) AS session_cnt,
            SUM(CASE WHEN hidden_at = 0 AND source_type = 'system' THEN 1 ELSE 0 END) AS system_cnt,
            SUM(CASE WHEN hidden_at > 0 THEN 1 ELSE 0 END) AS hidden_cnt
        FROM notifications
        """
    ).fetchone()
    return {
        "storedTotal": int(row[0] or 0),
        "total": int(row[1] or 0),
        "unread": int(row[2] or 0),
        "unreadErr": int(row[3] or 0),
        "sessionCount": int(row[4] or 0),
        "systemCount": int(row[5] or 0),
        "hiddenCount": int(row[6] or 0),
    }


def notif_push_cmd(db_path: Path, raw_json: str, batch: bool = False) -> dict:
    try:
        payload = json.loads(raw_json)
    except ValueError:
        return {"ok": False, "error": "invalid json"}
    items = payload if batch and isinstance(payload, list) else [payload] if isinstance(payload, dict) else []
    now_ms = int(time.time() * 1000)
    rows = [t for t in (_normalize_notif(it, now_ms) for it in items) if t is not None]
    con = open_db(db_path)
    try:
        if rows:
            # Never delete or wipe existing read_at / hidden_at when upserting the same notification ID.
            con.executemany(
                """
                INSERT INTO notifications
                    (id, source_type, source_id, source_name, connector, kind, level,
                     title, body, detail, meta_json, created_at, read_at, hidden_at)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                ON CONFLICT(id) DO UPDATE SET
                    source_name = CASE WHEN excluded.source_name != '' THEN excluded.source_name ELSE notifications.source_name END,
                    connector = CASE WHEN excluded.connector != '' THEN excluded.connector ELSE notifications.connector END,
                    level = excluded.level,
                    title = excluded.title,
                    body = excluded.body,
                    detail = excluded.detail,
                    meta_json = excluded.meta_json
                """,
                rows,
            )
            con.commit()
        stats = _notif_stats(con)
        stats["ok"] = True
        stats["written"] = len(rows)
        return stats
    finally:
        con.close()


def notif_mark_cmd(db_path: Path, raw_json: str) -> dict:
    try:
        req = json.loads(raw_json)
    except ValueError:
        return {"ok": False, "error": "invalid json"}
    if not isinstance(req, dict):
        return {"ok": False, "error": "expected object"}
    read = req.get("read", True) is not False
    val = int(time.time() * 1000) if read else 0
    ids = req.get("ids")
    stype = str(req.get("sourceType") or req.get("source_type") or "").strip()
    con = open_db(db_path)
    try:
        if ids == "all":
            if stype in ("session", "system"):
                if read:
                    con.execute("UPDATE notifications SET read_at = ? WHERE read_at = 0 AND hidden_at = 0 AND source_type = ?", (val, stype))
                else:
                    con.execute("UPDATE notifications SET read_at = 0 WHERE hidden_at = 0 AND source_type = ?", (stype,))
            else:
                if read:
                    con.execute("UPDATE notifications SET read_at = ? WHERE read_at = 0 AND hidden_at = 0", (val,))
                else:
                    con.execute("UPDATE notifications SET read_at = 0 WHERE hidden_at = 0")
        elif isinstance(ids, list) and ids:
            clean = [str(x) for x in ids if x][:500]
            ph = ",".join("?" for _ in clean)
            con.execute(f"UPDATE notifications SET read_at = ? WHERE id IN ({ph})", [val] + clean)
        con.commit()
        stats = _notif_stats(con)
        stats["ok"] = True
        return stats
    finally:
        con.close()


def notif_hide_cmd(db_path: Path, raw_json: str) -> dict:
    """Archive/unarchive notifications by toggling hidden_at (never deletes rows)."""
    try:
        req = json.loads(raw_json)
    except ValueError:
        return {"ok": False, "error": "invalid json"}
    if not isinstance(req, dict):
        return {"ok": False, "error": "expected object"}
    hidden = req.get("hidden", True) is not False
    val = int(time.time() * 1000) if hidden else 0
    ids = req.get("ids")
    con = open_db(db_path)
    try:
        if ids == "all":
            if hidden:
                con.execute("UPDATE notifications SET hidden_at = ? WHERE hidden_at = 0", (val,))
            else:
                con.execute("UPDATE notifications SET hidden_at = 0 WHERE hidden_at > 0")
        elif isinstance(ids, list) and ids:
            clean = [str(x) for x in ids if x][:500]
            ph = ",".join("?" for _ in clean)
            con.execute(f"UPDATE notifications SET hidden_at = ? WHERE id IN ({ph})", [val] + clean)
        con.commit()
        stats = _notif_stats(con)
        stats["ok"] = True
        return stats
    finally:
        con.close()


def notif_list_cmd(
    db_path: Path,
    limit: int = 160,
    offset: int = 0,
    source_type: str = "all",
    unread_only: bool = False,
    include_hidden: bool = False,
) -> dict:
    con = open_db(db_path)
    try:
        clauses = []
        params: list = []
        if not include_hidden:
            clauses.append("hidden_at = 0")
        if source_type in ("session", "system"):
            clauses.append("source_type = ?")
            params.append(source_type)
        if unread_only:
            clauses.append("read_at = 0")
        where = ("WHERE " + " AND ".join(clauses)) if clauses else ""
        items = []
        for r in con.execute(
            f"""
            SELECT id, source_type, source_id, source_name, connector, kind, level,
                   title, body, detail, meta_json, created_at, read_at, hidden_at
            FROM notifications {where}
            ORDER BY created_at DESC, rowid DESC
            LIMIT ? OFFSET ?
            """,
            params + [max(1, min(500, limit)), max(0, offset)],
        ):
            try:
                meta = json.loads(r[10]) if r[10] else {}
            except ValueError:
                meta = {}
            items.append(
                {
                    "id": r[0],
                    "sourceType": r[1],
                    "sourceId": r[2],
                    "sourceName": r[3],
                    "connector": r[4],
                    "kind": r[5],
                    "level": r[6],
                    "title": r[7],
                    "body": r[8],
                    "detail": r[9],
                    "meta": meta if isinstance(meta, dict) else {},
                    "at": int(r[11] or 0),
                    "readAt": int(r[12] or 0),
                    "hiddenAt": int(r[13] or 0),
                }
            )
        out = _notif_stats(con)
        out["items"] = items
        return out
    finally:
        con.close()


def main(argv: list[str]) -> int:
    priority: set[str] = set()
    budget_ms = 350
    cached_only = False
    db_path = DEFAULT_DB
    mode = "sync"
    days = 30
    limit = 30
    offset = 0
    connector = ""
    payload = ""
    source_type = "all"
    unread_only = False
    include_hidden = False
    i = 0
    while i < len(argv):
        arg = argv[i]
        if arg == "--cached-only":
            cached_only = True
        elif arg == "--budget-ms" and i + 1 < len(argv):
            i += 1
            budget_ms = max(0, int(argv[i]))
        elif arg == "--priority" and i + 1 < len(argv):
            i += 1
            priority.update(x.strip() for x in argv[i].split(",") if x.strip())
        elif arg == "--db" and i + 1 < len(argv):
            i += 1
            db_path = Path(argv[i])
        elif arg == "--error-summary":
            mode = "error-summary"
        elif arg == "--errors":
            mode = "errors"
        elif arg == "--record-error" and i + 1 < len(argv):
            mode = "record-error"
            i += 1
            payload = argv[i]
        elif arg == "--days" and i + 1 < len(argv):
            i += 1
            days = max(0, int(argv[i]))
        elif arg == "--limit" and i + 1 < len(argv):
            i += 1
            limit = max(1, int(argv[i]))
        elif arg == "--offset" and i + 1 < len(argv):
            i += 1
            offset = max(0, int(argv[i]))
        elif arg == "--connector" and i + 1 < len(argv):
            i += 1
            connector = argv[i].strip().lower()
        elif arg == "--notif-list":
            mode = "notif-list"
            if limit == 30:
                limit = 200
        elif arg == "--notif-push" and i + 1 < len(argv):
            mode = "notif-push"
            i += 1
            payload = argv[i]
        elif arg == "--notif-push-batch" and i + 1 < len(argv):
            mode = "notif-push-batch"
            i += 1
            payload = argv[i]
        elif arg == "--notif-mark" and i + 1 < len(argv):
            mode = "notif-mark"
            i += 1
            payload = argv[i]
        elif arg == "--notif-hide" and i + 1 < len(argv):
            mode = "notif-hide"
            i += 1
            payload = argv[i]
        elif arg == "--source-type" and i + 1 < len(argv):
            i += 1
            source_type = argv[i].strip().lower()
        elif arg == "--unread-only":
            unread_only = True
        elif arg == "--include-hidden":
            include_hidden = True
        i += 1
    if mode == "record-error":
        out = record_error_cmd(db_path, payload)
    elif mode == "error-summary":
        out = error_summary_cmd(db_path, days=days, limit=limit, connector=connector, cached_only=cached_only, budget_ms=budget_ms)
    elif mode == "errors":
        out = error_summary_cmd(db_path, days=days, limit=limit, connector=connector, cached_only=cached_only, budget_ms=budget_ms, rows_only=True)
    elif mode == "notif-list":
        out = notif_list_cmd(db_path, limit=limit, offset=offset, source_type=source_type, unread_only=unread_only, include_hidden=include_hidden)
    elif mode == "notif-push":
        out = notif_push_cmd(db_path, payload, batch=False)
    elif mode == "notif-push-batch":
        out = notif_push_cmd(db_path, payload, batch=True)
    elif mode == "notif-mark":
        out = notif_mark_cmd(db_path, payload)
    elif mode == "notif-hide":
        out = notif_hide_cmd(db_path, payload)
    else:
        out = sync(db_path, priority, budget_ms, cached_only)
    json.dump(out, sys.stdout, separators=(",", ":"), ensure_ascii=False)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
