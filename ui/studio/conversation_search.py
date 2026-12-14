"""Stream matches from the conversation files exposed by the active connectors."""
import hashlib
import heapq
import io
import json
import os
import sqlite3
import re
import subprocess
import sys
from contextlib import contextmanager
from pathlib import Path


@contextmanager
def open_log(path):
    if path.suffix != ".zst":
        with path.open("rb") as source:
            yield source
        return
    try:
        from compression import zstd
    except ImportError:
        try:
            import zstandard as zstd
        except ImportError:
            zstd = None
    if zstd is not None:
        with zstd.open(path, "rb") as source, io.BufferedReader(source) as lines:
            yield lines
    else:
        with subprocess.Popen(["zstd", "-qdc", "--", str(path)], stdout=subprocess.PIPE) as proc:
            with proc.stdout:
                yield proc.stdout
            if proc.wait():
                raise ValueError("Could not decompress conversation")


def text_blocks(content):
    if isinstance(content, str):
        return content
    return "\n".join(b["text"] for b in content or [] if isinstance(b, dict)
                     and b.get("type") in ("text", "input_text", "output_text") and isinstance(b.get("text"), str))


def messages(kind, path, offset=0, limit=None):
    if kind == "agy" and sys.platform != "win32":
        from agy_sessions import history_rows, step_times, user_text
        _, _, _, current, errors, *_ = step_times(path)
        for row in heapq.merge(history_rows(path, current), errors, key=lambda r: r.get("step_index", 0)):
            text = row.get("content") or ""
            typ = row.get("type")
            if typ == "USER_INPUT":
                yield "user", user_text(text), {}
            elif typ == "PLANNER_RESPONSE":
                yield "assistant", text, {}
            elif typ == "STUDIO_API_ERROR":
                yield "error", text, {}
        return
    with open_log(path) as stream:
        if offset:
            stream.seek(offset)
        while limit is None or offset < limit:
            line = stream.readline() if limit is None else stream.readline(limit - offset)
            if not line:
                break
            start = offset
            offset += len(line)
            if kind == "cx" and (b'"response_item"' not in line or b'"message"' not in line):
                continue
            try:
                row = json.loads(line)
            except (UnicodeError, ValueError):
                continue
            if not isinstance(row, dict):
                continue
            typ = row.get("type")
            meta = {}
            if kind == "cx":
                msg = row.get("payload", {})
                if typ != "response_item" or msg.get("type") != "message":
                    continue
            elif kind == "cc":
                if typ not in ("user", "assistant") or row.get("isMeta"):
                    continue
                msg = row.get("message", {})
                meta = {"uuid": row.get("uuid", ""), "offset": start}
            elif kind == "agy":
                if typ in ("USER_INPUT", "PLANNER_RESPONSE"):
                    text = row.get("content", "")
                    m = re.search(r"<USER_REQUEST>\s*(.*?)\s*</USER_REQUEST>", text, re.S)
                    yield ("user" if typ == "USER_INPUT" else "assistant"), (m[1] if m else text), meta
                continue
            elif kind == "dsh":
                if typ not in ("user/message", "assistant/message"):
                    continue
                data = row.get("data", {})
                msg = data.get("message", data)
                yield typ.split("/")[0], text_blocks(msg.get("content")), meta
                continue
            elif typ == "message":
                msg = row.get("message", {})
            else:
                continue
            if msg.get("role") in ("user", "assistant"):
                yield msg["role"], text_blocks(msg.get("content")), meta


