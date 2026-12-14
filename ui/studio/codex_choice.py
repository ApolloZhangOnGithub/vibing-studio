"""Mirror an active Codex model picker in a matched local iTerm2 session."""
import hashlib
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

# Guard writes in iTerm itself as well as in the caller. No shell text or
# conversation content is ever passed as input to the terminal.
SCRIPT = '''
on run argv
if application id "com.googlecode.iterm2" is not running then return ""
tell application id "com.googlecode.iterm2"
repeat with w in windows
repeat with t in tabs of w
repeat with s in sessions of t
if tty of s is item 1 of argv then
set snapshot to contents of s
if (item 2 of argv) is "read" then return snapshot
if snapshot is not (my expectedScreen()) then return ""
if (item 2 of argv) is "select" then
write s text (ASCII character 13) newline no
else if (item 2 of argv) is "down" then
write s text ((ASCII character 27) & "[B") newline no
else if (item 2 of argv) is "up" then
write s text ((ASCII character 27) & "[A") newline no
end if
return "sent"
end if
end repeat
end repeat
end repeat
end tell
return ""
end run
on expectedScreen()
return read POSIX file "/dev/stdin" as «class utf8»
end expectedScreen
'''


def clients():
    output = subprocess.check_output(["/bin/ps", "-axo", "uid=,pid=,pgid=,tpgid=,tty=,comm="], text=True)
    for line in output.splitlines():
        fields = line.split(None, 5)
        if len(fields) != 6:
            continue
        uid, pid, group, fg, tty, exe = fields
        if (int(uid) == os.getuid() and group == fg and re.fullmatch(r"ttys\d+", tty)
                and exe.endswith("/bin/codex")):
            yield pid, "/dev/" + tty


def terminal(tty, op="read", screen=""):
    return subprocess.check_output(["/usr/bin/osascript", "-e", SCRIPT, tty, op], input=screen.encode(),
                                   timeout=3).decode().removesuffix("\n")


def picker(screen):
    before, title, body = screen.rpartition("Approaching rate limits")
    if not title or not re.search(r"enter\s+select\s*·\s*esc\s+back\s*$", body):
        return None
    match = re.match(r"\s*Switch to ([\w.-]+) for lower credit usage\?", body)
    if not match:
        return None
    model = match[1]
    choices = re.findall(r"(?m)^\s*([›❯>]?)\s*([123])\.\s+(Switch to [\w.-]+|Keep current model(?: \(never show again\))?)", body)
    if [(n, label) for _, n, label in choices] != [
            ("1", "Switch to " + model), ("2", "Keep current model"),
            ("3", "Keep current model (never show again)")]:
        return None
    active = [int(n) for mark, n, _ in choices if mark]
    if len(active) == 1:
        return model, active[0], before


def linked(pid, sid, before, path):
    args = subprocess.check_output(["/bin/ps", "-p", pid, "-o", "args="], text=True)
    if sid in args.split() and "resume" in args.split():
        return True
    # A CLI started without 'resume' must have matching visible transcript.
    if not path.name.endswith(sid + ".jsonl"):
        return False
    with path.open("rb") as stream:
        stream.seek(max(0, os.fstat(stream.fileno()).st_size - 524288))
        lines = stream.readlines()
    visible = "".join(before.split())
    for raw in reversed(lines):
        try:
            event = json.loads(raw)
        except ValueError:
            continue
        part = event.get("payload") or {}
        if event.get("type") == "event_msg" and part.get("type") == "agent_message":
            text = "".join((part.get("message") or "").split())
            return len(text) >= 32 and text[-48:] in visible
    return False


def run(sid, path, key="", choice=""):
    if not re.fullmatch(r"[0-9a-f-]{36}", sid):
        return
    found = []
    for pid, tty in clients():
        screen = terminal(tty)
        parsed = picker(screen)
        if parsed and linked(pid, sid, parsed[2], Path(path)):
            model, current, before = parsed
            token = hashlib.sha256(repr((sid, pid, tty, before, model)).encode()).hexdigest()
            found.append((pid, tty, token, model, current, screen))
    if len(found) != 1:
        return
    pid, tty, token, model, current, screen = found[0]
    if not key:
        return dict(key=token, model=model, current=current)
    if token != key or choice not in ("1", "2", "3"):
        return
    for _ in range(3):
        if (pid, tty) not in clients():
            return
        op = "select" if current == int(choice) else "down" if current < int(choice) else "up"
        if terminal(tty, op, screen) != "sent":
            return
        time.sleep(.12)
        screen = terminal(tty)
        parsed = picker(screen)
        if op == "select":
            return dict(submitted=not parsed)
        if not parsed or parsed[0] != model or parsed[2] != before or current == parsed[1]:
            return
        current = parsed[1]


if __name__ == "__main__":
    print(json.dumps(run(*sys.argv[1:])))
