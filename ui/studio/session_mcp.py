"""Studio's local, durable mailbox for session-scoped MCP clients."""
import argparse
import inspect
import json
import os
import sqlite3
import sys
from contextlib import contextmanager
from pathlib import Path
from typing import Optional, get_args

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--session", required=True, help="Stable connector-qualified session ID")
parser.add_argument("--title", help="Display name for session discovery")
parser.add_argument("--directory", type=Path, default=Path.home() / "Library/Application Support/Vibing Studio/mail")
args = parser.parse_args()
if not args.session.strip() or len(args.session) > 256:
    parser.error("Provide a session ID of 1–256 characters")
os.umask(0o077)
args.directory.mkdir(parents=True, exist_ok=True)
db_path = args.directory / "sessions.sqlite3"


@contextmanager
def database():
    db = sqlite3.connect(db_path, timeout=10)
    db.row_factory = sqlite3.Row
    try:
        with db:
            yield db
    finally:
        db.close()


with database() as db:
    db.executescript("""
        CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, title TEXT);
        CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY, sender TEXT NOT NULL, recipient TEXT NOT NULL,
            body TEXT NOT NULL, request_key TEXT, sent_at TEXT DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(sender, request_key)
        );
        CREATE TABLE IF NOT EXISTS read_positions (recipient TEXT PRIMARY KEY, message_id INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS inbox ON messages(recipient, id);
    """)
    db.execute("""INSERT INTO sessions VALUES (?, ?) ON CONFLICT(id) DO UPDATE
                  SET title=COALESCE(excluded.title, sessions.title)""", (args.session, args.title))

INSTRUCTIONS = ("When asked to contact a Vibing Studio conversation, use find_conversations to find its address "
                "and message_conversation to send the message. Use the sender address for replies. "
                "Use list_sessions, send_message and read_messages for pull-based mailboxes.")


def list_sessions() -> dict:
    """List registered Studio mailboxes, including offline recipients."""
    with database() as db:
        return {"self": args.session, "sessions": [dict(row) for row in db.execute("SELECT * FROM sessions ORDER BY id")]}


def send_message(to: str, message: str, request_key: str) -> dict:
    """Queue a message. Reuse the same unique request_key when retrying a send."""
    if not message.strip() or len(message) > 32000 or not 1 <= len(request_key) <= 256:
        raise ValueError("Provide a message of 1–32000 characters and a request_key of 1–256 characters")
    with database() as db:
        if not db.execute("SELECT 1 FROM sessions WHERE id=?", (to,)).fetchone():
            raise ValueError("Unknown recipient. Use list_sessions.")
        db.execute("""INSERT INTO messages(sender,recipient,body,request_key) VALUES (?,?,?,?)
                      ON CONFLICT(sender,request_key) DO NOTHING""", (args.session, to, message, request_key))
        row = db.execute("SELECT * FROM messages WHERE sender=? AND request_key=?", (args.session, request_key)).fetchone()
        if row["recipient"] != to or row["body"] != message:
            raise ValueError("This request_key already identifies a different message")
        return {"id": row["id"], "status": "queued"}


def read_messages(after: Optional[int] = None, limit: int = 20) -> list[dict]:
    """Read your inbox in order. Pass the last returned ID as after to continue."""
    with database() as db:
        if after is None:
            cursor = db.execute("SELECT message_id FROM read_positions WHERE recipient=?", (args.session,)).fetchone()
            after = cursor[0] if cursor else 0
        return [dict(row) for row in db.execute(
            "SELECT id,sender,body,sent_at FROM messages WHERE recipient=? AND id>? ORDER BY id LIMIT ?",
            (args.session, after, max(1, min(50, limit))))]


def acknowledge_messages(through: int) -> dict:
    """Mark your inbox read through this received message ID after processing it."""
    with database() as db:
        if not db.execute("SELECT 1 FROM messages WHERE recipient=? AND id=?", (args.session, through)).fetchone():
            raise ValueError("Message does not belong to this inbox")
        db.execute("""INSERT INTO read_positions VALUES (?, ?) ON CONFLICT(recipient)
                      DO UPDATE SET message_id=max(message_id, excluded.message_id)""", (args.session, through))
        return {"through": db.execute("SELECT message_id FROM read_positions WHERE recipient=?", (args.session,)).fetchone()[0]}


