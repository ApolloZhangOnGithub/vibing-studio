"""Keep one ACP session available while its background tools are alive."""
import asyncio
import base64
import contextlib
import fcntl
import json
import mimetypes
import os
from pathlib import Path
import re
import signal
import socket
import subprocess
import sys
import time


OWNER_VERSION = "acp-config-v2"
IDLE_EXIT_SECS = 20
BG_TOOL_STALE_SECS = 300   # 5m silent w/o non-MCP children -> verify & drop leaked toolCallIds
RETIRED_IDLE_SECS = 120    # 2m silent for superseded generation worker w/o live children
ZOMBIE_IDLE_SECS = 1800    # 30m silent + untouched transcript + no live children -> hard exit


def _default_gomemlimit():
    """Choose a soft Go heap limit scaled to host RAM unless already configured."""
    try:
        total_gib = (os.sysconf("SC_PHYS_PAGES") * os.sysconf("SC_PAGE_SIZE")) / (1024 ** 3)
    except (ValueError, OSError, AttributeError):
        total_gib = 16.0
    if total_gib <= 18:
        return "512MiB"
    if total_gib <= 38:
        return "768MiB"
    return "1024MiB"


def _agy_env():
    env = os.environ.copy()
    env.setdefault("GOMEMLIMIT", _default_gomemlimit())
    return env


def _has_live_work_children(parent_pid):
    """Return True if agy owns any child process besides an idle session_mcp.py helper."""
    try:
        out = subprocess.check_output(
            ["/bin/ps", "-axo", "pid=,ppid=,command="],
            text=True, timeout=2, stderr=subprocess.DEVNULL,
        )
    except (OSError, subprocess.SubprocessError):
        return True
    by_ppid = {}
    cmds = {}
    for line in out.splitlines():
        parts = line.strip().split(None, 2)
        if len(parts) < 3:
            continue
        try:
            pid, ppid = int(parts[0]), int(parts[1])
        except ValueError:
            continue
        by_ppid.setdefault(ppid, []).append(pid)
        cmds[pid] = parts[2]
    for child in by_ppid.get(parent_pid, ()):
        if "session_mcp.py" in cmds.get(child, "") and not by_ppid.get(child):
            continue
        return True
    return False


def _is_retired_marker(marker, sid):
    base = marker.parent if marker.parent.name == "agy-runs" else marker.parent.parent
    route = base / (sid + ".connection")
    if not route.is_file():
        return False
    try:
        gen = route.read_text().strip().replace("-", "").lower()
        return bool(gen) and marker.parent.name.lower() != gen
    except OSError:
        return False


def _transcript_quiet_for(transcript, seconds):
    if not transcript:
        return True
    try:
        return (time.time() - transcript.stat().st_mtime) >= seconds
    except OSError:
        return False


def endpoint(marker):
    folder = Path("/tmp") / f"vibing-agy-{os.getuid()}"
    folder.mkdir(mode=0o700, exist_ok=True)
    if folder.is_symlink() or folder.stat().st_uid != os.getuid() or folder.stat().st_mode & 0o077:
        raise PermissionError("agy 会话通信目录权限无效")
    if marker.parent.name == "agy-runs":
        return str(folder / marker.name)
    return str(folder / (marker.parent.name + "-" + marker.name))


def exchange(marker, request, timeout=None):
    with socket.socket(socket.AF_UNIX) as conn:
        if timeout is not None:
            conn.settimeout(timeout)
        try:
            conn.connect(endpoint(marker))
        except (FileNotFoundError, ConnectionRefusedError, TimeoutError, OSError):
            return None
        try:
            conn.sendall((json.dumps(request) + "\n").encode())
            with conn.makefile("rb") as stream:
                for line in stream:
                    event = json.loads(line)
                    if "error" in event:
                        sys.exit(event["error"])
                    if "result" in event:
                        return event["result"]
                    if not request.get("peer"):
                        print(json.dumps(event), flush=True)
        except TimeoutError:
            return None
        sys.exit("agy 连接已关闭，请检查会话记录")


def prompt_parts(message):
    parts = [{"type": "text", "text": message}]
    for match in re.finditer(r'@("(?:[^"\\]|\\.)*")', message):
        path = Path(json.loads(match[1]))
        mime = mimetypes.guess_type(path.name)[0]
        if path.is_absolute() and mime and mime.startswith("image/") and path.is_file():
            parts.append({"type": "image", "mimeType": mime, "data": base64.b64encode(path.read_bytes()).decode()})
    return parts


def turn_finished(transcript):
    if not transcript:
        return False
    with transcript.open("rb") as stream:
        stream.seek(0, os.SEEK_END)
        end = stream.tell()
        size = 4096
        while end:
            start = max(0, end - size)
            stream.seek(start)
            lines = stream.read().rstrip().splitlines()
            if lines and (not start or len(lines) > 1):
                try:
                    row = json.loads(lines[-1])
                except ValueError:
                    return False
                return (row.get("type") == "PLANNER_RESPONSE" and row.get("status") == "DONE"
                        and bool(row.get("content")) and not row.get("tool_calls"))
            if not start:
                break
            size *= 2
    return False


