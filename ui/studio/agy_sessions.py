"""Read Antigravity session metadata and transcripts from the local filesystem."""
import argparse
import asyncio
import difflib
import gzip
import hashlib
import heapq
import fcntl
import os
import select
import signal
import pty
import shlex
import tempfile
import struct
import termios
import time
from contextlib import closing
from collections import deque
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import shutil
import uuid
import sqlite3
import subprocess
import sys
from urllib.error import HTTPError
from urllib.request import Request, urlopen, build_opener, ProxyHandler
from urllib.parse import unquote, urlsplit
from uuid import UUID, uuid5

# This helper also runs from inside the signed macOS application bundle.
sys.dont_write_bytecode = True
import agy_acp


VERIFICATION_DIR = Path.home() / "Library/Application Support/Vibing Studio/verification-sessions"


def create_session(verification=False):
    with subprocess.Popen(["agy", "acp"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) as proc:
        try:
            for seq, (method, params) in enumerate([
                ("initialize", {"protocolVersion": 1, "clientCapabilities": {}}),
                ("session/new", {"cwd": str(Path.home()), "mcpServers": []})
            ], 1):
                proc.stdin.write(json.dumps(dict(jsonrpc="2.0", id=seq, method=method, params=params)) + "\n")
                proc.stdin.flush()
                for line in proc.stdout:
                    msg = json.loads(line)
                    if msg.get("id") == seq:
                        if "error" in msg:
                            raise ValueError(msg["error"]["message"])
                        break
                else:
                    raise ValueError("AGY 连接已关闭")
            sid = str(uuid.UUID(msg["result"]["sessionId"]))
            log = Path.home() / ".gemini/antigravity-cli/brain" / sid / ".system_generated/logs/transcript.jsonl"
            log.parent.mkdir(parents=True, exist_ok=True)
            log.touch(exist_ok=True)
            if verification or os.environ.get("NADOS_TESTJS") or os.environ.get("NADOS_SELFTEST") == "1":
                VERIFICATION_DIR.mkdir(parents=True, exist_ok=True)
                (VERIFICATION_DIR / ("agy-" + sid)).touch()
            return {"sessionId": sid}
        finally:
            proc.terminate()


def transcripts():
    files = {}
    for folder in ("antigravity-cli", "antigravity"):
        root = Path.home() / ".gemini" / folder
        for path in (root / "brain").glob("*/.system_generated/logs/transcript.jsonl"):
            sid = path.parents[2].name
            if sid not in files or path.stat().st_mtime > files[sid].stat().st_mtime:
                files[sid] = path
    return files


def session_transcript(sid):
    paths = (Path.home() / ".gemini" / folder / "brain" / sid / ".system_generated/logs/transcript.jsonl"
             for folder in ("antigravity-cli", "antigravity"))
    return max((p for p in paths if p.is_file()), key=lambda p: p.stat().st_mtime_ns, default=None)


def workspace_dirs(root):
    db = root / "conversation_summaries.db"
    result = {}
    try:
        with closing(sqlite3.connect(db.as_uri() + "?mode=ro", uri=True)) as conn:
            for sid, raw in conn.execute("SELECT conversation_id, workspace_uris FROM conversation_summaries"):
                try:
                    uris = json.loads(raw or "[]")
                    if isinstance(uris, list):
                        paths = [urlsplit(uri) for uri in uris if isinstance(uri, str)]
                        result[sid] = list(dict.fromkeys(unquote(p.path) for p in paths
                            if p.scheme == "file" and p.netloc in ("", "localhost") and p.path.startswith("/")))
                except ValueError:
                    continue
    except sqlite3.Error:
        pass
    return result


def subagent_metadata(root):
    db = root / "conversation_summaries.db"
    if not db.is_file():
        return {}
    with closing(sqlite3.connect(db.as_uri() + "?mode=ro", uri=True)) as conn:
        columns = {row[1] for row in conn.execute("PRAGMA table_info(conversation_summaries)")}
        if not {"parent_conversation_id", "agent_name", "status", "killed"} <= columns:
            return {}
        return {sid: dict(parent=parent, role=role, updated=updated, status="stopped" if killed else
                          "running" if status.endswith("_RUNNING") else "done")
                for sid, parent, role, status, killed, updated in conn.execute(
                    "SELECT conversation_id,parent_conversation_id,agent_name,status,killed,last_modified_time "
                    "FROM conversation_summaries WHERE parent_conversation_id != ''")}


WORKFLOW_AGENT = re.compile(
    rb"^- \[agent:([^]\r\n]+)\] (.+?): (done|running|failed|stopped) "
    rb"\(([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\)(?=:|\s|$)"
)


def workflow_children(root):
    # Task logs can also contain long shell output. Index each unchanged file only once.
    cache_dir = Path.home() / ".cache" / "vibing-studio"
    cache = cache_dir / (root.name + "-workflow-children-v1.json")
    try:
        previous = json.loads(cache.read_text())
    except (OSError, ValueError):
        previous = {}
    current, children = {}, {}
    for log in (root / "brain").glob("*/.system_generated/tasks/task-*.log"):
        parent = log.parents[2].name
        key = parent + "/" + log.name
        try:
            st = log.stat()
            signature = [st.st_mtime_ns, st.st_size, st.st_ino]
            entry = previous.get(key)
            if not entry or entry[0] != signature:
                records = {}
                with log.open("rb") as stream:
                    for line in stream:
                        match = WORKFLOW_AGENT.match(line)
                        if match:
                            role, label, status, sid = (v.decode("utf-8", "replace") for v in match.groups())
                            records[sid] = dict(role=role, label=label, status=status, parent=parent,
                                                workflow=log.stem)
                entry = [signature, records]
            current[key] = entry
            children.update(entry[1])
        except OSError:
            continue
    if current != previous:
        try:
            cache_dir.mkdir(parents=True, exist_ok=True)
            with tempfile.NamedTemporaryFile(mode="w", dir=cache_dir, delete=False) as tmp:
                json.dump(current, tmp)
            os.replace(tmp.name, cache)
        except OSError:
            pass
    return children


def rows(path):
    with path.open(encoding="utf-8", errors="replace") as stream:
        for line in stream:
            if line.strip():
                try:
                    row = json.loads(line)
                except ValueError:
                    if not line.endswith("\n"):
                        break
                    continue
                if isinstance(row, dict):
                    yield row


def user_text(text):
    match = re.search(r"<USER_REQUEST>\n?(.*?)\n?</USER_REQUEST>", text, re.S)
    return match.group(1) if match else text


def title(path, sid):
    annotation = path.parents[4] / "annotations" / (sid + ".pbtxt")
    if annotation.is_file():
        match = re.search(r'^title:\s*("(?:\\.|[^"\\])*")', annotation.read_text(), re.M)
        if match:
            return json.loads(match.group(1))
    for row in rows(path):
        if row.get("type") == "USER_INPUT":
            return user_text(row.get("content", "")).strip()[:80] or sid
    return sid if path.stat().st_size else "新会话"


def _stamp_matches(row_created_at, db_stamp):
    if not db_stamp:
        return True
    row_s = str(row_created_at or "")[:19]
    if row_s == db_stamp:
        return True
    if len(row_s) != 19 or len(db_stamp) != 19:
        return False
    try:
        t1 = datetime.strptime(row_s, "%Y-%m-%dT%H:%M:%S").timestamp()
        t2 = datetime.strptime(db_stamp, "%Y-%m-%dT%H:%M:%S").timestamp()
        return abs(t1 - t2) <= 2
    except ValueError:
        return False


def branch_rows(path, current=None):
    # A rewind reuses indices; the JSONL files keep both versions, sometimes out of order.
    # Keep offsets rather than a second copy of the entire conversation in memory.
    # Even when SQLite is temporarily locked (current is None), deduplicate and sort by step_index
    # so history_rows() and heapq.merge() always receive a monotonic stream.
    positions = {}
    with path.open("rb") as stream:
        while True:
            offset = stream.tell()
            line = stream.readline()
            if not line:
                break
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except ValueError:
                if not line.endswith(b"\n"):
                    break
                # Skip torn/interleaved lines written by concurrent agy processes instead of aborting the whole transcript.
                continue
            if not isinstance(row, dict):
                continue
            index = row.get("step_index")
            if not isinstance(index, int):
                continue
            if current is None or (index in current and _stamp_matches(row.get("created_at"), current[index])):
                positions[index] = offset
        for index in sorted(positions):
            stream.seek(positions[index])
            try:
                yield json.loads(stream.readline())
            except ValueError:
                continue


def history_rows(path, current=None):
    read = lambda file: branch_rows(file, current)
    full_path = path.with_name("transcript_full.jsonl")
    if not full_path.is_file():
        yield from read(path)
        return

    # Both logs are ordered by step_index and can be appended independently.
    full_rows = read(full_path)
    full = next(full_rows, None)
    for summary in read(path):
        index = summary["step_index"]
        while full is not None and full["step_index"] < index:
            yield full
            full = next(full_rows, None)
        if full is not None and full["step_index"] == index:
            yield {**summary, **full, "thinking": full.get("thinking") or summary.get("thinking")}
            full = next(full_rows, None)
        else:
            yield summary
    if full is not None:
        yield full
        yield from full_rows


def wire_fields(data):
    """Read the scalar and length-delimited fields in agy's protobuf step metadata."""
    offset = 0

    def varint():
        nonlocal offset
        value = 0
        for shift in range(0, 70, 7):
            byte = data[offset]
            offset += 1
            value |= (byte & 127) << shift
            if byte < 128:
                return value
        raise ValueError("invalid varint")

    while offset < len(data):
        tag = varint()
        wire = tag & 7
        if wire == 0:
            yield tag >> 3, varint()
        elif wire == 2:
            length = varint()
            end = offset + length
            if end > len(data):
                raise ValueError("incomplete field")
            yield tag >> 3, data[offset:end]
            offset = end
        elif wire in (1, 5):
            offset += 8 if wire == 1 else 4
        else:
            raise ValueError("unknown field encoding")


def _parse_step_command(idx, metadata, payload):
    call_id = ""
    tool_name = ""
    args = {}
    created_ms = 0
    updated_ms = 0
    try:
        meta_fields = dict(wire_fields(metadata or b""))
        for ts_key in (1, 6):
            stamp = meta_fields.get(ts_key)
            if isinstance(stamp, bytes):
                parts = dict(wire_fields(stamp))
                sec, nanos = parts.get(1), parts.get(2, 0)
                if isinstance(sec, int) and isinstance(nanos, int) and 0 <= nanos < 1000000000:
                    ms = sec * 1000 + nanos // 1000000
                    if ts_key == 1:
                        created_ms = ms
                    else:
                        updated_ms = ms
        call_blob = meta_fields.get(4)
        if isinstance(call_blob, bytes):
            call_fields = dict(wire_fields(call_blob))
            if isinstance(call_fields.get(1), bytes):
                call_id = call_fields[1].decode("utf-8", "replace")
            if isinstance(call_fields.get(2), bytes):
                tool_name = call_fields[2].decode("utf-8", "replace")
            if isinstance(call_fields.get(3), bytes):
                try:
                    parsed = json.loads(call_fields[3].decode("utf-8", "replace"))
                    if isinstance(parsed, dict):
                        args = parsed
                except ValueError:
                    pass
    except (ValueError, IndexError, KeyError, TypeError):
        pass
    is_bg = False
    is_daemon = (args.get("IsDaemon") is True) or (str(args.get("IsDaemon", "")).strip('"').lower() == "true")
    if payload:
        try:
            p_fields = dict(wire_fields(payload))
            if 148 in p_fields:
                is_bg = True
                f148 = p_fields.get(148)
                if isinstance(f148, bytes):
                    f148_fields = dict(wire_fields(f148))
                    if f148_fields.get(6) == 1:
                        is_daemon = True
            if not args:
                tool_blob = p_fields.get(140)
                if isinstance(tool_blob, bytes):
                    for k, v in wire_fields(tool_blob):
                        if k == 1 and isinstance(v, bytes):
                            kv = dict(wire_fields(v))
                            ak = kv.get(1)
                            av = kv.get(2)
                            if isinstance(ak, bytes) and isinstance(av, bytes):
                                key_str = ak.decode("utf-8", "replace")
                                val_str = av.decode("utf-8", "replace")
                                try:
                                    val_str = json.loads(val_str)
                                except ValueError:
                                    pass
                                args[key_str] = val_str
                    if (args.get("IsDaemon") is True) or (str(args.get("IsDaemon", "")).strip('"').lower() == "true"):
                        is_daemon = True
        except (ValueError, IndexError, KeyError, TypeError):
            pass
    cmd = str(args.get("CommandLine") or args.get("command") or "").strip()
    summary = str(args.get("toolSummary") or args.get("description") or "").strip()
    if tool_name == "run_command" or cmd:
        return {"id": call_id or str(idx), "cmd": cmd, "summary": summary,
                "t0": updated_ms or created_ms, "created_ms": created_ms, "updated_ms": updated_ms,
                "background": is_bg, "daemon": is_daemon}
    return None


def _query_running_commands(db):
    # Use planner turn step (15) only — queued user messages (14) written while a command
    # runs must not push the watermark past the active step_type=132 command.
    row = db.execute("SELECT coalesce(max(idx), -1) FROM steps WHERE step_type = 15").fetchone()
    max_turn_idx = row[0] if row else -1
    commands = []
    for idx, metadata, payload in db.execute(
        "SELECT idx, metadata, step_payload FROM steps WHERE status IN (1, 2, 8) AND +step_type = 132 AND idx > ? ORDER BY idx",
        (max_turn_idx,),
    ):
        rec = _parse_step_command(idx, metadata, payload)
        if rec and not rec["background"] and not rec["daemon"]:
            commands.append({"id": rec["id"], "cmd": rec["cmd"], "summary": rec["summary"], "t0": rec["t0"]})
    if not commands and max_turn_idx > 0:
        floor = max(-1, max_turn_idx - 20)
        for idx, metadata, payload in db.execute(
            "SELECT idx, metadata, step_payload FROM steps WHERE status = 2 AND +step_type = 132 AND idx > ? AND idx <= ? ORDER BY idx",
            (floor, max_turn_idx),
        ):
            rec = _parse_step_command(idx, metadata, payload)
            if rec and not rec["background"] and not rec["daemon"] and (rec["cmd"] or rec["summary"]):
                commands.append({"id": rec["id"], "cmd": rec["cmd"], "summary": rec["summary"], "t0": rec["t0"]})
    return commands


def _decode_planner_frame(db, row, done):
    top = dict(wire_fields(row[3] or b""))
    payload = top.get(20, b"")
    planner = dict(wire_fields(payload)) if isinstance(payload, bytes) else {}
    user_row = db.execute(
        "SELECT max(idx) FROM steps WHERE step_type=14 AND status NOT IN (4, 5, 6) AND idx<?",
        (row[0],),
    ).fetchone()
    user_step = user_row[0] if user_row and user_row[0] is not None else db.execute(
        "SELECT max(idx) FROM steps WHERE step_type=14 AND idx<?",
        (row[0],),
    ).fetchone()[0]
    thought_raw = planner.get(3)
    answer_raw = planner.get(1) or planner.get(8)
    thought = thought_raw.decode("utf-8", "replace") if isinstance(thought_raw, bytes) else ""
    answer = answer_raw.decode("utf-8", "replace") if isinstance(answer_raw, bytes) else ""
    return {"step": row[0], "userStep": user_step, "done": bool(done), "thought": thought, "answer": answer}


def _query_planner_frame(db, previous=None, last_seen_idx=None):
    latest = db.execute("SELECT idx,step_type,status,step_payload FROM steps ORDER BY idx DESC LIMIT 1").fetchone()
    latest_idx = latest[0] if latest else None
    if latest and latest[1] == 15 and latest[2] in (1, 2, 8):
        return _decode_planner_frame(db, latest, False), latest_idx
    active = db.execute(
        "SELECT idx,step_type,status,step_payload FROM steps WHERE status IN (1, 2, 8) AND +step_type = 15 ORDER BY idx DESC LIMIT 1"
    ).fetchone()
    if active:
        # Ignore stale/orphaned active planner rows left behind by a prior server crash/restart.
        newer_boundary = db.execute(
            "SELECT 1 FROM steps WHERE idx > ? AND "
            "((step_type = 15 AND status NOT IN (1, 2, 8)) OR (step_type = 14 AND status = 3) OR step_type IN (17, 132)) "
            "LIMIT 1",
            (active[0],),
        ).fetchone()
        if not newer_boundary:
            return _decode_planner_frame(db, active, False), latest_idx
    if latest and latest[1] == 15 and previous is not None and (
        previous.get("step") == latest[0] or (last_seen_idx is not None and latest[0] > last_seen_idx)
    ):
        return _decode_planner_frame(db, latest, True), latest_idx
    # If the previous live planner step just finished and a tool step was inserted right after it,
    # emit the completed planner frame (done=True) once so the UI keeps the final thinking text
    # continuously visible until history catches up instead of flashing clearFrame.
    if previous and not previous.get("done") and previous.get("step") is not None:
        prev_row = db.execute(
            "SELECT idx,step_type,status,step_payload FROM steps WHERE idx = ? AND step_type = 15 LIMIT 1",
            (previous["step"],),
        ).fetchone()
        if prev_row:
            return _decode_planner_frame(db, prev_row, True), latest_idx
    return {}, latest_idx


def _pb_timestamp_ms(blob, field_no):
    stamp = next((v for k, v in wire_fields(blob or b"") if k == field_no), None)
    if isinstance(stamp, bytes):
        parts = dict(wire_fields(stamp))
        sec, nanos = parts.get(1), parts.get(2, 0)
        if isinstance(sec, int) and isinstance(nanos, int) and 0 <= nanos < 1000000000:
            return sec * 1000 + nanos // 1000000
    return None


def _clean_compact_summary(text):
    raw = str(text or "").strip()
    if not raw:
        return ""
    m = re.search(r"<summary>\s*([\s\S]*?)\s*</summary>", raw, re.I)
    if m:
        return m.group(1).strip()
    # Strip standard AGY compaction resume preamble when <summary> wrapper is absent.
    stripped = re.sub(r"^#\s*Resuming from a compaction\s*\n+[^\n]+\n+", "", raw, flags=re.I).strip()
    return stripped or raw


def _query_compacting(db):
    row = db.execute(
        "SELECT idx, metadata FROM steps WHERE status IN (1, 2, 8) AND +step_type = 23 ORDER BY idx DESC LIMIT 1"
    ).fetchone()
    if not row:
        return None
    newer_boundary = db.execute(
        "SELECT 1 FROM steps WHERE idx > ? AND "
        "((step_type IN (14, 15, 23) AND status = 3) OR step_type IN (17, 132)) "
        "LIMIT 1",
        (row[0],),
    ).fetchone()
    if newer_boundary:
        return None
    try:
        since = _pb_timestamp_ms(row[1], 1) or int(time.time() * 1000)
    except (ValueError, IndexError):
        since = int(time.time() * 1000)
    return {"step": row[0], "since": since}


def _live_db_state(path, working):
    if working is False:
        return [], None, None
    database = path.parents[4] / "conversations" / (path.parents[2].name + ".db")
    try:
        with closing(sqlite3.connect(database.as_uri() + "?mode=ro", uri=True, timeout=0.5)) as db:
            cmds = _query_running_commands(db)
            frame, _ = _query_planner_frame(db)
            compacting = _query_compacting(db)
            return cmds, (frame or None), compacting
    except (sqlite3.Error, ValueError, IndexError):
        return [], None, None


def running_commands(path):
    if summary_working(path) is False:
        return []
    database = path.parents[4] / "conversations" / (path.parents[2].name + ".db")
    try:
        with closing(sqlite3.connect(database.as_uri() + "?mode=ro", uri=True, timeout=0.5)) as db:
            return _query_running_commands(db)
    except sqlite3.Error:
        return []


def recent_commands(path, limit=60):
    database = path.parents[4] / "conversations" / (path.parents[2].name + ".db")
    commands = []
    seen = set()
    try:
        with closing(sqlite3.connect(database.as_uri() + "?mode=ro", uri=True, timeout=0.2)) as db:
            for idx, metadata, payload in db.execute(
                "SELECT idx, metadata, step_payload FROM steps WHERE status IN (1, 2, 8) AND +step_type = 132 ORDER BY idx DESC"
            ):
                seen.add(idx)
                rec = _parse_step_command(idx, metadata, payload)
                if rec and rec["cmd"]:
                    commands.append(rec)
            for idx, metadata, payload in db.execute(
                "SELECT idx, metadata, step_payload FROM steps WHERE step_type=132 ORDER BY idx DESC LIMIT ?", (limit,)
            ):
                if idx in seen:
                    continue
                seen.add(idx)
                rec = _parse_step_command(idx, metadata, payload)
                if rec and rec["cmd"]:
                    commands.append(rec)
    except sqlite3.Error:
        pass
    return commands


def _clock_seconds(clock):
    parts = clock.split(":")
    if len(parts) != 3 or not all(p.isdigit() for p in parts):
        return None
    h, m, s = (int(p) for p in parts)
    return h * 3600 + m * 60 + s


def _clock_distance(ms, target_sec):
    if not ms or target_sec is None:
        return None
    local = datetime.fromtimestamp(ms / 1000)
    sec = local.hour * 3600 + local.minute * 60 + local.second
    diff = abs(sec - target_sec)
    return min(diff, 86400 - diff)


def enrich_screen_tasks(path, tasks):
    shells = [task for task in tasks if task.get("kind") == "shell"]
    if not shells:
        return
    records = recent_commands(path)
    if not records:
        return
    indexed = [(rec, re.sub(r"\s+", " ", rec["cmd"]).strip()) for rec in records]
    for task in shells:
        raw_cmd = str(task.get("cmd") or "").strip()
        if not raw_cmd:
            continue
        truncated = bool(re.search(r"(?:\.{3}|…)+$", raw_cmd))
        prefix = re.sub(r"(?:\.{3}|…)+$", "", raw_cmd).strip()
        clock = str(task.get("clock") or "")
        target_sec = _clock_seconds(clock)
        best = None
        best_rank = None
        for order, (rec, norm) in enumerate(indexed):
            matches = (norm == raw_cmd or (prefix and (norm.startswith(prefix) or rec["cmd"].strip().startswith(prefix))))
            if not matches:
                continue
            dists = [d for d in (_clock_distance(rec["created_ms"], target_sec), _clock_distance(rec["updated_ms"], target_sec)) if d is not None]
            dist = min(dists) if dists else None
            if dist is not None and dist == 0:
                rank = (0, 0, order)
            elif dist is not None and dist <= 15:
                rank = (1, dist, order)
            elif truncated and len(prefix) >= 8:
                rank = (2, 0, order)
            elif norm == raw_cmd:
                rank = (2, 1, order)
            else:
                continue
            if best_rank is None or rank < best_rank:
                best_rank = rank
                best = rec
        if best:
            task["cmd"] = best["cmd"]
            if best["summary"]:
                task["summary"] = best["summary"]
            task["desc"] = f"[{clock}] {best['cmd']}" if clock else best["cmd"]
            if best["created_ms"] and not task.get("t0"):
                task["t0"] = best["created_ms"]
            if best.get("daemon"):
                task["daemon"] = True


def _user_input_text(payload):
    body = next((v for k, v in wire_fields(payload or b"") if k == 19), b"")
    return next((v.decode("utf-8") for k, v in wire_fields(body) if k == 2), "")


def step_times(path):
    database = path.parents[4] / "conversations" / (path.parents[2].name + ".db")
    current = None
    times = {}
    durations = {}
    checkpoints = {}
    errors = []
    recent_inputs = []
    context_limit = None
    try:
        with closing(sqlite3.connect(database.as_uri() + "?mode=ro", uri=True, timeout=0.6)) as db:
            db.execute("BEGIN")
            branch = {}
            for idx, metadata in db.execute("SELECT idx, substr(metadata, 1, 48) FROM steps"):
                stamp = None
                try:
                    key, value = next(wire_fields(metadata or b""))
                    if key == 1 and isinstance(value, bytes):
                        seconds = dict(wire_fields(value))[1]
                        stamp = datetime.fromtimestamp(seconds, timezone.utc).strftime("%Y-%m-%dT%H:%M:%S")
                except (StopIteration, ValueError, IndexError, KeyError, OverflowError, OSError):
                    pass
                branch[idx] = stamp
            current = branch
            for idx, payload in db.execute("SELECT idx, step_payload FROM steps WHERE step_type=17 ORDER BY idx"):
                try:
                    envelope = dict(wire_fields(dict(wire_fields(payload))[24]))
                    detail = dict(wire_fields(envelope[3]))
                    message = next((detail[k].decode() for k in (9, 2, 1) if detail.get(k)), "")
                    if message:
                        identifier = detail.get(6, b"").decode()
                        errors.append({"type": "STUDIO_API_ERROR", "step_index": idx,
                                       "content": message + (" · Error ID: " + identifier if identifier else "")})
                except (KeyError, AttributeError, TypeError, ValueError, IndexError):
                    continue
            # The live database may already contain a prompt while both JSONL
            # logs still end at the previous reply. Use the same branch snapshot
            # as the timestamps, without reading old image-bearing prompt blobs.
            for idx, kind, blob, payload in db.execute(
                "SELECT idx, step_type, metadata, CASE WHEN step_type=15 OR idx>? THEN step_payload END "
                "FROM steps WHERE step_type IN (14,15) AND status=3 ORDER BY idx DESC",
                (max(branch, default=0) - 64,),
            ):
                # Field 1 is creation. Field 8 on a completed planner response is its end.
                wanted = 1 if kind == 14 else 8
                try:
                    if kind == 15:
                        planner = next((v for k, v in wire_fields(payload or b"") if k == 20), b"")
                        duration = next((v for k, v in wire_fields(planner) if k == 11), None)
                        if isinstance(duration, bytes):
                            fields = dict(wire_fields(duration))
                            durations[idx] = fields.get(1, 0) + fields.get(2, 0) / 1e9
                    stamp = _pb_timestamp_ms(blob, wanted)
                    if stamp is not None:
                        times[idx] = stamp
                    if kind == 14 and payload and len(recent_inputs) < 8:
                        text = _user_input_text(payload)
                        if text.strip():
                            recent_inputs.append(dict(type="USER_INPUT", step_index=idx, status="DONE",
                                                      content=text, _from_db=True))
                except (IndexError, ValueError, TypeError, AttributeError):
                    continue
            for idx, st_code, blob, payload in db.execute(
                "SELECT idx, status, metadata, CASE WHEN status=3 THEN step_payload ELSE NULL END "
                "FROM steps WHERE step_type=23 AND status IN (3, 5)"
            ):
                try:
                    t_start = _pb_timestamp_ms(blob, 1)
                    t_end = _pb_timestamp_ms(blob, 8)
                    info = {}
                    if t_start is not None:
                        info["start_ms"] = t_start
                    if t_end is not None:
                        info["end_ms"] = t_end
                        times[idx] = t_end
                    elif t_start is not None:
                        times[idx] = t_start
                    if t_start is not None and t_end is not None and t_end >= t_start:
                        info["duration_ms"] = t_end - t_start
                    if payload:
                        outer = dict(wire_fields(payload))
                        f30 = outer.get(30)
                        if isinstance(f30, bytes):
                            f_from = None
                            f_to = None
                            for k, v in wire_fields(f30):
                                if k == 11 and isinstance(v, int):
                                    f_from = v
                                elif k == 12 and isinstance(v, int):
                                    f_to = v
                            if f_from is not None and f_to is not None and f_to > f_from:
                                info["steps"] = f_to - f_from
                    if info:
                        checkpoints[idx] = info
                except (IndexError, ValueError, TypeError):
                    continue
    except sqlite3.Error:
        pass
    # AGY stores the effective checkpoint token limit in the executor configuration.
    try:
        with closing(sqlite3.connect(database.as_uri() + "?mode=ro", uri=True, timeout=0.2)) as db:
            row = db.execute("SELECT data FROM executor_metadata ORDER BY idx DESC LIMIT 1").fetchone()
            if row:
                field = row[0]
                for key in (10, 2, 5):
                    field = dict(wire_fields(field))[key]
                if isinstance(field, int) and field > 0:
                    context_limit = field
    except (sqlite3.Error, KeyError, TypeError, ValueError, IndexError):
        pass
    return times, durations, context_limit, current, errors, checkpoints, recent_inputs


def log_revision(path):
    try:
        st = path.stat()
        return (st.st_dev, st.st_ino, st.st_size, st.st_mtime_ns, st.st_ctime_ns)
    except FileNotFoundError:
        return None


def _recent_db_planners(path, limit=20):
    """Fetch recent completed PLANNER_RESPONSE steps from SQLite so any reply
    committed to .db before agy flushes it to transcript.jsonl (including when a
    subsequent USER_INPUT lands in transcript.jsonl first) is merged in exact
    step_index order instead of vanishing temporarily."""
    database = path.parents[4] / "conversations" / (path.parents[2].name + ".db")
    rows_out = []
    try:
        with closing(sqlite3.connect(database.as_uri() + "?mode=ro", uri=True, timeout=0.5)) as db:
            recent = db.execute(
                "SELECT idx, step_payload FROM steps WHERE step_type = 15 AND status = 3 ORDER BY idx DESC LIMIT ?",
                (limit,),
            ).fetchall()
            for idx, payload in reversed(recent):
                # Skip planner steps that immediately invoked a tool (next step is GENERIC, step_type=132).
                next_step = db.execute(
                    "SELECT step_type FROM steps WHERE idx > ? ORDER BY idx ASC LIMIT 1",
                    (idx,),
                ).fetchone()
                if next_step and next_step[0] == 132:
                    continue
                outer = dict(wire_fields(payload or b""))
                planner_raw = outer.get(20)
                if not isinstance(planner_raw, bytes):
                    continue
                planner = dict(wire_fields(planner_raw))
                thought_raw = planner.get(3)
                answer_raw = planner.get(1) or planner.get(8)
                thought = thought_raw.decode("utf-8", "replace") if isinstance(thought_raw, bytes) else ""
                answer = answer_raw.decode("utf-8", "replace") if isinstance(answer_raw, bytes) else ""
                if not answer and not thought:
                    continue
                rows_out.append({
                    "type": "PLANNER_RESPONSE",
                    "step_index": idx,
                    "status": "DONE",
                    "content": answer,
                    "thinking": thought,
                    "tool_calls": [],
                    "_from_db": True,
                })
            # Also synthesize recent completed CHECKPOINT (step_type=23) rows committed to SQLite
            # before agy flushes them to transcript.jsonl (e.g. immediately after /compact).
            recent_cp = db.execute(
                "SELECT idx, metadata, step_payload FROM steps WHERE step_type = 23 AND status IN (3, 5) ORDER BY idx DESC LIMIT 4"
            ).fetchall()
            for idx, blob, payload in reversed(recent_cp):
                outer = dict(wire_fields(payload or b""))
                f30 = outer.get(30)
                summary_raw = b""
                if isinstance(f30, bytes):
                    for k, v in wire_fields(f30):
                        if k == 5 and isinstance(v, bytes):
                            summary_raw = v
                            break
                meta_fields = dict(wire_fields(blob or b""))
                usage_raw = meta_fields.get(9)
                usage = dict(wire_fields(usage_raw)) if isinstance(usage_raw, bytes) else {}
                rows_out.append({
                    "type": "CHECKPOINT",
                    "step_index": idx,
                    "status": "DONE",
                    "content": summary_raw.decode("utf-8", "replace") if summary_raw else "",
                    "input_tokens": usage.get(2) if isinstance(usage.get(2), int) else None,
                    "cache_read_tokens": usage.get(5) if isinstance(usage.get(5), int) else 0,
                    "output_tokens": usage.get(3) if isinstance(usage.get(3), int) else None,
                    "_from_db": True,
                })
            rows_out.sort(key=lambda r: r["step_index"])
    except (sqlite3.Error, ValueError, IndexError):
        return []
    return rows_out


def history(path, known_prefix=None, known_turns=None, known_last=None, known_source=None, *, owner_start=None):
    times, durations, context_limit, current, errors, checkpoints, recent_inputs = step_times(path)
    events = []
    model = ""
    tools = deque()
    background = {}
    background_step = {}
    tool_steps = {}
    notification_tasks = {}
    if owner_start is None:
        owner_start = active_since(path.parents[2].name)
    settings_path = path.parents[4] / "settings.json"
    settings = {}
    if settings_path.is_file():
        try:
            settings = json.loads(settings_path.read_text())
        except (OSError, ValueError):
            pass
    # WAL writes unrelated to displayed steps need no transcript parsing or diff generation.
    logs = (path, path.with_name("transcript_full.jsonl"))
    revisions = [log_revision(p) for p in logs]
    working = summary_working(path)
    running_cmds, live_frame, compacting = _live_db_state(path, working)
    inputs = ["planner-steps-v16", errors, current, working, running_cmds, compacting, checkpoints, revisions, times, durations, context_limit, owner_start, settings.get("model"), settings.get("mode")]
    source = hashlib.sha256(json.dumps(inputs, sort_keys=True).encode()).hexdigest()
    if known_source == source:
        return {"unchanged": True, "source": source, "plannerFrame": live_frame, "compacting": compacting}
    owner_iso = datetime.fromtimestamp(owner_start / 1000, timezone.utc).strftime("%Y-%m-%dT%H:%M:%S")
    final_at = 0
    context_tokens = None
    prev_cp_step = 0
    pending_compact = None
    db_planners = _recent_db_planners(path)

    def _stream_rows():
        seen_logged = set()
        merged = heapq.merge(
            history_rows(path, current),
            errors,
            reversed(recent_inputs),
            db_planners,
            key=lambda r: (r["step_index"], 1 if r.get("_from_db") else 0),
        )
        for item in merged:
            idx = item.get("step_index")
            if item.get("_from_db"):
                if idx in seen_logged:
                    continue
            elif item.get("type") != "STUDIO_API_ERROR" and isinstance(idx, int):
                seen_logged.add(idx)
            yield item

    for row in _stream_rows():
        kind = row.get("type")
        if isinstance(row.get("input_tokens"), int):
            tok_total = row["input_tokens"] + (row.get("cache_read_tokens") or 0)
            if kind != "CHECKPOINT":
                context_tokens = tok_total
                if pending_compact is not None and kind == "PLANNER_RESPONSE" and tok_total > 0:
                    pending_compact["compact"]["post"] = tok_total
                    pending_compact = None
            elif context_tokens is None:
                context_tokens = tok_total
        if row.get("model"):
            model = row["model"]
        text = row.get("content") or ""
        final_at = 0
        if kind == "PLANNER_RESPONSE" and row.get("status") == "DONE" and text and not row.get("tool_calls"):
            final_at = times.get(row.get("step_index")) or 0
        elif kind == "CHECKPOINT" and row.get("status") == "DONE":
            cp_idx = row.get("step_index")
            cp_meta = checkpoints.get(cp_idx) or {}
            final_at = cp_meta.get("end_ms") or times.get(cp_idx) or 0
        if kind == "SYSTEM_MESSAGE" and owner_start:
            if re.search(r'sender=system .*?content=\[Notice\] All your subagents and background tasks have been stopped', text):
                for stale_tool in tools:
                    if "status" not in stale_tool:
                        stale_tool["status"] = "failed"
                tools.clear()
                for item in background.values():
                    if item["status"] == "running":
                        item.update(status="cancelled", endedAt=row.get("created_at"))
            for chunk in re.split(r'(?=\[Message\]\s+timestamp=)', text):
                sender = re.search(r'\bsender=([^\s]+/task-\d+) ', chunk)
                task = background.get(sender[1]) if sender else None
                if task and task["status"] == "running" and ("finished with result:" in chunk or "was canceled with result:" in chunk or task.get("once")):
                    task["status"] = "cancelled" if "was canceled with result:" in chunk else "done"
                    task["endedAt"] = row.get("created_at")
        if kind == "SYSTEM_MESSAGE" and row.get("step_index") == 0:
            assignment = re.search(r"<SYSTEM_MESSAGE>\s*\[Message\] timestamp=\S+ sender=[0-9a-fA-F-]{36} priority=\S+ content=(.*?)\s*</SYSTEM_MESSAGE>\s*$", text, re.S)
            if assignment:
                kind, text = "USER_INPUT", assignment[1]
        if kind == "STUDIO_API_ERROR":
            for stale_tool in tools:
                if "status" not in stale_tool:
                    stale_tool["status"] = "failed"
            tools.clear()
            events.append(dict(role="system_error", text=text))
        elif kind == "CHECKPOINT":
            for stale_tool in tools:
                if "status" not in stale_tool:
                    stale_tool["status"] = "completed"
            tools.clear()
            cp_idx = row.get("step_index")
            cp_meta = checkpoints.get(cp_idx) or {}
            pre_tok = (row["input_tokens"] + (row.get("cache_read_tokens") or 0)) if isinstance(row.get("input_tokens"), int) else 0
            sum_tok = row["output_tokens"] if isinstance(row.get("output_tokens"), int) and row["output_tokens"] > 0 else 0
            steps_count = cp_meta.get("steps")
            if steps_count is None and isinstance(cp_idx, int) and cp_idx > prev_cp_step:
                steps_count = cp_idx - prev_cp_step
            if isinstance(cp_idx, int):
                prev_cp_step = cp_idx
            cp_at = cp_meta.get("end_ms") or cp_meta.get("start_ms") or times.get(cp_idx)
            if cp_at is None and row.get("created_at"):
                try:
                    cp_at = int(datetime.fromisoformat(str(row["created_at"]).replace("Z", "+00:00")).timestamp() * 1000)
                except ValueError:
                    cp_at = 0
            compact_data = {"summary": _clean_compact_summary(text)}
            if pre_tok > 0:
                compact_data["pre"] = pre_tok
            if sum_tok > 0:
                compact_data["summaryTokens"] = sum_tok
            if isinstance(steps_count, int) and steps_count > 0:
                compact_data["steps"] = steps_count
            if isinstance(cp_meta.get("duration_ms"), int) and cp_meta["duration_ms"] >= 0:
                compact_data["duration"] = cp_meta["duration_ms"]
            cp_event = dict(role="compact", step=cp_idx, at=cp_at or 0, compact=compact_data)
            events.append(cp_event)
            pending_compact = cp_event
        elif kind == "USER_INPUT":
            for stale_tool in tools:
                if "status" not in stale_tool:
                    stale_tool["status"] = "completed"
            tools.clear()
            event = dict(role="user_message_chunk", step=row.get("step_index"), text=user_text(text),
                         start_ms=times.get(row.get("step_index")), created_at=row.get("created_at"))
            images = []
            for item in row.get("media") or []:
                if not isinstance(item, dict):
                    continue
                mime, uri = item.get("mime_type"), item.get("uri")
                if not isinstance(mime, str) or not mime.startswith("image/") or not isinstance(uri, str):
                    continue
                if uri.startswith("file://"):
                    url = urlsplit(uri)
                    if url.netloc not in ("", "localhost"):
                        continue
                    uri = unquote(url.path)
                if uri.startswith("/"):
                    images.append(dict(path=uri, media_type=mime))
            if images:
                event["images"] = images
            events.append(event)
        elif kind == "PLANNER_RESPONSE":
            # A subsequent planner response only begins once prior foreground tool calls have finished,
            # been cancelled, or moved to background; close any unclosed tool rows left by missing GENERIC logs.
            for stale_tool in tools:
                if "status" not in stale_tool:
                    stale_tool["status"] = "completed"
            tools.clear()
            thinking = row.get("thinking")
            seconds = durations.get(row.get("step_index"))
            dispatch_ms = times.get(row.get("step_index"))
            if thinking or seconds:
                events.append(dict(role="thinking", step=row.get("step_index"), text=thinking or "", seconds=seconds))
            if text:
                warn_match = not row.get("tool_calls") and re.match(r"^\s*⚠\uFE0F?\s+([\s\S]+?)\s*$", text)
                warn_body = re.sub(r"\r?\n(?=Error ID: )", " · ", warn_match.group(1).strip()) if warn_match else ""
                if warn_body and re.match(
                    r"^(?:[A-Z][A-Z0-9_]{2,}\s*(?:\(code\s+\d+\)|（代码\s*\d+）)\s*[:：]|"
                    r"(?i:API error\b|Agent execution terminated\b|HTTP\s+[45]\d\d\b|request failed:|"
                    r"stream (?:reading error|idle timeout)|transport error\b|rpc error:|"
                    r"context deadline exceeded\b|Error(?:\s+ID)?\s*[:：—]))",
                    warn_body,
                ):
                    events.append(dict(role="system_error", text=warn_body))
                else:
                    events.append(dict(role="agent_message_chunk", step=row.get("step_index"), text=text, end_ms=dispatch_ms))
            spawn_group = None
            for call in row.get("tool_calls", []):
                args = call.get("args") or {}
                action = call.get("name") or "tool"
                fields = {"run_command": "CommandLine", "read_file": "Path", "view_file": "AbsolutePath",
                          "edit_file": "Path", "write_file": "Path", "search_web": "query"}
                label = args.get(fields.get(action)) or args.get("toolSummary") or action
                if isinstance(label, str) and label.startswith('"'):
                    try:
                        label = json.loads(label)
                    except ValueError:
                        pass
                tool = dict(role="tool", id=str(len(events)), step=row.get("step_index"), title=str(label), action=action,
                            created_at=row.get("created_at"), start_ms=dispatch_ms,
                            kind="execute" if action == "run_command" else "tool")
                tool_steps[tool["id"]] = row.get("step_index")
                if action == "run_command":
                    timeout = str(args.get("NotificationTimeoutSeconds", "")).strip('"')
                    if timeout.isascii() and timeout.isdigit() and 0 < int(timeout) <= 2**53 - 1:
                        tool["notificationTimeoutSeconds"] = int(timeout)
                    if (args.get("IsDaemon") is True) or (str(args.get("IsDaemon", "")).strip('"').lower() == "true"):
                        tool["isDaemon"] = True
                if action in ("write_file", "edit_file") and isinstance(args.get("Path"), str):
                    tool["file_path"] = args["Path"]
                    if action == "write_file" and isinstance(args.get("Content"), str):
                        tool["lines"] = args["Content"].splitlines()
                    if action == "edit_file":
                        pairs = []
                        if all(isinstance(args.get(k), str) for k in ("Target", "Replacement")):
                            pairs.append((args["Target"], args["Replacement"]))
                        else:
                            edits_arg = args.get("Edits")
                            if isinstance(edits_arg, str):
                                try:
                                    edits_arg = json.loads(edits_arg)
                                except ValueError:
                                    edits_arg = None
                            if isinstance(edits_arg, list):
                                for item in edits_arg:
                                    if isinstance(item, dict) and all(isinstance(item.get(k), str) for k in ("Target", "Replacement")):
                                        pairs.append((item["Target"], item["Replacement"]))
                        if pairs:
                            diff = []
                            for pi, (target_s, repl_s) in enumerate(pairs):
                                if pi:
                                    diff.append({"t": "…", "l": ""})
                                old, new = target_s.splitlines(), repl_s.splitlines()
                                for tag, a, b, c, d in difflib.SequenceMatcher(None, old, new, autojunk=False).get_opcodes():
                                    if tag in ("replace", "delete"):
                                        diff.extend({"t": "-", "l": line} for line in old[a:b])
                                    if tag in ("replace", "insert"):
                                        diff.extend({"t": "+", "l": line} for line in new[c:d])
                                    if tag == "equal":
                                        diff.extend({"t": " ", "l": line} for line in old[a:b])
                            tool["diff"] = diff
                if action == "update_steps":
                    steps = args.get("steps")
                    if isinstance(steps, str):
                        try:
                            steps = json.loads(steps)
                        except ValueError:
                            pass
                    tool["steps"] = steps
                if action == "ask_question":
                    questions = args.get("questions") or []
                    if isinstance(questions, str):
                        try:
                            questions = json.loads(questions)
                        except ValueError:
                            questions = []
                    tool["questions"] = questions
                    tool["plannerStep"] = row["step_index"]
                if action in ("manage_task", "manage_subagents", "invoke_subagent"):
                    tool["taskArgs"] = args
                if action == "schedule":
                    schedule = {}
                    for key in ("CronExpression", "DurationSeconds", "Prompt", "TimerCondition"):
                        value = args.get(key)
                        if isinstance(value, str) and value.startswith('"'):
                            try:
                                value = json.loads(value)
                            except ValueError:
                                pass
                        if value is not None:
                            schedule[key] = str(value)
                    tool["schedule"] = schedule
                if action == "run_command" and isinstance(args.get("toolSummary"), str):
                    tool["commandSummary"] = args["toolSummary"].strip()
                if action == "invoke_subagent":
                    if spawn_group is None:
                        spawn_group = dict(tool, children=[])
                        events.append(spawn_group)
                    spawn_group["children"].append(tool)
                else:
                    events.append(tool)
                tools.append(tool)
        elif kind == "GENERIC" and tools:
            tool = tools.popleft()
            match = re.search(r'^Tool is running as a background task with task id: (\S+)', text, re.M)
            if match and tool.get("notificationTimeoutSeconds"):
                desc = re.search(r"^Task Description: (.+)$", text, re.M)
                notification_tasks[match[1]] = dict(cmd=desc[1] if desc else tool["title"],
                    createdAt=row.get("created_at"), notificationTimeoutSeconds=tool["notificationTimeoutSeconds"])
            if owner_start and (row.get("created_at") or "") >= owner_iso:
                if match and tool["action"] in ("run_command", "schedule"):
                    schedule = tool.get("schedule") or {}
                    background[match[1]] = dict(id=match[1], kind="cron" if schedule else "shell",
                        desc=schedule.get("Prompt") or tool["title"], cmd=tool["title"],
                        summary=tool.get("commandSummary") or "", status="running",
                        daemon=bool(tool.get("isDaemon")),
                        notificationTimeoutSeconds=tool.get("notificationTimeoutSeconds"),
                        once=bool(schedule and not schedule.get("CronExpression")),
                        createdAt=row.get("created_at"), duration=schedule.get("DurationSeconds"),
                        cron=schedule.get("CronExpression"), condition=schedule.get("TimerCondition"))
                    background_step[match[1]] = tool_steps.get(tool["id"])
                args = tool.get("taskArgs") or {}
                task_line = re.search(r'^Task:\s*(\S+)', text, re.M)
                target = background.get(task_line[1]) if task_line else background.get(str(args.get("TaskId", "")).strip('"'))
                states = {"DONE":"done", "COMPLETED":"done", "FAILED":"error", "CANCELLED":"cancelled", "CANCELED":"cancelled"}
                status = re.search(r'^Status:\s*(DONE|COMPLETED|FAILED|CANCELLED|CANCELED)\b', text, re.M)
                cancelled = re.search(r'^Task "([^"\n]+)" cancel(?:l)?ed\.$', text, re.M)
                if cancelled:
                    target = background.get(cancelled[1])
                if target and (cancelled or status):
                    completed = re.search(r'^Completed At: (\S+)', text, re.M)
                    target["endedAt"] = completed[1] if completed else row.get("created_at")
                    target["status"] = "cancelled" if cancelled else states[status[1]]
                no_bg = bool(re.search(r'^No background tasks are currently running\.', text, re.M))
                bg_list_m = None if no_bg else re.search(r'^You have \d+ background task\(s\) currently running:\s*\n(\[.*?\])\s*$', text, re.M | re.S)
                if no_bg or bg_list_m:
                    active_ids = set()
                    valid_snapshot = no_bg
                    if bg_list_m:
                        try:
                            parsed_list = json.loads(bg_list_m[1])
                            if isinstance(parsed_list, list):
                                active_ids = {entry.get("taskId") for entry in parsed_list if isinstance(entry, dict) and entry.get("taskId")}
                                valid_snapshot = True
                        except ValueError:
                            valid_snapshot = False
                    if valid_snapshot:
                        completed = re.search(r'^Completed At: (\S+)', text, re.M)
                        snap_end = completed[1] if completed else row.get("created_at")
                        snap_step = tool_steps.get(tool["id"])
                        for tid, item in background.items():
                            if item["status"] == "running" and tid not in active_ids and background_step.get(tid) != snap_step:
                                item["endedAt"] = snap_end
                                item["status"] = "done"
            tool.update(status="failed" if row.get("error") else "completed", output=text, error=row.get("error"))
            if tool["action"] == "ask_question" and not row.get("error"):
                pairs = re.findall(r"^A(\d+): ([\s\S]*?)(?=^A\d+: |\Z)", text, re.M)
                qs = tool.get("questions") or []
                answer_map = {}
                for num_s, ans in pairs:
                    ans = ans.strip()
                    if not ans:
                        continue
                    q_idx = int(num_s) - 1
                    q_text = qs[q_idx].get("question") if 0 <= q_idx < len(qs) and isinstance(qs[q_idx], dict) and qs[q_idx].get("question") else f"Q{num_s}"
                    answer_map[q_text] = ans
                if answer_map:
                    tool["answers"] = answer_map
    # A conditional one-shot can end silently when its watched task finishes.
    for timer in background.values():
        if timer.get("once") and timer["status"] == "running":
            watched = background.get(timer.get("condition"))
            if watched and watched["status"] in ("done", "cancelled", "error"):
                timer.update(status="cancelled", endedAt=watched.get("endedAt"))
    for event in events:
        if event.get("action") != "invoke_subagent":
            continue
        children = []
        for call in event["children"]:
            args = call["taskArgs"]
            prompt = args.get("Prompt") or ""
            if isinstance(prompt, str) and prompt.startswith('"'):
                try:
                    decoded = json.loads(prompt)
                    if isinstance(decoded, str):
                        prompt = decoded
                except ValueError:
                    pass
            title = args.get("Role") or args.get("toolSummary") or args.get("TypeName") or "Subagent"
            if isinstance(title, str) and title.startswith('"'):
                try:
                    title = json.loads(title)
                except ValueError:
                    pass
            children.append(dict(title=str(title).strip().split("\n", 1)[0], prompt=prompt, status=call.get("status", "running"), error=call.get("error")))
        event["children"] = children
        event.pop("taskArgs", None)
        states = {child["status"] for child in children}
        event["status"] = "running" if "running" in states else "failed" if "failed" in states else "completed"
    hashes = []
    starts = []
    prev_role = ""
    for index, event in enumerate(events):
        role = event["role"]
        if not hashes or role in ("user_message_chunk", "compact") or prev_role == "compact":
            starts.append(index)
            hashes.append(hashlib.sha256())
        hashes[-1].update(json.dumps(event, ensure_ascii=False).encode())
        prev_role = role
    digests = [h.hexdigest() for h in hashes]
    prefix = hashlib.sha256("".join(digests[:-1]).encode()).hexdigest()
    count = len(digests) - 1 if known_turns is None else known_turns
    reused = 0
    if 0 <= count < len(digests) and known_prefix == hashlib.sha256("".join(digests[:count]).encode()).hexdigest():
        reused = count + int(digests[count] == known_last)
    latest_steps = next((e["steps"] for e in reversed(events)
                         if e.get("action") == "update_steps" and e.get("status") == "completed"
                         and not e.get("error") and isinstance(e.get("steps"), list)), [])
    offset = starts[reused] if reused < len(starts) else len(events)
    return {"source": source if current is not None and revisions == [log_revision(p) for p in logs] else None,
            "foregroundToolWorking": bool(tools and working), "runningCommands": running_cmds, "plannerFrame": live_frame, "compacting": compacting, "contextLimit": context_limit, "contextTokens": context_tokens, "finalAt": final_at, "background": list(background.values()), "notificationTasks": notification_tasks, "steps": latest_steps, "events": events[offset:], "prefix": prefix,
            "reuseTurns": reused, "turnHashes": digests, "model": model, "selectedModel": settings.get("model"),
            "mode": settings.get("mode") or "auto"}


def terminal_sessions(foreground=False, retired_marker=None):
    presence = Path.home() / ".gemini/antigravity-cli/presence"
    if not presence.is_dir():
        return {}
    scan = subprocess.run(["/usr/sbin/lsof", "-nP", "-Fpcn", "+d", str(presence)],
                          capture_output=True, text=True, timeout=8)
    if scan.stderr.strip() or scan.returncode not in (0, 1):
        raise OSError("无法检查本地终端进程")
    owners = {}
    pid = None
    for line in scan.stdout.splitlines():
        if line.startswith("p"):
            pid = line[1:]
        elif line == "cagy":
            owners[pid] = set()
        elif pid in owners and line.startswith("n") and line.endswith(".lock"):
            owners[pid].add(Path(line[1:]).stem)
    retired_parents = set()
    if retired_marker:
        markers = [p for p in [retired_marker, *retired_marker.parent.glob("*/" + retired_marker.name)]
                   if p.is_file() and p != activity_file(retired_marker.name)]
    if retired_marker and markers:
        opened = subprocess.run(["/usr/sbin/lsof", "-t", *map(str, markers)],
                                capture_output=True, text=True, timeout=4)
        retired_parents.update(opened.stdout.split())
    sessions = {}
    for pid, ids in owners.items():
        if retired_parents:
            parent = subprocess.run(["/bin/ps", "-p", pid, "-o", "ppid="],
                                    capture_output=True, text=True).stdout.strip()
            if parent in retired_parents:
                continue
        fields = subprocess.run(["/bin/ps", "-p", pid, "-o", "tty=,pgid=,tpgid="],
                                capture_output=True, text=True).stdout.split()
        if len(fields) != 3 or (foreground and fields[1] != fields[2]):
            continue
        if not ids and re.fullmatch(r"ttys[0-9]+", fields[0]):
            files = subprocess.run(["/usr/sbin/lsof", "-nP", "-p", pid, "-Fn"],
                                   capture_output=True, text=True, timeout=4)
            database_dir = presence.parent / "conversations"
            ids = {Path(line[1:]).stem for line in files.stdout.splitlines()
                   if line.startswith("n") and line.endswith(".db") and Path(line[1:]).parent == database_dir}
            if len(ids) != 1:
                continue
        for sid in ids:
            # A Studio ACP owner and a visible CLI can both hold the session.
            previous = sessions.get(sid)
            if previous and not re.fullmatch(r"ttys[0-9]+", fields[0]):
                continue
            sessions[sid] = (fields[0], pid) if foreground else fields[0]
    return sessions


def activity_file(sid):
    base = Path.home() / "Library/Application Support/Vibing Studio/agy-runs"
    # A reconnected conversation keeps its old worker alive for existing background tools.
    route = base / (sid + ".connection")
    if route.is_file():
        generation = UUID(route.read_text().strip()).hex
        return base / generation / sid
    return base / sid


def connection_for_send(sid):
    marker = activity_file(sid)
    executable = shutil.which("agy")
    if not executable or not marker.exists():
        return marker
    installed = Path(executable).resolve()
    metadata = installed.stat()
    fields = marker.read_text().splitlines()[1:]
    legacy_owner = fields[:1] == ["acp"] and fields != ["acp", agy_acp.OWNER_VERSION]
    if (not legacy_owner and marker.stat().st_mtime_ns >= metadata.st_ctime_ns) or not Path(agy_acp.endpoint(marker)).exists():
        return marker
    if not agy_acp.turn_finished(transcripts().get(sid)):
        return marker

    # Only migrate a Studio-owned ACP child actually mapped to a replaced executable.
    owners = subprocess.run(["/usr/sbin/lsof", "-t", str(marker)], capture_output=True, text=True).stdout.split()
    for owner in owners:
        children = subprocess.run(["/usr/bin/pgrep", "-P", owner, "-x", "agy"],
                                  capture_output=True, text=True).stdout.split()
        for child in children:
            mapped = subprocess.run(["/usr/sbin/lsof", "-a", "-p", child, "-d", "txt", "-Fin"],
                                    capture_output=True, text=True).stdout.splitlines()
            inode = None
            for field in mapped:
                if field.startswith("i"):
                    inode = field[1:]
                if field.startswith("n") and (field[1:] == str(installed) or field[1:].startswith(str(installed) + ".")):
                    if not inode or (not legacy_owner and inode == str(metadata.st_ino)):
                        break
                    base = marker.parent if marker.parent.name == "agy-runs" else marker.parent.parent
                    generation = uuid5(UUID(sid), f"{metadata.st_dev}:{metadata.st_ino}:{agy_acp.OWNER_VERSION}").hex
                    with tempfile.NamedTemporaryFile(mode="w", dir=base, delete=False) as tmp:
                        tmp.write(generation)
                    os.replace(tmp.name, base / (sid + ".connection"))
                    return activity_file(sid)
    return marker


def active_since(sid):
    try:
        with activity_file(sid).open() as marker:
            try:
                fcntl.flock(marker, fcntl.LOCK_SH | fcntl.LOCK_NB)
            except BlockingIOError:
                return int(marker.readline() or 0)
    except (OSError, ValueError):
        pass
    return 0


def _weekly_quota_cli():
    """Prefer the official `agy usage --json` subcommand (agy 1.5.26+) to avoid
    spawning a full interactive PTY just to read quota buckets."""
    try:
        proc = subprocess.run(["agy", "usage", "--json"], capture_output=True, text=True, timeout=15)
        if proc.returncode != 0 or not proc.stdout.strip():
            return None
        payload = json.loads(proc.stdout)
        groups = (((payload.get("command") or {}).get("data") or {}).get("groups") or [])
        all_buckets = []
        primary = None
        for group in groups:
            if not isinstance(group, dict):
                continue
            for item in group.get("buckets") or []:
                if not isinstance(item, dict) or not isinstance(item.get("remaining_fraction"), (int, float)):
                    continue
                bid = str(item.get("id") or item.get("name") or "")
                entry = {"name": bid, "remaining": item["remaining_fraction"], "reset": item.get("reset_time")}
                all_buckets.append(entry)
                if bid == "gemini-weekly" or (primary is None and item.get("window") == "weekly"):
                    primary = entry
        if primary is None:
            return None
        return {
            "remaining": primary["remaining"],
            "reset": primary.get("reset"),
            "email": "",
            "buckets": all_buckets,
        }
    except (OSError, subprocess.SubprocessError, ValueError, TypeError):
        return None


def weekly_quota():
    official = _weekly_quota_cli()
    if official:
        return official
    # Fallback for older agy versions without `agy usage --json`: launch an idle
    # CLI with a session-only status line collecting quota buckets.
    with tempfile.TemporaryDirectory() as folder:
        sample = Path(folder) / "quota"
        collector = "import json,sys,pathlib; d=json.load(sys.stdin); q=d.get('quota',{}); q and pathlib.Path(sys.argv[1]).write_text(json.dumps({'quota': q, 'email': d.get('email') or ''}))"
        cmd = shlex.join([sys.executable, "-c", collector, str(sample)])
        settings = json.dumps({"statusLine": {"enabled": True, "command": cmd}})
        master, slave = pty.openpty()
        try:
            fcntl.ioctl(slave, termios.TIOCSWINSZ, struct.pack("HHHH", 35, 120, 0, 0))
            with subprocess.Popen(["agy", "--settings", settings], stdin=slave, stdout=slave, stderr=slave,
                                  cwd=folder, start_new_session=True) as proc:
                try:
                    os.set_blocking(master, False)
                    for _ in range(100):
                        try:
                            os.read(master, 65536)
                        except BlockingIOError:
                            pass
                        if sample.exists() and sample.stat().st_size:
                            payload = json.loads(sample.read_text())
                            buckets = payload.get("quota") if isinstance(payload, dict) and isinstance(payload.get("quota"), dict) else payload
                            email = payload.get("email", "") if isinstance(payload, dict) else ""
                            q = buckets.get("gemini-weekly", {}) if isinstance(buckets, dict) else {}
                            if isinstance(q.get("remaining_fraction"), (int, float)):
                                return {"remaining": q["remaining_fraction"], "reset": q.get("reset_time"),
                                        "email": email,
                                        "buckets": [{"name": name, "remaining": item["remaining_fraction"], "reset": item.get("reset_time")}
                                                    for name, item in buckets.items() if isinstance(item, dict) and isinstance(item.get("remaining_fraction"), (int, float))]}
                        if proc.poll() is not None:
                            break
                        time.sleep(0.12)
                finally:
                    if proc.poll() is None:
                        proc.terminate()
                        try:
                            proc.wait(2)
                        except subprocess.TimeoutExpired:
                            proc.kill()
        finally:
            os.close(master)
            os.close(slave)
    return {}


def stream_input(message):
    return (json.dumps({"event": "user", "message": {"content": message}}, ensure_ascii=False) + "\n").encode()


def submit_running(sid, message):
    marker = activity_file(sid)
    control = marker.with_suffix(".input-count")
    try:
        with marker.with_suffix(".write-lock").open("a") as serial, control.open("r+") as state:
            fcntl.flock(serial, fcntl.LOCK_EX)
            fcntl.flock(state, fcntl.LOCK_EX)
            count = int(state.read() or 0)
            if count < 1:
                return False
            fd = os.open(marker.with_suffix(".fifo"), os.O_WRONLY | os.O_NONBLOCK)
            with os.fdopen(fd, "wb", buffering=0) as pipe:
                state.seek(0)
                state.truncate()
                state.write(str(count + 1))
                state.flush()
                # Reserve the turn before releasing state. The reader can finish
                # earlier turns while a large prompt is still entering its pipe.
                fcntl.flock(state, fcntl.LOCK_UN)
                os.set_blocking(fd, True)
                data = memoryview(stream_input(message))
                while data:
                    data = data[pipe.write(data):]
        return True
    except OSError as error:
        if isinstance(error, BlockingIOError):
            sys.exit("agy 输入管道正忙，草稿已保留")
        return False


def rewind_messages(sid, target=None):
    path = session_transcript(sid)
    if not path:
        sys.exit("找不到会话记录")
    database = path.parents[4] / "conversations" / (sid + ".db")
    with closing(sqlite3.connect(database.as_uri() + "?mode=ro", uri=True)) as db:
        query = "SELECT idx, metadata, step_payload FROM steps WHERE step_type=14"
        found = []
        for idx, meta, payload in db.execute(query + (" AND idx=?" if target is not None else " ORDER BY idx DESC"),
                                             (target,) if target is not None else ()):
            text = _user_input_text(payload)
            stamp = hashlib.sha256(meta or b"").hexdigest()
            found.append(dict(index=idx, key=stamp, text=text if target is not None else text[:160]))
        return found


def session_owner(sid):
    marker = activity_file(sid)

    def pid():
        owners = subprocess.run(["/usr/sbin/lsof", "-t", str(marker)], capture_output=True, text=True).stdout.split() if marker.exists() else []
        for owner in owners:
            children = subprocess.run(["/usr/bin/pgrep", "-P", owner, "-x", "agy"], capture_output=True, text=True).stdout.split()
            if len(children) == 1:
                return children[0]
        return None

    external = terminal_sessions(foreground=True).get(sid)
    if external and not acp_turn_active(sid):
        return external[1]
    current = pid()
    if current:
        return current
    if external:
        return external[1]
    # Start the normal persistent Studio connection and resume without sending a prompt.
    start_owner(sid, marker, {"open": True})
    current = pid()
    if not current:
        sys.exit("未找到此会话的 AGY 服务")
    return current


def session_service(sid):
    pid = session_owner(sid)
    files = subprocess.check_output(["/usr/sbin/lsof", "-nP", "-p", pid, "-Fn"], text=True)
    logdir = Path.home() / ".gemini/antigravity-cli/log"
    port = None
    for line in files.splitlines():
        path = Path(line[1:])
        if not line.startswith("n") or path.parent != logdir or path.suffix != ".log":
            continue
        with path.open("rb") as stream:
            boot = stream.read(128 * 1024)
        if not re.search(rb"Starting language server process with pid " + pid.encode() + rb"\b", boot):
            continue
        match = re.search(rb"listening on random port at (\d+) for HTTP\b", boot)
        if match:
            port = int(match[1])
            break
    if not port:
        sys.exit("无法定位此会话的 AGY 服务端口")
    return f"http://127.0.0.1:{port}/exa.language_server_pb.LanguageServerService"


def session_rpc(service, method, body):
    url = f"{service}/{method}"
    request = Request(url, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    try:
        with build_opener(ProxyHandler({})).open(request, timeout=30) as response:
            return json.load(response)
    except HTTPError as error:
        raw_body = error.read()
        try:
            msg = json.loads(raw_body).get("message") or str(error)
        except ValueError:
            msg = str(error)
        if re.search(r"csrf|unauthenticated", str(msg), re.I):
            hints = {
                "UpdateConversationAnnotations": "AGY 1.5.26+ 已限制外部重命名接口，请在 AGY 终端内使用 /rename 修改标题",
                "RevertToCascadeStep": "AGY 1.5.26+ 已限制外部回退接口，请在 AGY 终端内使用 /rewind 回退步骤",
                "HandleCascadeUserInteraction": "AGY 1.5.26+ 已限制外部提问回答接口，请在 AGY 终端内直接回复",
                "GetCascadeTrajectory": "AGY 1.5.26+ 已限制外部提问回答接口，请在 AGY 终端内直接回复",
            }
            sys.exit(hints.get(method, "AGY 1.5.26+ 已对本地内部接口启用 CSRF 鉴权，暂无法从外部直接调用"))
        sys.exit(msg)


def answer_terminal_question(sid, planner_step, answers):
    target = terminal_sessions(foreground=True).get(sid)
    tmux = shutil.which("tmux")
    if not target or not re.fullmatch(r"ttys[0-9]+", target[0]):
        return False
    panes = subprocess.run([tmux, "list-panes", "-a", "-F", "#{pane_tty} #{pane_id}"],
                           capture_output=True, text=True).stdout.splitlines() if tmux else []
    pane = next((line.split()[1] for line in panes if line.startswith("/dev/" + target[0] + " ")), None)
    def iterm(operation, data=""):
        script = """
on run argv
if application id "com.googlecode.iterm2" is not running then return ""
tell application id "com.googlecode.iterm2"
repeat with w in windows
repeat with t in tabs of w
repeat with s in sessions of t
if tty of s is item 1 of argv then
if item 2 of argv is "read" then return contents of s
write s text (item 3 of argv) newline no
return "sent"
end if
end repeat
end repeat
end repeat
end tell
return ""
end run"""
        return subprocess.check_output(["/usr/bin/osascript", "-e", script, "/dev/" + target[0],
                                        operation, data], text=True, timeout=5).rstrip()
    if not pane and not iterm("read"):
        return False
    transcript = session_transcript(sid)
    latest = next((r for r in reversed(list(rows(transcript))) if r.get("type") == "PLANNER_RESPONSE"), {})
    if latest.get("step_index") != planner_step:
        raise ValueError("提问已变化")
    def screen():
        if not pane:
            return iterm("read")
        return subprocess.check_output([tmux, "capture-pane", "-p", "-J", "-t", pane], text=True)
    def send(*keys):
        if terminal_sessions(foreground=True).get(sid) != target:
            raise ValueError("原会话已离开终端")
        if pane:
            subprocess.run([tmux, "send-keys", "-t", pane, *keys], check=True)
        else:
            chars = {"Up":"\x1b[A", "Down":"\x1b[B", "Space":" ", "Enter":"\r", "Escape":"\x1b"}
            data = keys[-1] if keys[0] == "-l" else "".join(chars[k] for k in keys)
            if iterm("write", data) != "sent":
                raise ValueError("无法将答案送达原会话")
        time.sleep(0.06)
    for index, answer in enumerate(answers, 1):
        heading = f"Question {index}/{len(answers)}: " + answer["question"]
        def options():
            text = screen()
            if heading not in text or "Navigate" not in text.rsplit(heading,1)[1]:
                raise ValueError("终端已切换问题，请重新查看")
            return re.findall(r"^\s*(>?)\s*(\d+)\. (?:\[([ xX✓])\] )?(.+?)\s*$",
                              text.rsplit(heading,1)[1], re.M)
        def choose(label):
            items = options()
            current = next(int(n) for mark,n,_,_ in items if mark)
            desired = next(int(n) for _,n,_,name in items if name == label)
            if desired != current:
                send(*(["Down" if desired > current else "Up"] * abs(desired-current)))
            if not any(mark and name == label for mark,_,_,name in options()):
                raise ValueError("选项已变化")
        items = options()
        wanted = set(answer["labels"])
        if not wanted.issubset({name for _,_,_,name in items}):
            raise ValueError("选项已变化")
        multi = any(check for _,_,check,_ in items)
        if multi:
            for _,_,check,name in items:
                if check and ((check != " ") != (name in wanted)):
                    choose(name)
                    send("Space")
        elif wanted:
            choose(next(iter(wanted)))
        if answer["text"]:
            choose("Write-in...")
            send("Enter" if not multi else "Space")
            if "Your answer:" not in screen().rsplit(heading,1)[-1]:
                raise ValueError("终端尚未进入文字输入")
            if any(ord(c) < 32 for c in answer["text"]):
                raise ValueError("终端自填答案须为单行")
            send("-l", "--", answer["text"])
        send("Enter" if wanted or answer["text"] else "Escape")
    return True


def answer_question(sid, planner_step, answers):
    if answer_terminal_question(sid, planner_step, answers):
        return {"submitted": True}
    service = session_service(sid)
    trajectory = session_rpc(service, "GetCascadeTrajectory", {"cascadeId": sid})["trajectory"]
    # GetCascadeTrajectory truncates trajectory.steps on long conversations;
    # fetch the tail starting at planner_step + 1 via GetCascadeTrajectorySteps.
    tail_steps = None
    try:
        tail_steps = session_rpc(
            service, "GetCascadeTrajectorySteps", {"cascadeId": sid, "stepOffset": planner_step + 1}
        ).get("steps")
    except SystemExit:
        tail_steps = None
    if tail_steps is None:
        tail_steps = trajectory.get("steps", [])[planner_step + 1:]
    for index, step in enumerate(tail_steps, start=planner_step + 1):
        if "plannerResponse" in step or "userInput" in step:
            break
        questions = step.get("askQuestion", {}).get("questions")
        if not questions or step.get("completedInteractions") or step.get("status", "").endswith("DONE"):
            continue
        if [q["question"] for q in questions] != [a["question"] for a in answers]:
            continue
        responses = []
        for q, a in zip(questions, answers):
            options = {o["text"]: o["id"] for o in q.get("options", [])}
            selected = [options[label] for label in a["labels"]]
            if not q.get("isMultiSelect") and len(selected) > 1:
                raise ValueError("此题只允许单选")
            responses.append(dict(q, selectedOptionIds=selected, writeInResponse=a["text"],
                                  skipped=not selected and not a["text"]))
        session_rpc(service, "HandleCascadeUserInteraction", dict(cascadeId=sid, interaction=dict(
            trajectoryId=trajectory["trajectoryId"], stepIndex=index, askQuestion=dict(responses=responses))))
        return {"submitted": True}
    raise ValueError("问题已结束或已变化，请重新查看。")


def apply_rewind(sid, index, key, conversation_only):
    service = session_service(sid)
    rows = rewind_messages(sid, index)
    if not rows or rows[0]["key"] != key:
        sys.exit("历史消息已变化，请重新选择回退位置")
    session_rpc(service, "RevertToCascadeStep", dict(cascadeId=sid, stepIndex=index - 1, conversationOnly=conversation_only))
    return {"text": rows[0]["text"]}


def send_message(sid, message, model=None, configure=False, slash_command=False, *, peer=False):
    if not message.strip() and not (configure and model):
        sys.exit("消息为空")
    marker_path = connection_for_send(sid)
    if configure and active_since(sid) and marker_path.read_text().splitlines()[1:] != ["acp", agy_acp.OWNER_VERSION]:
        sys.exit("当前回合使用旧版连接，结束后可切换模型")
    request = {"message": message, "model": model, "configure": configure}
    if peer:
        request["peer"] = True
    if slash_command and message.strip() == "/rewind":
        return send_terminal(sid, "/rewind", slash_command=True)
    result = agy_acp.exchange(marker_path, request)
    if result is not None:
        return result
    if active_since(sid):
        # The owner can be between taking the session lock and publishing stdin,
        # or between closing stdin after a result and releasing the session.
        until = time.monotonic() + 3
        while active_since(sid):
            result = agy_acp.exchange(marker_path, request)
            if result is not None:
                return result
            if submit_running(sid, message):
                return {"sent": True}
            fields = marker_path.read_text().splitlines()
            if len(fields) == 2 and fields[1].isdigit():
                cmd = subprocess.run(["/bin/ps", "-p", fields[1], "-o", "command="],
                                     capture_output=True, text=True).stdout
                if f"--conversation {sid} --output-format stream-json --print " in cmd:
                    sys.exit("未发送：当前 agy 进程以单次输入模式启动，无法接收追加消息。草稿已保留。")
            if time.monotonic() >= until:
                sys.exit("agy 的消息输入通道尚未就绪，草稿已保留")
            time.sleep(0.05)
    retired = marker_path.parent.parent / sid if marker_path.parent.name != "agy-runs" else None
    tty = terminal_sessions(retired_marker=retired).get(sid)
    if tty and re.fullmatch(r"ttys[0-9]+", tty):
        if configure:
            sys.exit("请在当前 AGY 终端切换模型")
        return send_terminal(sid, message, slash_command=slash_command)
    if tty:
        sys.exit("此会话由外部后台进程持有，Studio 没有它的输入通道")
    return start_owner(sid, marker_path, request)


def start_owner(sid, marker_path, request):
    path = transcripts().get(sid)
    if not path:
        sys.exit("找不到本机会话文件")
    executable = shutil.which("agy")
    if not executable:
        sys.exit("找不到 agy 命令")
    directories = workspace_dirs(path.parents[4]).get(sid, [])
    cwd = next((directory for directory in directories if Path(directory).is_dir()), None)
    owner = subprocess.Popen([sys.executable, str(Path(__file__).resolve()), "--acp-owner", sid],
                             cwd=cwd, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                             stderr=subprocess.DEVNULL, start_new_session=True)
    until = time.monotonic() + 10
    while time.monotonic() < until:
        result = agy_acp.exchange(marker_path, request)
        if result is not None:
            return result
        if owner.poll() is not None and not active_since(sid):
            break
        time.sleep(0.05)
    sys.exit("无法启动 agy ACP 会话，草稿已保留")


def acp_turn_active(sid):
    started = active_since(sid)
    if not started:
        return False
    try:
        owner, turn = map(int, activity_file(sid).with_suffix(".turn").read_text().split())
        if owner == started:
            return turn > 0
    except (OSError, ValueError):
        pass
    return True


def _active_markers(sid):
    base = Path.home() / "Library/Application Support/Vibing Studio/agy-runs"
    candidates = [activity_file(sid), base / sid]
    if base.is_dir():
        candidates.extend(sorted(base.glob("*/" + sid)))
    seen = set()
    active = []
    for path in candidates:
        key = str(path)
        if key in seen or not path.is_file():
            continue
        seen.add(key)
        try:
            with path.open() as marker:
                try:
                    fcntl.flock(marker, fcntl.LOCK_SH | fcntl.LOCK_NB)
                except BlockingIOError:
                    active.append((path, marker.read().splitlines()))
        except OSError:
            pass
    return active


def _session_agy_owners(sid):
    presence = Path.home() / ".gemini/antigravity-cli/presence"
    owners = {}
    if presence.is_dir():
        scan = subprocess.run(["/usr/sbin/lsof", "-nP", "-Fpcn", "+d", str(presence)],
                              capture_output=True, text=True, timeout=8)
        if scan.returncode in (0, 1) and not scan.stderr.strip():
            pid = None
            for line in scan.stdout.splitlines():
                if line.startswith("p"):
                    pid = line[1:]
                elif line == "cagy":
                    owners[pid] = set()
                elif pid in owners and line.startswith("n") and line.endswith(".lock"):
                    owners[pid].add(Path(line[1:]).stem)
    found = []
    seen_pids = set()
    conv_pat = re.compile(r"(?:^|\s)(?:--conversation|--resume|-r)(?:=|\s+)" + re.escape(sid) + r"(?:\s|$)")
    for pid, lock_ids in owners.items():
        if sid not in lock_ids:
            continue
        info = subprocess.run(["/bin/ps", "-p", pid, "-o", "tty=,pgid=,tpgid=,ucomm=,command="],
                              capture_output=True, text=True).stdout.strip()
        parts = info.split(None, 4)
        if len(parts) < 4 or parts[3] != "agy":
            continue
        tty, pgid, tpgid = parts[0], parts[1], parts[2]
        cmd = parts[4] if len(parts) > 4 else ""
        seen_pids.add(pid)
        found.append((pid, tty, pgid == tpgid, lock_ids, bool(conv_pat.search(cmd))))
    # Also catch background `agy --conversation <sid>` processes before/without a presence lock.
    ps_all = subprocess.run(["/bin/ps", "-axo", "pid=,tty=,pgid=,tpgid=,ucomm=,command="],
                            capture_output=True, text=True, timeout=4).stdout
    for line in ps_all.splitlines():
        parts = line.split(None, 5)
        if len(parts) < 6 or parts[4] != "agy":
            continue
        pid, tty, pgid, tpgid, _, cmd = parts
        if pid in seen_pids or not conv_pat.search(cmd):
            continue
        seen_pids.add(pid)
        found.append((pid, tty, pgid == tpgid, {sid}, True))
    return found


def _signal_agy_pid(pid_str, sig):
    try:
        pid = int(pid_str)
    except (TypeError, ValueError):
        return False
    if pid <= 1 or pid == os.getpid():
        return False
    ucomm = subprocess.run(["/bin/ps", "-p", str(pid), "-o", "ucomm="],
                           capture_output=True, text=True).stdout.strip()
    if ucomm != "agy":
        return False
    try:
        os.kill(pid, sig)
        return True
    except ProcessLookupError:
        return False
    except PermissionError:
        sys.exit("无权限中断该后台 AGY 进程")


def _signal_acp_children(marker, sig):
    owners = subprocess.run(["/usr/sbin/lsof", "-t", str(marker)],
                            capture_output=True, text=True, timeout=4).stdout.split()
    hit = False
    for owner in owners:
        children = subprocess.run(["/usr/bin/pgrep", "-P", owner, "-x", "agy"],
                                  capture_output=True, text=True, timeout=4).stdout.split()
        for child in children:
            if _signal_agy_pid(child, sig):
                hit = True
    return hit


def interrupt(sid, force=False):
    # 1. Active Studio-owned markers (current + any retired generation).
    markers = _active_markers(sid)
    for marker, fields in markers:
        req = {"interrupt": True, "force": True} if force else {"interrupt": True}
        try:
            result = agy_acp.exchange(marker, req, timeout=3.0)
        except SystemExit:
            result = None
        if result and result.get("interrupted") and (not force or result.get("forced")):
            return result
        if len(fields) == 2 and fields[1].isdigit():
            cmd = subprocess.run(["/bin/ps", "-p", fields[1], "-o", "command="],
                                 capture_output=True, text=True).stdout.strip()
            if re.match(r"^.*?/agy --conversation " + re.escape(sid) + r" (?:--input-format stream-json )?--output-format stream-json ", cmd):
                if _signal_agy_pid(fields[1], signal.SIGTERM if force else signal.SIGINT):
                    return {"interrupted": True, "signaled": True, "forced": bool(force)}
        if fields[1:2] == ["acp"]:
            sig = signal.SIGINT if (result and result.get("interrupted")) else (signal.SIGTERM if force else signal.SIGINT)
            if _signal_acp_children(marker, sig):
                return {"interrupted": True, "signaled": True, "forced": bool(force)}

    # 2. Foreground interactive terminal session (tmux / iTerm2 / Terminal.app Esc).
    fg = terminal_sessions(foreground=True).get(sid)
    if fg and re.fullmatch(r"ttys[0-9]+", fg[0]):
        if force:
            if _signal_agy_pid(fg[1], signal.SIGINT):
                return {"interrupted": True, "signaled": True, "forced": True}
        return send_terminal(sid, "", cancel=True)

    # 3. Non-foreground terminal or external background/headless agy process holding this session.
    owners = _session_agy_owners(sid)
    if owners:
        sig = signal.SIGTERM if force else signal.SIGINT
        signaled = False
        shared_only = True
        for pid, tty, is_fg, lock_ids, explicit_sid in owners:
            if explicit_sid or lock_ids == {sid}:
                shared_only = False
                if _signal_agy_pid(pid, sig):
                    signaled = True
        if signaled:
            return {"interrupted": True, "signaled": True, "background": True, "forced": bool(force)}
        if shared_only:
            sys.exit("此会话由外部共享后台进程持有，无法单独中断")

    # 4. No live owner process found anywhere — session is already idle (let UI sync stale state).
    return {"interrupted": False, "idle": True}


def _composer_body(text):
    lines = str(text or "").rstrip().splitlines()[-80:]
    rules = [i for i, line in enumerate(lines) if re.fullmatch(r"\s*─{6,}\s*", line)]
    composer = next(((top, bottom) for top, bottom in reversed(list(zip(rules, rules[1:])))
                     if any(line.lstrip().startswith((">", "❯")) for line in lines[top + 1:bottom])), None)
    if composer is None:
        return ""
    top, bottom = composer
    body = []
    for line in lines[top + 1:bottom]:
        cleaned = re.sub(r"^\s*[>❯]\s?", "", line, count=1) if not body else line.strip()
        if cleaned.strip():
            body.append(cleaned.strip())
    return " ".join(body).strip()


def _composer_stuck(before_screen, after_screen, message):
    after_body = _composer_body(after_screen)
    if not after_body:
        return False
    before_body = _composer_body(before_screen)
    if after_body == before_body:
        return False
    before_pending = len(parse_terminal_screen(str(before_screen or "").rstrip().splitlines()[-80:]).get("pending") or [])
    after_pending = len(parse_terminal_screen(str(after_screen or "").rstrip().splitlines()[-80:]).get("pending") or [])
    if after_pending > before_pending:
        return False
    if "[pasted text #" in after_body.lower():
        return True
    compact_msg = re.sub(r"\s+", " ", str(message or "")).strip()
    compact_body = re.sub(r"\s+", " ", after_body).strip()
    prefix = compact_msg[:min(8, len(compact_msg))]
    return bool(prefix and prefix in compact_body)


def send_terminal(sid, message, cancel=False, slash_command=False):
    target = terminal_sessions(foreground=True).get(sid)
    if not target or not re.fullmatch(r"ttys[0-9]+", target[0]):
        sys.exit("该会话没有在终端前台运行")
    if not cancel and (not message.strip() or any(ord(c) < 32 and c != "\n" for c in message)):
        sys.exit("消息为空或包含终端控制字符")
    tty, pid = target
    tmux = shutil.which("tmux")
    if cancel and tmux:
        panes = subprocess.run([tmux, "list-panes", "-a", "-F", "#{pane_tty} #{pane_id}"],
                               capture_output=True, text=True, timeout=2).stdout.splitlines()
        pane = next((line.split()[1] for line in panes if line.startswith("/dev/" + tty + " ")), None)
        if pane:
            if terminal_sessions(foreground=True).get(sid) != target:
                sys.exit("AGY 已离开目标终端前台")
            subprocess.run([tmux, "send-keys", "-t", pane, "Escape"], check=True, timeout=5)
            return {"sent": True, "interrupted": True}
    script = """on checkOwner(targetPID, targetTTY)
set procInfo to words of (do shell script "/bin/ps -p " & quoted form of targetPID & " -o pgid=,tpgid=,tty=,ucomm=")
if (count of procInfo) is not 4 then error "AGY 已退出"
if item 1 of procInfo is not item 2 of procInfo or item 4 of procInfo is not "agy" or ("/dev/" & item 3 of procInfo) is not targetTTY then error "AGY 已离开目标终端前台"
end checkOwner

on tailText(s)
if (count of characters of s) > 12000 then return text -12000 thru -1 of s
return s
end tailText

on run argv
set targetTTY to item 1 of argv
set targetPID to item 2 of argv
set msg to item 3 of argv
set op to item 4 of argv
if op is "send" then set msg to (ASCII character 27) & "[200~" & msg & (ASCII character 27) & "[201~"
if application id "com.googlecode.iterm2" is running then
tell application id "com.googlecode.iterm2"
repeat with w in windows
repeat with t in tabs of w
repeat with s in sessions of t
if tty of s is targetTTY then
my checkOwner(targetPID, targetTTY)
if op is "interrupt" then
write s text (ASCII character 27) newline no
else if op is "send" then
write s text msg newline no
delay 0.12
write s text (ASCII character 13) newline no
else if op is "enter" then
write s text (ASCII character 13) newline no
else
if op is "command" then
select w
select t
select s
activate
end if
write s text msg newline yes
end if
return "sent"
end if
end repeat
end repeat
end repeat
end tell
end if
if application id "com.apple.Terminal" is running then
set prevApp to ""
if op is "interrupt" then
try
tell application "System Events" to set prevApp to bundle identifier of first application process whose frontmost is true
end try
end if
tell application id "com.apple.Terminal"
repeat with w in windows
repeat with i from 1 to count tabs of w
if tty of tab i of w is targetTTY then
my checkOwner(targetPID, targetTTY)
if op is "interrupt" then
set selected tab of w to tab i of w
set index of w to 1
activate
if tty of selected tab of front window is not targetTTY then error "目标终端标签页未选中"
my checkOwner(targetPID, targetTTY)
tell application "System Events" to tell application process "Terminal"
repeat 20 times
if frontmost then exit repeat
delay 0.05
end repeat
if not frontmost then error "终端未在前台"
key code 53
end tell
if prevApp is not "" and prevApp is not "com.apple.Terminal" then
delay 0.05
try
tell application id prevApp to activate
end try
end if
else if op is "enter" then
do script "" in tab i of w
else if op is "send" then
set beforeScr to ""
try
set beforeScr to my tailText(contents of tab i of w)
end try
do script msg in tab i of w
delay 0.25
set afterScr to ""
try
set afterScr to my tailText(contents of tab i of w)
end try
return "sent" & (character id 30) & beforeScr & (character id 30) & afterScr
else
if op is "command" then
set selected tab of w to tab i of w
set index of w to 1
activate
end if
do script msg in tab i of w
end if
return "sent"
end if
end repeat
end repeat
end tell
end if
error "找不到该 AGY 会话所在的终端标签页"
end run"""
    mode = "interrupt" if cancel else "command" if slash_command and "\n" not in message else "send"
    result = subprocess.run(["/usr/bin/osascript", "-", "/dev/" + tty, pid, message, mode],
                            input=script, capture_output=True, text=True, timeout=15)
    out = result.stdout.rstrip("\r\n")
    parts = out.split("\x1e", 2)
    if result.returncode or parts[0].strip() != "sent":
        error = result.stderr.strip()
        if cancel and ("1002" in error or "辅助访问" in error or "发送按键" in error):
            sys.exit("macOS 未允许发送按键，请在已选中的终端标签页按 Esc 中断。")
        sys.exit(re.sub(r"^.*?execution error: ", "", error) or "终端未确认输入")
    if mode == "send" and len(parts) == 3 and _composer_stuck(parts[1], parts[2], message):
        # Terminal.app writes bracketed paste and trailing newline in one chunk;
        # nudge once with a bare Return when the pasted prompt stayed unsubmitted.
        try:
            subprocess.run(["/usr/bin/osascript", "-", "/dev/" + tty, pid, "", "enter"],
                           input=script, capture_output=True, text=True, timeout=5)
        except (OSError, subprocess.SubprocessError):
            pass
    return {"sent": True}


def watch_planner(sid):
    path = session_transcript(sid)
    if not path:
        return
    database = path.parents[4] / "conversations" / (sid + ".db")
    db_path = str(database)
    wal_path = db_path + "-wal"
    shm_path = db_path + "-shm"
    parent_pid = os.getppid()

    def file_key(target):
        try:
            st = os.stat(target)
            return (st.st_dev, st.st_ino)
        except OSError:
            return None

    def close_quietly(handle):
        if handle is not None:
            try:
                handle.close()
            except (OSError, sqlite3.Error):
                pass

    with closing(select.kqueue()) as queue:
        stdin_ev = select.kevent(0, filter=select.KQ_FILTER_READ, flags=select.KQ_EV_ADD | select.KQ_EV_CLEAR)
        try:
            queue.control([stdin_ev], 0, 0)
        except OSError:
            pass
        db = None
        db_sig = None
        wal = None
        wal_key = None

        def ensure_db():
            nonlocal db, db_sig
            # Reopen when .db, -wal, or -shm changes inode (e.g. after an agy background server restart),
            # otherwise SQLite's mode=ro handle stays pinned to unlinked WAL/SHM descriptors without raising.
            sig = (file_key(db_path), file_key(wal_path), file_key(shm_path))
            if db is not None and sig == db_sig:
                return db
            close_quietly(db)
            db = None
            db_sig = None
            if sig[0] is None:
                return None
            try:
                db = sqlite3.connect(database.as_uri() + "?mode=ro", uri=True, timeout=0.5, isolation_level=None)
                db_sig = sig
            except sqlite3.Error:
                close_quietly(db)
                db = None
                db_sig = None
            return db

        def attach_wal():
            nonlocal wal, wal_key
            cur_key = file_key(wal_path)
            if cur_key is None:
                if wal is not None:
                    close_quietly(wal)
                    wal = None
                    wal_key = None
                return
            if wal is not None and wal_key == cur_key:
                return
            close_quietly(wal)
            wal = None
            wal_key = None
            try:
                wal = open(wal_path, "rb")
                fst = os.fstat(wal.fileno())
                wal_key = (fst.st_dev, fst.st_ino)
                event = select.kevent(wal, filter=select.KQ_FILTER_VNODE,
                                      flags=select.KQ_EV_ADD | select.KQ_EV_CLEAR,
                                      fflags=select.KQ_NOTE_WRITE | select.KQ_NOTE_DELETE | select.KQ_NOTE_RENAME)
                queue.control([event], 0, 0)
            except OSError:
                close_quietly(wal)
                wal = None
                wal_key = None

        previous = None
        previous_cmds = None
        previous_compacting = False  # sentinel distinct from None/dict
        last_seen_idx = None
        try:
            while True:
                if os.getppid() != parent_pid or os.getppid() == 1:
                    return
                attach_wal()
                conn = ensure_db()
                if conn is None:
                    frame = previous if previous is not None else {}
                    cmds = previous_cmds if previous_cmds is not None else []
                    compacting = None if previous_compacting is False else previous_compacting
                else:
                    try:
                        frame, latest_idx = _query_planner_frame(conn, previous, last_seen_idx)
                        cmds = _query_running_commands(conn)
                        compacting = _query_compacting(conn)
                        if latest_idx is not None:
                            last_seen_idx = latest_idx
                    except sqlite3.Error:
                        close_quietly(db)
                        db = None
                        db_sig = None
                        frame = previous if previous is not None else {}
                        cmds = previous_cmds if previous_cmds is not None else []
                        compacting = None if previous_compacting is False else previous_compacting
                    except (ValueError, IndexError):
                        frame = previous if previous is not None else {}
                        cmds = previous_cmds if previous_cmds is not None else []
                        compacting = None if previous_compacting is False else previous_compacting
                frame_changed = frame != previous
                cmds_changed = cmds != previous_cmds
                compact_changed = compacting != previous_compacting
                if frame_changed or cmds_changed or compact_changed:
                    update = {}
                    if frame_changed:
                        if frame:
                            update.update(frame)
                            for field in ("thought", "answer"):
                                old = (previous or {}).get(field, "") if previous and previous.get("step") == frame["step"] else ""
                                if frame[field].startswith(old):
                                    update[field + "Delta"] = update.pop(field)[len(old):]
                        else:
                            update["clearFrame"] = True
                        previous = frame
                    if cmds_changed:
                        update["runningCommands"] = cmds
                        previous_cmds = cmds
                    if compact_changed:
                        update["compacting"] = compacting
                        previous_compacting = compacting
                    try:
                        print(json.dumps(update, ensure_ascii=False), flush=True)
                    except BrokenPipeError:
                        return
                events = queue.control(None, 4, 0.15)
                for change in events:
                    if change.filter == select.KQ_FILTER_READ and (change.flags & select.KQ_EV_EOF):
                        return
                    if change.filter == select.KQ_FILTER_VNODE and (change.fflags & (select.KQ_NOTE_DELETE | select.KQ_NOTE_RENAME)):
                        close_quietly(wal)
                        wal = None
                        wal_key = None
                        close_quietly(db)
                        db = None
                        db_sig = None
        finally:
            close_quietly(wal)
            close_quietly(db)


def screen_status(sid):
    tty = terminal_sessions().get(sid)
    if not tty or not re.fullmatch(r"ttys[0-9]+", tty):
        return {}
    path = session_transcript(sid)
    running_cmds = running_commands(path) if path else []
    try:
        screen = terminal_screen(tty)
    except (OSError, subprocess.TimeoutExpired):
        screen = {}
    if "working" in screen:
        if path and screen.get("tasks"):
            enrich_screen_tasks(path, screen["tasks"])
        screen["runningCommands"] = running_cmds
        return screen
    working = summary_working(path) if path else None
    if working is not None:
        return {"summaryWorking": working, "runningCommands": running_cmds}
    return {"runningCommands": running_cmds} if running_cmds else {}


_background_cache = {}


def owner_has_background(transcript, owner_start):
    if summary_working(transcript) is True:
        return True
    revision = (owner_start, log_revision(transcript), log_revision(transcript.with_name("transcript_full.jsonl")))
    if revision not in _background_cache:
        tasks = history(transcript, owner_start=owner_start)["background"]
        _background_cache.clear()
        _background_cache[revision] = any(task["status"] == "running" and not task.get("daemon") for task in tasks)
    return _background_cache[revision]


def summary_working(path):
    db = path.parents[4] / "conversation_summaries.db"
    try:
        with closing(sqlite3.connect(db.as_uri() + "?mode=ro", uri=True, timeout=0.2)) as conn:
            row = conn.execute("SELECT status, killed FROM conversation_summaries WHERE conversation_id=?",
                               (path.parents[2].name,)).fetchone()
        if row and row[0] in ("CASCADE_RUN_STATUS_RUNNING", "CASCADE_RUN_STATUS_IDLE"):
            return row[0] == "CASCADE_RUN_STATUS_RUNNING" and not row[1]
    except sqlite3.Error:
        pass
    return None


def terminal_screen(tty):
    device = '"/dev/' + tty + '"'
    # AppleScript's "contents of t" dereferences a repeat variable to the
    # tab object itself. Read the screen property on an indexed tab/session.
    for app, body in [
        ("com.googlecode.iterm2",
         "repeat with j from 1 to count sessions of tab i of w\n"
         f"if tty of session j of tab i of w is {device} then return contents of session j of tab i of w\n"
         "end repeat"),
        ("com.apple.Terminal", f"if tty of tab i of w is {device} then return contents of tab i of w"),
    ]:
        script = (f'if application id "{app}" is running then\ntell application id "{app}"'
                  '\nrepeat with w in windows\nrepeat with i from 1 to count tabs of w\n' + body +
                  '\nend repeat\nend repeat\nend tell\nend if')
        capture = subprocess.run(["/usr/bin/osascript", "-e", script], capture_output=True, text=True, timeout=4)
        lines = capture.stdout.rstrip().splitlines()
        if not lines:
            continue
        return parse_terminal_screen(lines)
    tmux = shutil.which("tmux")
    if tmux:
        panes = subprocess.run([tmux, "list-panes", "-a", "-F", "#{pane_tty} #{pane_id}"],
                               capture_output=True, text=True, timeout=2)
        for row in panes.stdout.splitlines():
            if row.startswith("/dev/" + tty + " "):
                capture = subprocess.run([tmux, "capture-pane", "-p", "-J", "-t", row.split()[1]],
                                         capture_output=True, text=True, timeout=2)
                lines = capture.stdout.rstrip().splitlines()
                if lines:
                    return parse_terminal_screen(lines)
    return {}


def parse_terminal_screen(lines):
    footer_re = re.compile(r"(?:auto|plan|accept-edits)\s*·\s*[^·]+\s*·\s*\S+", re.I)
    hint_re = re.compile(r"\?\s+for\s+shortcuts|esc to (?:cancel|interrupt|stop)", re.I)
    # Scan the last few non-empty lines in case a narrow terminal wraps or omits the right-side model footer.
    footer_idx = None
    footer = None
    hint_idx = None
    seen_nonempty = 0
    for idx in range(len(lines) - 1, -1, -1):
        if not lines[idx].strip():
            continue
        seen_nonempty += 1
        m = footer_re.search(lines[idx])
        if m:
            footer_idx = idx
            footer = m
            break
        if hint_idx is None and hint_re.search(lines[idx]):
            hint_idx = idx
        if seen_nonempty >= 6:
            break
    if footer_idx is None:
        footer_idx = hint_idx
    if footer_idx is None:
        return {}
    rules = [i for i, line in enumerate(lines[:footer_idx]) if re.fullmatch(r"\s*[─━―]{6,}\s*", line)]
    # The task tray adds another separator below the composer.
    composer = next(((top, bottom) for top, bottom in reversed(list(zip(rules, rules[1:])))
                     if any(line.lstrip().startswith((">", "❯")) for line in lines[top + 1:bottom])), None)
    if composer is None:
        return {}
    top, bottom = composer
    tasks = []
    status_map = {"run": "running", "com": "done", "fai": "error", "can": "cancelled"}
    for line in lines[bottom + 1:footer_idx]:
        task = re.search(
            r"\[(\d{2}:\d{2}:\d{2})\]\s+(.+?)\s+(running|runnin|runni|runn|completed|complete|complet|comple|compl|comp|failed|faile|fail|cancelled|cancelle|cancell|cancel|canc)\s*$",
            line, re.I,
        )
        if task:
            clock, label, state = task.groups()
            norm = status_map.get(state.lower()[:3], state.lower())
            tasks.append(dict(id=f"{clock}:{label}", kind="cron" if label.lower().startswith("cron (") else "shell", cmd=label,
                              clock=clock, desc=label if label.lower().startswith("cron (") else f"[{clock}] {label}", status=norm))
    before = [line.strip() for line in lines[:top] if line.strip()]
    pending = []
    queue_start = top
    sending = re.compile(r"^[⎿└]\s*(?:Sending to agent|Queued)\b", re.I)
    if before and sending.match(before[-1]):
        # The CLI prints one delivery label for the entire queue. Keep every
        # marker, including consecutive submissions with identical text.
        for i, line in enumerate(lines[:top]):
            trimmed = line.strip()
            item = re.match(r"^[▸▹▶▴]\s+(.+)", trimmed)
            if item:
                if not pending:
                    queue_start = i
                pending.append(item[1])
            elif not trimmed or sending.match(trimmed):
                continue
            elif pending and line[:1].isspace() and not re.match(r"^[⠁-⣿⎿└]", trimmed):
                pending[-1] += "\n" + trimmed
            else:
                pending.clear()
                queue_start = top
    recent = [line.strip() for line in lines[:queue_start] if line.strip()][-8:]
    spinner = next((line for line in reversed(recent) if re.match(r"^[⠁-⣿]", line)), "")
    tail_lines = lines[bottom + 1:]
    busy = any(re.search(r"esc to (?:cancel|interrupt|stop)", line, re.I) for line in tail_lines)
    idle_hint = not busy and any(re.search(r"\?\s+for\s+shortcuts", line, re.I) for line in lines[footer_idx:])
    interrupted = bool(not busy and before and re.match(
        r"^[⎿└]\s*Interrupted\s*[·•]\s*What should Antigravity CLI do instead\?$", before[-1]))
    if interrupted or idle_hint:
        spinner = ""
    if busy or spinner:
        status = re.sub(r"\s+[↓↑]\s*$", "", spinner)
        status = re.sub(r"(?i)\b\d+\s+(?:lines?|turns?)\b", "", status)
        status = re.sub(r"\s*[·•|,]\s*(?=[·•|,)]|$)", "", status)
        status = re.sub(r"\s{2,}", " ", status).strip()
    else:
        status = ""
    return {"tasks": tasks, "working": bool(busy or spinner), "interrupted": interrupted,
            "status": status, "pending": pending, "footer": footer.group().strip() if footer else ""}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rename", type=UUID)
    parser.add_argument("--title")
    parser.add_argument("--rewind", type=UUID)
    parser.add_argument("--step", type=int)
    parser.add_argument("--step-key")
    parser.add_argument("--with-files", action="store_true")
    parser.add_argument("--acp-owner", type=UUID)
    parser.add_argument("--session", type=UUID)
    parser.add_argument("--interrupt", type=UUID)
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--known-prefix")
    parser.add_argument("--known-source")
    parser.add_argument("--known-turns", type=int)
    parser.add_argument("--known-last")
    parser.add_argument("--screen", type=UUID)
    parser.add_argument("--answer-question", type=UUID)
    parser.add_argument("--send", type=UUID)
    parser.add_argument("--send-iterm", type=UUID)
    parser.add_argument("--watch-planner", type=UUID)
    parser.add_argument("--models", action="store_true")
    parser.add_argument("--weekly", action="store_true")
    parser.add_argument("--configure", type=UUID)
    parser.add_argument("--model")
    parser.add_argument("--message")
    parser.add_argument("--slash-command", action="store_true", help="Submit a recognized command in the interactive terminal")
    parser.add_argument("--verification", action="store_true")
    parser.add_argument("--create", action="store_true")
    args = parser.parse_args()
    if args.create:
        return create_session(args.verification)
    if args.rename:
        name = (args.title or "").strip()
        if not name:
            sys.exit("会话名称不能为空")
        sid = str(args.rename)
        session_rpc(session_service(sid), "UpdateConversationAnnotations", dict(cascadeIds=[sid], annotations={"title": name}, mergeAnnotations=True))
        return {"title": name}
    if args.rewind:
        if args.step is None:
            return rewind_messages(str(args.rewind))
        return apply_rewind(str(args.rewind), args.step, args.step_key, not args.with_files)
    if args.acp_owner:
        asyncio.run(agy_acp.serve(activity_file(str(args.acp_owner)), os.getcwd(), transcripts().get(str(args.acp_owner)), owner_has_background))
        return {}
    if args.weekly:
        return weekly_quota()
    if args.watch_planner:
        watch_planner(str(args.watch_planner))
        return {}
    if args.models:
        output = subprocess.check_output(["agy", "models"], text=True, timeout=30)
        return [dict(id=key, name=name) for row in output.splitlines() if "\t" in row
                for key, name in [row.split("\t", 1)]]
    if args.interrupt:
        return interrupt(str(args.interrupt), force=args.force)
    if args.configure:
        return send_message(str(args.configure), "", args.model, configure=True)
    if args.answer_question:
        return answer_question(str(args.answer_question), args.step, json.loads(args.message))
    if args.send:
        return send_message(str(args.send), args.message or "", args.model, slash_command=args.slash_command)
    if args.send_iterm:
        return send_terminal(str(args.send_iterm), args.message or "", slash_command=args.slash_command)
    if args.screen:
        return screen_status(str(args.screen))
    if args.session:
        path = session_transcript(str(args.session))
        if not path:
            sys.exit("找不到本机会话文件")
        return history(path, args.known_prefix, args.known_turns, args.known_last, args.known_source)
    files = transcripts()
    try:
        terminals = terminal_sessions()
    except (OSError, subprocess.TimeoutExpired):
        terminals = None
    sources = {root: workspace_dirs(root) for root in {path.parents[4] for path in files.values()}}
    children = {root: {**workflow_children(root), **subagent_metadata(root)} for root in sources}
    verification = {p.name for p in VERIFICATION_DIR.glob("agy-*")}
    sessions = []
    for sid, path in sorted(files.items(), key=lambda pair: pair[1].stat().st_mtime, reverse=True):
        dirs = sources[path.parents[4]].get(sid, [])
        child = children[path.parents[4]].get(sid)
        if child:
            if child["status"] != "stopped" and child.get("updated") and path.stat().st_mtime > datetime.fromisoformat(child["updated"]).timestamp():
                child["status"] = "done" if agy_acp.turn_finished(path) else "running"
            first = next(rows(path), {})
            child["createdAt"] = first.get("created_at")
            assignment = re.search(r"sender=" + re.escape(child["parent"]) + r" [^\n]*?content=([^\n]+)", first.get("content", ""))
            label = child.get("label") or (assignment[1][:120] if assignment else child["role"] or "Subagent")
        else:
            label = title(path, sid)
        owner_started = started = active_since(sid)
        if started:
            try:
                owner, turn = map(int, activity_file(sid).with_suffix(".turn").read_text().split())
                if owner == started:
                    started = turn
            except (OSError, ValueError):
                pass  # Older owners only publish their connection timestamp.
        queued = 0
        if started and not Path(agy_acp.endpoint(activity_file(sid))).exists():
            try:
                queued = max(0, int(activity_file(sid).with_suffix(".input-count").read_text()) - 1)
            except (OSError, ValueError):
                pass
        sessions.append(dict(verification=("agy-" + sid in verification), workingSince=started, cascadeWorking=summary_working(path) if owner_started or sid in (terminals or {}) else None, queuedInputs=queued, path=str(path), cwd=dirs[0] if dirs else "", workspaces=dirs,
                             tty=terminals.get(sid, "") if terminals is not None else None,
                             sessionId=sid, title=label, subagent=child,
                             updatedAt=datetime.fromtimestamp(path.stat().st_mtime, timezone.utc).isoformat()))
    return {"sessions": sessions}


if __name__ == "__main__":
    try:
        payload = main()
        paged = os.environ.get("VIBING_PACK_HISTORY") == "2" and bool(payload.get("events"))
        result = "" if paged else json.dumps(payload, ensure_ascii=False)
        ticket = os.environ.get("VIBING_HISTORY_TOKEN", "")
        target = "/tmp/vibing-history-" + str(UUID(ticket)) + ".gz" if ticket else None
        if paged or target or (os.environ.get("VIBING_PACK_HISTORY") and len(result) > 128 * 1024):
            with tempfile.NamedTemporaryFile(dir="/tmp" if target else None, prefix="vibing-history-", suffix=".gz", delete=False) as snapshot:
                try:
                    with gzip.GzipFile(fileobj=snapshot, mode="wb", compresslevel=1) as stream:
                        if paged:
                            events = payload.pop("events")
                            stream.write((json.dumps(payload, ensure_ascii=False) + "\n").encode())
                            for event in events:
                                stream.write((json.dumps(event, ensure_ascii=False) + "\n").encode())
                        else:
                            stream.write(result.encode())
                    snapshot.flush()
                    if target:
                        os.replace(snapshot.name, target)
                    result = json.dumps({"historyFile": target or snapshot.name, "bytes": snapshot.tell()})
                except BaseException:
                    os.unlink(snapshot.name)
                    raise
        print(result)
    except OSError as exc:
        sys.exit(str(exc))
