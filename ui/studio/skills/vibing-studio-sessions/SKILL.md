---
name: vibing-studio-sessions
description: Find or message an existing local Codex or AGY conversation in Vibing Studio when the user asks to contact another session or reply to it.
---

When the session has Studio's MCP tools, use `find_conversations` to find the recipient and `message_conversation` to send.

In a local Codex session, you can use `~/.local/bin/studio-session list 'name fragment'` to find the recipient. For an authorized message, run `~/.local/bin/studio-session send 'connector:UUID' 'message'`. Use stdin for multiline text. The command gets the sender from the current Codex thread.

Use the returned connector-qualified address to identify the conversation. If multiple titles match, resolve which one the user meant before sending. Recipients see the sender address and can use it to reply. A queued or submitted receipt confirms handoff. A reply is a separate message.

If the tool reports a permission error, tell the user that delivery is unconfirmed and include the permission the tool requested.
