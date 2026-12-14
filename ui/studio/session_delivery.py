"""Deliver a text message to an existing Studio conversation."""
import json
import os
import shutil
import subprocess
from pathlib import Path
from uuid import UUID, uuid4


def active_codex_turn(ws, sid):
    ws.send(json.dumps({"id": 1, "method": "initialize", "params": {
        "clientInfo": {"name": "vibing-studio", "version": "1"},
        "capabilities": {"experimentalApi": True},
    }}))
    reply = _reply(ws, 1)
    if "error" in reply:
        raise RuntimeError(reply["error"]["message"])
    ws.send(json.dumps({"method": "initialized"}))
    ws.send(json.dumps({"id": 2, "method": "thread/turns/list", "params": {
        "threadId": sid, "sortDirection": "desc", "limit": 1, "itemsView": "notLoaded",
    }}))
    reply = _reply(ws, 2)
    if "error" in reply:
        raise RuntimeError(reply["error"]["message"])
    turns = reply["result"]["data"]
    return turns[0]["id"] if turns and turns[0]["status"] == "inProgress" else None


def _reply(ws, seq):
    while True:
        reply = json.loads(ws.recv(timeout=8))
        if reply.get("id") == seq and "method" not in reply:
            return reply


def steer_codex(sid, text):
    """Queue only if idle or explicitly rejected. Never retry an ambiguous write."""
    path = Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex") / "app-server-control/app-server-control.sock"
    if not path.exists():
        return False
    try:
        from websockets.sync.client import unix_connect
    except ImportError:
        return False
    try:
        ws = unix_connect(str(path), open_timeout=4, close_timeout=1)
    except (FileNotFoundError, ConnectionRefusedError):
        return False
    with ws:
        turn = active_codex_turn(ws, sid)
        if not turn:
            return False
        try:
            ws.send(json.dumps({"id": 3, "method": "turn/steer", "params": {
                "threadId": sid, "expectedTurnId": turn, "clientUserMessageId": str(uuid4()),
                "input": [{"type": "text", "text": text, "text_elements": []}],
            }}))
            reply = _reply(ws, 3)
        except Exception as exc:
            raise RuntimeError("未取得 Codex 投递回执，请核对会话，避免重复发送") from exc
        if "error" in reply:
            reason = reply["error"]["message"]
            if any(s in reason.lower() for s in ("no active turn", "no active worker", "thread not found",
                                                  "turn has ended", "turn already completed")):
                return False
            raise RuntimeError(reason)
        if reply.get("result", {}).get("turnId") != turn:
            raise RuntimeError("Codex 未确认目标回合，请核对会话")
        return True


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
        if steer_codex(sid, text):
            receipt["status"] = "submitted"
            return receipt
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