def find_conversations(search: str, connector: Optional[str] = None) -> list[dict]:
    """Find existing Studio conversations by title or address, including peers without a mailbox."""
    from session_directory import list_sessions as catalog
    query = search.casefold()
    return [row for row in catalog(connector)
            if query in row["title"].casefold() or query in row["id"].casefold()]


def message_conversation(to: str, message: str) -> dict:
    """Submit a message to a native Codex or AGY conversation. The recipient may run a turn."""
    from session_delivery import deliver
    from session_directory import resolve_session
    return deliver(args.session, resolve_session(to)["id"], message)


TOOLS = {fn.__name__: fn for fn in (list_sessions, send_message, read_messages, acknowledge_messages,
                                    find_conversations, message_conversation)}
PROTOCOLS = ("2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05")
JSON_TYPES = {str: "string", int: "integer", type(None): "null"}


def parameter_types(param):
    return get_args(param.annotation) or (param.annotation,)


def describe(fn):
    signature = inspect.signature(fn)
    properties, required = {}, []
    for key, param in signature.parameters.items():
        types = [JSON_TYPES[t] for t in parameter_types(param)]
        properties[key] = {"type": types[0]} if len(types) == 1 else {"anyOf": [{"type": t} for t in types]}
        if param.default is inspect.Parameter.empty:
            required.append(key)
        else:
            properties[key]["default"] = param.default
    tool = {"name": fn.__name__, "description": fn.__doc__,
            "inputSchema": {"type": "object", "properties": properties, "required": required}}
    if signature.return_annotation == list[dict]:
        tool["outputSchema"] = {"type": "object", "required": ["result"],
                                "properties": {"result": {"type": "array", "items": {"type": "object"}}}}
    return tool


def call_tool(fn, arguments):
    try:
        bound = inspect.signature(fn).bind(**arguments)
        for key, value in bound.arguments.items():
            if type(value) not in parameter_types(bound.signature.parameters[key]):
                raise ValueError(f"Invalid type for {key}")
        result = fn(*bound.args, **bound.kwargs)
    except Exception as exc:
        return {"isError": True, "content": [{"type": "text", "text": str(exc)}]}
    items = result if isinstance(result, list) else [result]
    reply = {"content": [{"type": "text", "text": json.dumps(item, ensure_ascii=False)} for item in items]}
    if isinstance(result, list):
        reply["structuredContent"] = {"result": result}
    return reply


def stdio():
    # MCP stdio transports one UTF-8 JSON-RPC message per line. The tools are static.
    ready = False
    for line in sys.stdin.buffer:
        request_id = None
        try:
            request = json.loads(line)
            if not isinstance(request, dict) or request.get("jsonrpc") != "2.0" or not isinstance(request.get("method"), str):
                raise ValueError("Invalid request")
            method = request["method"]
            if "id" not in request:
                continue
            request_id = request["id"]
            params = request.get("params", {})
            if not isinstance(params, dict):
                response = {"error": {"code": -32602, "message": "Expected an object for params"}}
            elif method == "initialize":
                version = params.get("protocolVersion")
                ready = True
                response = {"result": {"protocolVersion": version if version in PROTOCOLS else PROTOCOLS[0],
                                       "serverInfo": {"name": "Vibing Studio", "version": "1.0"},
                                       "capabilities": {"tools": {}}, "instructions": INSTRUCTIONS}}
            elif method == "ping":
                response = {"result": {}}
            elif not ready:
                response = {"error": {"code": -32002, "message": "Server has not been initialized"}}
            elif method == "tools/list":
                response = {"result": {"tools": [describe(fn) for fn in TOOLS.values()]}}
            elif method == "tools/call":
                name, arguments = params.get("name"), params.get("arguments", {})
                if isinstance(name, str) and name in TOOLS and isinstance(arguments, dict):
                    response = {"result": call_tool(TOOLS[name], arguments)}
                else:
                    response = {"error": {"code": -32602, "message": "Invalid tool name or arguments"}}
            else:
                response = {"error": {"code": -32601, "message": "Method not found"}}
        except (json.JSONDecodeError, UnicodeDecodeError):
            response = {"error": {"code": -32700, "message": "Parse error"}}
        except ValueError as error:
            response = {"error": {"code": -32600, "message": str(error)}}
        sys.stdout.buffer.write((json.dumps({"jsonrpc": "2.0", "id": request_id, **response}) + "\n").encode())
        sys.stdout.buffer.flush()


if __name__ == "__main__":
    stdio()