def open_index():
    if sys.platform == "darwin":
        root = Path.home() / "Library/Caches"
    elif sys.platform == "win32":
        root = Path(os.environ.get("LOCALAPPDATA") or Path.home() / "AppData/Local")
    else:
        root = Path(os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache")
    folder = root / "Vibing Studio" / "conversation-search"
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    db = sqlite3.connect(folder / "messages-v1.sqlite", timeout=20)
    db.execute("PRAGMA journal_mode=WAL")
    db.execute("PRAGMA foreign_keys=ON")
    db.executescript("""
        CREATE TABLE IF NOT EXISTS sources(id INTEGER PRIMARY KEY, kind, path, revision, boundary,
                                          UNIQUE(kind,path));
        CREATE TABLE IF NOT EXISTS docs(id INTEGER PRIMARY KEY, source INTEGER REFERENCES sources ON DELETE CASCADE,
                                       role, body, anchor);
        CREATE INDEX IF NOT EXISTS by_source ON docs(source);
        CREATE TABLE IF NOT EXISTS recent_queries(key TEXT PRIMARY KEY, used INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS query_results(
            query TEXT REFERENCES recent_queries(key) ON DELETE CASCADE,
            source INTEGER REFERENCES sources(id) ON DELETE CASCADE,
            revision TEXT NOT NULL, total INTEGER NOT NULL, hits TEXT NOT NULL,
            PRIMARY KEY(query,source)
        );
    """)
    try:
        db.execute("CREATE VIRTUAL TABLE IF NOT EXISTS grams USING fts5(body,content='',tokenize='trigram')")
    except sqlite3.OperationalError as e:
        if "no such" not in str(e):
            raise
        return db, False
    return db, True


def fold(text):
    return text.replace("İ", "i").replace("ı", "i").casefold()


def revision(path):
    st = path.stat()
    return [st.st_dev, st.st_ino, st.st_size, st.st_mtime_ns]


def boundary(path, size):
    if not size:
        return ""
    with path.open("rb") as f:
        head = f.read(min(256, size))
        f.seek(max(0, size - 256))
        tail = f.read(min(256, size))
    return hashlib.blake2s(head + tail).hexdigest() if tail.endswith(b"\n") else ""


def clear_docs(db, fts, fid):
    if fts:
        for key, body in db.execute("SELECT id,body FROM docs WHERE source=?", (fid,)):
            db.execute("INSERT INTO grams(grams,rowid,body) VALUES('delete',?,?)", (key, fold(body)))
    db.execute("DELETE FROM docs WHERE source=?", (fid,))


def source_revision(kind, path):
    rev = [revision(path)]
    merged = kind == "agy" and sys.platform != "win32"
    if merged:
        full = path.with_name("transcript_full.jsonl")
        rev.append(revision(full) if full.is_file() else None)
        db_file = path.parents[4] / "conversations" / (path.parents[2].name + ".db")
        wal_file = db_file.with_name(db_file.name + "-wal")
        rev.append(revision(db_file) if db_file.is_file() else None)
        rev.append(revision(wal_file) if wal_file.is_file() else None)
        rev.append("err-v2")
    return rev


def indexed_messages(db, fts, kind, path, candidates, rev):
    merged = kind == "agy" and sys.platform != "win32"
    stamp = json.dumps(rev)
    def lookup():
        return db.execute("SELECT id,revision,boundary FROM sources WHERE kind=? AND path=?", (kind,str(path))).fetchone()
    row = lookup()
    if row and row[1] == stamp:
        fid = row[0]
        if candidates is not None and candidates[0].get(fid) == stamp:
            ids = candidates[1].get(fid, [])
            for i in range(0, len(ids), 400):
                chunk = ids[i:i+400]
                sql = "SELECT role,body,anchor FROM docs WHERE source=? AND id IN (" + ",".join("?"*len(chunk)) + ") ORDER BY id"
                for role,body,anchor in db.execute(sql, (fid,*chunk)):
                    yield role,body,json.loads(anchor)
            return
    else:
        with db:
            db.execute("BEGIN IMMEDIATE")
            row = lookup()
            if not row or row[1] != stamp:
                if not row:
                    db.execute("INSERT INTO sources(kind,path) VALUES(?,?)", (kind,str(path)))
                    row = lookup()
                fid, previous, mark = row
                seekable = not merged and path.suffix != ".zst"
                old = json.loads(previous)[0] if previous else None
                append = seekable and old and mark and old[:2] == rev[0][:2] and old[2] < rev[0][2] and boundary(path,old[2]) == mark
                if not append:
                    clear_docs(db, fts, fid)
                limit = rev[0][2] if seekable else None
                for role,body,anchor in messages(kind,path,old[2] if append else 0,limit):
                    if not body:
                        continue
                    key = db.execute("INSERT INTO docs(source,role,body,anchor) VALUES(?,?,?,?)",
                                     (fid,role,body,json.dumps(anchor))).lastrowid
                    if fts:
                        db.execute("INSERT INTO grams(rowid,body) VALUES(?,?)", (key,fold(body)))
                mark = boundary(path, limit) if seekable else ""
                db.execute("UPDATE sources SET revision=?,boundary=? WHERE id=?", (stamp,mark,fid))
            fid = row[0]
    for role,body,anchor in db.execute("SELECT role,body,anchor FROM docs WHERE source=? ORDER BY id",(fid,)):
        yield role,body,json.loads(anchor)


def candidate_rows(db, fts, options):
    with db:
        for fid, path in db.execute("SELECT id,path FROM sources").fetchall():
            try:
                Path(path).stat()
            except FileNotFoundError:
                clear_docs(db, fts, fid)
                db.execute("DELETE FROM sources WHERE id=?", (fid,))
            except OSError:
                pass
    q = fold(options["q"])
    if not fts or options.get("re") or len(q) < 3 or "\x00" in q:
        return None
    db.execute("BEGIN")
    try:
        versions = dict(db.execute("SELECT id,revision FROM sources"))
        matches = {}
        phrase = '"' + q.replace('"', '""') + '"'
        for fid, key in db.execute("SELECT docs.source,docs.id FROM grams JOIN docs ON docs.id=grams.rowid WHERE grams MATCH ? ORDER BY docs.id", (phrase,)):
            matches.setdefault(fid, []).append(key)
        return versions, matches
    finally:
        db.commit()


def read_failure(error):
    if isinstance(error, FileNotFoundError):
        return "decoder" if error.filename == "zstd" else "missing"
    if isinstance(error, PermissionError):
        return "permission"
    if isinstance(error, ImportError):
        return "component"
    if isinstance(error, ValueError):
        return "format"
    return "io"


def find(spec):
    options = spec["options"]
    pattern = options["q"] if options.get("re") else re.escape(options["q"])
    if options.get("word"):
        pattern = r"(?<!\w)(?:" + pattern + r")(?!\w)"
    rx = re.compile(pattern, 0 if options.get("cs") else re.I)
    sessions = spec["sessions"]
    if spec.get("claude"):
        known = {str(Path(p)) for s in sessions for p in s["paths"]}
        root = Path.home() / ".claude/projects"
        for path in root.glob("*/*.jsonl"):
            if not path.name.startswith("agent-") and str(path) not in known:
                sessions.append(dict(kind="cc", id=path.stem, title=path.stem, paths=[str(path)]))
    def matches(rows):
        count, hits = 0, []
        for role, text, anchor in rows:
            for m in rx.finditer(text):
                if not m[0]:
                    continue
                count += 1
                if len(hits) < 40:
                    left, right = max(0, m.start()-40), min(len(text), m.end()+60)
                    snippet = ("…" if left else "") + re.sub(r"\s+", " ", text[left:right]) + ("…" if right < len(text) else "")
                    hits.append(dict(role=role, text=snippet, match=m[0], **anchor))
        return count, hits

    query = json.dumps([options["q"], bool(options.get("re")), bool(options.get("cs")), bool(options.get("word"))])
    try:
        db, fts = open_index()
        repeat = db.execute("SELECT 1 FROM query_results WHERE query=? LIMIT 1", (query,)).fetchone()
        with db:
            db.execute("INSERT INTO recent_queries(key,used) VALUES (?,1 + "
                       "(SELECT COALESCE(MAX(used),0) FROM recent_queries)) "
                       "ON CONFLICT(key) DO UPDATE SET used=excluded.used", (query,))
            db.execute("DELETE FROM recent_queries WHERE key IN "
                       "(SELECT key FROM recent_queries ORDER BY used DESC LIMIT -1 OFFSET 16)")
    except (OSError, sqlite3.Error):
        db = None
    candidates = None
    prepared = False
    pending = []

    def flush():
        if pending:
            try:
                with db:
                    db.executemany("INSERT OR REPLACE INTO query_results(query,source,revision,total,hits) "
                                   "SELECT ?,id,revision,?,? FROM sources WHERE kind=? AND path=? AND revision=? "
                                   "AND EXISTS (SELECT 1 FROM recent_queries WHERE key=?)", pending)
            except sqlite3.Error:
                pass  # Search results have already been delivered.
            pending.clear()

    for s in sessions:
        kind = s["kind"]
        count, hits = matches([("title", s["title"], {})])
        for name in s["paths"]:
            path = Path(name)
            if not path.is_file() and Path(name + ".zst").is_file():
                path = Path(name + ".zst")
            try:
                try:
                    if db is None:
                        total, snippets = matches(messages(kind, path))
                    else:
                        rev = source_revision(kind, path)
                        stamp = json.dumps(rev)
                        saved = db.execute("SELECT r.total,r.hits FROM query_results r JOIN sources s ON r.source=s.id "
                                           "WHERE s.kind=? AND s.path=? AND r.query=? AND r.revision=?",
                                           (kind, str(path), query, stamp)).fetchone()
                        if saved:
                            total, snippets = saved[0], json.loads(saved[1])
                        else:
                            if not prepared and not repeat:
                                candidates = candidate_rows(db, fts, options)
                                prepared = True
                            total, snippets = matches(indexed_messages(db, fts, kind, path, candidates, rev))
                            pending.append((query, total, json.dumps(snippets), kind, str(path), stamp, query))
                            if len(pending) >= 32:
                                flush()
                except sqlite3.Error:
                    total, snippets = matches(messages(kind, path))
                count += total
                hits.extend(snippets[:40-len(hits)])
            except (OSError, ValueError, ImportError) as error:
                print(json.dumps({"unreadable": read_failure(error), "kind": kind, "id": s["id"]}), flush=True)
        if count:
            print(json.dumps(dict(kind=s["kind"], id=s["id"], title=s["title"], path=next(iter(s["paths"]), ""), count=count, hits=hits)), flush=True)

    flush()
    if db is not None:
        db.close()


if __name__ == "__main__":
    find(json.loads(sys.stdin.buffer.readline()))