async def serve(marker, cwd, transcript, has_background):
    sid = marker.name
    marker.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with marker.open("a+") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            return
        lock.seek(0)
        lock.truncate()
        owner_start = int(time.time() * 1000)
        lock.write(str(owner_start) + "\nacp\n" + OWNER_VERSION)
        lock.flush()
        # The owner may stay alive across several prompts to service background tools.
        # Publish the current prompt separately so the owner lock retains its meaning.
        turn_file = marker.with_suffix(".turn")
        def publish_turn(start):
            pending = turn_file.with_suffix(".turn.tmp")
            pending.write_text(f"{owner_start} {start}")
            pending.replace(turn_file)

        publish_turn(0)
        proc = await asyncio.create_subprocess_exec(
            "agy", "acp", cwd=cwd, stdin=-1, stdout=-1, limit=32 << 20, env=_agy_env()
        )
        outstanding = {}
        background = set()
        serial = asyncio.Lock()
        active_prompts = set()
        current = None
        config = {}
        loaded = False
        clients = 0
        sequence = 0
        last_io = time.monotonic()
        last_bg_check = last_io
        prompt_settled = False

        def send(packet):
            proc.stdin.write((json.dumps({"jsonrpc": "2.0", **packet}) + "\n").encode())

        async def rpc(method, params, submitted=None):
            nonlocal sequence
            sequence += 1
            key = sequence
            future = asyncio.get_running_loop().create_future()
            outstanding[key] = future
            try:
                send({"id": key, "method": method, "params": params})
                if submitted:
                    await proc.stdin.drain()
                    submitted()
                return await future
            finally:
                outstanding.pop(key, None)

        def emit(writer, packet):
            if writer and not writer.is_closing():
                writer.write((json.dumps(packet) + "\n").encode())

        async def receive():
            nonlocal last_io
            try:
                async for line in proc.stdout:
                    packet = json.loads(line)
                    last_io = time.monotonic()
                    key = packet.get("id")
                    if "method" in packet and key is not None:
                        if packet["method"] == "session/request_permission":
                            send({"id":key, "result":{"outcome":{"outcome":"cancelled"}}})
                        else:
                            send({"id":key, "error":{"code":-32601, "message":"Unsupported client capability"}})
                    elif key in outstanding:
                        f = outstanding[key]
                        if not f.done():
                            if "error" in packet:
                                f.set_exception(RuntimeError(packet["error"].get("message", "ACP error")))
                            else:
                                f.set_result(packet.get("result", {}))
                    elif packet.get("method") == "session/update" and loaded:
                        update = packet["params"]["update"]
                        kind = update.get("sessionUpdate")
                        if current and kind == "tool_call":
                            emit(current, {"thinking": False, "step": "acp"})
                        if kind in ("tool_call", "tool_call_update"):
                            tool = update.get("toolCallId")
                            if update.get("status") in ("completed", "failed", "cancelled"):
                                background.discard(tool)
                            elif tool:
                                background.add(tool)
                        if current and kind in ("agent_message_chunk", "agent_thought_chunk"):
                            text = update.get("content", {}).get("text", "")
                            emit(current, {"thinking":kind == "agent_thought_chunk", "step":"acp", "delta":text})
            finally:
                for future in outstanding.values():
                    if not future.done():
                        future.set_exception(RuntimeError("agy ACP 已退出"))

        async def handle(reader, writer):
            nonlocal clients, current, loaded, last_io, prompt_settled
            clients += 1
            try:
                request = json.loads(await reader.readline())
                if request.get("interrupt"):
                    force = bool(request.get("force"))
                    if loaded:
                        send({"method":"session/cancel", "params":{"sessionId":sid}})
                        await proc.stdin.drain()
                    if (force or not loaded) and proc.returncode is None:
                        with contextlib.suppress(ProcessLookupError):
                            proc.send_signal(signal.SIGINT)
                        emit(writer, {"result":{"interrupted":True, "forced":True, "active":bool(active_prompts)}})
                    elif loaded:
                        emit(writer, {"result":{"interrupted":True, "active":bool(active_prompts)}})
                    else:
                        emit(writer, {"result":{"interrupted":False}})
                    await writer.drain()
                else:
                    async with serial:
                        if not loaded:
                            await rpc("initialize", {"protocolVersion":1, "clientCapabilities":{}})
                            servers = [{"name": "vibing-studio", "command": sys.executable, "args": [
                                "-B", str(Path(__file__).resolve().with_name("session_mcp.py")),
                                "--session", "agy:" + sid], "env": []}]
                            resumed = await rpc("session/resume", {"sessionId":sid, "cwd":cwd, "mcpServers":servers})
                            config.update({o["id"]: o for o in resumed.get("configOptions", [])})
                            loaded = True
                        if request.get("open"):
                            prompt_settled = True
                            emit(writer, {"result":{"opened":True}})
                            return
                        if request.get("model"):
                            model = request["model"]
                            choices = config.get("model", {}).get("options", [])
                            base = next((o["value"] for o in choices if o["value"] == model), None)
                            effort = None
                            if not base:
                                base, _, effort = model.rpartition("-")
                            if choices:
                                for key, value in (("model", base), ("thought_level", effort)):
                                    if value and config.get(key, {}).get("currentValue") != value:
                                        updated = await rpc("session/set_config_option", {"sessionId":sid, "configId":key, "value":value})
                                        config.update({o["id"]: o for o in updated.get("configOptions", [])})
                                        if config.get(key, {}).get("currentValue") != value:
                                            raise RuntimeError("AGY 未确认模型设置：" + value)
                            else:
                                await rpc("session/set_model", {"sessionId":sid, "modelId":model})
                        if request.get("configure"):
                            prompt_settled = True
                            emit(writer, {"result": {"configured": model}})
                            return
                        if request.get("model"):
                            emit(writer, {"configured": model})
                        # ACP updates identify the session, not the originating prompt.
                        # During steering the transcript supplies authoritative turn ownership.
                        current = None if active_prompts or request.get("peer") else writer
                        if not active_prompts:
                            publish_turn(int(time.time() * 1000))
                        prompt_settled = False
                        active_prompts.add(writer)
                    try:
                        if request.get("peer"):
                            # Return after handing plain text to ACP. Its eventual reply is persisted
                            # in the recipient transcript, independently of the sender connection.
                            await rpc("session/prompt", {"sessionId":sid, "prompt":[{"type":"text", "text":request["message"]}]},
                                      submitted=lambda: emit(writer, {"result":{"submitted":True}}))
                        else:
                            await rpc("session/prompt", {"sessionId":sid, "prompt":prompt_parts(request["message"])})
                            emit(writer, {"result":{"sent":True}})
                    finally:
                        active_prompts.discard(writer)
                        if not active_prompts:
                            publish_turn(0)
                            prompt_settled = True
                        if current is writer:
                            current = None
            except Exception as error:
                emit(writer, {"error":str(error)})
            finally:
                clients -= 1
                last_io = time.monotonic()
                writer.close()
                with contextlib.suppress(ConnectionError):
                    await writer.wait_closed()

        address = Path(endpoint(marker))
        address.unlink(missing_ok=True)
        pump = asyncio.create_task(receive())
        try:
            async with await asyncio.start_unix_server(handle, path=str(address), limit=32 << 20):
                while not pump.done():
                    await asyncio.sleep(1)
                    if clients or active_prompts:
                        continue
                    now = time.monotonic()
                    quiet = now - last_io
                    if quiet <= IDLE_EXIT_SECS or (now - last_bg_check) <= IDLE_EXIT_SECS:
                        continue
                    last_bg_check = now
                    if not loaded:
                        break
                    checked_at = last_io
                    retired = _is_retired_marker(marker, sid)
                    # Clear leaked in-memory toolCallIds that missed terminal updates once silent & childless.
                    if background and quiet >= (RETIRED_IDLE_SECS if retired else BG_TOOL_STALE_SECS):
                        if not await asyncio.to_thread(_has_live_work_children, proc.pid):
                            try:
                                pending = await asyncio.to_thread(has_background, transcript, owner_start)
                            except (OSError, ValueError):
                                pending = True
                            if not pending and not clients and not active_prompts and last_io == checked_at:
                                background.clear()
                    if not background and (prompt_settled or turn_finished(transcript)):
                        try:
                            pending = await asyncio.to_thread(has_background, transcript, owner_start)
                        except (OSError, ValueError):
                            pending = True  # Retry when the transcript is readable again.
                        if not pending and not clients and not active_prompts and not background and last_io == checked_at:
                            break
                    # Hard zombie safeguard: stale summary status / dropped end events with zero I/O,
                    # zero live non-MCP child processes, and untouched transcript.
                    zombie_limit = RETIRED_IDLE_SECS if retired else ZOMBIE_IDLE_SECS
                    if quiet >= zombie_limit and _transcript_quiet_for(transcript, zombie_limit):
                        if not await asyncio.to_thread(_has_live_work_children, proc.pid):
                            if not clients and not active_prompts and last_io == checked_at:
                                break
        finally:
            address.unlink(missing_ok=True)
            turn_file.unlink(missing_ok=True)
            proc.stdin.close()
            try:
                await asyncio.wait_for(proc.wait(), 3)
            except asyncio.TimeoutError:
                proc.terminate()
                try:
                    await asyncio.wait_for(proc.wait(), 3)
                except asyncio.TimeoutError:
                    proc.kill()
                    await proc.wait()
            await pump
