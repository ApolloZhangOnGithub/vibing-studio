"""Deliver a text message to an existing Studio conversation."""
import os
import shutil
import subprocess
from pathlib import Path
from uuid import UUID


def split_address(address):
    connector, separator, identifier = address.partition(":")
    if not separator or connector not in ("codex", "agy"):
        raise ValueError("Expected codex:<thread UUID> or agy:<session UUID>")
    return connector, str(UUID(identifier))


def deliver(sender: str, to: str, message: str) -> dict:
    sender_kind, sender_id = split_address(sender)
    connector, sid = split_address(to)
    if not message.strip() or len(message) > 32000:
        raise ValueError("Provide a message of 1–32000 characters")
    if any(ord(ch) < 32 and ch not in "\r\n\t" for ch in message):
        raise ValueError("Message contains terminal control characters")
    sender = f"{sender_kind}:{sender_id}"
    text = f"来自 Studio 会话 {sender} 的消息\n\n{message}"
    receipt = {"sender": sender, "to": f"{connector}:{sid}"}
    if connector == "codex":
        executable = shutil.which("codex")
        if not executable:
            candidate = Path.home() / ".local/bin/codex"
            if not candidate.is_file() or not os.access(candidate, os.X_OK):
                raise RuntimeError("找不到 Codex CLI")
            executable = str(candidate)
        # Native queue works for both loaded and offline threads, without changing model or effort.
        result = subprocess.run([executable, "queue", "--thread", sid, "--message", text, "--resume"],
                                stdin=subprocess.DEVNULL, capture_output=True, text=True)
        if result.returncode:
            raise RuntimeError(result.stderr.strip() or result.stdout.strip() or "Codex 没有确认入队")
        receipt["status"] = "queued"
        if result.stderr.strip():
            receipt["detail"] = result.stderr.strip()
        return receipt

    import agy_sessions

    try:
        result = agy_sessions.send_message(sid, text, peer=True)
    except SystemExit as error:
        raise RuntimeError(str(error)) from None
    if result.get("submitted"):
        receipt["status"] = "submitted"
    elif result.get("sent"):
        receipt["status"] = "sent"
    else:
        raise RuntimeError("AGY 没有确认投递")
    return receipt
