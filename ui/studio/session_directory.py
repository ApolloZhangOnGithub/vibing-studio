"""Discover addressable local conversations from Studio's connector catalogs."""
import json
import os
import sqlite3
import subprocess
import sys
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

CONNECTORS = ("codex", "agy")
VERIFICATION_DIR = Path.home() / "Library/Application Support/Vibing Studio/verification-sessions"


def codex_sessions():
    home = Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex").expanduser()
    index = home / "state_5.sqlite"
    if not index.is_file():
        return []
    # This is the same local thread index used by Studio when the daemon is offline.
    with closing(sqlite3.connect(index.resolve().as_uri() + "?mode=ro", uri=True)) as db:
        columns = {row[1] for row in db.execute("PRAGMA table_info(threads)")}
        if not columns:
            return []
        name = "name" if "name" in columns else "title"
        preview = next(col for col in ("preview", "first_user_message", "title") if col in columns)
        conditions = ["archived = 0", "source IN ('cli', 'vscode', 'exec', 'appServer')", f"{preview} <> ''"]
        if "attached_thread_parent_id" in columns:
            conditions.append("attached_thread_parent_id IS NULL")
        params = ()
        if "creator_account_id" in columns:
            accounts = [row[0] for row in db.execute(
                "SELECT DISTINCT creator_account_id FROM threads WHERE creator_account_id IS NOT NULL")]
            try:
                active_account = (json.loads((home / "auth.json").read_text()).get("tokens") or {}).get("account_id")
            except (FileNotFoundError, ValueError):
                active_account = None
            if len(accounts) > 1 and not active_account:
                raise ValueError("Cannot identify the current account for this Codex session directory")
            conditions.append("(creator_account_id = ? OR (creator_account_id IS NULL AND ?))")
            params = (active_account or (accounts[0] if len(accounts) == 1 else None),
                      len(accounts) <= 1 and (not accounts or not active_account or active_account in accounts))
        rows = db.execute(f"SELECT id, {name}, substr({preview}, 1, 600), updated_at, cwd "
                          f"FROM threads WHERE {' AND '.join(conditions)}", params)
        return [
            {"id": "codex:" + sid, "connector": "codex",
             "title": (name or preview or "Untitled task").strip().split("\n", 1)[0],
             "updated_at": datetime.fromtimestamp(updated, timezone.utc).isoformat(), "cwd": cwd}
            for sid, name, preview, updated, cwd in rows
            if not (VERIFICATION_DIR / ("cx-" + sid)).exists()
        ]


def agy_sessions():
    # Use the connector's catalog so renamed sessions, both AGY roots and
    # workflow subagents are identified exactly as they are in the sidebar.
    env = os.environ.copy()
    for key in ("VIBING_PACK_HISTORY", "VIBING_HISTORY_TOKEN"):
        env.pop(key, None)
    result = subprocess.run(
        [sys.executable, "-B", str(Path(__file__).with_name("agy_sessions.py"))],
        capture_output=True, text=True, env=env, timeout=30, check=True)
    return [{"id": "agy:" + row["sessionId"], "connector": "agy", "title": row["title"],
             "updated_at": row["updatedAt"], "cwd": row["cwd"]}
            for row in json.loads(result.stdout)["sessions"] if not row["subagent"] and not row["verification"]]


def list_sessions(connector=None):
    """Return visible conversation addresses, most recently updated first."""
    if connector not in (*CONNECTORS, None):
        raise ValueError(f"Unknown connector: {connector}")
    rows = []
    if connector != "agy":
        rows.extend(codex_sessions())
    if connector != "codex":
        rows.extend(agy_sessions())
    return sorted(rows, key=lambda row: (row["updated_at"], row["id"]), reverse=True)


def resolve_session(selector):
    """Resolve an address or an unambiguous exact title; never guess a recipient."""
    selector = selector.strip()
    if not selector:
        raise ValueError("A session address or title is required")
    prefix, sep, _ = selector.partition(":")
    is_address = sep and prefix in CONNECTORS
    key = "id" if is_address else "title"
    matches = [r for r in list_sessions(prefix if is_address else None) if r[key] == selector]
    if not matches:
        raise ValueError(f"Unknown session: {selector}")
    if len(matches) > 1:
        addresses = ", ".join(r["id"] for r in matches)
        raise ValueError(f"Multiple sessions named {selector}. Use one of: {addresses}")
    return matches[0]
