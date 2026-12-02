#!/usr/bin/env python3
"""Discover and message local Vibing Studio conversations."""
import argparse
import fcntl
import hashlib
import json
import os
import sqlite3
import subprocess
import sys
import tempfile
from pathlib import Path

# Studio can run this installer directly from a signed application bundle.
sys.dont_write_bytecode = True
from session_delivery import deliver
from session_directory import list_sessions, resolve_session


SKILL = "vibing-studio-sessions"
SKILL_DIR = Path("skills") / SKILL
RUNTIME = ("studio_session.py", "session_directory.py", "session_delivery.py",
           "agy_sessions.py", "agy_acp.py", "session_mcp.py", str(SKILL_DIR / "SKILL.md"))


def managed_link(link, target, source, relative):
    link.parent.mkdir(parents=True, exist_ok=True)
    try:
        link.symlink_to(target)
        return
    except FileExistsError:
        if not link.is_symlink():
            raise ValueError(f"Already in use: {link}")
    old = (link.parent / os.readlink(link)).absolute()
    if old == target:
        return
    # Older releases linked straight into a bundle, checkout or local UI update.
    previous_roots = ("Vibing Studio.app/Contents/Resources/web/studio", "Vibing Studio/ui/studio",
                      "vibing-studio/ui/studio", ".mount_Vibing*/resources/ui/studio")
    if old != source / relative and not any(old.match(f"{base}/{relative}") for base in previous_roots):
        raise ValueError(f"Already in use: {link}")
    with tempfile.TemporaryDirectory(dir=link.parent) as tmp:
        replacement = Path(tmp) / "link"
        replacement.symlink_to(target)
        replacement.replace(link)


def install():
    source = Path(__file__).resolve().parent
    root = Path.home() / ".local/share/vibing-studio/session-tools"
    codex_home = Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex").expanduser()
    command = Path.home() / ".local/bin/studio-session"
    contents = {name: (source / name).read_bytes() for name in RUNTIME}
    digest = hashlib.sha256()
    for name, data in contents.items():
        digest.update(name.encode() + b"\0" + hashlib.sha256(data).digest())
    release = root / digest.hexdigest()
    root.mkdir(parents=True, exist_ok=True)
    with (root / "install.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if not release.exists():
            with tempfile.TemporaryDirectory(dir=root) as tmp:
                stage = Path(tmp) / "release"
                for name, data in contents.items():
                    dest = stage / name
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    dest.write_bytes(data)
                (stage / "studio_session.py").chmod(0o755)
                stage.rename(release)
        current = root / "current"
        if not current.is_symlink() or current.resolve() != release:
            with tempfile.TemporaryDirectory(dir=root) as tmp:
                next_version = Path(tmp) / "current"
                next_version.symlink_to(release.name)
                next_version.replace(current)
        managed_link(command, current / "studio_session.py", source, "studio_session.py")
        for directory in (codex_home / "skills", Path.home() / ".agents/skills"):
            managed_link(directory / SKILL, current / SKILL_DIR, source, SKILL_DIR)
    return {"command": str(command), "skill": SKILL}


def main():
    parser = argparse.ArgumentParser(prog="studio-session", description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    listing = commands.add_parser("list", help="Find conversations by title or address")
    listing.add_argument("search", nargs="?", default="")
    listing.add_argument("--connector", choices=["codex", "agy"])
    sending = commands.add_parser("send", help="Send to a conversation by its address or exact title")
    sending.add_argument("to")
    sending.add_argument("message", nargs="?", help="Read from stdin when omitted")
    commands.add_parser("install", help="Install the local command and its Codex skill")
    args = parser.parse_args()
    if args.command == "install":
        return install()
    if args.command == "list":
        query = args.search.casefold()
        return [r for r in list_sessions(args.connector)
                if query in r["title"].casefold() or query in r["id"].casefold()]
    thread = os.environ.get("CODEX_THREAD_ID")
    if not thread:
        parser.error("Run send from a Codex session, or use the session-scoped MCP tool.")
    if args.message is None and sys.stdin.isatty():
        parser.error("Provide message text or pipe it through stdin")
    message = args.message if args.message is not None else sys.stdin.read(32001)
    return deliver("codex:" + thread, resolve_session(args.to)["id"], message)


if __name__ == "__main__":
    try:
        print(json.dumps(main(), ensure_ascii=False))
    except (ValueError, RuntimeError, OSError, sqlite3.Error, subprocess.SubprocessError) as error:
        sys.exit(str(error))
