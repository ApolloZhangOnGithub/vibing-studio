// codex.js —— 连接器：这台 Mac 上的 Codex 会话（~/.codex/sessions/年/月/日/rollout-…-<会话>.jsonl，已归档的在 ~/.codex/archived_sessions）。
//   看：读它的记录转成 Paimon 的对话（同 claude.js 的 Runtime），任何外壳都能显示（Claude Code 风格的 TUI、Claude App 风格的 GUI……）；
//       只读最后一段（大文件也快），之后跟着读新追加的——它在 Codex 里、在别的终端里干什么，这里都看得见
//   说：没在别处开着的——codex exec resume <会话> --json "…"（它照常把对话写回记录，这边跟着读出来）；Esc 打断（停掉那个进程）；
//       正开在 Codex 里的（app-server 守护进程载入着的）——codex queue --thread <会话> --message "…"（官方的「排进去」）
//   id：cx:<会话 id>（agents.js 的外部运行时，前缀 cx）。列表：TSU_CODEX.list()（侧栏、Agent Finder 用），变了发 tsu-cx 事件
(function () {
  "use strict";
  var LOC = window.TSU_LOCAL, A = window.TSU_AGENTS, CON = window.TSU_CONNECTORS;
  if (!LOC || !A || !A.registerExternal) { window.TSU_CODEX = null; return; }
  const daemon = window.TSU_CODEX_DAEMON;
  const DRAIN_RESTART_MS = 15000;
  var TAIL = 4 << 20;
  var home = function () { return (LOC.info() || {}).home || ""; };
  // 附的图（粘贴、拖进来的截屏）：存成文件（~/Library/Application Support/Vibing Studio/shots/，同 claude.js），发话时 --image 带上
  async function saveShots(imgs) {
    if (!LOC.write && imgs.some(function (im) { return !im.path; })) throw new Error("无法写入本地图片");
    var dir = home() + "/Library/Application Support/Vibing Studio/shots", stamp = crypto.randomUUID();
    return Promise.all(imgs.map(function (im, i) {
      if (im.path && !im.data) return im.path;
      var ext = /png/.test(im.media_type) ? "png" : /gif/.test(im.media_type) ? "gif" : /webp/.test(im.media_type) ? "webp" : "jpg", p = dir + "/shot-" + stamp + "-cx" + (i + 1) + "." + ext;
      var bin = atob(im.data), u8 = new Uint8Array(bin.length);
      for (var k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
      return LOC.write(p, u8).then(function () { return p; });
    }));
  }
  var on = function () { return !!(CON && CON.on("codex")); };
  var ts = function (s) { var t = Date.parse(s || ""); return isNaN(t) ? Date.now() : t; };
  var dec = function (buf) { return new TextDecoder().decode(new Uint8Array(buf)); };
  var segmentOwners = new Map();
  var uuidPattern = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
  var rolloutName = new RegExp("-(" + uuidPattern + ")(?:_(" + uuidPattern + "))?\\.jsonl(?:\\.zst)?$", "i");
  function idOf(path) {
    var match = rolloutName.exec(path || "");
    if (!match) return "";
    var id = match[1].toLowerCase();
    if (match[2]) segmentOwners.set(match[2].toLowerCase(), id);
    return id;
  }
  function threadId(id) { return segmentOwners.get(id) || id; }
  // 界面上的字（提示、记下的说明、标题）：用 i18n.js 的词典 / 规则翻成现在的语言（中文原样）
  var tr = function (s) { return window.TSU_I18N && TSU_I18N.t ? TSU_I18N.t(s) : s; };
  var clip = function (s, n) { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
  // 用户消息里 Codex 自己塞进来的（环境、说明、提醒……）：都是 <标签> 开头
  var synthetic = function (t) { return /^\s*<[a-z_][\w-]*[\s>]/i.test(t || "") || /^\s*# AGENTS\.md instructions(?: for |\s*\n+<INSTRUCTIONS>)/.test(t || ""); }; // 还有它塞进来的 AGENTS.md 说明
  var textOf = function (content) { return (Array.isArray(content) ? content : []).filter(function (b) { return b && (b.type === "input_text" || b.type === "output_text" || b.type === "text"); }).map(function (b) { return b.text || ""; }).join("\n"); };
  function questionPart(id, questions, at, aid) {
    if (!id || !Array.isArray(questions)) return null;
    const fields = questions.filter(q => typeof q.title === "string" && q.title.trim());
    if (!fields.length) return null;
    window.TSU_TERM?.registerQuestion?.(aid, id, fields, at);
    return {kind:"text", phase:"final", whole:true, messageId:id, at, questions:fields,
      text:fields.map(q => [q.title,...(q.options || []).map(label => "- " + label)].join("\n")).join("\n\n")};
  }
  function answerDisplayText(text) {
    const match = /(?:^|\n## My request for Codex:\s*)<send_user_message_question_reply>([\s\S]*?)<\/send_user_message_question_reply>\s*$/.exec(text);
    if (!match) return text;
    try {
      const values = [].concat(JSON.parse(match[1]));
      if (values.length && values.every(v => typeof v?.question === "string" && typeof v.answer === "string"))
        return values.map(v => v.question + "\n" + v.answer).join("\n\n");
    } catch (_) {}
    return text;
  }
  const completionPrefix = "::browser-complete{";
  function computerCompletion(text) {
    if (typeof text !== "string" || !text.trimStart().startsWith(completionPrefix)) return null;
    const match = /^::browser-complete\{title=("(?:[^"\\]|\\.)*")\}$/.exec(text.trim());
    if (!match) return null;
    try { return JSON.parse(match[1]); } catch (_) { return null; }
  }
  function recordComputerCompletion(row, title, at, id) {
    let tool = row.parts.at(-1);
    // A journal page can start with the receipt, with its call outside this page.
    if (tool?.kind !== "tool" || !/^mcp__cua_repl__js(?:_reset)?$/.test(tool.name)) {
      tool = {kind:"tool", name:"mcp__cua_repl__js", input:{}, id, t0:at, status:"done", turn:row};
      row.parts.push(tool);
    }
    tool.summary = title;
    row.last = at;
  }
  // 你说的一句：带图的，Codex 把图包成 <image name=[Image #1] path="…"> 图 </image> 放在话前面——包装去掉（不然整句当成它塞进来的、不显示），图单独取出来（同 claude.js 的 { media_type, data }）
  var userOf = function (content) {
    var txt = [], imgs = [];
    (Array.isArray(content) ? content : []).forEach(function (b) {
      if (!b) return;
      if (b.type === "input_image") { var m = /^data:([^;,]+);base64,([\s\S]*)$/.exec(String(b.image_url || "")); if (m) imgs.push({ media_type: m[1], data: m[2] }); return; }
      if (b.type !== "input_text" && b.type !== "text") return;
      var t = String(b.text || "");
      if (/^\s*<image\b[^>]*>\s*$/i.test(t) || /^\s*<\/image>\s*$/i.test(t)) return;
      txt.push(t);
    });
    return { text: txt.join("\n"), images: imgs };
  };
  var shq = function (s) { return "'" + String(s).replace(/'/g, "'\\''") + "'"; };
  // 问本机共享的 Codex app-server 守护进程（Codex app、终端里的 codex 都连着它）：官方协议（codex app-server generate-json-schema），
  //   控制 socket（~/.codex/app-server-control/app-server-control.sock）上是 WebSocket——握手、initialize、再发这一个请求，打出它的回答（一行 JSON）
  var CX_SOCKET_PL = String.raw`
    use IO::Socket::UNIX;
    use JSON::PP;
    my ($sp,$m,$pa,$timeout) = @ARGV;
    my $s = IO::Socket::UNIX->new(Peer => $sp) or do { print qq({"error":"noconn"}\n); exit 0 };
    my $last = q({"error":"timeout"});
    $SIG{ALRM} = sub { print $last, "\n"; exit 0 };
    alarm($timeout || 8);
    print $s "GET / HTTP/1.1\r\nHost: localhost\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n";
    $s->flush;
    my $h = q();
    while ($h !~ /\r\n\r\n/) { sysread($s, my $c, 1) or exit 0; $h .= $c }
    $h =~ / 101 / or do { print qq({"error":"nows"}\n); exit 0 };
    # Every client, including the sequential and batch clients, ends the
    # upgraded connection with FIN + Close, MASK + zero length, and a mask.
    my $upgraded = 1;
    $SIG{PIPE} = sub { exit 0 };
    END {
      if ($upgraded) {
        local $SIG{PIPE} = "IGNORE";
        alarm 0;
        syswrite($s, pack("C6", 0x88, 0x80, map { int rand 256 } 1..4));
        close $s;
      }
    }
    sub sw {
      my $d = shift;
      utf8::encode($d) if utf8::is_utf8($d);
      my $l = length $d;
      my $f = chr(129) . ($l < 126 ? chr(128 | $l) : $l < 65536 ? chr(254) . pack(q(n), $l) : chr(255) . pack(q(Q>), $l));
      my @k = map { int rand 256 } 1..4;
      $f .= pack(q(C4), @k);
      my $i = 0;
      $f .= join q(), map { chr(ord($_) ^ $k[$i++ % 4]) } split //, $d;
      print $s $f;
      $s->flush;
    }
    sub rd {
      my $n = shift;
      my $b = q();
      while (length($b) < $n) { sysread($s, my $c, $n - length $b) or exit 0; $b .= $c }
      return $b;
    }
    sub rw {
      my ($a, $b) = unpack(q(C2), rd(2));
      my $l = $b & 127;
      $l = unpack(q(n), rd(2)) if $l == 126;
      $l = unpack(q(Q>), rd(8)) if $l == 127;
      return ($a & 15, $l ? rd($l) : q());
    }
    sw(q({"id":1,"method":"initialize","params":{"clientInfo":{"name":"vibing-studio","version":"1"},"capabilities":{"experimentalApi":true}}}));
  `;
  const CX_LIVE_PL = CX_SOCKET_PL + String.raw`
    use IO::Select;
    $| = 1;
    $SIG{TERM} = sub { exit 0 };
    # Studio owns the write end of this otherwise unused pipe. On app exit
    # close the subscription immediately, even on a completely quiet turn.
    my $watch = IO::Select->new($s);
    $watch->add(\*STDIN) if -p STDIN;
    my $target = decode_json($pa);
    my $waiting = "";
    my $retrying = 0;
    while (1) {
      last if grep { fileno($_) == 0 } $watch->can_read;
      my ($op,$data) = rw(); last if $op == 8; next unless $op == 1;
      my $msg = decode_json($data);
      unless (exists $msg->{method}) {
        if ($msg->{error}) { print encode_json({subscriptionError=>$msg->{error}}), "\n"; exit 1 }
        if ($msg->{id} == 1) {
          sw(q({"method":"initialized"}));
          sw(encode_json({id=>2,method=>"thread/resume",params=>{threadId=>$target->{threadId},excludeTurns=>JSON::PP::true}}));
        } elsif ($msg->{id} == 2) {
          alarm 0;
          print qq({"subscribed":true}\n);
          print encode_json({serviceTier=>$msg->{result}{serviceTier}}), "\n" if exists $msg->{result}{serviceTier};
        }
        next;
      }
      my $p = $msg->{params};
      next unless ($p->{threadId} // "") eq $target->{threadId};
      my $method = $msg->{method};
      # Thread status has no turnId. Forward the waiting flags so a short
      # approval timeout does not have to wait for the next catalog poll.
      if ($method eq "thread/status/changed" && ref($p->{status}) eq "HASH") {
        print encode_json({inputStatus=>$p->{status}}), "\n";
        next;
      }
      if ($method eq "thread/settings/updated" && exists $p->{threadSettings}{serviceTier}) {
        print encode_json({serviceTier=>$p->{threadSettings}{serviceTier}}), "\n";
        next;
      }
      next unless ($p->{turnId} // $p->{turn}{id} // "") eq $target->{turnId};
      # These notifications are transient. The journal may contain only the
      # eventual completion and no indication that a request was retried.
      if ($method eq "error") {
        $retrying = $p->{willRetry} ? 1 : 0;
        print encode_json({retrying=>$retrying, message=>($p->{error}{message} // ""), at=>$msg->{emittedAtMs}}), "\n";
        next;
      }
      if ($retrying && $method =~ m{^(?:item/(?:started|completed|.+/delta|reasoning/summaryTextDelta)|turn/completed)$}) {
        $retrying = 0;
        print qq({"retrying":0}\n);
      }
      last if $method eq "turn/completed";
      if (($method eq "item/started" || $method eq "item/completed") && ($p->{item}{type} // "") eq "contextCompaction") {
        print encode_json({compacting=>($method eq "item/started" ? 1 : 0)}), "\n";
      } elsif ($method eq "thread/compacted") {
        print qq({"compacting":0}\n);
      } elsif ($method eq "item/completed" && ($p->{item}{type} // "") eq "userMessage" && $p->{item}{clientId}) {
        print encode_json({received=>$p->{item}{clientId}}), "\n";
      } elsif ($method eq "item/completed" && ($p->{item}{type} // "") eq "reasoning" && ref($p->{item}{summary}) eq "ARRAY") {
        print encode_json({summary=>$p->{item}{summary},at=>$msg->{emittedAtMs}}), "\n";
      }
      my $next = $waiting;
      if ($method eq "item/reasoning/summaryTextDelta" ||
          ($method eq "item/started" && ($p->{item}{type} // "") eq "agentMessage")) {
        print $data, "\n";
      } elsif ($method eq "item/commandExecution/terminalInteraction") {
        my $pid = $p->{processId} // "";
        next unless length($pid) && defined($p->{stdin});
        print $data, "\n" if length($p->{stdin});
        if ($p->{stdin} eq "") { $next = $pid }
        elsif ($pid eq $waiting) { $next = "" }
      } elsif (($method eq "item/started" || $method eq "item/completed") && ($p->{item}{type} // "") eq "commandExecution") {
        my $started = $method eq "item/started";
        print encode_json({commandId=>$p->{item}{id},command=>($started ? $p->{item}{command} : ""),
          startedAt=>($started ? ($p->{startedAtMs} // $p->{item}{startedAtMs} // $msg->{emittedAtMs} // time()*1000) : 0)}), "\n";
        $next = "" if !$started && ($p->{item}{processId} // "") eq $waiting;
      } elsif ($method eq "item/agentMessage/delta") {
        $next = "";
        print $data, "\n";
      }
      if ($next ne $waiting) { $waiting = $next; print encode_json({terminalProcess=>$waiting}), "\n" }
    }
  `;
  var CXRPC_PL = CX_SOCKET_PL +
    ' while (1) { my ($o, $p) = rw(); next unless $o == 1; if ($p =~ /"id":1[,}]/) { if (exists decode_json($p)->{error}) { print $p; exit 0 } sw(q({"method":"initialized"})); sw(qq({"id":2,"method":"$m","params":$pa})); } elsif ($p =~ /"id":2[,}]/) { print $p, "\\n"; exit 0 } }';
  // Resume subscribes this connection to outstanding requests. Reply only to the
  // exact request the person saw, on the connection where Codex replayed it.
  const CX_REVIEW_PL = CX_SOCKET_PL + String.raw`
    use Digest::SHA qw(sha256_hex);
    my $a = decode_json($pa);
    while (1) {
      my ($op,$data) = rw(); next unless $op == 1;
      my $r = decode_json($data);
      if (!exists $r->{method}) {
        if ($r->{error}) { print $data; exit }
        if ($r->{id} == 1) {
          sw(q({"method":"initialized"}));
          sw(encode_json({id=>2,method=>"thread/resume",params=>{threadId=>$a->{thread},excludeTurns=>JSON::PP::true}}));
        }
        next;
      }
      next unless defined $r->{id};
      my $p = $r->{params};
      next unless ($p->{threadId} // $p->{conversationId} // "") eq $a->{thread};
      my $key = sha256_hex(JSON::PP->new->canonical->utf8->encode([$r->{id},$r->{method},$p]));
      if (!exists $a->{result}) { print encode_json({key=>$key,method=>$r->{method},params=>$p}); exit }
      next unless $key eq $a->{key};
      sw(encode_json({id=>$r->{id},result=>$a->{result}}));
      while (1) {
        my ($op,$data) = rw(); next unless $op == 1;
        my $n = decode_json($data);
        if (($n->{method} // "") eq "serverRequest/resolved" && ($n->{params}{requestId} // "") eq $r->{id}) {
          print q({"submitted":true}); exit;
        }
      }
    }`;
  async function reviewRequest(args) {
    const reply = windowsHost() ? await window.nadosNative.call("codex.rpc", {review:args}) :
      JSON.parse((await LOC.exec({cmd:"/usr/bin/perl -e " + shq(CX_REVIEW_PL) +
        ' "$HOME/.codex/app-server-control/app-server-control.sock" review ' + shq(JSON.stringify(args))})).out);
    if (!reply || reply.error) throw new Error("无法确认当前请求状态，请重新读取。");
    return reply;
  }
  // A local opt-in, deliberately outside the synced Studio profile and Codex's
  // persistent grants. Switching back to manual leaves no per-app allow rules.
  const accessKey = () => LOC.hostKey("tsu-cx-app-access-v1:" + (window.TSU_UID || 0));
  const accessOptions = [["auto","自动授权"],["delay","超时自动授权"],["manual","不授权"]];
  const localAccess = () => !!window.nadosNative?.local && !window.nadosNative.remote;
  const accessSeconds = n => Number.isInteger(n) && n >= 1 && n <= 86400 ? n : 60;
  function appAccess() {
    let saved;
    try { if (localAccess()) saved = JSON.parse(localStorage.getItem(accessKey())); } catch (_) {}
    const mode = accessOptions.some(([v]) => v === saved?.mode) ? saved.mode : "manual";
    return {mode, seconds:accessSeconds(saved?.seconds), notify:saved?.notify === true};
  }
  function accessChanged() { document.dispatchEvent(new Event("tsu-cx-app-access")); }
  window.addEventListener("storage", e => {
    if (e.key !== null && e.key !== accessKey()) return;
    accessChanged();
    document.dispatchEvent(new Event("st-settings-changed"));
  });
  window.TSU_CODEX_APP_ACCESS = {
    fields() {
      const {mode,seconds,notify} = appAccess();
      const rows = [{key:"codex.appAccess", label:"Computer Use 应用访问", kind:"seg", value:mode, options:accessOptions, must:true,
        desc:"自动授权适用于 Studio 中已打开的 Codex 会话，允许 Computer Use 访问本机所有应用。选择「不授权」可逐次手动确认。"}];
      if (mode === "auto") rows.push({key:"codex.appAccessNotify", label:"自动授权后通知", kind:"toggle",
        value:notify, def:false, desc:"Computer Use 获得授权后，通知中会显示应用名称。"});
      if (mode === "delay") rows.push({key:"codex.appAccessSeconds", label:"等待时间（秒）", kind:"number",
        value:seconds, min:1, max:86400, must:true, desc:"默认 60 秒。倒计时结束前可以手动允许或取消。"});
      return rows;
    },
    change(key, value) {
      if (!localAccess()) return;
      const pref = appAccess();
      if (key === "codex.appAccess" && accessOptions.some(([v]) => v === value)) pref.mode = value;
      else if (key === "codex.appAccessNotify" && typeof value === "boolean") pref.notify = value;
      else if (key === "codex.appAccessSeconds" && Number.isFinite(value)) pref.seconds = accessSeconds(Math.round(value));
      else return;
      try { localStorage.setItem(accessKey(), JSON.stringify(pref)); }
      catch (_) { STUDIO.toast(tr("无法保存应用访问设置。")); return; }
      accessChanged();
    }
  };
  // Accept only Codex's app picker confirmation. A generic MCP tool approval,
  // an app name in a message, or a form requesting any data is insufficient.
  function isAppAccess(request, thread) {
    const p = request?.params, meta = p?._meta, schema = p?.requestedSchema;
    if (request?.method !== "mcpServer/elicitation/request" || !/^[a-f0-9]{64}$/.test(request.key) ||
        p?.threadId !== thread || p.serverName !== "cua_repl" || (p.environmentId != null && p.environmentId !== "local") ||
        p.mode !== "form" || p.url || p.command || p.permissions || p.fileChanges || p.grantRoot || p.networkApprovalContext ||
        schema?.type !== "object" || !schema.properties || typeof schema.properties !== "object" ||
        Array.isArray(schema.properties) || Object.keys(schema.properties).length || schema.required?.length ||
        meta?.codex_approval_kind !== "mcp_tool_call" || !meta.callId || ![meta.persist].flat().includes("always") ||
        meta.codex_requires_user_input || meta.codex_sensitive_action || meta.codex_strict_auto_review ||
        !Array.isArray(meta.tool_params_display) || meta.tool_params_display.length !== 1) return false;
    const item = meta.tool_params_display[0], name = item?.value;
    if (item?.display_name !== "App" || typeof name !== "string" || !name.trim() || /[\r\n"]/.test(name) ||
        p.message !== 'Allow Computer Use to use "' + name + '"?') return false;
    if ((meta.connector_id != null && meta.connector_id !== "computer-use") ||
        (item.name != null && item.name !== "app" && item.name !== "App")) return false;
    const params = meta.tool_params;
    if (params == null) return true;
    if (typeof params !== "object" || Array.isArray(params) || Object.keys(params).length !== 1) return false;
    // Older clients sent the display name in both fields. The macOS app
    // picker sends the bundle identifier in app and the name in the prompt.
    if (params[item.name || "App"] === name) return true;
    return meta.connector_id === "computer-use" && meta.connector_name === "Computer Use" &&
      item.name === "app" && typeof params.app === "string" &&
      /^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)+$/.test(params.app);
  }
  async function showReview(pane, thread, review) {
    const host = pane.el;
    if (host.querySelector(".cx-review")) return;
    const panel = document.createElement("form");
    const picker = review.modelChoice;
    if (picker) panel.dataset.modelChoice = picker.key;
    panel.setAttribute("aria-label",picker ? "Codex 模型选择" : "Codex 授权请求");
    panel.className = "cx-review";
    // Reserve a single review slot, but do not move focus or show a choice
    // while an immediate app-access decision is being verified and sent.
    panel.hidden = !picker && appAccess().mode === "auto";
    const program = pane.program;
    const composer = pane.program.gui ? host.querySelector(".gv-bottom") : pane.foot;
    if (!composer?.parentElement) return;
    if (pane.program.gui) composer.before(panel);
    else pane.reviewSlot.append(panel);
    panel.dataset.thread = thread;
    panel.dataset.reviewEpoch = String(program.rt.approvalEpoch);
    const canFocus = () => !pane.off && pane.win.ws.active === pane &&
      (host.contains(document.activeElement) || document.activeElement === document.body);
    const add = (tag, text, parent = panel) => {
      const el = document.createElement(tag);
      el.textContent = text;
      parent.append(el);
      return el;
    };
    const close = () => {
      const focused = panel.contains(document.activeElement);
      panel.remove();
      if (focused && !pane.off) pane.focus?.();
    };
    panel.onsubmit = e => e.preventDefault();
    panel.tabIndex = -1;
    if (!panel.hidden && canFocus()) panel.focus({preventScroll:true});
    const status = add("div", "正在读取请求…");
    const rows = [];
    let cancel;
    const footer = add("small","Esc  收起");
    panel.onkeydown = e => {
      e.stopPropagation();
      if (busy) { e.preventDefault(); return; }
      if (e.key === "Escape") { e.preventDefault(); if (cancel) cancel.click(); else close(); return; }
      if (e.target.matches("input,select,textarea,a") || !rows.length) return;
      const i = rows.indexOf(document.activeElement);
      const next = e.key === "ArrowDown" ? (i+1)%rows.length :
        e.key === "ArrowUp" ? (Math.max(0,i)+rows.length-1)%rows.length :
        /^[1-9]$/.test(e.key) ? Number(e.key)-1 : -1;
      if (rows[next]) { e.preventDefault(); rows[next].focus(); }
    };
    let busy = false;
    try {
      const request = await review.read(thread);
      if (request.automatic && await request.automatic) { close(); return; }
      if (!panel.isConnected || pane.program !== program) { panel.remove(); return; }
      panel.hidden = false;
      const {method, params:p, key} = request;
      panel.dataset.reviewKey = key;
      const mcp = method === "mcpServer/elicitation/request";
      const legacy = method === "applyPatchApproval" || method === "execCommandApproval";
      status.textContent = p.message || p.reason || (method === "item/tool/requestUserInput" ? "Codex 等待你的回答" : "Codex 授权请求");
      const detail = p.command || p.permissions || p.fileChanges || p.grantRoot || p.networkApprovalContext;
      if (detail) add("pre", typeof detail === "string" ? detail : JSON.stringify(detail,null,2));
      if (p.cwd) add("small",p.cwd);
      if (p.serverName) panel.insertBefore(add("small","Server: " + p.serverName),status);
      const meta = p._meta || {};
      for (const item of meta.tool_params_display || []) add("div", item.display_name + ": " + item.value);
      const actions = document.createElement("div");
      const action = (label, result, validate = false) => {
        const b = add("button", "", actions); b.type = "button";
        rows.push(b);
        add("span", rows.length + ". " + label, b);
        const hint = {"允许":"运行工具并继续","本会话允许":"在此会话中记住选择","始终允许":"为后续匹配的调用记住选择","取消调用":"取消这次工具调用"}[label];
        if (hint) add("small",hint,b);
        if (label === "取消调用") cancel = b;
        b.onclick = async () => {
          if (busy || (validate && !panel.reportValidity())) return;
          if (pane.program !== program) { close(); return; }
          busy = true;
          try {
            await review.submit(thread,key,result());
            close();
          } catch (err) { status.textContent = err.message; }
          finally { busy = false; }
        };
      };
      if (picker) {
        ["切换到 " + picker.model, "保留当前模型", "保留当前模型，以后不再询问"].forEach(
          (label,i) => action(label, () => i+1));
      } else if (method === "item/permissions/requestApproval") {
        action("拒绝", () => ({permissions:{},scope:"turn"}));
        for (const [scope,label] of [["turn","本轮允许"],["session","本会话允许"]])
          action(label, () => ({permissions:p.permissions,scope}));
      } else if (legacy || /^(item\/(commandExecution|fileChange)\/requestApproval)$/.test(method)) {
        const labels = {accept:"仅允许这次",approved:"仅允许这次",acceptForSession:"本会话允许",approved_for_session:"本会话允许",decline:"拒绝",denied:"拒绝",abort:"中止",cancel:"中止"};
        let decisions = p.availableDecisions;
        if (!decisions) {
          decisions = legacy ? ["approved","approved_for_session","denied","abort"] :
            ["accept","acceptForSession","decline","cancel"];
          if (!legacy && p.proposedExecpolicyAmendment) decisions.push({acceptWithExecpolicyAmendment:{execpolicy_amendment:p.proposedExecpolicyAmendment}});
          for (const rule of p.proposedNetworkPolicyAmendments || []) decisions.push({applyNetworkPolicyAmendment:{network_policy_amendment:rule}});
        }
        for (const decision of decisions) {
          const prefix = decision.acceptWithExecpolicyAmendment?.execpolicy_amendment;
          const rule = decision.applyNetworkPolicyAmendment?.network_policy_amendment;
          const label = prefix ? "始终允许命令前缀 · " + prefix.join(" ") :
            rule ? (rule.action === "allow" ? "始终允许访问 " : "始终拒绝访问 ") + rule.host : labels[decision];
          if (label) action(label, () => ({decision}));
        }
      } else if (mcp || method === "item/tool/requestUserInput") {
        const fields = [];
        const field = (name, title, spec, required) => {
          const label = add("label",title);
          const choices = spec.enum || spec.oneOf?.map(x => x.const);
          const el = add(choices ? "select" : "input","",label);
          if (choices) {
            add("option","",el).value = "";
            choices.forEach((v,i) => { add("option",spec.oneOf?.[i]?.title || String(v),el).value = JSON.stringify(v); });
          } else el.type = spec.secret ? "password" : spec.type === "boolean" ? "checkbox" : ["number","integer"].includes(spec.type) ? "number" : "text";
          if (el.type === "number") el.step = spec.type === "integer" ? "1" : "any";
          el.required = required && el.type !== "checkbox";
          fields.push([name, () => choices ? (el.value ? JSON.parse(el.value) : undefined) : el.type === "checkbox" ? el.checked : el.value === "" ? undefined : el.type === "number" ? el.valueAsNumber : spec.type === "array" ? JSON.parse(el.value) : el.value]);
        };
        if (!mcp) {
          for (const q of p.questions) {
            field(q.id,q.question,{enum:q.isOther ? undefined : q.options?.map(x => x.label),secret:q.isSecret},true);
            for (const opt of q.options || []) add("small",opt.label + " · " + opt.description);
          }
          action("提交回答", () => ({answers:Object.fromEntries(fields.map(([k,read]) => [k,{answers:[read()]}]))}),true);
        } else {
          const tool = meta.codex_approval_kind === "mcp_tool_call";
          if (p.mode === "url" && /^https?:\/\//i.test(p.url)) {
            const link = add("a",p.url); link.href = p.url; link.target = "_blank"; link.rel = "noopener noreferrer";
          }
          if (p.mode === "form" || p.mode === "url") {
            const schema = p.requestedSchema || {};
            for (const [name,spec] of Object.entries(schema.properties || {})) field(name,spec.title || name,spec,(schema.required || []).includes(name));
            action(tool ? "允许" : "确认", () => ({action:"accept",content:Object.fromEntries(fields.map(([k,read]) => [k,read()]).filter(([,v]) => v !== undefined))}),true);
            if (meta.codex_approval_kind === "mcp_tool_call" && !fields.length && meta.callId) {
              for (const [scope,label,answer] of [["session","本会话允许","Allow for this session"],["always","始终允许","Allow and don't ask me again"]])
                if ([meta.persist].flat().includes(scope)) action(label, () => ({action:"accept",_meta:{persist:scope},content:{["mcp_tool_call_approval_"+meta.callId]:answer}}));
            }
          } else add("div","此请求需要由身份验证提供方确认。");
          if (tool) action("取消调用", () => ({action:"cancel"}));
          else action("拒绝", () => ({action:"decline"}));
        }
      } else add("div","无法处理此类型的请求 · " + method);
      panel.append(actions,footer);
      review.refresh(panel);
      footer.textContent = (rows.length > 1 ? "↑↓  选择  ·  1–" + Math.min(rows.length,9) + "  定位  ·  " : "") + "Enter  提交  ·  Esc  " + (cancel ? "取消" : "收起");
      if (canFocus()) (panel.querySelector("input,select") || rows[(picker?.current || 1)-1])?.focus({preventScroll:true});
    } catch (err) {
      if (!panel.isConnected) return;
      panel.hidden = false;
      status.textContent = err.message;
      const retry = add("button","重新读取");
      retry.type = "button";
      retry.onclick = () => { close(); showReview(pane,thread,review); };
    }
  }
  // The three independent catalog reads share initialization. Forward raw JSON
  // pages for WebKit to decode; notifications have no response ID.
  const CX_CATALOG_PL = CX_SOCKET_PL + String.raw`
    my @calls = @{decode_json($pa)};
    my %pending;
    while (1) {
      my ($opcode, $payload) = rw();
      next unless $opcode == 1;
      my ($id) = $payload =~ /^\s*\{\s*"id"\s*:\s*(\d+)\s*[,}]/;
      if (!defined $id) {
        my $message = decode_json($payload);
        next if exists $message->{method};
        $id = $message->{id};
      }
      next unless defined $id;
      if ($id == 1) {
        if (exists decode_json($payload)->{error}) { print $payload; exit 0; }
        sw(q({"method":"initialized"}));
        for my $i (0..$#calls) {
          my $rid = $i + 2;
          $pending{$rid} = 1;
          sw(encode_json({id=>$rid, method=>$calls[$i][0], params=>$calls[$i][1]}));
        }
      } elsif (delete $pending{$id}) {
        print $payload, "\n";
        exit 0 unless %pending;
      }
    }`;
  // → { result } / { error }；连不上（守护进程没在跑）→ { error: "noconn" }
  // Codex 的模型目录（model/list）：十分钟问一次；名字照它的 displayName（gpt-6-astra → GPT-6 Astra），没读到就按 id 拼一个像样的
  var CXCAT = {at: 0, list: [], pending: null};
  function cxCatalog() {
    if (!LOC || !LOC.exec || Date.now() - CXCAT.at < 600000) return Promise.resolve();
    if (!CXCAT.pending) CXCAT.pending = cxRpc("model/list", {includeHidden: false}).then(function (reply) {
      var models = reply.result?.data;
      if (!models?.length) return;
      CXCAT.list = models.filter(m => !m.hidden).map(m => ({
        id: m.model || m.id, name: m.displayName || cxName(m.model || m.id),
        desc: m.description || "", def: !!m.isDefault, defaultEffort: m.defaultReasoningEffort,
        efforts: (m.supportedReasoningEfforts || []).map(level => level.reasoningEffort)
      }));
      CXCAT.at = Date.now();
    }).finally(function () { CXCAT.pending = null; });
    return CXCAT.pending;
  }
  function cxProfile(id) {
    var model = id || CXDEF.model;
    return model ? CXCAT.list.find(m => m.id === model) : CXCAT.list.find(m => m.def);
  }
  function cxLevels(id) { return cxProfile(id)?.efforts.slice() || []; }
  function cxName(id) {
    var c = CXCAT.list && CXCAT.list.filter(function (m) { return m.id === id; })[0];
    if (c) return c.name;
    return String(id || "").replace(/^gpt-/i, "GPT-").replace(/-([a-z])([a-z]*)$/, function (m, a, b) { return " " + a.toUpperCase() + b; });
  }
  function isDraining(error) {
    return error?.data?.reason === "serverShuttingDown" || /server is draining/i.test(error?.message || error || "");
  }
  // Let an explicit restart wake a backed-off write immediately. The loop
  // waits for the lifecycle command before reusing the control socket.
  function waitForDaemon(ms) {
    return new Promise(resolve => {
      const timer = setTimeout(wake, ms);
      document.addEventListener("tsu-cx-daemon", wake);
      function wake() {
        clearTimeout(timer);
        document.removeEventListener("tsu-cx-daemon", wake);
        resolve();
      }
    });
  }
  async function sendRpc(request, onReconnect) {
    var deadline = Date.now() + 180000, starts = 0;
    for (var attempt = 0; ; attempt++) {
      // Never race an explicitly requested restart by starting a second daemon.
      if (daemon.restarting) await daemon.restarting.catch(() => {});
      var reply = await request();
      // Only retry explicit rejections, never an ambiguous timeout after submission.
      if (isDraining(reply?.error)) {
        onReconnect?.(true);
        const remaining = deadline - Date.now();
        if (remaining > 0) await waitForDaemon(Math.min(remaining, 5000, 500 * 2 ** attempt));
        if (Date.now() >= deadline) throw new Error(tr("本机 Codex 仍在等待任务结束，暂时无法接收请求。可稍后重试，或在「设置 › 连接器 › Codex」重启服务。重启会中断后台任务。"));
        continue;
      }
      if (reply?.error !== "noconn" || ++starts > 4 || Date.now() >= deadline) return reply;
      onReconnect?.(false);
      try { await daemon.start(); }
      catch (error) { throw new Error(tr("无法启动 Codex 服务") + " · " + error.message); }
    }
  }
  function windowsHost() {
    return window.nadosNative?.remote ? LOC.info()?.platform === "win32" : window.nadosNative?.platform === "windows";
  }
  function rpcFailure(e) {
    return {error: e?.code === "E_TIMEOUT" || e?.name === "AbortError" ? "timeout" : String(e?.message || e)};
  }
  function windowsRpc(calls, wait, secs) {
    const native = window.nadosNative;
    if (!windowsHost()) return null;
    return native.call("codex.rpc", {calls, wait, secs}).catch(rpcFailure);
  }
  function cxRpc(method, params) {
    const native = windowsRpc([[method, params || {}]]);
    if (native) return native;
    return LOC.exec({ cmd: "/usr/bin/perl -e " + shq(CXRPC_PL) + " \"$HOME/.codex/app-server-control/app-server-control.sock\" " + shq(method) + " " + shq(JSON.stringify(params || {})) }).then(function (r) {
      var m = /\{[^\n]*\}/.exec(String(r && r.out || "")); if (!m) return { error: "noreply" };
      try { return JSON.parse(m[0]); } catch (e) { return { error: "badjson" }; }
    }, rpcFailure);
  }
  // Limits belong to the signed-in account. Replaying a thread must never change them.
  var accountQuota = null, quotaRequest = null, quotaReadAt = 0, codexAcctCache = null;
  async function codexAccountMeta(expectedId) {
    if (codexAcctCache && Date.now() - codexAcctCache.at < 300000 && (!expectedId || codexAcctCache.id === expectedId)) return codexAcctCache;
    var meta = { id: expectedId || "", email: "", userId: "", plan: "", at: Date.now() };
    try {
      await LOC.ready;
      var raw = await LOC.read(home() + "/.codex/auth.json");
      var tok = JSON.parse(dec(raw))?.tokens || {};
      if (!expectedId || !tok.account_id || tok.account_id === expectedId) {
        if (tok.account_id) meta.id = tok.account_id;
        var jwt = String(tok.id_token || "").split(".")[1];
        if (jwt) {
          var b64 = jwt.replace(/-/g, "+").replace(/_/g, "/");
          while (b64.length % 4) b64 += "=";
          var claims = JSON.parse(dec(Uint8Array.from(atob(b64), c => c.charCodeAt(0))));
          var auth = claims["https://api.openai.com/auth"] || {};
          meta.email = claims.email || "";
          meta.userId = auth.chatgpt_user_id || auth.user_id || "";
          meta.plan = auth.chatgpt_plan_type || "";
        }
      }
    } catch (_) {}
    codexAcctCache = meta;
    return meta;
  }
  function refreshQuotaLabels() {
    for (const aid of window.TSU_TERM?.openSessionIds?.() || []) {
      if (aid.startsWith("cx:")) A.registeredExternal(aid)?.fire("status");
    }
  }
  // Reuse the host's last recorded sample while the first live read is pending.
  async function restoreWeeklyQuota() {
    try {
      const meta = await codexAccountMeta();
      if (!meta.id || accountQuota) return;
      const week = 7 * 86400000;
      const history = await LOC.readQuotaHistory("codex", {windowMs:week});
      if (accountQuota) return;
      const saved = history.findLast(row => row.accountId === meta.id && (!row.userId || row.userId === meta.userId) &&
        row.at > Date.now() - week && row.quota?.buckets?.some(b => b.name === "weekly"));
      const weekly = saved?.quota.buckets.find(b => b.name === "weekly");
      if (!Number.isFinite(weekly?.remaining) || !(Date.parse(weekly.reset) > Date.now())) return;
      accountQuota = {at:saved.at, accountId:meta.id, rl:{secondary:{
        window_minutes:10080, used_percent:Math.round(100 * (1 - weekly.remaining)), resets_at:Date.parse(weekly.reset) / 1000
      }}};
      refreshQuotaLabels();
    } catch (_) { /* A missing or corrupt sample must not block a live read. */ }
  }
  function readAccountQuota() {
    if (quotaRequest) return quotaRequest;
    if (Date.now() - quotaReadAt < 60000) return Promise.resolve(accountQuota);
    const restoring = !quotaReadAt && restoreWeeklyQuota();
    quotaReadAt = Date.now();
    async function retryQuota() {
      if (restoring) await restoring;
      quotaReadAt = Date.now() - 52000;
      // currentLimits checks the actual reset time even during a long outage.
      return accountQuota;
    }
    quotaRequest = cxRpc("account/rateLimits/read", {}).then(function (reply) {
      if (!reply?.result) return retryQuota();
      const accountId = reply.result.accountId || "";
      if (accountId && accountQuota?.accountId && accountQuota.accountId !== accountId) accountQuota = null;
      var limits = reply.result.rateLimitsByLimitId?.codex || reply.result.rateLimits;
      if (limits?.limitId && limits.limitId !== "codex") limits = null;
      function windowOf(w) {
        if (!w || !Number.isFinite(w.usedPercent) || !(w.windowDurationMins > 0)) return null;
        return { used_percent: w.usedPercent, window_minutes: w.windowDurationMins, resets_at: w.resetsAt };
      }
      var rl = limits && { primary: windowOf(limits.primary), secondary: windowOf(limits.secondary),
        plan_type: limits.planType, credits: limits.credits && { has_credits: limits.credits.hasCredits, unlimited: limits.credits.unlimited, balance: limits.credits.balance } };
      if (!rl?.primary && !rl?.secondary) return retryQuota();
      accountQuota = {rl, accountId, at: Date.now()};
      if (rl && LOC.recordQuota) {
        var acctId = reply.result.accountId || "";
        var snap = currentLimits();
        codexAccountMeta(acctId).then(function (meta) {
          LOC.recordQuota({
            connector: "codex",
            account: { id: acctId || meta.id, email: meta.email, userId: meta.userId, plan: rl.plan_type || meta.plan },
            quota: { buckets: snap?.buckets || [], credits: rl.credits || null },
          });
        }).catch(function () {});
      }
      return accountQuota;
    }, retryQuota).finally(function () {
      quotaRequest = null;
      refreshQuotaLabels();
    });
    return quotaRequest;
  }
  function currentLimits() {
    var rl = accountQuota?.rl;
    if (!rl) return null;
    var windows = [rl.primary, rl.secondary].filter(w => w && (!w.resets_at || w.resets_at * 1000 > Date.now()));
    var used = minutes => windows.find(w => w.window_minutes === minutes)?.used_percent ?? null;
    return {five: used(300), week: used(10080), at: accountQuota.at, buckets: windows.map(w => {
      var minutes = w.window_minutes;
      return {name: minutes === 10080 ? "weekly" : minutes % 60 ? minutes + "m" : minutes / 60 + "h",
        remaining: Math.min(1, Math.max(0, 1 - w.used_percent / 100)),
        reset: w.resets_at ? new Date(w.resets_at * 1000).toISOString() : null};
    })};
  }
  // 一连串请求（上一个回了再发下一个，都在同一条连接上：thread/resume 载入以后接着 thread/compact/start）；wait：最后一个回了以后接着等，
  //   等到这样的通知（如 "method":"thread/compacted"）再回（最多 secs 秒）。回最后一个请求的回答
  var CXSEQ_PL = CX_SOCKET_PL + String.raw`
    my @calls = @{decode_json($m)};
    my $wait = $pa;
    my $js = JSON::PP->new->canonical;
    my $n = 1;
    my $waiting = 0;
    while (1) {
      my ($o, $p) = rw(); next unless $o == 1;
      if ($waiting) { if ($p =~ /$wait/) { print $last, "\n"; exit 0 } next }
      next unless $p =~ /"id":(\d+)[,}]/ && $1 == $n;
      if (exists $js->decode($p)->{error}) { print $p, "\n"; exit 0 }
      if ($n == 1) { sw(q({"method":"initialized"})) }
      elsif (!@calls && $wait) { $last = $p; $waiting = 1; next }
      if (!@calls) { print $p, "\n"; exit 0 }
      my $c = shift @calls;
      sw($js->encode({id=>++$n, method=>$c->[0], params=>$c->[1]}));
    }`;
  function cxSeq(calls, wait, secs) {
    const native = windowsRpc(calls, wait, secs);
    if (native) return native;
    return LOC.exec({ cmd: "/usr/bin/perl -e " + shq(CXSEQ_PL) + " \"$HOME/.codex/app-server-control/app-server-control.sock\" " + shq(JSON.stringify(calls)) + " " + shq(wait || "") + " " + (secs || 8), timeout: ((secs || 8) + 5) * 1000 }).then(function (r) {
      var m = /\{[^\n]*\}/.exec(String(r && r.out || "")); if (!m) return { error: "noreply" };
      try { return JSON.parse(m[0]); } catch (e) { return { error: "badjson" }; }
    }, rpcFailure);
  }
  // Codex 的「写代码调工具」（code mode）里，tools.<名字>( 后面第一个字符串参数（"…" / '…' / `…`，模板里 ${常量} 按前面的 const 换上）
  function jsArg(code, fn) {
    var i = code.indexOf("tools." + fn + "(");
    if (i < 0) return "";
    return jsString(code.slice(i + fn.length + 7).trimStart(), code);
  }
  function jsString(s, code) {
    var qc = s.charAt(0), out = "";
    if (qc !== '"' && qc !== "'" && qc !== "`") return "";
    for (var k = 1; k < s.length; k++) {
      var c = s.charAt(k);
      if (c === "\\") { var n = s.charAt(k + 1); out += n === "n" ? "\n" : n === "t" ? "\t" : n === "r" ? "\r" : n; k++; continue; }
      if (c === qc) break;
      out += c;
    }
    if (qc === "`") {
      var vars = {};
      code.replace(/(?:const|let|var)\s+(\w+)\s*=\s*(["'])((?:(?!\2)[^\\]|\\.)*)\2/g, function (_, n, q, v) { vars[n] = v.replace(/\\(.)/g, "$1"); return _; });
      out = out.replace(/\$\{\s*(\w+)\s*\}/g, function (m, n) { return n in vars ? vars[n] : m; });
    }
    return out;
  }

  // ======== 会话列表 ========
  var LIST = [], byId = {}, scanning = null, lastScan = 0, scanError = "";
  var taskSources = ["cli", "vscode", "exec", "appServer"];
  var taskCacheKey = LOC.hostKey("tsu-cx-task-index-v1"), keptList = "";
  // Old tab layouts may contain segment IDs. They are aliases, never list entries.
  try { Object.keys(JSON.parse(localStorage.getItem("tsu-cx-heads") || "{}")).forEach(idOf); } catch (_) {}
  try {
    for (var cached of JSON.parse(localStorage.getItem(taskCacheKey) || "[]")) {
      if (!cached.id) continue;
      idOf(cached.path);
      byId[cached.id] = cached;
      LIST.push(cached);
    }
  } catch (_) {}
  function keepList() {
    try {
      var json = JSON.stringify(LIST.filter(x => x.listed).map(({live, ...entry}) => entry));
      if (json !== keptList) { localStorage.setItem(taskCacheKey, json); keptList = json; }
    } catch (_) {}
  }
  async function batchRead(calls) {
    if (windowsHost()) return Promise.all(calls.map(([method, params]) => cxRpc(method, params)));
    const socket = '"$HOME/.codex/app-server-control/app-server-control.sock"';
    const run = await LOC.exec({cmd:"/usr/bin/perl -e " + shq(CX_CATALOG_PL) + " " + socket + " batch/read " + shq(JSON.stringify(calls))});
    const replies = new Map();
    for (const line of run.out.trim().split("\n")) {
      if (!line) continue;
      const reply = JSON.parse(line);
      if ((reply.id == null || reply.id === 1) && reply.error) throw new Error(reply.error.message || reply.error);
      replies.set(reply.id, reply);
    }
    return calls.map((_, index) => replies.get(index + 2));
  }
  // Only low-priority, independent reads may share a connection. In particular
  // a write, a reconnect or a user action never waits for this timer.
  let pollBatch = null;
  function pollRead(method, params) {
    if (windowsHost()) return cxRpc(method, params);
    if (!pollBatch || pollBatch.length >= 32) {
      const batch = pollBatch = [];
      setTimeout(async () => {
        if (pollBatch === batch) pollBatch = null;
        let replies;
        try { replies = await batchRead(batch.map(item => item.call)); }
        catch (error) { replies = batch.map(() => rpcFailure(error)); }
        batch.forEach((item, index) => item.resolve(replies[index] || {error:"noreply"}));
      }, 40);
    }
    return new Promise(resolve => pollBatch.push({call:[method, params], resolve}));
  }
  // Follow every cursor. Compressed segments, internal threads and uncommitted
  // journal entries are not independent tasks.
  async function catalogPages() {
    const list = (archived, currentAccountOnly) => ["thread/list", {archived, currentAccountOnly, useStateDbOnly:true,
      sourceKinds:taskSources, sortKey:"updated_at", limit:100, cursor:null}];
    const calls = [list(false, true), list(true, true), list(false, false), list(true, false), ["thread/loaded/list", {limit:64, cursor:null}]];
    const pages = await batchRead(calls);
    const [activeOwned, archivedOwned, activeAll, archivedAll, loaded] = await Promise.all(calls.map(async ([method, params], i) => {
      const data = [], seen = new Set();
      let reply = pages[i];
      if (!Array.isArray(reply?.result?.data)) {
        if (i === 2 || i === 3) return null;
        throw new Error(reply?.error?.message || reply?.error || method);
      }
      while (true) {
        data.push(...reply.result.data);
        const cursor = reply.result.nextCursor;
        if (!cursor) return data;
        if (seen.has(cursor)) throw new Error("Repeated Codex task cursor");
        seen.add(cursor);
        reply = await cxRpc(method, {...params, cursor});
        if (!Array.isArray(reply?.result?.data)) throw new Error(reply?.error?.message || reply?.error || method);
      }
    }));
    const mergeAccount = (owned, all) => {
      if (!Array.isArray(all)) return owned;
      const seenIds = new Set(owned.map(t => t.id));
      const merged = owned.slice();
      for (const t of all) {
        if (seenIds.has(t.id)) continue;
        seenIds.add(t.id);
        merged.push({...t, readOnly: true});
      }
      return merged;
    };
    return [mergeAccount(activeOwned, activeAll), mergeAccount(archivedOwned, archivedAll), loaded];
  }
  // 最后一句（助手说的）：列表里第二行
  function readLast(f) {
    return LOC.read(f.path, { offset: Math.max(0, f.size - (48 << 10)), max: 48 << 10 }).then(function (b) {
      var ls = dec(b).split("\n"), last = "";
      for (var i = ls.length - 1; i >= 0 && !last; i--) {
        if (ls[i].indexOf('"assistant"') < 0 && ls[i].indexOf("task_complete") < 0) continue;
        try { var j = JSON.parse(ls[i]), p = j.payload || {}; if (j.type === "response_item" && p.type === "message" && p.role === "assistant") last = textOf(p.content); else if (j.type === "event_msg" && p.type === "task_complete") last = p.last_agent_message || ""; } catch (e) { /* 半行 */ }
      }
      return clip(computerCompletion(last) ?? last, 160);
    }, function () { return ""; });
  }
  // Look up rollout files only to open a task or show its last reply. A new
  // Ready task can already exist on the server before its first file is written.
  var rolloutDirs = new Map();
  async function rolloutFiles(threads) {
    var dirs = new Map(), files = new Map();
    for (var thread of threads) {
      if (!thread.path) continue;
      var dir = thread.path.slice(0, thread.path.lastIndexOf("/"));
      if (!dirs.has(dir)) dirs.set(dir, []);
      dirs.get(dir).push(thread);
    }
    await Promise.all(Array.from(dirs, async ([dir, rows]) => {
      var stamp = rows.map(t => t.path + ":" + t.updatedAt).join("|");
      var entry = rolloutDirs.get(dir);
      if (entry?.stamp !== stamp || rows.some(t => t.status?.type === "active")) {
        var items = await LOC.list(dir).catch(() => null);
        if (items) {
          var paths = new Map();
          items.forEach(f => {
            if (!f.dir && idOf(f.name)) paths.set(dir + "/" + f.name, f);
          });
          entry = {stamp: stamp, paths: paths};
          rolloutDirs.set(dir, entry);
        }
      }
      for (var row of rows) {
        var path = row.path;
        if (!entry?.paths.has(path) && entry?.paths.has(path + ".zst")) path += ".zst";
        var file = entry?.paths.get(path);
        if (file) files.set(row.id, {path: path, size: file.size});
      }
    }));
    for (var dir of rolloutDirs.keys()) if (!dirs.has(dir)) rolloutDirs.delete(dir);
    return files;
  }
  async function taskCatalog() {
    try {
      return await catalogPages();
    } catch (error) {
      if (error.message !== "noconn") throw error;
      // With the daemon stopped, use its on-disk index. Mark threads created by
      // another account as read-only so they remain browsable without writing.
      var query = "SELECT id,rollout_path AS path,updated_at AS updatedAt,cwd,model,reasoning_effort AS reasoningEffort,name,substr(preview,1,600) AS preview,archived,creator_account_id AS creatorAccountId"
        + " FROM threads WHERE source IN ('cli','vscode','exec','appServer') AND preview <> '' AND attached_thread_parent_id IS NULL ORDER BY updated_at_ms DESC, id DESC";
      var snapshot = LIST.filter(x => x.listed), snapshotReadOnly = new Map(snapshot.map(x => [x.id, !!x.readOnly]));
      var db = shq(home() + "/.codex/state_5.sqlite");
      var activeAccount = null;
      try {
        var authBuf = await LOC.read(home() + "/.codex/auth.json");
        activeAccount = (JSON.parse(dec(authBuf)).tokens || {}).account_id || null;
      } catch (_) {}
      var result = await LOC.exec({cmd: "sqlite3 -readonly -json " + db + " " + shq(query)});
      if (result.code) throw new Error("无法读取 Codex 会话索引");
      var rows = JSON.parse(result.out || "[]");
      var accounts = new Set(rows.map(r => r.creatorAccountId).filter(Boolean));
      if (accounts.size > 1 && !activeAccount && snapshot.length) {
        var cached = snapshot.map(x => ({id: x.id, path: x.path, name: x.named ? x.title : null, preview: x.dimTitle ? "" : x.title,
          updatedAt: x.mtime / 1000, cwd: x.cwd, model: x.model, reasoningEffort: x.reasoningEffort, archived: x.archived, readOnly: !!x.readOnly}));
        return [cached.filter(t => !t.archived), cached.filter(t => t.archived), []];
      }
      rows.forEach(r => {
        if (snapshotReadOnly.has(r.id)) r.readOnly = snapshotReadOnly.get(r.id);
        else if (activeAccount && r.creatorAccountId && r.creatorAccountId !== activeAccount) r.readOnly = true;
      });
      return [rows.filter(t => !t.archived), rows.filter(t => t.archived), []];
    }
  }
  function inputWait(status) {
    if (status?.type !== "active") return "";
    if (status.activeFlags?.includes("waitingOnApproval")) return "Waiting for approval";
    if (status.activeFlags?.includes("waitingOnUserInput")) return "Waiting for your answer";
    return "";
  }
  async function refreshTasks() {
    await LOC.ready;
    var sampledAt = Date.now();
    var [[active, archived, loaded], origins] = await Promise.all([
      taskCatalog(), LOC.list(LOC.info().home + "/Library/Application Support/Vibing Studio/verification-sessions").catch(() => [])
    ]);
    var verification = new Set(origins.map(entry => entry.name));
    var entries = new Map(), archivedIds = new Set(archived.map(t => t.id));
    active.concat(archived).forEach(t => entries.set(t.id, t));
    var listed = new Set(entries.keys());
    await Promise.all(loaded.map(async id => {
      var reply = await cxRpc("thread/read", {threadId: id, includeTurns: false}), t = reply.result?.thread;
      if (t && (listed.has(t.id) || taskSources.includes(t.source) && !t.attachedToThreadId && !t.parentThreadId)) entries.set(t.id, {...entries.get(t.id), ...t});
    }));
    var threads = Array.from(entries.values()), files = await rolloutFiles(threads);
    var out = threads.map(t => {
      var file = files.get(t.id), previous = byId[t.id];
      var name = (t.name?.trim() || t.preview?.trim() || "").split(/\r?\n/, 1)[0];
      var x = {id: t.id, verification: verification.has("cx-" + t.id), conn: "codex", live: null, listed: listed.has(t.id), archived: archivedIds.has(t.id), readOnly: !!t.readOnly,
        path: file?.path || (listed.has(t.id) ? t.path : null), size: file?.size || 0,
        mtime: t.updatedAt * 1000, cwd: t.cwd || "", model: t.model || "", reasoningEffort: t.reasoningEffort || "",
        title: name || "Untitled task", named: !!t.name, dimTitle: !name, last: previous?.last || ""};
      var state = t.status?.type;
      if (!x.readOnly && (state === "active" || state === "idle" || state === "systemError")) {
        var needsInput = inputWait(t.status);
        x.live = {kind: "codex", inputWait: needsInput, status: (needsInput || state === "systemError") ? "needs" : state === "active" ? "busy" : "idle", since: x.mtime, sampledAt: sampledAt};
      }
      return x;
    }).sort((a, b) => b.mtime - a.mtime);
    await Promise.all(out.filter(x => !x.archived && x.size && !x.path.endsWith(".zst")).slice(0, 12).map(async x => {
      var old = byId[x.id];
      if (!old || old.path !== x.path || old.size !== x.size || old.mtime !== x.mtime) x.last = await readLast(x);
    }));
    if (!on()) return LIST;
    LIST = out; byId = {};
    LIST.forEach(x => { byId[x.id] = x; A.registeredExternal("cx:" + x.id)?.adopt(x); });
    keepList();
    document.dispatchEvent(new Event("tsu-cx"));
    return LIST;
  }
  function scan(force) {
    if (!on()) { LIST = []; return Promise.resolve(LIST); }
    if (scanning) return scanning;
    if (!force && Date.now() - lastScan < 8000) return Promise.resolve(LIST);
    scanning = refreshTasks().then(rows => { scanError = ""; return rows; }).catch(error => {
      scanError = error.message || String(error);
      return LIST;
    }).finally(() => {
      lastScan = Date.now(); scanning = null;
      if (!LIST.length) document.dispatchEvent(new Event("tsu-cx"));
    });
    return scanning;
  }

  // ======== 一段会话：同 claude.js 的 Runtime（每种外壳只认这些）========
  var TOOL = { exec_command: "Bash", shell: "Bash", local_shell: "Bash", write_stdin: "TaskOutput", apply_patch: "Edit", update_plan: "TodoWrite", view_image: "Read", spawn_agent: "Agent", send_input: "SendMessage", tool_search: "ToolSearch" };
  const childIdPattern = new RegExp("^" + uuidPattern + "$", "i");
  function childThreadId(value) {
    return typeof value === "string" && childIdPattern.test(value) ? value.toLowerCase() : undefined;
  }
  function collaborationInput(args, target) {
    const readable = value => typeof value === "string" && !/^gAAAA[A-Za-z0-9_=-]{80,}$/.test(value) ? value : "";
    const raw = args.message || args.prompt || args.task, message = readable(raw);
    const receiver = args.receiverThreadIds?.length === 1 ? args.receiverThreadIds[0] : null;
    const id = childThreadId(args.agentThreadId || receiver);
    const inheritance = args.fork_turns ?? args.fork_context ?? args.forkTurns ?? args.forkContext;
    return { collaboration: true, target: String(target || args.target || ""),
      childThreadId:id, forked:inheritance === "all" ? true : inheritance === "none" ? false : forkRecords.get(id)?.forked,
      message, summary: readable(args.summary), protectedMessage: !!raw && !message,
      model: args.model, effort: args.reasoning_effort || args.reasoningEffort };
  }
  function agentCheckKind(name) {
    return name === "wait_agent" || name === "waitAgent" ? "wait" :
      name === "list_agents" || name === "listAgents" ? "list" : null;
  }
  function agentCheckResult(p, output) {
    const raw = (Array.isArray(output) ? output : [output]).map(block =>
      typeof block === "string" ? block : block?.text ?? JSON.stringify(block)).join("\n").trimEnd();
    p.detail = raw ? raw.split(/\r?\n/) : [];
    let data;
    try { data = JSON.parse(raw); } catch (_) { /* Aborted calls and older results can be plain text. */ }
    const failure = data?.error?.message || data?.error || (/^(?:aborted|failed|error|collab tool (?:failed|error))\b/i.test(raw.trim()) && raw.trim());
    if (failure) {
      p.status = "error";
      p.summary = p.error = typeof failure === "string" ? failure : JSON.stringify(failure);
      return;
    }
    p.status = "done";
    if (p.agentCheck === "list" && Array.isArray(data?.agents)) {
      const counts = new Map();
      for (const agent of data.agents) {
        const value = agent?.agent_status;
        // States with a payload use an externally tagged enum, e.g. {completed: "..."}.
        const tags = value && typeof value === "object" ? Object.keys(value) : [];
        const state = typeof value === "string" ? value : tags.length === 1 ? tags[0] : "";
        if (state) counts.set(state, (counts.get(state) || 0) + 1);
      }
      const n = data.agents.length;
      p.summary = [n + (n === 1 ? " agent" : " agents"), ...Array.from(counts, ([state, count]) => count + " " + state)].join(" · ");
    } else if (p.agentCheck === "wait" && data?.timed_out === true) {
      p.summary = "Timed out";
    } else {
      p.summary = typeof data?.message === "string" ? data.message : (!data && raw) || (raw ? "Completed" : "No output");
    }
  }
  function scriptCall(code) {
    var source = code.trim().replace(/^\/\/\s*@exec:[^\n]*\n/, "").trim();
    // Prefer the expression which returned the result over setup on the same line.
    var description = source.split("\n").find(line => line.trim() && !line.trimStart().startsWith("//"));
    var lastLine = source.slice(source.lastIndexOf("\n") + 1).trim();
    var writes = /(?:^|;)[ \t]*(text\()/g, call, start = -1;
    while ((call = writes.exec(lastLine))) start = writes.lastIndex - call[1].length;
    if (start >= 0) {
      var statement = lastLine.slice(start).replace(/;$/, "");
      var single = /^text\(\s*(?:await\s+)?(.+)\)$/.exec(statement);
      description = single && !statement.includes(");") ? single[1] : statement;
    }
    return {name: "Code", input: {description: clip(description || source, 140), language: "javascript", code: code}};
  }
  const changesAPI = window.TSU_CODEX_CHANGES;
  const patchPath = changesAPI.resolve;
  function patchPart(patch, cwd, fromScript) {
    const files = Array.from(patch.matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm), m => m[1].trim());
    const first = files[0] || "";
    const unresolved = fromScript && first.includes("${");
    const leaf = first.split(/[\\/]/).pop();
    return {name: "Edit", input: {files, patch, file_path: unresolved ? "" : patchPath(first, cwd),
      patchLabel: unresolved && !leaf.includes("${") ? leaf : ""}};
  }
  // Native executor IDs can differ from the enclosing code cell. Match exact
  // destinations before inferring an owner, and never steal a sibling's edit.
  function matchesPatch(input, changes) {
    if (input.files?.length !== changes.length) return false;
    const remaining = changes.slice();
    return input.files.every(raw => {
      const suffix = raw.slice(raw.lastIndexOf("}") + 1).replace(/^(?:\.\/|\/)+/, "");
      let match = remaining.find(change => change.path === raw);
      if (!match) {
        const candidates = remaining.filter(change => suffix && change.path.endsWith("/" + suffix));
        if (candidates.length !== 1) return false;
        match = candidates[0];
      }
      remaining.splice(remaining.indexOf(match), 1);
      return true;
    });
  }
  function recordPatch(part, item, changes) {
    part.recordedPatch = true;
    const status = String(item.status || "").toLowerCase();
    if (item.success === false || ["declined","failed","rejected"].includes(status)) {
      part.status = "error";
      part.input.files = changes.map(e => e.path);
      part.input.file_path = part.input.files[0];
      part.error = item.error?.message || item.stderr || "Patch " + (status || "failed");
    } else if (status === "inprogress" || status === "in_progress" || status === "interrupted") {
      part.status = status === "interrupted" ? "interrupted" : "running";
      part.input.file_path = changes[0]?.path;
    } else {
      part.status = "done";
      changesAPI.describe(part, changes);
    }
  }
  // 一次工具调用 → Paimon 的一格：名字对到 Claude Code 那一套（筛选、外壳都认），参数放进 input
  function toolPart(p, cwd) {
    var name = p.name || "", args = {}, input = {};
    if (p.type === "function_call") { try { args = JSON.parse(p.arguments || "{}") || {}; } catch (e) { args = { raw: p.arguments }; } }
    if (p.type === "web_search_call") {
      var ac = p.action || {};
      if (ac.type === "open_page" || ac.type === "find_in_page") return { name: "WebFetch", input: { url: ac.url || "", prompt: ac.pattern || "" } };
      return { name: "web_search", input: { query: ac.query || (ac.queries || [])[0] || "", queries: ac.queries || [] } };
    }
    if (p.type === "local_shell_call") { var cm = (p.action && p.action.command) || []; return { name: "Bash", input: { command: Array.isArray(cm) ? cm.join(" ") : String(cm) } }; }
    if (p.type === "tool_search_call") return { name: "ToolSearch", input: { query: (p.arguments && p.arguments.query) || "" } };
    if (p.namespace && /^mcp__/.test(p.namespace)) return { name: p.namespace.replace(/_+$/, "") + "__" + name.replace(/^_+/, ""), input: args };
    if (!p.namespace || p.namespace === "collaboration") {
      const agentCheck = agentCheckKind(name);
      if (agentCheck) return {name, input:args, agentCheck};
      if (name === "spawn_agent") return {name:"Agent", input:collaborationInput(args, args.task_name)};
      if (name === "followup_task" || name === "send_message") return {name, input: collaborationInput(args)};
    }
    if (p.type === "custom_tool_call" && name === "apply_patch") {
      return patchPart(p.input || "", cwd, false);
    }
    if (p.type === "custom_tool_call" && name === "exec") { // 写一段脚本调别的工具（Codex 的 code mode）：按它调的第一个工具来叫
      var code = p.input || "", calls = /tools\.(\w+)\s*\(/g, inner = calls.exec(code), q = function (k) { var r = new RegExp(k + '\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"').exec(code); try { return r ? JSON.parse('"' + r[1] + '"') : ""; } catch (e) { return r ? r[1] : ""; } };
      var iname = inner ? inner[1] : "";
      if (inner && calls.test(code)) return scriptCall(code);
      if (iname === "exec_command") {
        var field = /(?:[,{]\s*)(?:cmd|"cmd"|'cmd')\s*:\s*/g;
        field.lastIndex = inner.index + inner[0].length;
        var found = field.exec(code);
        var cmd = found && jsString(code.slice(field.lastIndex), code);
        return cmd ? { name: "Bash", input: { command: cmd } } : scriptCall(code);
      }
      if (iname === "write_stdin") { var sm = /session_id\s*:\s*(\d+)/.exec(code); return sm ? { name: "TaskOutput", input: { task_id: sm[1], chars: q("chars") } } : scriptCall(code); }
      if (iname === "web__run") return q("q") ? { name: "web_search", input: { query: q("q") } } : { name: "WebFetch", input: { url: q("ref_id") || q("url") } };
      if (iname === "apply_patch") return patchPart(jsArg(code, "apply_patch"), cwd, true);
      if (iname === "view_image") {
        const field = /^\s*\{\s*(?:path|"path"|'path')\s*:\s*([\s\S]+?)\s*\}\s*\)/.exec(code.slice(inner.index + inner[0].length));
        if (!field) return scriptCall(code);
        const expr = field[1].trim();
        const literal = /^(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`[^`$]*`)$/.test(expr);
        if (literal) return {name:"Read", input:{file_path:jsString(expr, code)}};
        const suffix = /\+\s*(["'])[^"']*\/([^/'"]+)\1$/.exec(expr);
        return suffix ? {name:"Read", input:{imageLabel:suffix[2]}} : scriptCall(code);
      }
      return scriptCall(code);
    }
    if (name === "sleep" && Number.isFinite(args.duration_ms) && args.duration_ms > 0) {
      const ms = args.duration_ms;
      const duration = ms % 3600000 === 0 ? ms / 3600000 + "h" : ms % 60000 === 0 ? ms / 60000 + "m" : ms < 1000 ? ms + "ms" : ms / 1000 + "s";
      return { name, input: { ...args, description: duration } };
    }
    var mapped = TOOL[name] || name;
    if (mapped === "Bash") input = { command: args.cmd || (Array.isArray(args.command) ? args.command.join(" ") : args.command) || "", workdir: args.workdir || "" };
    else if (mapped === "TaskOutput") input = { task_id: String(args.session_id || ""), chars: args.chars || "" };
    else if (mapped === "TodoWrite") input = { todos: (args.plan || []).map(function (x) { return { content: x.step, status: x.status }; }) };
    else if (mapped === "Read") input = { file_path: args.path || "" };
    else if (mapped === "Agent") input = collaborationInput(args, args.task_name);
    else input = args;
    return { name: mapped, input: input };
  }
  // 工具的结果：去掉 Codex 包在外面的那层（Chunk ID、Wall time……），取出输出和退出码
  //   还没跑完的命令（exec_command 到时间先返回）：「Process running with session ID 72507」/ code mode 里 "session_id":72507 → sess（之后 write_stdin 接着等它）
  function outputOf(o) {
    var s = typeof o === "string" ? o : Array.isArray(o) ? o.map(function (b) { return b && (b.text || b.output || "") || ""; }).join("\n") : o && typeof o === "object" ? (o.output || o.content || JSON.stringify(o)) : "";
    var code = null, sess = null, m;
    try { var j = JSON.parse(s); if (j && typeof j === "object") { if (j.metadata && j.metadata.exit_code !== undefined) code = j.metadata.exit_code; if (j.exit_code !== undefined) code = j.exit_code; if (j.session_id != null && j.chunk_id) sess = j.session_id; if (typeof j.output === "string") s = j.output; } } catch (e) { /* 不是 JSON */ }
    if ((m = /Process exited with code (-?\d+)/.exec(s))) code = +m[1];
    else if ((m = /Process running with session ID (\d+)/.exec(s))) sess = +m[1];
    if ((m = /\nOutput:\n([\s\S]*)$/.exec(s))) s = m[1];
    // code mode：脚本里每调一次工具一段 {"chunk_id":…,"exit_code":0 或 "session_id":N,…,"output":"…"}——各自换成它的输出（脚本自己打的字原样留着）
    s = s.replace(/\{"chunk_id":[^\n]*?"output":"((?:[^"\\]|\\.)*)"\}/g, function (w, body) {
      var ec = /"exit_code":(-?\d+)/.exec(w), sd = /"session_id":(\d+)/.exec(w);
      if (ec) { code = +ec[1]; sess = null; } else if (sd) sess = +sd[1];
      try { return JSON.parse('"' + body + '"'); } catch (e) { return body; }
    });
    return { text: String(s || ""), code: code, sess: code === null ? sess : null };
  }
  function result(p, o, endedAt) {
    if (Number.isFinite(endedAt) && Number.isFinite(p.t0)) p.secs = Math.max(0, (endedAt - p.t0) / 1000);
    if (p.agentCheck) return agentCheckResult(p, o);
    if (p.name === "wait") {
      const raw = (Array.isArray(o) ? o : [o]).map(b => typeof b === "string" ? b : b?.text || "").join("\n");
      const duration = /^Wall time:?\s*([\d.]+)\s*seconds?/im.exec(raw);
      const header = /^Script (running|completed|failed|terminated)\b/i.exec(raw);
      const body = header ? raw.replace(/^Script [^\n]*(?:\nWall time[^\n]*)?(?:\nOutput:[^\S\n]*)?\n?/, "") : raw;
      const r = outputOf(body), failed = header?.[1] === "failed" || (r.code != null && r.code !== 0);
      p.status = failed ? "error" : "done";
      p.summary = (failed ? "Failed" : header?.[1] === "running" ? "Still running" : header?.[1] === "terminated" ? "Terminated" : "Finished waiting") + (duration ? " · " + duration[1] + "s" : "");
      p.detail = [];
      if (r.sess != null) p.detail.push("Terminal session " + r.sess);
      if (r.code != null) p.detail.push("Exit code " + r.code);
      if (r.text.trim()) p.detail = p.detail.concat(r.text.trimEnd().split(/\r?\n/));
      else p.detail.push("No new output");
      return;
    }
    if (p.name === "Code" && p.input.language === "javascript") {
      var blocks = Array.isArray(o) ? o : [o], output = [], failed = false;
      blocks.forEach(function (block) {
        var raw = typeof block === "string" ? block : block?.text;
        if (typeof raw !== "string") {
          if (block?.type === "input_image" || block?.type === "image") output.push("Image");
          return;
        }
        if (/^Script (completed|failed|running)\b/.test(raw)) {
          failed = failed || /^Script failed\b/.test(raw);
          raw = raw.replace(/^Script (?:completed|failed|running)[^\n]*\n(?:Wall time[^\n]*\n)?(?:Output:\s*\n|Output:\s*$)/, "");
        }
        var frame;
        try { frame = JSON.parse(raw); } catch (e) { /* plain script output */ }
        if (frame?.chunk_id && typeof frame.output === "string") {
          if (frame.session_id != null) output.push("Terminal session " + frame.session_id);
          else if (frame.exit_code != null) output.push("Exit code " + frame.exit_code);
          raw = frame.output;
        }
        if (raw.trim()) output.push(raw.trimEnd());
      });
      p.status = failed ? "error" : "done";
      p.detail = output.length ? output.join("\n").replace(/\r/g, "").split("\n") : [];
      if (failed) p.error = p.detail.find(line => line.trim()) || "Script failed";
      return;
    }
    var r = outputOf(o), lines = r.text.replace(/\r/g, "").split("\n");
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    p.exitCode = r.code;
    var err = r.code !== null && r.code !== 0;
    if (p.input.collaboration) {
      let receipt;
      try { receipt = JSON.parse(r.text); } catch (_) { /* Some collaboration tools return plain text. */ }
      const error = receipt?.error?.message || receipt?.error || (err || /^(?:error\b|failed\b|aborted\b|collab tool (?:failed|error)\b)/i.test(r.text.trim()) ? r.text.trim() : "");
      if (error || err) {
        p.status = "error";
        p.error = typeof error === "string" && error || "Tool call failed";
      } else {
        p.status = "done";
        p.input.acknowledged = true;
        if (typeof receipt?.task_name === "string") p.input.target = receipt.task_name;
        const child = childThreadId(receipt?.agent_id);
        if (child && !p.input.childThreadId) p.input.childThreadId = child;
      }
      return;
    }
    if (r.sess !== null && p.name === "Bash") { p.status = "running"; p.sess = r.sess; p.detail = lines.slice(-400); return; } // 还在跑：之后等它的输出接在这里（Codex 自己也是这样显示）
    p.status = err ? "error" : "done";
    if (err) { p.error = (lines.filter(Boolean).slice(-1)[0] || "exit code " + r.code).slice(0, 300); p.detail = lines; return; }
    if (p.name === "Edit") {
      const edits = changesAPI.literal(p.input.patch, p.cwd);
      if (edits.length) changesAPI.describe(p, edits);
      else p.summary = "Patch applied";
      return;
    }
    if (p.name === "Read") {
      const image = Array.isArray(o) && o.find(b => typeof b?.image_url === "string" && b.image_url.startsWith("data:image/"));
      if (image) {
        const comma = image.image_url.indexOf(",");
        if (comma > 0 && image.image_url.slice(0,comma).endsWith(";base64")) {
          p.img = {media_type:image.image_url.slice(5,comma - 7), data:image.image_url.slice(comma + 1)};
        }
      } else if (p.input?.file_path && /\.(?:png|jpe?g|gif|webp|bmp|ico|svg|avif)$/i.test(p.input.file_path)) {
        p.img = {path: p.input.file_path};
      }
      p.summary = "Viewed image";
      return;
    }
    if (p.name === "web_search") { p.summary = "Did 1 search"; p.detail = lines.slice(0, 60); return; }
    if (p.name === "WebFetch") { p.summary = lines[0] ? lines[0].slice(0, 160) : "Done"; p.detail = lines.slice(0, 200); return; }
    if (p.name === "TodoWrite") { p.summary = "Updated plan"; return; }
    if (p.name === "Agent") { p.summary = lines[0] ? lines[0].slice(0, 200) : "Done"; p.detail = lines.slice(0, 200); return; }
    p.detail = p.name === "Bash" ? lines : lines.slice(0, 400);
  }

  // Map app-server history into the same transcript rows as the live event stream.
  function queueTime(id) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab]/i.test(id) ?
      parseInt(id.slice(0,13).replace("-", ""),16) : 0;
  }
  function setTurnFailure(row, error, turnId) {
    // The journal and app-server can date the same row differently. A failure
    // belongs to the turn, even when its message is identical to the next one.
    if (turnId && turnId !== "?") row.codexErrorTurn = turnId;
    row.error = error?.message || "Codex turn failed";
    const code = error?.codex_error_info ?? error?.codexErrorInfo;
    row.usageWarning = code === "usage_limit_exceeded" || code === "usageLimitExceeded" ||
      (!code && /^you[’']ve hit your usage limit/i.test(row.error));
  }
  function historyTurn(turn, aid) {
    var start = (turn.startedAt || turn.completedAt || 0) * 1000, rows = [], row;
    function append(ask, images, at) {
      row = {ask: ask, images: images, parts: [], at: at, cont: !ask && !images.length};
      rows.push(row);
    }
    for (var item of turn.items) {
      var at = item.startedAtMs || start;
      if (item.type === "userMessage") {
        var user = userOf(item.content.map(b => b.type === "image" ? {type:"input_image", image_url:b.url} : b));
        user.images.push(...item.content.filter(b => b.type === "localImage").map(b => ({path:b.path})));
        user.text = answerDisplayText(user.text);
        if (!synthetic(user.text) && (user.text.trim() || user.images.length)) {
          append(user.text, user.images, at);
          if (item.clientId) row.clientMessageId = item.clientId;
          if (item.clientId && window.TSU_CLIPS?.peerMessage(user.text)) row.peerClientId = item.clientId;
        }
        continue;
      }
      if (item.type === "hookPrompt") continue;
      if (item.type === "contextCompaction") { rows.push({at:at, compact:{}}); row = null; continue; }
      if (!row) append("", [], at);
      if (item.type === "agentMessage" || item.type === "plan") {
        const title = item.type === "agentMessage" ? computerCompletion(item.text) : null;
        if (title !== null) recordComputerCompletion(row, title, at, item.id);
        else row.parts.push(questionPart(item.id,item.questions,at,aid) || {kind:"text", text:item.text, whole:true, at:at, phase:item.phase === "final_answer" ? "final" : item.phase === "commentary" ? "progress" : ""});
      } else if (item.type === "reasoning") {
        var summary = (item.summary || []).join("\n\n");
        if (summary) row.thinking = [row.thinking, summary].filter(Boolean).join("\n\n");
        row.thought = Math.max(1, row.thought || 0, Math.round(((item.completedAtMs || at) - at) / 1000));
      } else {
        var name = item.tool || item.name || item.type, input = item.arguments || {}, output = null;
        if (item.type === "commandExecution") { name = "Bash"; input = {command:item.command, workdir:item.cwd}; output = item.aggregatedOutput; }
        else if (item.type === "fileChange") { name = "Edit"; input = {}; }
        else if (item.type === "webSearch") { name = "web_search"; input = {query:item.query || item.action?.query || ""}; }
        else if (item.type === "imageView") { name = "Read"; input = {file_path:item.path}; }
        else if (item.type === "subAgentActivity" && ["started", "interacted", "completed"].includes(item.kind)) {
          name = item.kind === "started" ? "Agent" : item.kind === "completed" ? "Agent completed" : "Agent interaction";
          input = collaborationInput(item, item.agentPath || item.agentThreadId);
          input.acknowledged = true;
        }
        else if (item.type === "collabAgentToolCall") {
          name = item.tool === "spawnAgent" ? "Agent" : TOOL[item.tool] || item.tool;
          if (item.tool === "wait") name = "wait_agent";
          input = name === "Agent" || name === "send_message" || name === "followup_task" ?
            collaborationInput(item, item.receiverThreadIds?.join(", ")) :
            {description:item.prompt, ids:item.receiverThreadIds};
          if (input.collaboration) input.acknowledged = item.status === "completed";
          if (agentCheckKind(name)) {
            input = item.arguments || (item.receiverThreadIds?.length ? {ids:item.receiverThreadIds} : {});
            output = item.error || item.output || (Object.keys(item.agentsStates || {}).length ? item.agentsStates : null);
          }
        }
        else if (item.type === "mcpToolCall") { name = "mcp__" + item.server + "__" + item.tool; output = item.error || item.result?.content; }
        else if (item.type === "dynamicToolCall") { output = item.contentItems; }
        else { output = item.output || item.review || null; }
        var part = {kind:"tool", name:name, input:input, id:item.id, t0:at, turn:row, status:"done"};
        if (item.type === "fileChange") {
          const changes = changesAPI.recorded(item.changes, item.cwd || turn.cwd);
          if (changes.length) recordPatch(part, item, changes);
        }
        if (item.type === "imageView") {
          if (item.path) part.img = {path: item.path};
          part.summary = "Viewed image";
        }
        const agentCheck = agentCheckKind(name);
        if (agentCheck && (!item.namespace || item.namespace === "collaboration")) part.agentCheck = agentCheck;
        if (output != null) result(part, part.agentCheck || name === "wait" ? output : typeof output === "string" ? output : JSON.stringify(output), item.completedAtMs);
        if (item.durationMs != null) part.secs = item.durationMs / 1000;
        if (item.status === "interrupted" || (item.status === "inProgress" && turn.status === "interrupted" && item.exitCode == null)) {
          part.status = "interrupted";
          const ended = item.completedAtMs ?? (turn.completedAt && turn.completedAt * 1000);
          if (item.durationMs == null && ended && item.startedAtMs != null) part.secs = Math.max(0, (ended - item.startedAtMs) / 1000);
        } else if (item.status === "failed" || item.exitCode || item.result?.isError === true || item.success === false || (item.type === "mcpToolCall" && item.error)) {
          part.status = "error";
          if (part.agentCheck && !part.error) part.error = item.error?.message || (typeof item.error === "string" ? item.error : "Failed");
        }
        else if (item.status === "inProgress") part.status = "running";
        row.parts.push(part);
      }
      row.last = item.completedAtMs || at;
    }
    if (row && turn.status === "interrupted") {
      row.error = "Interrupted · Codex";
      if (turn.completedAt) row.last = turn.completedAt * 1000;
    } else if (row && turn.status === "failed") {
      setTurnFailure(row,turn.error,turn.id);
      if (turn.completedAt) row.last = turn.completedAt * 1000;
    } else if (row && turn.completedAt) {
      row.last = turn.completedAt * 1000;
      row.stats = {secs: Math.max(1, Math.round((turn.durationMs ?? row.last - row.at) / 1000)), verb:"Worked", at:row.last};
    }
    return rows;
  }
  // Codex writes the forked context into a new child's rollout, but its UI transcript
  // starts at the child session_meta's ordinal. Count on the file host (also over SSH).
  const childBoundaryPython = String.raw`import io, json, os, sys

from contextlib import contextmanager

@contextmanager
def open_journal(path):
    if not os.path.isfile(path) and os.path.isfile(path + ".zst"):
        path += ".zst"
    if path.endswith(".zst"):
        try:
            from compression import zstd
        except ImportError:
            try:
                import zstandard as zstd
            except ImportError:
                import subprocess
                proc = subprocess.Popen(["zstd", "-dc", "--", path], stdout=subprocess.PIPE)
                try:
                    yield proc.stdout
                finally:
                    proc.stdout.close()
                    if proc.poll() is None:
                        proc.terminate()
                    proc.wait()
                return
        with zstd.open(path, "rb") as stream, io.BufferedReader(stream) as reader:
            yield reader
    else:
        with open(path, "rb") as reader:
            yield reader

def metadata(path, sid, boundary):
    with open_journal(path) as f:
        header = f.readline()
        if not header.endswith(b"\n"):
            return {"start": -1}
        record = json.loads(header)
        meta = record["payload"]
        if record["type"] != "session_meta" or sid not in (meta.get("id"), meta.get("session_id")):
            raise ValueError("Invalid Codex session header")
        source = meta.get("source")
        spawn = source.get("subagent", {}).get("thread_spawn") if isinstance(source, dict) else None
        if meta.get("thread_source") != "subagent" and not isinstance(spawn, dict):
            return {"start": 0, "child": False}
        parent = meta.get("forked_from_id")
        data = {"child": True, "start": 0, "at": meta.get("timestamp"),
                "label": meta.get("agent_path") or (spawn or {}).get("agent_path"),
                "parent": parent or meta.get("parent_thread_id") or (spawn or {}).get("parent_thread_id")}
        if parent and not boundary:
            return dict(data, forked=True)
        # A logical continuation's ordinal is relative to the original thread, not this segment.
        # Its earlier authored turns are paged through the native thread API.
        if meta.get("history_base"):
            if parent:
                data["forked"] = True
            return data
        second = f.readline()
        if not second.endswith(b"\n"):
            return dict(data, start=-1, **({"forked": True} if parent else {}))
        copied = json.loads(second)["type"] == "session_meta"
        data["forked"] = bool(parent or copied)
        if not boundary or not copied:
            return data
        pos = len(header) + len(second)
        ordinal = meta.get("subagent_history_start_ordinal")
        if isinstance(ordinal, int) and ordinal >= 2:
            remaining = ordinal - 2
            while remaining:
                block = f.read(256 * 1024)
                if not block:
                    return dict(data, start=-1)
                count = block.count(b"\n")
                if count < remaining:
                    remaining -= count
                    pos += len(block)
                    continue
                i = -1
                for _ in range(remaining):
                    i = block.index(b"\n", i + 1)
                return dict(data, start=pos + i + 1)
            return dict(data, start=pos)
        # Older copied rollouts may lack an ordinal. A native event addressed to
        # this child establishes the first owned turn; otherwise wait for more.
        turn = None
        while True:
            line = f.readline()
            if not line.endswith(b"\n"):
                return dict(data, start=-1)
            event = json.loads(line)
            payload = event["payload"]
            if event["type"] == "event_msg" and payload.get("type") == "task_started":
                turn = pos
            if payload.get("thread_id") == sid:
                return dict(data, start=pos if turn is None or payload.get("type") == "thread_settings_applied" else turn)
            pos += len(line)

def unread_candidates(path, start, end):
    questions = {}
    with open_journal(path) as source:
        if source.seekable():
            # A previous snapshot can end in the middle of an append.
            while start:
                pos = max(0, start - 65536)
                source.seek(pos)
                newline = source.read(start - pos).rfind(b"\n")
                start = pos if newline < 0 else pos + newline + 1
                if newline >= 0:
                    break
            source.seek(start)
        else:
            remaining = start
            while remaining:
                chunk = source.read(min(remaining, 256 * 1024))
                if not chunk:
                    return []
                remaining -= len(chunk)
        for line in source:
            start += len(line)
            if end >= 0 and start > end:
                break
            if b'"response_item"' not in line[:256] and b'"event_msg"' not in line[:256]:
                continue
            if b'"questions"' not in line and b'"request_user_input_async"' not in line:
                continue
            try:
                event = json.loads(line)
                p = event["payload"]
                if event["type"] == "response_item" and p.get("type") == "function_call" and p.get("name") == "request_user_input_async":
                    key, fields = p.get("call_id"), json.loads(p["arguments"]).get("questions")
                elif event["type"] == "event_msg" and p.get("type") in ("item_completed", "agent_message"):
                    item = p.get("item", p)
                    key, fields = item.get("id") or item.get("item_id"), item.get("questions")
                else:
                    continue
                if key and isinstance(fields, list):
                    fields = [q for q in fields if isinstance(q, dict) and isinstance(q.get("title"), str) and q["title"].strip()]
                    if fields:
                        questions.setdefault(key, [key, fields, event.get("timestamp")])
            except (AttributeError, KeyError, TypeError, ValueError):
                continue
    return list(questions.values())

def logical_ranges(path, sid, end):
    from pathlib import Path
    path = Path(path)
    root = next((p.parent for p in path.parents if p.name in ("sessions", "archived_sessions")), None)
    seen = set()
    def visit(path, end):
        if path in seen:
            raise ValueError("Cycle in Codex history")
        seen.add(path)
        with open_journal(str(path)) as f:
            meta = json.loads(f.readline())["payload"]
        owner = meta.get("id") or meta["session_id"]
        if len(seen) == 1 and sid not in (owner, meta.get("session_id")):
            raise ValueError("Unexpected Codex session header")
        base = meta.get("history_base")
        if base and root:
            parent = base["thread_id"]
            for directory in ("sessions", "archived_sessions"):
                match = next((f for f in (root / directory).rglob("*" + parent + ".jsonl*")
                              if f.name.endswith((".jsonl", ".jsonl.zst"))), None)
                if match:
                    yield from visit(match, base["end_byte_offset"])
                    break
            else:
                raise FileNotFoundError(parent)
        floor = metadata(str(path), owner, True)["start"]
        if floor < 0:
            raise ValueError("Incomplete session boundary")
        yield str(path), floor, end
    yield from visit(path, end)

def transcript_frames(ranges):
    import base64, gzip
    # Compact on the host. Keep all fields used by the transcript, including image
    # attachments and compaction details, without transferring copied model inputs.
    frame = bytearray()
    def flush():
        if frame:
            print(base64.b64encode(gzip.compress(frame, compresslevel=1)).decode(), flush=True)
            frame.clear()
    for path, start, end in ranges:
        with open_journal(path) as f:
            if f.seekable():
                f.seek(start)
            else:
                left = start
                while left:
                    data = f.read(min(left, 262144))
                    if not data: raise EOFError(path)
                    left -= len(data)
            pos = start
            while end < 0 or pos < end:
                line = f.readline()
                if not line:
                    if end >= 0 and pos < end: raise EOFError(path)
                    break
                pos += len(line)
                if not line.endswith(b"\n") or (end >= 0 and pos > end): break
                event = json.loads(line)
                kind, source = event["type"], event["payload"]
                if kind == "compacted":
                    history = source.get("replacement_history")
                    data = {k:source[k] for k in ("message","retained_context") if k in source}
                    if isinstance(history, list):
                        messages = [v for v in history if v.get("type") == "message"]
                        data["retainedMessages"] = len(messages)
                        if not any(m.get("text","").strip() for role in ("user_messages","assistant_messages")
                                   for m in (source.get("retained_context") or {}).get(role, [])):
                            data["replacement_history"] = [{"type":"message","role":v.get("role"),
                                "content":[{"text":b["text"]} for b in v.get("content",[]) if isinstance(b.get("text"),str)]}
                                for v in messages]
                    event["payload"] = data
                elif kind == "session_meta":
                    event["payload"] = {"cwd":source.get("cwd")}
                elif kind == "response_item" and source.get("type") == "reasoning":
                    event["payload"] = {"type":"reasoning","summary":source.get("summary")}
                elif kind not in ("response_item","event_msg","turn_context"):
                    continue
                else:
                    frame.extend(line)
                    if len(frame) >= 524288: flush()
                    continue
                frame.extend(json.dumps(event, ensure_ascii=False, separators=(",",":")).encode() + b"\n")
                if len(frame) >= 524288: flush()
    flush()

if sys.argv[1] in ("questions", "frames"):
    path, sid = sys.argv[2:4]
    start, end = map(int, sys.argv[4:])
    ranges = logical_ranges(path, sid, end) if start < 0 else [(path,start,end)]
    if sys.argv[1] == "frames":
        transcript_frames(ranges)
    else:
        print(json.dumps([q for segment,lo,hi in ranges for q in unread_candidates(segment,lo,hi)]))
elif sys.argv[1] == "bound":
    print(json.dumps(metadata(sys.argv[2], sys.argv[3], True)))
else:
    result = {}
    for sid, path in json.loads(sys.argv[2]):
        try:
            result[sid] = metadata(path, sid, False)
        except (OSError, ImportError, ValueError):
            pass
    print(json.dumps(result))`;
  const forkRecords = new Map();
  function forkFromThread(t) {
    const spawn = t?.source?.subAgent?.thread_spawn;
    if (!t || t.threadSource !== "subagent" && !spawn) return;
    return {child:true, forked:"forkedFromId" in t ? !!t.forkedFromId : undefined,
      parent:t.forkedFromId || t.parentThreadId || spawn?.parent_thread_id,
      at:t.createdAt ? t.createdAt * 1000 : undefined, label:spawn?.agent_path};
  }
  // A count-only append starts at a verified turn boundary. It must neither
  // decompress the old transcript nor replace its complete frame cache.
  async function readFilterFrames(path, sid, cut, current, accept, from) {
    const st = await LOC.stat(path);
    if (!st) throw new Error("找不到会话记录");
    const scope = LOC.hostKey("cx-filter-prefix-v1:" + path);
    let [meta, ...frames] = from == null ? await LOC.cachedHistory(scope).catch(() => []) : [];
    let start = from ?? -1;
    if (meta && cut === meta.cut && st.size === meta.size && st.mtime === meta.mtime) {
      frames.forEach(accept);
      return;
    }
    if (meta?.cut > 0 && meta.cut <= cut && st.size >= meta.size && (st.size > meta.size || st.mtime === meta.mtime)) {
      const tail = new Uint8Array(await LOC.read(path, {offset:meta.cut-meta.tail.length, max:meta.tail.length}));
      if (tail.length === meta.tail.length && tail.every((b,i) => b === meta.tail[i])) start = meta.cut;
    }
    if (!current()) return;
    if (start < 0) frames = [];
    else frames.forEach(accept);
    if (start < 0 || start !== cut) await new Promise((resolve,reject) => {
      let partial = "", errors = "";
      const proc = LOC.proc({argv:["python3","-c",childBoundaryPython,"frames",path,sid,String(start),String(cut)]}, (chunk, stderr) => {
        if (!current()) { proc.kill(); return; }
        if (stderr) { errors = (errors + chunk).slice(-2000); return; }
        const lines = (partial + chunk).split("\n");
        partial = lines.pop();
        for (const line of lines) if (line) {
          if (from == null) frames.push(line);
          accept(line);
        }
      }, (code, reason) => code || partial.trim() ? reject(new Error(reason || errors || "会话记录读取不完整")) : resolve());
      proc.started.catch(reject);
    });
    if (from != null || !current()) return;
    const n = Math.min(192, Math.max(0,cut));
    const tail = n ? [...new Uint8Array(await LOC.read(path,{offset:cut-n,max:n}))] : [];
    await LOC.cacheHistory(scope,{cut,size:st.size,mtime:st.mtime,tail},frames,0).catch(() => {});
  }
  function Runtime(aid, info, historyOnly) {
    var rt = this, sid = aid.slice(3), subs = [], turns = [], sess = { id: sid, title: info.title || sid.slice(0, 8), turns: turns, todo: { items: [] }, ctx: 0, window: 0, updated: info.mtime || 0 };
    rt.tabLightReady = false;
    var agent = rt.agent = { id: aid, name: sess.title, effort: "", access: "rw", model: info.model || "", current: sid, goal: null, archived: false, claude: true, connector: "codex" };
    rt.info = info; rt.sid = sid; rt.label = "Codex"; rt.readOnly = !!info.readOnly;
    rt.forkOrigin = null;
    function applyOrigin(meta) {
      if (!meta?.child) return;
      info.subagent = true;
      if (typeof meta.forked !== "boolean") return;
      forkRecords.set(sid, meta);
      rt.forkOrigin = meta.forked && childThreadId(meta.parent) ? {
        parentId:meta.parent, parentLabel:byId[meta.parent]?.title,
        childId:sid, childLabel:meta.label || sess.title,
        at:typeof meta.at === "number" ? meta.at : Date.parse(meta.at) || 0
      } : null;
    }
    let errorRefresh = 0;
    function scheduleTabErrors() {
      if (historyOnly || errorRefresh) return;
      errorRefresh = requestAnimationFrame(() => {
        errorRefresh = 0;
        // Loading yields while parsing. Never publish an intermediate badge.
        if (loadingNow || retryHistoryAt) return;
        const indexed = prefix && prefix.errors != null;
        const start = indexed && prefix.packed ? turns.length :
          indexed && prefix.anchor ? turns.indexOf(prefix.anchor) : 0;
        const errors = indexed && start >= 0 ? prefix.errors.slice() : [];
        for (let i = Math.max(0,start); i < turns.length; i++) if (TSU_TERM.turnHasError(turns[i])) errors.push(TSU_TERM.errorKeys(turns[i]));
        let unconfirmed = 0;
        for (const entry of sentWait) {
          if (entry.unconfirmed) unconfirmed++;
          else if (entry.err) errors.push(TSU_TERM.errorKey(entry));
        }
        const ignored = TSU_TERM.migrateIgnoredTurns(agent.id, errors), count = errors.length;
        const unread = errors.reduce((n,keys) => n + Number(!TSU_TERM.errorIgnored(ignored,keys)),0);
        if (unread === rt.tabErrors && count === rt.errorCount && unconfirmed === rt.unconfirmedCount) return;
        rt.errorCount = count;
        rt.unconfirmedCount = unconfirmed;
        rt.tabErrors = unread;
        TSU_TERM.refreshErrorBadges(agent.id,count,unconfirmed,unread);
      });
    }
    rt.refreshErrors = scheduleTabErrors;
    var emit = function (t, d) {
      if (t === "reset" || t === "prepend" || t === "append" || t === "turn" || t === "status") scheduleTabErrors();
      subs.slice().forEach(function (f) { try { f(t, d); } catch (e) { console.error(e); } });
    };
    rt.on = function (fn) { subs.push(fn); if (subs.length === 1) start(); return function () { subs = subs.filter(function (f) { return f !== fn; }); if (!subs.length) stop(); }; };
    rt.fire = emit;
    var reconnectingWrites = new Set();
    // Read-only RPCs can still succeed while the daemon rejects new turns.
    // Only the affected writes and live subscription own this interval.
    const drains = new Set();
    let drainSince = 0, drainTimer = 0, restartTurn = null;
    function daemonChanged(event) {
      if (!event.detail.restarted) { if (drainSince) emit("status"); return; }
      // A restart affects all panes. A recent journal and the pre-restart
      // catalog can still claim the interrupted turn is running.
      drains.clear();
      stopLiveObserver();
      liveRetry = statusCheckAt = 0;
      if (running && !historyOnly && !rt.readOnly) {
        restartTurn = running;
        liveBusy();
      }
    }
    function drainClock() {
      clearInterval(drainTimer);
      if (drainSince && subs.length) {
        // An idle session can be refused before the first turn starts.
        drainTimer = setInterval(() => { if (!busy && !document.hidden) emit("tick"); }, 1000);
      }
    }
    function updateDrain(source, active) {
      if (active) drains.add(source);
      else drains.delete(source);
      if (!!drains.size === !!drainSince) return;
      reconnectSince = 0;
      drainSince = drains.size ? Date.now() : 0;
      drainClock();
      emit("status");
    }
    rt.daemonDraining = () => !!drainSince;
    rt.canRestartDaemon = () => !!drainSince && !daemon.restarting && Date.now() - drainSince >= DRAIN_RESTART_MS;
    rt.restartDaemon = () => {
      const since = drainSince;
      if (rt.canRestartDaemon()) return daemon.restart(() => since === drainSince && rt.canRestartDaemon());
    };
    var reconnectingTurn = false;
    let journalRetry = "", serverRetry = "", serverCompact = "";
    let reconnectSince = 0, journalRetrySince = 0;
    let retryMessage = "";
    function liveStatus(view, turn) {
      if (!turn || turn !== running) return;
      const before = [serverRetry, retryMessage, serverCompact].join("|");
      if ("retrying" in view) {
        const at = Number(view.at) || Date.now();
        if (view.retrying && serverRetry !== turn) reconnectSince = at;
        serverRetry = view.retrying ? turn : "";
        const label = String(view.message || "").trim();
        retryMessage = view.retrying && /^reconnecting\b/i.test(label) ? label.replace(/[\x00-\x1f]/g, " ").slice(0, 74) : "";
        if (!view.retrying) journalRetry = "";
      }
      if ("compacting" in view) serverCompact = view.compacting ? turn : "";
      if (before !== [serverRetry, retryMessage, serverCompact].join("|")) {
        syncPhase();
        emit("status"); emit("state");
      }
    }
    rt.reconnectLabel = (compact = false) => {
      if (drainSince) return tr(daemon.restarting ? "本地 Codex 服务正在重启" :
        compact ? "本机 Codex 暂停接收请求" : "本机 Codex 暂停接收请求，正在等待任务结束");
      const retry = running && (journalRetry === running || serverRetry === running) || reconnectingWrites.size || reconnectingTurn;
      if (!retry) { reconnectSince = 0; return ""; }
      reconnectSince ||= journalRetry === running && journalRetrySince || Date.now();
      if (running && serverRetry === running && retryMessage) return retryMessage;
      return "Reconnecting to server";
    };
    rt.reconnectSince = () => drainSince || reconnectSince;
    async function sessionWrite(request, entry, steerTurn) {
      var token = {};
      function dispatching(active) {
        if (!entry || entry.err || !sentWait.includes(entry)) return;
        // Record the boundary of the message write, not the preceding
        // attachment upload, thread creation or turn lookup.
        entry.waitingDispatch = !active;
        entry.steerTurn = active && steerTurn || null;
        savePending();
        emit("status");
      }
      try {
        return await sendRpc(() => {
          dispatching(true);
          return request();
        }, draining => {
          const retrying = reconnectingWrites.has(token);
          if (draining) reconnectingWrites.delete(token);
          else reconnectingWrites.add(token);
          updateDrain(token, draining);
          dispatching(false); // The daemon explicitly rejected this attempt.
          if (!draining && !retrying) emit("status");
        });
      } finally {
        if (reconnectingWrites.delete(token) && !reconnectingWrites.size) emit("status");
        updateDrain(token, false);
      }
    }
    rt.session = function () { return sess; };
    rt.stream = null; rt.tasks = []; rt.queued = null;
    const children = new Map();
    let indexRefreshQueued = false;
    function childTask(id, label, at, indexed = false) {
      if (!childThreadId(id) || id === sid) return null;
      let task = children.get(id);
      if (!task) {
        task = {kind:"agent", id, desc:label || id, forked:forkRecords.get(id)?.forked, status:"unknown", t0:at || 0};
        children.set(id, task);
        rt.tasks.push(task);
        if (!indexed && !historyOnly && !loadingNow && task.forked === undefined && !indexRefreshQueued) {
          indexRefreshQueued = true;
          queueMicrotask(() => {
            indexRefreshQueued = false;
            readChildIndex(gen).catch(() => {});
          });
        }
      } else if (label) task.desc = label;
      return task;
    }
    function childState(task, status, at) {
      if (!task || !status || at < (task.stateAt || 0)) return;
      task.stateAt = at;
      task.status = status;
      task.end = status === "running" ? 0 : at;
    }
    function childActivity(item, at, call) {
      const id = childThreadId(item.agent_thread_id || item.agentThreadId), kind = item.kind;
      if (!id) return;
      const task = kind === "interacted" ? children.get(id) : childTask(id, item.agent_path || item.agentPath, kind === "started" ? at : 0);
      if (!task) return;
      if (call?.name === "Agent" && typeof call.input.forked === "boolean") task.forked = call.input.forked;
      if (item.model) task.type = [item.model, item.reasoning_effort || item.reasoningEffort].filter(Boolean).join(" · ");
      const status = kind === "started" || kind === "interacted" && call?.name === "followup_task" ? "running" :
        kind === "completed" ? "done" : kind === "interrupted" ? "stopped" : null;
      childState(task, status, at);
    }
    function legacyChildActivity(item, at) {
      const states = item.agents_states || item.agentsStates || {}, names = item.receiver_agents || item.receiverAgents || [];
      for (const id of item.receiver_thread_ids || item.receiverThreadIds || []) {
        const agent = names.find(a => (a.thread_id || a.threadId) === id);
        const spawning = ["spawn_agent", "spawnAgent"].includes(item.tool) && item.status === "completed";
        const task = spawning ? childTask(id, agent?.agent_path || agent?.agentPath || agent?.agentNickname, at) : children.get(id);
        const state = states[id]?.status;
        childState(task, {pendingInit:"running", pending_init:"running", running:"running", completed:"done", errored:"error", interrupted:"stopped", shutdown:"stopped"}[state], at);
      }
    }
    // The transcript opens at its tail. Use the indexed parent edge to find children
    // from earlier pages and ask for their latest turn without loading their messages.
    async function readChildIndex(generation) {
      if (historyOnly || !childThreadId(sid)) return;
      const sql = "SELECT t.id,t.agent_path,t.agent_nickname,t.model,t.reasoning_effort,t.created_at_ms,t.rollout_path FROM thread_spawn_edges e JOIN threads t ON t.id=e.child_thread_id WHERE e.parent_thread_id='" + sid + "'";
      const result = await LOC.exec({cmd:"sqlite3 -readonly -json " + shq(home() + "/.codex/state_5.sqlite") + " " + shq(sql)});
      if (generation !== gen || result.code) return;
      const pending = [], indexed = JSON.parse(result.out || "[]");
      const missing = indexed.filter(row => !forkRecords.has(row.id));
      if (missing.length) {
        // Read the tiny native headers together on the file host, including when the daemon is offline.
        const args = missing.map(row => [row.id, row.rollout_path]);
        const headers = await LOC.exec({cmd:"python3 -c " + shq(childBoundaryPython) + " headers " + shq(JSON.stringify(args))});
        if (generation !== gen) return;
        const metadata = headers.code ? {} : JSON.parse(headers.out || "{}");
        for (const [id, meta] of Object.entries(metadata)) if (typeof meta.forked === "boolean") forkRecords.set(id, meta);
        const unresolved = missing.filter(row => !forkRecords.has(row.id));
        for (let i = 0; i < unresolved.length; i += 32) {
          const group = unresolved.slice(i, i + 32);
          const replies = await batchRead(group.map(row => ["thread/read", {threadId:row.id, includeTurns:false}])).catch(() => []);
          if (generation !== gen) return;
          replies.forEach((reply, n) => {
            const meta = forkFromThread(reply?.result?.thread);
            if (typeof meta?.forked === "boolean") forkRecords.set(group[n].id, meta);
          });
        }
      }
      for (const row of indexed) {
        const task = childTask(row.id, row.agent_path || row.agent_nickname, row.created_at_ms, true);
        if (!task) continue;
        const forked = forkRecords.get(row.id)?.forked;
        if (typeof forked === "boolean") task.forked = forked;
        task.t0 = row.created_at_ms || task.t0;
        if (row.model) task.type = [row.model, row.reasoning_effort].filter(Boolean).join(" · ");
        if (task.status === "unknown" || task.status === "running") pending.push(task);
      }
      for (const turn of turns) {
        let changed = false;
        for (const part of turn.parts || []) {
          if (part.name !== "Agent") continue;
          const forked = forkRecords.get(part.input?.childThreadId)?.forked;
          if (typeof forked === "boolean" && part.input.forked !== forked) { part.input.forked = forked; changed = true; }
        }
        if (changed) emit("turn", turn);
      }
      if (children.size) emit("tasks");
      for (let i = 0; i < pending.length; i += 32) {
        const page = pending.slice(i, i + 32);
        const initial = page.map(task => task.stateAt || 0);
        const replies = await batchRead(page.map(task => ["thread/turns/list", {threadId:task.id, limit:1, sortDirection:"desc", itemsView:"notLoaded"}]));
        if (generation !== gen) return;
        replies.forEach((reply, index) => {
          const turn = reply?.result?.data?.[0], status = {inProgress:"running", completed:"done", interrupted:"stopped", failed:"error"}[turn?.status];
          const at = (turn?.completedAt || turn?.startedAt || 0) * 1000, task = page[index];
          // Turn timestamps have second precision. A newer journal notification
          // received during the request takes precedence over the snapshot.
          if (status && (task.stateAt || 0) === initial[index] && at + 999 >= initial[index]) {
            childState(task, status, Math.max(at, initial[index]));
          }
        });
        emit("tasks");
      }
    }
    var serverQueue = [], queueReadAt = 0, readingQueue = false, deliveredQueueKeys = new Set();
    function syncQueue(idle) {
      if (readingQueue || Date.now() - queueReadAt < (idle ? 15000 : 3000) || !/^[a-f0-9-]{36}$/i.test(sid)) return;
      queueReadAt = Date.now();
      readingQueue = true;
      pollRead("thread/queue/list", { threadId: sid }).then(function (reply) {
        var items = reply && reply.result && reply.result.data;
        if (!Array.isArray(items)) return;
        var observed = Date.now();
        var known = new Map(serverQueue.map(item => [item.id, item.at]));
        var next = items.filter(item => Array.isArray(item?.input)).map(function (item) {
          // The queue protocol returns a UUIDv7 even when it omits created_at_ms.
          const created = queueTime(item.id) || known.get(item.id) || observed;
          return { id:item.id, at:created, key:item.clientUserMessageId || item.id,
            paths:item.input.filter(p => p.type === "localImage").map(p => p.path),
            caption:item.input.filter(part => part.type === "text").map(part => part.text).join(" "),
            ours:true, sending:false };
        });
        for (var key of deliveredQueueKeys) {
          if (!next.some(item => item.key === key)) deliveredQueueKeys.delete(key);
        }
        next = next.filter(item => !deliveredQueueKeys.has(item.key));
        if (JSON.stringify(next) !== JSON.stringify(serverQueue)) {
          serverQueue = next;
          // A reload may lose the reply to queue/add. The server now owns
          // this message. Keep one copy and never submit it again.
          for (const item of next) {
            const index = sentWait.findIndex(x => x.unconfirmed && x.key === item.key);
            if (index >= 0) removeFailure(index, sentWait[index].at);
          }
          emit("status");
        }
      }).finally(function () { readingQueue = false; });
    }
    rt.pendingMsgs = function () { return rt.pending().filter(q => q.delivery !== "received").length; };
    rt.pending = function () {
      var local = sentWait.slice();
      function images(entry) {
        if (!entry.previewImages) Object.defineProperty(entry, "previewImages", {value:(entry.paths || []).map(path => {
          var reading, image = {path, media_type: "image/" + path.split(".").pop().toLowerCase().replace(/^jpg$/, "jpeg")};
          image.load = function(done) { if (!reading) reading = LOC.read(path).then(buf => {image.bytes = buf;}, () => {image.missing = true;}); if (done) reading.then(done); };
          return image;
        })});
        return entry.previewImages;
      }
      const computer = local.length && pendingComputer();
      var pending = local.map(x => ({waitingComputer:!!(computer && x.steerTurn === running && !x.receivedAt && !x.err), key:x.key, text:x.text, at:x.at, first:x.at, ours:true, acceptedAt:x.acceptedAt,
        waitingResponse:!!(x.steerTurn && x.steerTurn === running && requestTurn === running &&
          requestAt && requestAt <= x.acceptedAt && serverRetry !== running && journalRetry !== running && !reconnectingTurn),
        delivery:x.receivedAt ? "received" : x.waitingDispatch ? "local" : x.q ? "queue" : x.acceptedAt ? "accepted" : x.steerTurn ? "steer" : "current",
        sending:!x.q && !x.err && !x.acceptedAt && !x.receivedAt, unconfirmed:!!x.unconfirmed, images:images(x), err:x.err === "Codex 服务正在重启，请重试" ? "Codex 在重启期间未接收此消息" : x.err, local:!!x.err, li:sentWait.indexOf(x)}));
      var matched = new Set(), external = [];
      for (var q of serverQueue) {
        var i = local.findIndex(x => x.key === q.key);
        if (i < 0 && q.key === q.id) i = local.findIndex((x, n) => !matched.has(n) && !x.err && x.q && x.text === q.caption &&
          JSON.stringify(x.paths || []) === JSON.stringify(q.paths));
        if (i >= 0) matched.add(i);
        else external.push({...q, text:answerDisplayText(q.caption), images:images(q), first:q.at, delivery:"queue"});
      }
      return external.concat(pending).sort((a,b) => a.at - b.at);

    };
    rt.takeQueued = function () { var q = rt.queued; rt.queued = null; emit("status"); return q; };
    rt.todo = function () { return sess.todo.items; };
    rt.model = function () { var m = agent.model || ""; return { id: m, name: m || "Codex", window: sess.window || 272000 }; };
    rt.state = function () { return busy ? "working" : "idle"; };
    var contextUsage = null;
    rt.readContextParts = async function () {
      var path = await withPath();
      if (!path) return null;
      var ui = !window.nadosNative?.remote && window.TSU_UI_LOCAL?.dir;
      var script;
      if (ui) script = shq(ui + "/studio/context_parts.py");
      else {
        var response = await fetch("studio/context_parts.py");
        if (!response.ok) throw new Error("Cannot load context reader");
        script = "-c " + shq(await response.text());
      }
      var result = await LOC.exec({cmd:"python3 " + script + " " + shq(path)});
      return JSON.parse(result.out);
    };
    rt.contextBreakdown = function () {
      var c = rt.ctx(), u = contextUsage || {}, total = c.tokens;
      var input = Math.min(total, u.input_tokens || 0);
      var cached = Math.min(input, u.cached_input_tokens || 0);
      var output = Math.min(total - input, u.output_tokens || 0);
      var parts = [
        { id: "cachedInput", tokens: cached, color: "#5b8def" },
        { id: "input", tokens: input - cached, color: "#78a9af" },
        { id: "output", tokens: output, color: "#ad84bd" },
        { id: "used", tokens: total - input - output, color: "#949ca8" }
      ].filter(p => p.tokens > 0);
      var baseline = Math.min(12000, c.window);
      var capacity = c.window - baseline;
      var occupied = Math.min(capacity, Math.max(0, total - baseline));
      return { total: occupied, window: capacity, parts: [{ id: "used", tokens: occupied, color: "#5b8def" }],
        requestUsage: contextUsage ? parts.filter(p => p.id !== "used") : null };
    };
    rt.ctx = function () { var w = sess.window || 272000; return { tokens: sess.ctx, window: w, pct: sess.ctx / w * 100 }; };
    rt.home = rt.cwd = function () { return info.cwd || ""; };
    rt.cost = function () { return 0; };
    rt.tail = function () { return info.last || ""; };
    rt.maybeRecap = rt.recap = function () {};
    rt.record = function (cmd, res) { var t = { cmd: cmd, note: tr(res), at: Date.now(), local: true }; turns.push(t); emit("append", t); };
    ["setEffort", "setModel", "setAccess", "rename", "setGoal", "clearGoal", "clear", "resume", "bang", "detachBash", "stopTask", "wakeUp", "receive", "afterReload"].forEach(function (k) { rt[k] = function () { return false; }; });
    rt.turnOf = function () { return null; };
    rt.historical = function () { return false; };
    var historyStart = 0, historyFloor = 0, pendingFloorSize = null, readingHistory = false, inherited = false, parentCursor, firstRawTurn;
    rt.more = function () { return historyStart > historyFloor || inherited; };
    function startOfSegment(page) {
      if (page.start !== historyFloor) return;
      for (var line of page.lines) {
        if (!line.includes('"session_meta"') && !line.includes('"task_started"')) continue;
        var record;
        try { record = JSON.parse(line); } catch (_) { continue; }
        if (record.type === "session_meta") inherited = !!record.payload?.history_base;
        if (record.type === "event_msg" && record.payload?.type === "task_started") {
          firstRawTurn = record.payload.turn_id;
          break;
        }
      }
    }
    async function listTurns(cursor, limit, itemsView) {
      var reply = await cxRpc("thread/turns/list", {threadId: sid, sortDirection: "desc", cursor: cursor, limit: limit, itemsView: itemsView});
      if (!Array.isArray(reply.result?.data)) throw new Error("无法读取 Codex 历史记录");
      return reply.result;
    }
    // The active JSONL is one segment. Codex applies fork/rollback boundaries
    // (including compressed ancestors) when paging the logical thread by cursor.
    async function beforeSegment() {
      var cursor = null;
      if (!firstRawTurn) return {cursor: null, more: true};
      do {
        var page = await listTurns(cursor, 100, "notLoaded");
        var index = page.data.findIndex(t => t.id === firstRawTurn);
        if (index >= 0) {
          var prefix = index + 1 === page.data.length ? page : await listTurns(cursor, index + 1, "notLoaded");
          return {cursor: prefix.nextCursor, more: !!prefix.nextCursor};
        }
        cursor = page.nextCursor;
      } while (cursor);
      throw new Error("无法定位 Codex 会话的历史分界");
    }
    rt.earlier = async function () {
      if (!rt.more() || loadingNow || readingHistory || installing) return false;
      var generation = gen, rows;
      readingHistory = true;
      rt.historyProgress = -1; emit("historyProgress");
      try {
        if (historyStart > historyFloor) {
          var page = await readPage(historyStart);
          if (gen !== generation) return false;
          const segment = new Runtime(aid, Object.assign({}, info), true);
          await segment.readHistory(page.lines, () => gen === generation);
          if (gen !== generation) return false;
          rows = segment.session().turns;
          for (const older of segment.tasks) {
            const task = childTask(older.id, null, older.t0, true);
            if (!task) continue;
            if (task.desc === task.id) task.desc = older.desc;
            task.t0 = task.t0 && older.t0 ? Math.min(task.t0, older.t0) : task.t0 || older.t0;
            if (!task.type) task.type = older.type;
            if (older.stateAt) childState(task, older.status, older.stateAt);
          }
          historyStart = page.start;
          startOfSegment(page);
        } else {
          if (parentCursor === undefined) {
            var anchor = await beforeSegment();
            if (gen !== generation) return false;
            parentCursor = anchor.cursor; inherited = anchor.more;
            if (!inherited) return false;
          }
          var older = await listTurns(parentCursor, 4, "full");
          if (gen !== generation) return false;
          rows = older.data.reverse().flatMap(turn => historyTurn(turn, agent.id));
          parentCursor = older.nextCursor; inherited = !!parentCursor;
        }
        // A separately loaded page can end exactly where a goal continuation begins.
        if (turns[0]?.goalContinuation && rows.length) delete rows[rows.length - 1].stats;
        turns.unshift.apply(turns, rows);
        restorePromptOrder();
        emit("prepend");
        return true;
      } catch (err) {
        console.warn("Codex scrollback:", err.message);
        return false;
      } finally { readingHistory = false; if (!loadingNow) { rt.historyProgress = null; emit("historyProgress"); } }
    };
    rt.later = function () { return Promise.resolve(false); };
    rt.latest = function () { return load(); };

    // ---- 读记录 ----
    var offset = 0, pollT = 0, cur = null, byCall = {}, loading = null, running = null;
    var previousNativeTurn = null, reportedEnd = null, journalTurnId = null;
    rt.interruptedLabel = () => !busy && reportedEnd?.status === "interrupted" ? "Interrupted" : "";

    // 它在想吗（同 Claude Code 转圈那一行的 thinking / still thinking / deep in thought：live.js 的 thinkPhrase 问 rt.thinkSince）：
    //   最后一条是要它回的（你的话、开始一问、工具的结果）、它还没写出东西（推理、回复、工具调用）——这段时间它在推理。用户 2026-10-28：Codex 以前只写 Working
    var pendingPolls = new Map(), compactSince = 0, compactEnd = 0;
    let liveObserver = null;
    function terminalWaitAt() {
      return (liveObserver?.turnId === running && liveObserver?.terminalAt) || pendingPolls.values().next().value || 0;
    }
    rt.activeCommands = function () {
      if (!running) return [];
      if (liveObserver?.turnId === running && liveObserver.commands.size) return [...liveObserver.commands.values()];
      // An observer installed mid-command may only have its journal entry.
      const items = [];
      for (const id of pendingModelCalls) {
        const part = byCall[id];
        if (part?.name === "Bash" && part.status === "running" && part.input.command) {
          items.push({id, cmd:part.input.command, t0:part.t0});
        }
      }
      return items;
    };
    rt.commandActivity = function () {
      const commands = rt.activeCommands();
      if (!commands.length) return "";
      const since = commands[0].t0;
      const label = commands.length === 1 ? "running command" : "running " + commands.length + " commands";
      return label + " for " + A.fmt.dur(Math.floor(Math.max(0, Date.now() - since) / 1000) * 1000);
    };
    function pendingComputer() {
      if (!running) return null;
      for (const id of pendingModelCalls) {
        const part = byCall[id];
        if (part?.name?.startsWith("mcp__cua_repl__")) return part;
      }
      return null;
    }
    function phase() {
      if (pendingComputer()) return "Waiting for Computer Use";
      return compactSince || (running && serverCompact === running) ? "Compacting context" : terminalWaitAt() ? "Waiting for background terminal" : "";
    }
    function syncPhase() {
      if (!rt.stream) return;
      rt.stream.specialStatus = phase();
      rt.stream.phaseAt = pendingComputer()?.t0 || compactSince || terminalWaitAt();
    }
    let requestTurn = null, requestAt = 0, activityCheckAt = 0, checkingActivity = false;
    function checkTurnActivity() {
      if (!running || !subs.length || historyOnly || checkingActivity || Date.now() < activityCheckAt ||
          !/^[a-f0-9-]+$/i.test(sid) || !/^[a-f0-9-]+$/i.test(running)) return;
      const turn = running;
      activityCheckAt = Date.now() + 2500;
      checkingActivity = true;
      const clock = "(ts * 1000 + ts_nanos / 1000000)";
      const scope = " FROM logs WHERE thread_id='" + sid + "' AND ts >= " + Math.floor(runAt / 1000);
      const compact = "SELECT " + clock + scope + " AND instr(feedback_log_body,'run_auto_compact{') > 0 AND instr(feedback_log_body,'" + turn + "') > 0 AND " + clock + " > " + compactEnd + " ORDER BY ts, ts_nanos LIMIT 1";
      // A steer receipt and a model request are separate events. Only report
      // a network wait if the request is still outstanding on this exact turn.
      const awaiting = sentWait.some(x => x.steerTurn === turn && x.acceptedAt && !x.receivedAt && !x.err);
      const request = awaiting ? "SELECT CASE WHEN target='codex_http_client::request' THEN " + clock + " ELSE 0 END" + scope +
        " AND target IN ('codex_http_client::request','codex_http_client::client','codex_core::responses_retry')" +
        " AND instr(feedback_log_body,'turn_id=" + turn + "') > 0" +
        " AND (target='codex_core::responses_retry' OR instr(feedback_log_body,'api.path=\"/responses\"') > 0)" +
        " ORDER BY ts DESC, ts_nanos DESC, id DESC LIMIT 1" : "SELECT 0";
      const sql = "SELECT coalesce((" + compact + "),0),coalesce((" + request + "),0)";
      LOC.exec({cmd: (windowsHost() ? "sqlite3" : "/usr/bin/sqlite3") + ' -readonly "$HOME/.codex/logs_2.sqlite" ' + shq(sql)}).then(function (result) {
        if (running !== turn) return;
        const [time, start] = String(result?.out || "").trim().split("|").map(Number);
        if (!compactSince && time > compactEnd && time >= runAt) compactSince = time;
        requestTurn = turn;
        requestAt = start || 0;
      }).catch(function () {
        if (running === turn) requestAt = 0;
      }).finally(function () { checkingActivity = false; });
    }
    var lastIn = 0, lastOut = 0;
    const pendingModelCalls = new Set();
    let lastTextChange = 0, messageStreaming = false;
    // Silence between Codex events does not identify a reasoning phase.


    // 在跑的那一问（转圈那一行、「在跑」的画法跟着它）：读到新的一问就换成它——不然还指着上一问（已经答完的），
    //   新的一问的回复、「Worked for」那一行都画错（上一问当成在跑、少了做完那一行）
    // 发出去、Codex 还没写进记录的那几句：先画成「排着」（灰底的「❯ 原话」），记录里出现了就划掉——不然要等它答了这句话才冒出来，像被吞了
    var pendingKey = "tsu-cx-awaiting-log:" + sid, sentWait = [];
    try {
      var savedPending = historyOnly ? [] : JSON.parse(sessionStorage.getItem(pendingKey) || "[]");
      if (Array.isArray(savedPending)) sentWait = savedPending.filter(x => x && typeof x.text === "string" && Number.isFinite(x.at)).map(x => x.paths?.length && x.text === "(image)" ? {...x, text:""} : x);
    } catch (e) {}
    sentWait.forEach(entry => { if (!entry.key) entry.key = crypto.randomUUID(); });
    function failureKey() { return LOC.hostKey("tsu-cx-failed:" + (window.TSU_UID || 0) + ":" + sid); }
    function failedEntries() {
      try { return JSON.parse(localStorage.getItem(failureKey())) || {}; } catch (_) { return {}; }
    }
    for (var saved of historyOnly ? [] : Object.values(failedEntries())) {
      if (saved.err && !sentWait.some(entry => entry.key === saved.key)) sentWait.push(saved);
    }
    for (const entry of sentWait) {
      if (entry.err && /追加消息未获投递确认|追加消息尚未写入会话记录/.test(entry.err)) entry.unconfirmed = true;
    }
    function storeFailure(entry, error, unconfirmed = false) {
      if (!sentWait.includes(entry)) return;
      entry.err = error;
      entry.unconfirmed = unconfirmed;
      var entries = failedEntries();
      if (error) entries[entry.key] = entry;
      else delete entries[entry.key];
      try {
        if (Object.keys(entries).length) localStorage.setItem(failureKey(), JSON.stringify(entries));
        else localStorage.removeItem(failureKey());
      } catch (_) {}
      savePending();
      emit("status");
    }
    for (const entry of sentWait) {
      if (entry.err || entry.acceptedAt || entry.receivedAt) continue;
      if (entry.waitingDispatch) storeFailure(entry, tr("本地发送在投递前中断，请重试"));
      else storeFailure(entry, tr("发送时连接中断，尚未确认 Codex 是否收到此消息。"), true);
    }
    function removeFailure(li, at) {
      const entry = sentWait[li];
      if (!entry?.err || entry.at !== at) return null;
      storeFailure(entry, "");
      sentWait.splice(li, 1);
      savePending(); emit("status");
      return entry;
    }
    rt.cancelUnsent = (li, at) => !!removeFailure(li, at);
    rt.editUnsent = function (li, at) {
      const entry = removeFailure(li, at);
      return entry && {text:entry.text, images:(entry.paths || []).map(path => ({
        path, media_type:"image/" + path.split(".").pop().toLowerCase().replace(/^jpg$/, "jpeg")
      }))};
    };
    rt.retryOne = function (li, at) {
      var entry = sentWait[li];
      if (!entry?.err || entry.unconfirmed || entry.at !== at) return;
      var message = (entry.paths || []).map(path => '[Image: "' + path + '"]').concat(entry.text).join(" ").trim();
      if (rt.send(message, null, {queue: entry.q})) {
        storeFailure(entry, "");
        sentWait.splice(sentWait.indexOf(entry), 1); savePending(); emit("status");
      }
    };
    function savePending() {
      try {
        if (sentWait.length) sessionStorage.setItem(pendingKey, JSON.stringify(sentWait));
        else sessionStorage.removeItem(pendingKey);
        return true;
      } catch (e) { return false; }
    }
    function orderKey() { return LOC.hostKey("tsu-cx-prompt-order:" + sid); }
    var promptOrder = {};
    try { promptOrder = JSON.parse(localStorage.getItem(orderKey()) || "{}") || {}; } catch (_) {}
    function turnKey(t) { return t.at + ":" + t.ask.length + ":" + (t.images?.length || 0); }
    function placePrompt(t, entry) {
      if (!t.ask && !t.images?.length) return;
      var key = turnKey(t), order = promptOrder[key];
      if (!order && !entry) return;
      var before = turns.find(other => other !== t && (other.ask || other.images?.length) &&
        (order ? turnKey(other) === order.before : (other.submittedAt || other.at) > entry.at && other.at <= t.at));
      if (!before || t.promptMoved) return;
      if (!order) {
        promptOrder[key] = order = {before:turnKey(before), at:entry.at};
        try { localStorage.setItem(orderKey(), JSON.stringify(promptOrder)); } catch (_) {}
      }
      t.submittedAt = order.at;
      t.promptMoved = true;
      (before.leadingPrompts ||= []).push(t);
      before.leadingPrompts.sort((a,b) => a.submittedAt - b.submittedAt);
      if (!loadingNow) emit("turn", before);
    }
    // A queued report belongs to the turn in which Codex actually received it.
    function placePeerPrompt(turn) {
      const key = turn.peerClientId;
      const queued = serverQueue.find(q => q.key === key);
      deliveredQueueKeys.add(key);
      if (queued) serverQueue = serverQueue.filter(q => q !== queued);
      const at = queued?.at || queueTime(key);
      if (at && at <= turn.at) turn.submittedAt = at;
      if (!historyOnly) window.TSU_CLIPS?.delivered(agent.id, {key}, turn, "ask");
    }
    function confirmDelivery(id, turn) {
      if (!id) return;
      const index = sentWait.findIndex(entry => entry.key === id);
      if (index < 0) {
        if (serverQueue.some(item => item.key === id)) {
          deliveredQueueKeys.add(id);
          serverQueue = serverQueue.filter(item => item.key !== id);
          emit("status");
        }
        return;
      }
      const entry = sentWait[index];
      if (entry.q) {
        const item = serverQueue.find(q => q.key === id) || serverQueue.find(q =>
          q.key === q.id && q.caption === entry.text && JSON.stringify(q.paths) === JSON.stringify(entry.paths));
        deliveredQueueKeys.add(item?.key || id);
        if (item) serverQueue = serverQueue.filter(q => q !== item);
      }
      if (entry.err) removeFailure(index, entry.at);
      else {
        sentWait.splice(index, 1);
        savePending();
      }
      if (turn) {
        turn.submittedAt = entry.at;
        placePrompt(turn, entry);
        const owner = turn.promptMoved ? turns.find(t => t.leadingPrompts?.includes(turn)) : turn;
        if (owner) window.TSU_CLIPS?.delivered(agent.id,entry,owner,owner === turn ? "ask" : "prompt-" + owner.leadingPrompts.indexOf(turn));
      }
      if (!loadingNow) emit("status");
    }
    function restorePromptOrder() {
      const saved = Object.keys(promptOrder).length > 0;
      if (sentWait.length) for (const t of turns) confirmDelivery(t.clientMessageId, t);
      turns.forEach(t => { if (t.peerClientId) placePeerPrompt(t); else if (saved) placePrompt(t); });
    }
    var wnorm = function (t) { return String(t || "").replace(/\r\n/g, "\n").trim(); };
    // A user message is followed by its client ID. Matching by text before
    // reading that ID can remove a different, identical next-turn message.
    let awaitingReceipt = null;
    function newTurn(text, at, imgs) {
      if (cur) settle(cur);
      cur = {ask:text, images:imgs || [], parts:[], at};
      turns.push(cur);
      if (rt.stream) rt.stream.turn = cur;
      if (sentWait.length) awaitingReceipt = {turn:cur, text};
      placePrompt(cur);
      return cur;
    }
    function finishReceipt(id) {
      const prompt = awaitingReceipt;
      awaitingReceipt = null;
      if (id) {
        if (prompt) prompt.turn.clientMessageId = id;
        confirmDelivery(id, prompt?.turn);
      } else if (prompt) {
        // Older journals have no receipt. Fall back only for an unambiguous
        // prompt, including its number of attachments.
        const {turn, text} = prompt;
        const matches = sentWait.filter(x => !x.waitingDispatch && !x.err && turn.at >= x.at &&
          (x.paths || []).length === turn.images.length && wnorm(x.text) === wnorm(text));
        if (matches.length === 1) confirmDelivery(matches[0].key, turn);
      }
    }
    function ensureTurn(at) { if (!cur) { cur = { ask: "", parts: [], at: at, cont: true }; turns.push(cur); if (rt.stream) rt.stream.turn = cur; } return cur; }
    // 还在跑的命令（exec_command 先返回了、session ID N）：之后 write_stdin 等它的输出——不另起一格，接在那条命令下面（同 Codex 自己）
    var sessOf = {}, cellSources = new Map(), runAt = 0;
    function pollOf(p) {
      var a = {};
      if (p.type === "function_call" && p.name === "write_stdin") { try { a = JSON.parse(p.arguments || "{}") || {}; } catch (e) { return null; } return a.session_id != null ? { sess: +a.session_id, chars: String(a.chars || "") } : null; }
      if (p.type === "custom_tool_call" && p.name === "exec") {
        var code = String(p.input || ""), calls = code.match(/tools\.(\w+)\s*\(/g) || [];
        if (calls.length !== 1 || !/write_stdin/.test(calls[0])) return null;
        var sm = /session_id\s*:\s*(\d+)/.exec(code), cm = /chars\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(code), ch = "";
        try { ch = cm ? JSON.parse('"' + cm[1] + '"') : ""; } catch (e) { ch = cm ? cm[1] : ""; }
        return sm ? { sess: +sm[1], chars: ch } : null;
      }
      return null;
    }
    function more(tgt, o, at) { // 接着等到的输出：加在那条命令的输出后面；退出了就是跑完了
      var r = outputOf(o), ls = r.text.replace(/\r/g, "").split("\n");
      while (ls.length && !ls[ls.length - 1].trim()) ls.pop();
      tgt.detail = (tgt.detail || []).concat(ls);
      tgt.secs = Math.max(0, Math.round((at - tgt.t0) / 1000));
      if (r.code !== null) { tgt.status = r.code === 0 ? "done" : "error"; if (r.code !== 0) tgt.error = (tgt.detail.filter(Boolean).slice(-1)[0] || "exit code " + r.code).slice(0, 300); delete sessOf[tgt.sess]; }
      if (tgt.turn) tgt.turn.last = at;
      return tgt.turn;
    }
    // 一问做完 / 停下：还挂着「在跑」的工具不再转（后台还在跑的命令，之后再等它的输出照样接上：sessOf 留着）
    function settle(t, interruptedAt) {
      for (const part of t.parts || []) {
        if (part.kind !== "tool" || part.status !== "running") continue;
        if (interruptedAt != null && part.sess == null) {
          part.status = "interrupted";
          part.secs = Math.max(0, (interruptedAt - part.t0) / 1000);
        } else part.status = "done";
      }
    }
    // Codex's public progress header is the bold heading of a summary. Never
    // substitute the body of the summary or raw reasoning for a missing title.
    function progressHeading(summary) {
      if (Array.isArray(summary)) summary = summary.filter(x => typeof x === "string").join("\n\n");
      return /(?:^|\n)\s*\*\*([^*\r\n]{1,240})\*\*/.exec(summary)?.[1].trim() || "";
    }
    // A native turn spans multiple transcript rows (steers, compaction). Only a
    // new native turn replaces its public heading. Keep duplicate updates timed
    // from the first appearance, including when reading a partial journal.
    let progress = null, tailTurnId = null;
    function setProgressTitle(title, at) {
      const id = running && running !== "?" ? running : tailTurnId;
      if (!title || at < progress?.since || (progress?.title === title && progress.id === id)) return false;
      progress = {title, since:at, id};
      return true;
    }
    rt.progressTitle = () => running && progress && (!progress.id || progress.id === running) &&
      progress.since >= runAt ? progress.title : "";
    rt.progressSince = () => rt.progressTitle() ? progress.since : null;
    function assistantText(text, phase, at, source, id) {
      if (!text || !text.trim()) return null;
      var t = ensureTurn(at), last = t.parts[t.parts.length - 1];
      if (t.codexLiveText && (t.codexLiveText.item === id || (text.startsWith(t.codexLiveText.text) || text.endsWith(t.codexLiveText.text)))) delete t.codexLiveText;
      const title = computerCompletion(text);
      if (title !== null) {
        messageStreaming = false;
        lastTextChange = 0;
        lastOut = Math.max(lastOut, at);
        recordComputerCompletion(t, title, at, id);
        return t;
      }
      if (last && last.kind === "text" && ((id && last.messageId === id) ||
          (last.text === text && last.source !== source))) return null;
      messageStreaming = false;
      lastTextChange = phase === "final_answer" ? 0 : at;
      lastOut = Math.max(lastOut, at);
      t.parts.push({kind: "text", text: text, whole: true, at: at, source: source, messageId: id,
        phase: phase === "commentary" ? "progress" : phase === "final_answer" ? "final" : ""});
      t.last = at;
      return t;
    }
    function feedLine(line) {
      if (!line || line.length < 10) return null;
      var j; try { j = JSON.parse(line); } catch (e) { return null; }
      var p = j.payload || {}, at = ts(j.timestamp);
      const receipt = j.type === "event_msg" && p.type === "item_completed" && p.item?.type === "UserMessage";
      if (awaitingReceipt && !receipt && (j.type === "response_item" || ["task_started","task_complete","turn_aborted"].includes(p.type))) finishReceipt();
      if (reportedEnd && (j.type === "response_item" || j.type === "event_msg" && p.turn_id === reportedEnd.id &&
          ["task_started", "task_complete", "turn_aborted", "item_started"].includes(p.type))) {
        // New activity on the same journal supersedes an earlier daemon snapshot.
        running = reportedEnd.id;
        if (cur && cur === reportedEnd.row) {
          delete cur.error; delete cur.usageWarning; delete cur.codexErrorTurn;
          delete cur.stats;
        }
        reportedEnd = null;
      }
      if (running && (!p.turn_id || p.turn_id === running)) {
        if (j.type === "event_msg" && (p.type === "stream_error" ||
            (["warning", "error"].includes(p.type) && /reconnecting|server is busy/i.test(p.message || "")))) {
          if (journalRetry !== running) journalRetrySince = at;
          journalRetry = running;
        } else if (j.type === "response_item" || j.type === "event_msg" &&
            ["agent_message","agent_reasoning","task_started","task_complete","turn_aborted"].includes(p.type)) {
          journalRetry = "";
        }
      }
      if (j.type === "session_meta") { info.cwd = p.cwd || info.cwd; return null; }
      if (j.type === "turn_context") {
        info.cwd = p.cwd || info.cwd;
        if (p.model) agent.model = p.model;
        if ("service_tier" in p) info.recordedTier = p.service_tier;
        var cs = p.collaboration_mode && p.collaboration_mode.settings;
        if (p.effort || (cs && cs.reasoning_effort)) agent.effort = effortSel || p.effort || cs.reasoning_effort;
        return null;
      }
      if (j.type === "compacted") { compactSince = 0; compactEnd = at;
        if (cur) {
          cur.beforeCompaction = true;
          settle(cur);
          if (!loadingNow) emit("turn", cur);
        }
        cur = null; var c = { compact: { summary: String(p.message || "").trim() }, at: at }; if (Number.isInteger(p.retainedMessages)) c.compact.retainedMessages = p.retainedMessages; else if (Array.isArray(p.replacement_history)) c.compact.retainedMessages = p.replacement_history.filter(item => item?.type === "message").length;
        var retained = p.retained_context || {};
        var entries = [];
        for (var role of ["user", "assistant"]) {
          for (var msg of retained[role + "_messages"] || []) {
            if (typeof msg.text === "string" && msg.text.trim()) entries.push({ role: role, text: msg.text, order: msg.order });
          }
        }
        if (!entries.length && Array.isArray(p.replacement_history)) {
          for (var item of p.replacement_history) {
            if (item.type !== "message" || !["user", "assistant"].includes(item.role) || !Array.isArray(item.content)) continue;
            var body = item.content.filter(part => typeof part.text === "string").map(part => part.text).join("\n");
            if (body.trim()) entries.push({ role: item.role, text: body });
          }
        }
        c.compact.entries = entries.sort((a, b) => (a.order || 0) - (b.order || 0));
        turns.push(c); return c; }
      if (j.type === "event_msg") {
        if (p.type === "thread_settings_applied" && (!p.thread_id || p.thread_id === sid)) {
          const settings = p.thread_settings || {};
          if ("service_tier" in settings) {
            info.recordedTier = settings.service_tier || "default";
            if (!historyOnly && !loadingNow) receiveTier({serviceTier:info.recordedTier});
          }
          return null;
        }
        if (p.type === "task_started") {
          progress = null;
          tailTurnId = null;
          pendingModelCalls.clear(); messageStreaming = false; lastTextChange = 0;
          serverRetry = serverCompact = retryMessage = journalRetry = "";
          reconnectSince = 0;
        }
        if (!running && p.type === "item_completed" && p.turn_id) {
          if (tailTurnId && tailTurnId !== p.turn_id) progress = null;
          tailTurnId = p.turn_id;
        }
        if (p.type === "item_completed" && p.item?.type === "Reasoning" &&
            (!running || running === "?" || !p.turn_id || p.turn_id === running)) {
          setProgressTitle(progressHeading(p.item.summary_text), at);
          return null;
        }
        if ((p.type === "item_completed" && p.item?.questions?.length) || (p.type === "agent_message" && p.questions?.length)) {
          const item = p.item || p, part = questionPart(item.id || item.item_id, item.questions, at, agent.id);
          if (part) {
            const turn = ensureTurn(at);
            const old = turn.parts.find(x => x.messageId === part.messageId);
            if (old) Object.assign(old,part); else turn.parts.push(part);
            turn.last = at;
            messageStreaming = false;
            return turn;
          }
        }
        if (receipt) {
          const clientId = p.item.client_id || p.item.clientId;
          if (clientId && !loadingNow && !historyOnly) lastReceiptAt = at;
          finishReceipt(clientId);
          if (clientId && cur) cur.clientMessageId = clientId;
        }
        if (p.type === "item_completed" && p.item?.type === "UserMessage" && p.item.client_id &&
            cur && window.TSU_CLIPS?.peerMessage(cur.ask) && userOf(p.item.content || []).text === cur.ask) {
          cur.peerClientId = p.item.client_id;
          placePeerPrompt(cur);
          return cur;
        }
        if (p.type === "item_started" && p.item?.type === "AgentMessage") {
          messageStreaming = true; lastOut = Math.max(lastOut, at);
        }
        if ((p.type === "item_completed" && p.item?.type === "FileChange") || p.type === "patch_apply_end") {
          const item = p.item || p, id = item.id || p.call_id;
          const direct = byCall[id] || byCall[p.call_id];
          if (direct?.recordedPatch || (p.turn_id && journalTurnId && p.turn_id !== journalTurnId && !direct)) return null;
          const changes = changesAPI.recorded(item.changes, item.cwd || info.cwd);
          if (!changes.length) return null;
          const owner = direct?.turn || ensureTurn(p.started_at_ms || at);
          let edit = direct?.name === "Edit" ? direct : null;
          const outer = pendingModelCalls.size === 1 ? byCall[pendingModelCalls.values().next().value] : null;
          if (!edit) {
            const open = owner.parts.filter(part => part.name === "Edit" && !part.recordedPatch &&
              (part.status === "running" || pendingModelCalls.has(part.id)));
            const matches = open.filter(part => matchesPatch(part.input, changes));
            if (matches.length === 1) edit = matches[0];
            else if (open.length === 1 && open[0] === outer) edit = outer;
          }
          if (!edit) {
            // Helpers may build the entire patch dynamically. Keep the executor's
            // file event even if no literal apply_patch occurs in the script.
            edit = {kind:"tool", name:"Edit", input:{}, id, cwd:info.cwd, t0:p.started_at_ms || at, turn:owner};
            owner.parts.push(edit);
            const cell = direct || outer;
            if (cell?.name === "Code" && cell.turn === owner) cell.hasFileResult = true;
          }
          if (id && (!direct || direct === edit)) byCall[id] = edit;
          recordPatch(edit, item, changes);
          edit.secs = Math.max(0, (at - edit.t0) / 1000);
          edit.turn.last = at;
          return edit.turn;
        }
        if (p.type === "item_completed" && p.item?.type === "CollabAgentToolCall") legacyChildActivity(p.item, at);
        if (p.type === "item_completed" && p.item?.type === "SubAgentActivity") {
          const item = p.item, call = byCall[item.id];
          childActivity(item, at, call);
          if (call?.input?.collaboration) {
            const child = childThreadId(item.agent_thread_id);
            if (child) {
              call.input.childThreadId = child;
              const forked = forkRecords.get(child)?.forked;
              if (typeof forked === "boolean") call.input.forked = forked;
            }
            if (item.agent_path) call.input.target = item.agent_path;
            if (item.model) call.input.model = item.model;
            if (item.reasoning_effort) call.input.effort = item.reasoning_effort;
            call.input.acknowledged = true;
            call.status = "done";
            return call.turn;
          }
        }
        if (p.type === "item_completed" && p.item && p.item.type === "AgentMessage") {
          var message = p.item;
          return assistantText((message.content || []).map(function (block) { return block.type === "Text" ? block.text : ""; }).filter(Boolean).join("\n"), message.phase, at, "item", message.id);
        }
        if (p.type === "item_completed" && p.item?.type === "CommandExecution") {
          var item = p.item, argv = item.command;
          if (!Array.isArray(argv) || !argv.length) return null;
          var command = /^-[a-z]*c$/.test(argv[1]) ? argv[2] : argv.join(" ");
          let match = byCall[item.id] || (item.process_id != null && sessOf[item.process_id]);
          if (item.source === "unified_exec_interaction") return null;
          if (match?.nativeCommand || (p.turn_id && journalTurnId && p.turn_id !== journalTurnId && !match)) return null;
          if (!match && cur) {
            const candidates = cur.parts.filter(part => part.name === "Bash" && !part.nativeCommand &&
                (part.status === "running" || (p.started_at_ms && part.t0 <= p.started_at_ms && part.t0 >= runAt)));
            match = candidates.find(part => part.input.command === command);
            if (!match && candidates.length === 1 && !candidates[0].input.command) match = candidates[0];
          }
          if (!match) {
            // A code cell may start several commands, including via helpers. Its
            // enclosing call does not replace any of those native completions.
            if (!item.id || !["unified_exec_startup","user_shell"].includes(item.source)) return null;
            const owner = ensureTurn(p.started_at_ms || at);
            match = {kind:"tool", name:"Bash", input:{}, id:item.id, t0:p.started_at_ms || at, turn:owner};
            owner.parts.push(match);
          }
          if (match.name !== "Bash") return null;
          if (item.id) byCall[item.id] = match;
          match.nativeCommand = true;
          const inputs = liveObserver?.inputs?.get(item.id) || liveObserver?.inputs?.get(item.process_id);
          if (inputs && !match.terminalInputs) match.terminalInputs = inputs;
          match.parsedCommand = item.parsed_cmd;
          match.input.command = command;
          match.input.workdir = item.cwd;
          result(match, {output:JSON.stringify({output:item.aggregated_output || "", exit_code:item.exit_code})}, at);
          if (sessOf[item.process_id] === match) delete sessOf[item.process_id];
          match.turn.last = at;
          return match.turn;
        }
        if (p.type === "task_started") {
          reportedEnd = null;
          journalTurnId = p.turn_id || null;
          previousNativeTurn = cur;
          if (cur) settle(cur);
          cur = null;
          pendingPolls.clear(); compactSince = 0;
          running = p.turn_id || "?"; runAt = p.started_at ? p.started_at * 1000 : at;
          if (rt.stream) { rt.stream.t0 = runAt; rt.stream.phaseAt = 0; rt.stream.turn = {parts:[]}; }
          lastIn = Math.max(lastIn, at);
          if (at >= sentAt - 2000) sentAt = 0;
          return null;
        }
        if (p.type === "task_complete") { if (running && running !== "?" && p.turn_id && p.turn_id !== running) return null; for (const entry of sentWait) {
          if (entry.steerTurn && entry.steerTurn === (p.turn_id || running) && !entry.err && !entry.receivedAt && entry.at <= at) {
            storeFailure(entry, "此轮已结束，追加消息未获投递确认。", true);
          }
        }
          if (p.error?.message) setTurnFailure(ensureTurn(runAt || at),p.error,p.turn_id || running);
          turnEndedAt = Math.max(turnEndedAt, at); assistantText(p.last_agent_message, "final_answer", at, "completion"); if (at >= sentAt) sentAt = 0; running = null; if (cur) { settle(cur); var dsec = p.duration_ms ? p.duration_ms / 1000 : p.completed_at && p.started_at ? p.completed_at - p.started_at : ((cur.last || at) - cur.at) / 1000; cur.stats = { secs: Math.max(1, Math.round(dsec)), verb: "Worked", at: at }; cur.last = at; } return cur; }
        if (p.type === "turn_aborted") { if (running && running !== "?" && p.turn_id && p.turn_id !== running) return null; if (at >= sentAt) sentAt = 0;
          turnEndedAt = Math.max(turnEndedAt, at);
          var abortedId = p.turn_id || running;
          var stranded = sentWait.filter(x => !x.receivedAt && x.steerTurn && x.steerTurn === abortedId);
          if (stranded.length) {
            stranded.filter(x => !x.err).forEach(x => storeFailure(x, "追加消息尚未写入会话记录", true));
          }
          running = null;
          if (!cur) return null;
          settle(cur, at);
          cur.error = "Interrupted by user"; cur.last = at;
          return cur;
        }
        if (p.type === "token_count" && p.info) { var u = p.info.last_token_usage || {}; if (u.total_tokens || u.input_tokens) contextUsage = u; if (u.total_tokens || u.input_tokens) sess.ctx = u.total_tokens || ((u.input_tokens || 0) + (u.output_tokens || 0)); if (p.info.model_context_window) sess.window = p.info.model_context_window; return null; }
        if (p.item && /^(contextCompaction|context_compaction)$/i.test(p.item.type)) {
          if (p.type === "item_started") compactSince = p.started_at_ms || at;
          if (p.type === "item_completed") {
            var start = p.started_at_ms || compactSince, end = p.completed_at_ms || at;
            var entry = turns[turns.length - 1];
            if (!entry || !entry.compact || (start && entry.at < start)) {
              // The large compacted record can be outside the loaded page. Close the
              // preceding segment here too, so later output follows the marker.
              if (cur) settle(cur);
              cur = null;
              entry = { compact: {}, at: end };
              turns.push(entry);
            }
            if (start && end >= start) entry.compact.duration = end - start;
            compactSince = 0; compactEnd = end;
            return entry;
          }
        }
        if (p.type === "context_compacted") { compactSince = 0; compactEnd = at; return null; } // 同一回事的 compacted 那一行已经画了
        return null;
      }
      if (j.type !== "response_item") return null;
      if (info.subagent && p.type === "agent_message") {
        const task = /^Message Type: NEW_TASK\r?\nTask name: [^\n]+\r?\nSender: [^\n]+\r?\nPayload:\s*([\s\S]*)$/.exec(textOf(p.content));
        if (task?.[1].trim() && !/^gAAAA[A-Za-z0-9_=-]{80,}$/.test(task[1].trim())) return newTurn(task[1].trim(), at);
      }
      if (p.type === "message") {
        if (p.role === "user") {
          var u = userOf(p.content);
          if (/^\s*<codex_internal_context\b[^>]*\bsource=["']goal["'][^>]*>/.test(u.text)) {
            // Codex ended a native turn, then continued the same goal without a user prompt.
            var previous = previousNativeTurn || cur;
            if (previous) delete previous.stats;
            cur = null;
            ensureTurn(runAt || at).goalContinuation = true;
            return previous;
          }
          const answered = answerDisplayText(u.text);
          if (answered !== u.text) { const t = newTurn(u.text,at,u.images); t.ask = answered; return t; }
          if ((!u.text.trim() && !u.images.length) || synthetic(u.text)) return null;
          lastIn = Math.max(lastIn, at);
          return newTurn(u.text, at, u.images);
        }
        return p.role === "assistant" ? assistantText(textOf(p.content), p.phase, at, "response", p.id) : null;
      }
      if (p.type === "reasoning") {
        lastIn = Math.max(lastIn, at); // Reasoning finished without visible output; keep the gap indicator until text or a tool starts.
        var sm = (p.summary || []).map(function (x) { return x && x.text || ""; }).filter(Boolean).join("\n\n");
        var t2 = ensureTurn(at);
        if (sm) {
          t2.thinking = (t2.thinking ? t2.thinking + "\n\n" : "") + sm;
          setProgressTitle(progressHeading(sm), at);
        }
        t2.thought = Math.max(t2.thought || 1, Math.round((at - t2.at) / 1000));
        return t2;
      }
      if (/_call$/.test(p.type) && p.type !== "function_call_output") {
        messageStreaming = false;
        lastOut = Math.max(lastOut, at);
        if (["function_call","custom_tool_call","tool_search_call"].includes(p.type) && (p.call_id || p.id))
          pendingModelCalls.add(p.call_id || p.id);
        var po = pollOf(p), tg = po && sessOf[po.sess];
        if (po && !po.chars && (p.call_id || p.id)) pendingPolls.set(p.call_id || p.id, at);
        if (tg && (p.call_id || p.id)) { byCall[p.call_id || p.id] = { poll: tg, chars: po.chars }; return null; }
        if (p.type === "function_call" && p.name === "request_user_input_async") {
          try {
            const part = questionPart(p.call_id, JSON.parse(p.arguments).questions, at, agent.id);
            if (part) { const t = ensureTurn(at); t.parts.push(part); t.last = at; return t; }
          } catch (_) {}
        }
        var tp = toolPart(p, info.cwd), t3 = ensureTurn(at);
        var part = { kind: "tool", name: tp.name, input: tp.input || {}, status: p.type === "web_search_call" ? "done" : "running", id: p.call_id || p.id, t0: at, turn: t3 };
        if (tp.agentCheck) part.agentCheck = tp.agentCheck;
        if (part.name === "wait" && cellSources.has(part.input.cell_id)) part.waitTarget = cellSources.get(part.input.cell_id);
        if (p.type === "web_search_call") part.summary = part.name === "web_search" ? "Did 1 search" : "Opened page";
        if (tp.name === "TodoWrite" && tp.input.todos) sess.todo.items = tp.input.todos.map(function (x, i) { return { id: String(i + 1), subject: x.content, status: x.status }; });
        if (part.id) byCall[part.id] = part;
        t3.parts.push(part);
        t3.last = at;
        return t3;
      }
      if (p.type === "function_call_output" || p.type === "custom_tool_call_output" || p.type === "tool_search_output") lastIn = Math.max(lastIn, at); // 工具的结果回去了：它又要想了
      if (p.type === "function_call_output" || p.type === "custom_tool_call_output" || p.type === "tool_search_output") {
        pendingModelCalls.delete(p.call_id || p.id);
        pendingPolls.delete(p.call_id);
        var pp = byCall[p.call_id];
        if (!pp) return null;
        // Codex replaces the entire tool response with this receipt on cancellation.
        // Check the envelope before parsing stdout, which can contain the same words.
        const aborted = typeof p.output === "string" && /^aborted by user after (\d+(?:\.\d+)?)s$/.exec(p.output);
        if (aborted) {
          if (pp.poll) { delete byCall[p.call_id]; return null; }
          pp.status = "interrupted";
          pp.secs = Number(aborted[1]);
          pp.turn.last = at;
          return pp.turn;
        }
        if (pp.name !== "wait") {
          const first = Array.isArray(p.output) ? p.output[0]?.text : p.output;
          const cell = typeof first === "string" && /^Script running with cell ID (\S+)/.exec(first);
          if (cell) {
            const source = pp.poll || pp, input = source.input || {};
            const terminal = source.sess ?? input.task_id;
            // A code cell can launch a shell command and then poll it in the same script.
            const launches = input.code?.match(/\btools\.exec_command\s*\(/g);
            const literal = launches?.length === 1 && /\btools\.exec_command\s*\(\s*\{\s*(?:cmd|"cmd"|'cmd')\s*:\s*/.exec(input.code);
            const shell = literal && jsString(input.code.slice(literal.index + literal[0].length), input.code);
            const command = input.command || shell || input.code || "";
            const label = [terminal && "Terminal " + terminal, (!shell && input.description) || command.trim().split(/\s*\n\s*/).slice(0, 2).join(" · ").slice(0, 150)].filter(Boolean).join(" · ");
            cellSources.set(cell[1], { label: label || source.name, command });
          }
        }
        if (pp.poll) {
          delete byCall[p.call_id];
          if (pp.chars) (pp.poll.recordedInputs ||= []).push(pp.chars);
          // The native completion already contains the terminal's complete output.
          return pp.poll.nativeCommand ? pp.poll.turn : more(pp.poll, p.output, at);
        }
        if (!pp.nativeCommand && !pp.recordedPatch) result(pp, p.output, at);
        // A successful code wrapper often returns only the empty tool receipt.
        // Keep independent output, including any script error following a write.
        if (pp.hasFileResult && pp.status === "done" && pp.detail?.every(line => !line.trim() || line.trim() === "{}")) {
          const index = pp.turn.parts.indexOf(pp);
          if (index >= 0) pp.turn.parts.splice(index, 1);
        }
        if (pp.name === "Agent" && pp.status === "done" && pp.input.childThreadId && !children.has(pp.input.childThreadId)) {
          childTask(pp.input.childThreadId, pp.input.target, pp.t0);
        }
        if (pp.status === "running" && pp.sess != null) sessOf[pp.sess] = pp;
        if (pp.turn) pp.turn.last = at;
        return pp.turn;
      }
      return null;
    }
    // 记录在哪：列表里有；刷新后第一次打开、列表还没扫到的：先扫一遍
    // A notification can be the first thing that opens this thread. Use the
    // live catalog value immediately, then confirm it in the first poll.
    var inputSampleAt = 0, inputChecking = false;
    var inputLabel = !historyOnly && !rt.readOnly && info.live?.inputWait || "";
    let activeQuestion = null, readingQuestion = false;
    // One request per session, shared by the foreground form and background
    // tabs. Keep the validated display name for a receipt, never form data.
    let currentReview = null, reviewRead = null, lastReviewAt = 0, reviewReadFailed = false;
    function reviewPanes() {
      return (window.TSU_TERM?.panes() || []).filter(p => p.program?.rt === rt && !p.preview && !p.side);
    }
    function canAutoReview() {
      return !!inputLabel && !historyOnly && !rt.readOnly && !info.archived && subs.length &&
        localAccess() && on() && !!childThreadId(sid) && reviewPanes().length > 0;
    }
    function clearReview() {
      clearTimeout(currentReview?.timer);
      currentReview = reviewRead = null;
      lastReviewAt = 0;
      reviewReadFailed = false;
    }
    function refreshReview(panel) {
      const item = currentReview;
      if (!item?.app || panel.dataset.reviewKey !== item.key) return;
      let line = panel.querySelector(".cx-access-time");
      if (!item.notice) { line?.remove(); return; }
      if (!line) {
        line = document.createElement("small");
        line.className = "cx-access-time";
        panel.querySelector("button")?.parentNode.before(line);
      }
      line.textContent = item.notice;
    }
    function notice(item, text) {
      if (currentReview !== item || item.notice === text) return;
      item.notice = text;
      for (const p of reviewPanes()) {
        const panel = p.el.querySelector(".cx-review");
        if (panel) refreshReview(panel);
      }
    }
    async function submitReview(thread, key, result, automatic = false) {
      const item = currentReview;
      if (!item || item.key !== key || thread !== sid || item.sending || !inputLabel)
        throw new Error("请求状态已变化，请重新读取。");
      clearTimeout(item.timer);
      item.sending = item.handled = true;
      if (item.app) notice(item, automatic ? tr("正在自动授权…") : "");
      try {
        // The native bridge resumes the thread and checks the complete replayed
        // request hash again before answering. Never persist an automatic grant.
        const reply = await reviewRequest({thread,key,result});
        if (!reply.submitted) throw new Error("请求状态已变化，请重新读取。");
        if (currentReview === item) updateInput("", Date.now());
      } finally { item.sending = false; }
    }
    function scheduleAccess(item) {
      if (item !== currentReview || !item?.app || item.handled) return;
      clearTimeout(item.timer);
      const {mode,seconds} = appAccess();
      if (mode === "manual" || !canAutoReview() || item.thread !== sid) {
        item.since = 0;
        notice(item, "");
        return;
      }
      item.since ||= Date.now();
      const remaining = mode === "delay" ? item.since + seconds * 1000 - Date.now() : 0;
      if (remaining > 0) {
        notice(item, tr("将在 {seconds} 秒后自动授权").replace("{seconds}", Math.ceil(remaining / 1000)));
        item.timer = setTimeout(() => scheduleAccess(item), Math.min(remaining, 1000));
        return;
      }
      item.automatic = submitReview(item.thread, item.key, {action:"accept",content:{}}, true).then(() => {
        // Only the submitting runtime reports success, after the bridge has
        // confirmed the request. A resolved request can already be off screen.
        const latest = appAccess();
        if (mode === "auto" && latest.mode === "auto" && latest.notify) {
          document.dispatchEvent(new CustomEvent("tsu-cx-app-approved", {
            detail:{aid:agent.id, name:agent.name, app:item.app}
          }));
        }
        return true;
      }, () => {
        notice(item, tr("未能自动授权，请手动确认。"));
        if (currentReview === item) emit("status");
        return false;
      });
    }
    function readReview(thread) {
      if (reviewRead) return reviewRead;
      lastReviewAt = Date.now();
      const task = reviewRequest({thread}).then(request => {
        if (reviewRead !== task || thread !== sid || !inputLabel) throw new Error("请求状态已变化，请重新读取。");
        const previous = currentReview;
        if (previous?.key !== request.key) {
          clearTimeout(previous?.timer);
          const app = isAppAccess(request,thread) ? request.params._meta.tool_params_display[0].value : "";
          currentReview = {thread,key:request.key,app};
          // Two consecutive approvals can share the same waiting flag.
          if (previous) rt.approvalEpoch++;
        }
        // A request first read before the pane mounted may now be eligible.
        // Share the in-flight decision with every view reading this request.
        scheduleAccess(currentReview);
        if (previous !== currentReview) emit("status");
        return {...request, automatic:currentReview?.automatic};
      }).catch(error => {
        if (reviewRead === task && !currentReview && !reviewReadFailed) {
          reviewReadFailed = true;
          emit("status");
        }
        throw error;
      }).finally(() => { if (reviewRead === task) reviewRead = null; });
      reviewRead = task;
      return task;
    }
    const review = {read:readReview, submit:submitReview, refresh:refreshReview};
    function checkAccess() {
      if (currentReview?.app) scheduleAccess(currentReview);
      // While counting down, the existing status subscription can cancel the
      // timer. The submit bridge checks the key, so no periodic resume is needed.
      if (currentReview?.app && !currentReview.handled && currentReview.since) return;
      if (inputLabel && !activeQuestion && !reviewRead && !currentReview?.sending && Date.now() - lastReviewAt >= 4500 &&
          appAccess().mode !== "manual" && canAutoReview()) readReview(sid).catch(() => {});
    }
    rt.question = () => activeQuestion;
    rt.answerQuestion = async (_, q, answers) => {
      if (q !== activeQuestion) throw new Error("问题已变化");
      const result = {answers:Object.fromEntries(q.questions.map((x,i) =>
        [x.id,{answers:answers[i].labels.concat(answers[i].text ? [answers[i].text] : [])}]))};
      const receipt = await reviewRequest({thread:sid,key:q.id,result});
      if (!receipt.submitted) throw new Error("问题已变化");
      updateInput("",Date.now());
    };
    function updateInput(label, at) {
      if (at < inputSampleAt) return;
      inputSampleAt = at;
      const changed = inputLabel !== label;
      if (changed) {
        // The catalog may still contain this request after the tab closes.
        if (!label) rt.inputResolvedAt = at;
        clearReview();
        rt.approvalEpoch++;
        inputLabel = label;
      }
      if (label !== "Waiting for your answer") activeQuestion = null;
      else if (!activeQuestion && !readingQuestion && !currentReview?.app && subs.length) {
        readingQuestion = true;
        readReview(sid).then(r => {
          if (inputLabel === label && r.method === "item/tool/requestUserInput" && r.params.questions?.length && !r.params.questions.some(q => q.isSecret)) {
            activeQuestion = {id:r.key,questions:r.params.questions};
            emit("status");
          }
        }).catch(() => {}).finally(() => {
          readingQuestion = false;
          if (inputLabel === label && !activeQuestion) emit("status");
        });
      }
      if (label) checkAccess();
      if (changed) { emit("status"); emit("state"); }
    }
    // The daemon flag precedes the request details. Feed the footer, badge
    // and notification list only requests that actually need the user.
    // syncApproval still uses the raw flag so it can read and handle them.
    rt.inputWait = function () {
      if (!inputLabel || activeQuestion || (currentReview?.automatic && currentReview.sending)) return "";
      if (!currentReview && !reviewReadFailed && appAccess().mode === "auto" && canAutoReview()) return "";
      return inputLabel;
    };
    rt.inputActionLabel = () => window.TSU_I18N?.lang?.() === "en" ? "Review request" : "处理请求";
    rt.approvalEpoch = inputLabel ? 1 : 0;
    let checkingChoice = false, choiceVisible = false, nextChoiceCheck = 0, dismissedChoice = "";
    async function terminalChoice(thread, ...args) {
      const helper = await LOC.studioHelper("codex_choice.py");
      const cmd = ["python3",helper,thread,info.path,...args].map(shq).join(" ");
      const reply = await LOC.exec({cmd});
      if (reply.code) throw new Error("无法读取终端选择");
      return JSON.parse(reply.out);
    }
    async function checkTerminalChoice() {
      if (checkingChoice || document.hidden || Date.now() < nextChoiceCheck || !localAccess() ||
          window.nadosNative.platform !== "macos" || !info.path || !childThreadId(sid)) return;
      if (!sentWait.length && !choiceVisible) return;
      const pane = reviewPanes().find(p => !p.off && p.win.ws.active === p);
      if (!pane) return;
      const existing = pane.el.querySelector(".cx-review[data-model-choice]");
      choiceVisible = !!existing;
      if (!existing && (inputLabel || activeQuestion || !sentWait.some(e =>
          e.acceptedAt && !e.receivedAt && !e.err && Date.now()-e.acceptedAt >= 8000))) return;
      const thread = sid;
      checkingChoice = true;
      nextChoiceCheck = Date.now()+10000;
      try {
        const pick = await terminalChoice(thread);
        if (thread !== sid || pane.program?.rt !== rt || pane.off || inputLabel || activeQuestion) return;
        if (!pick) dismissedChoice = "";
        if (existing && existing.dataset.modelChoice !== pick?.key) existing.remove();
        if (!pick || dismissedChoice === pick.key || pane.el.querySelector(".cx-review")) return;
        choiceVisible = true;
        await showReview(pane,thread,{
          modelChoice:pick,
          read:async () => ({key:pick.key,params:{message:"Codex · iTerm2  切换到 " + pick.model + " 以减少额度消耗？"}}),
          refresh:panel => panel.addEventListener("keydown",e => {
            if (e.key === "Escape") dismissedChoice = pick.key;
          }),
          submit:async (id,key,n) => {
            if (id !== sid || !(await terminalChoice(id,key,n))?.submitted)
              throw new Error("终端选择已变化，未确认提交");
            dismissedChoice = key;
          }
        });
      } catch (_) { nextChoiceCheck = Date.now()+60000; }
      finally { checkingChoice = false; }
    }
    rt.syncApproval = function (pane) {
      if (!pane.program || pane.program.agentId !== agent.id || pane.off || pane.side || pane.preview) return;
      let open = pane.el.querySelector(".cx-review");
      const waiting = inputLabel === "Waiting for approval" || (inputLabel === "Waiting for your answer" && !activeQuestion);
      if (open?.dataset.modelChoice && open.dataset.thread === sid && !inputLabel && !activeQuestion) return;
      if (open && (!waiting || open.dataset.thread !== sid || open.dataset.reviewEpoch !== String(rt.approvalEpoch))) {
        const focused = open.contains(document.activeElement);
        open.remove();
        if (focused && pane.win.ws.active === pane) pane.focus();
        open = null;
        pane.reviewEpoch = null;
      }
      if (!waiting || pane.reviewEpoch === rt.approvalEpoch || open || (readingQuestion && inputLabel === "Waiting for your answer")) return;
      pane.reviewEpoch = rt.approvalEpoch;
      rt.openInput(pane);
      if (!pane.el.querySelector(".cx-review")) pane.reviewEpoch = null;
    };
    rt.openInput = function (pane) {
      const thread = childThreadId(sid);
      if (thread && inputLabel) showReview(pane, thread, review);
    };
    function refreshInput() {
      if (!(busy || inputLabel) || inputChecking || !childThreadId(sid)) return;
      // Keep watching only the current thread while the window is hidden.
      if (Date.now() - inputSampleAt < (document.hidden ? 10000 : 5000)) return;
      if (document.hidden && window.STUDIO?.get("agentNotify") === "off" && appAccess().mode === "manual") return;
      var at = Date.now(), id = sid;
      inputSampleAt = at;
      inputChecking = true;
      pollRead("thread/read", {threadId:id, includeTurns:false}).then(function (reply) {
        var status = reply.result?.thread?.status;
        if (id === sid && status) updateInput(inputWait(status), at);
      }).finally(function () { inputChecking = false; });
    }
    rt.adopt = function (entry) {
      var changed = "path" in entry && info.path !== entry.path, oldEffort = info.reasoningEffort, wasReadOnly = !!rt.readOnly;
      Object.assign(info, entry);
      rt.readOnly = !!info.readOnly;
      if (entry.live?.sampledAt) updateInput(entry.live.inputWait || "", entry.live.sampledAt);
      if (entry.reasoningEffort && entry.reasoningEffort !== oldEffort) emit("config");
      if (wasReadOnly !== rt.readOnly) { emit("config"); emit("status"); }
      sess.title = agent.name = info.title;
      if (changed) { loading = null; if (subs.length) load(); }
      if (subs.length && !loadingNow) liveBusy();
    };
    async function withPath() {
      if (info.path || info.fresh || (info.listed === false && info.live)) return info.path;
      if (!info.subagent) await scan(true);
      if (threadId(sid) !== sid) rekey(threadId(sid), true);
      var x = byId[sid];
      if (x) {
        Object.assign(info, x);
        sess.title = agent.name = x.title || sess.title;
        agent.model = x.model || agent.model;
        return info.path;
      }
      // An existing tab may refer directly to a child outside the task list.
      var reply = await cxRpc("thread/read", {threadId: sid, includeTurns: false}), t = reply.result?.thread;
      if (!t?.path && childThreadId(sid) && ["noconn", "timeout", "noreply"].includes(reply.error)) {
        // A clicked activity or restored tab carries the exact UUID. The indexed source
        // must identify a child; the same display path can occur under another parent.
        var db = shq(home() + "/.codex/state_5.sqlite");
        var sql = "SELECT rollout_path AS path, coalesce(nullif(name,''),agent_path) AS name FROM threads "
          + "WHERE id='" + sid + "' AND json_type(CASE WHEN json_valid(source) THEN source ELSE '{}' END,'$.subagent.thread_spawn')='object'";
        var lookup = await LOC.exec({cmd:"sqlite3 -readonly -json " + db + " " + shq(sql)});
        if (!lookup.code) {
          t = JSON.parse(lookup.out || "[]")[0];
          if (t) info.subagent = true;
        }
      }
      if (!t?.path) throw new Error("找不到 Codex 会话：" + sid);
      applyOrigin(forkFromThread(t));
      var st = await LOC.stat(t.path).catch(() => null);
      var packed = !st && await LOC.stat(t.path + ".zst").catch(() => null);
      info.path = packed ? t.path + ".zst" : t.path;
      sess.title = agent.name = t.name || t.source?.subAgent?.thread_spawn?.agent_path || t.preview?.split("\n", 1)[0] || sess.title;
      return info.path;
    }
    // 跟着读新写进来的：同一时间只有一次在读（两次从同一个位置读，同一段会接上两遍）；重读了，之前没回来的读作废（gen）；
    // 按字节找换行，最后没写完的半行不要（offset 停在它前面，下次连着读）——同 claude.js
    var gen = 0, loadingNow = false, pollStartedAt = 0, pollAgain = false;
    function linesOf(buf, dropHead) {
      var u8 = new Uint8Array(buf), a = 0;
      if (dropHead) { var i = u8.indexOf(10); a = i < 0 ? u8.length : i + 1; }
      var j = u8.lastIndexOf(10), end = j + 1 > a ? j + 1 : a;
      return { end: end, lines: end > a ? dec(u8.subarray(a, end)).split("\n") : [] };
    }
    function concatBytes(parts) {
      if (parts.length === 1) return parts[0];
      var total = 0;
      for (var i = 0; i < parts.length; i++) total += parts[i].length;
      var out = new Uint8Array(total), off = 0;
      for (var i = 0; i < parts.length; i++) { out.set(parts[i], off); off += parts[i].length; }
      return out;
    }
    async function readPage(end, firstBytes = TAIL) {
      if (end <= historyFloor) return {start:end, end, lines:[]};
      var cursor = end, tailParts = [], groups = [], consumed = end, scanned = 0, hasLine = false;
      const MAX_SCAN = 16 << 20;
      do {
        var start = Math.max(historyFloor, cursor - (cursor === end ? firstBytes : TAIL));
        var block = new Uint8Array(await LOC.read(info.path, { offset: start, max: cursor - start }));
        if (block.length !== cursor - start) throw new Error("Codex 历史记录传输不完整");
        scanned += block.length;
        var first = start > historyFloor ? block.indexOf(10) + 1 : 0;
        if (start === historyFloor || first) {
          var segParts = first < block.length ? [block.subarray(first)].concat(tailParts) : tailParts;
          var bytes = segParts.length ? concatBytes(segParts) : new Uint8Array(0);
          var last = bytes.lastIndexOf(10) + 1;
          if (cursor === end || !hasLine) consumed = start + first + last;
          if (last > 0) {
            var lines = dec(bytes.subarray(0, last)).split("\n");
            var boundary = start > historyFloor ? lines.findIndex(function (line) {
              if (!line.includes('"task_started"')) return false;
              try { var j = JSON.parse(line); return j.type === "event_msg" && j.payload.type === "task_started"; } catch (_) { return false; }
            }) : 0;
            if (boundary >= 0) {
              var skip = boundary ? new TextEncoder().encode(lines.slice(0, boundary).join("\n") + "\n").length : 0;
              groups.unshift(lines.slice(boundary));
              return { start: start + first + skip, end: consumed, lines: groups.flat() };
            }
            groups.unshift(lines);
            hasLine = true;
            if (scanned >= MAX_SCAN && start + first < consumed) {
              return { start: start + first, end: consumed, lines: groups.flat() };
            }
          }
          tailParts = first ? [block.subarray(0, first)] : [];
        } else {
          tailParts.unshift(block);
        }
        cursor = start;
      } while (cursor > historyFloor);
      return { start: historyFloor, end: consumed, lines: groups.flat() };
    }
    let extendedRevision;
    async function openPage(st) {
      extendedRevision = null;
      var key = LOC.hostKey("cx-history:" + (window.TSU_UID || 0) + ":" + info.path);
      var [meta, cached] = await LOC.cachedHistory(key).catch(() => []);
      if (cached && cached.start < historyFloor) cached = null;
      if (cached && meta.size === st.size && meta.mtime === st.mtime) return cached;
      var page;
      if (cached && st.size > meta.size && st.size - cached.end <= TAIL && meta.tail) {
        var tail = new TextEncoder().encode(meta.tail);
        var check = new Uint8Array(await LOC.read(info.path, {offset: cached.end - tail.length, max: tail.length}));
        if (check.length === tail.length && check.every((byte, i) => byte === tail[i])) {
          var suffix = linesOf(await LOC.read(info.path, {offset:cached.end, max:st.size - cached.end}), false);
          extendedRevision = [meta.size,meta.mtime];
          page = {start:cached.start, end:cached.end + suffix.end, lines:cached.lines.concat(suffix.lines)};
        }
      }
      if (!page) page = await readPage(st.size, 256 << 10);
      if (page.end - page.start <= 2 * TAIL) {
        var last = page.lines.findLast(line => line.length);
        var tail = last ? Array.from(last.slice(-256)).slice(1).join("") + "\n" : "";
        LOC.cacheHistory(key, {size:st.size, mtime:st.mtime, tail}, [page], 0).catch(() => {});
      }
      return page;
    }
    // Prepare the logical thread's question index independently of transcript pagination.
    let questionLoad, questionGeneration;
    async function preloadQuestions(path, generation, force) {
      const st = await LOC.stat(path);
      if (!st || generation !== gen) return;
      const cacheKey = LOC.hostKey("cx-journal-questions-v2:" + agent.id);
      const previous = JSON.parse(localStorage.getItem(cacheKey) || "null");
      if (previous?.path === path && previous.size === st.size && previous.mtime === st.mtime) {
        window.TSU_TERM.setQuestionIndex(agent.id, previous.ids);
        return;
      }
      const packed = path.endsWith(".zst");
      // Avoid eagerly scanning giant rollouts (hundreds of MB / GB) on tab open;
      // defer full scan until explicitly requested by the questions filter.
      if (!force && st.size > (packed ? (8 << 20) : (32 << 20))) {
        const ids = new Set(previous?.path === path ? previous.ids : []);
        for (const turn of turns) for (const part of turn.parts || []) if (part.questions) ids.add(part.messageId);
        if (ids.size) window.TSU_TERM.setQuestionIndex(agent.id, [...ids]);
        return;
      }
      const append = !packed && previous?.path === path && st.size > previous.size;
      const reply = await LOC.exec({cmd: "python3 -c " + shq(childBoundaryPython) + " questions " +
        shq(path) + " " + shq(sid) + " " + (append ? previous.size : -1) + " " + (packed ? -1 : st.size)});
      if (generation !== gen) return;
      if (reply.code) throw new Error(reply.err || "Cannot read Codex questions");
      const ids = new Set(append ? previous.ids : []);
      for (const [id, fields, time] of JSON.parse(reply.out)) {
        ids.add(id);
        window.TSU_TERM.registerQuestion(agent.id,id,fields,typeof time === "number" ? time : ts(time));
      }
      // A live append may have arrived while the host was reading its snapshot.
      for (const turn of turns) for (const part of turn.parts || []) if (part.questions) ids.add(part.messageId);
      const snapshot = {path,size:st.size,mtime:st.mtime,ids:[...ids]};
      localStorage.setItem(cacheKey, JSON.stringify(snapshot));
      window.TSU_TERM.setQuestionIndex(agent.id, snapshot.ids);
    }
    let prefix, prepared, indexing, installing = false;
    function turnBoundary(line) {
      if (!line?.includes('"task_started"')) return null;
      try {
        const row = JSON.parse(line);
        if (row.type === "event_msg" && row.payload?.type === "task_started") return row.payload.turn_id || null;
      } catch (_) {}
      return null;
    }
    function storeFilterCounts(snapshot) {
      const {store, stamp, counts, errors, boundary} = snapshot;
      if (!store) return;
      const value = JSON.stringify({stamp, counts, errors, boundary});
      try {
        localStorage.setItem(store, value);
        sessionStorage.removeItem(store);
      } catch (_) {
        try { sessionStorage.setItem(store, value); } catch (_) {}
      }
    }
    function seedFilterHistory(g, stat, page) {
      if (!rt.more()) { prefix = null; return; }
      const path = info.path, packed = path.endsWith(".zst");
      prefix = {g, path, cut:packed ? -1 : historyStart, anchor:turns[0], packed};
      if (stat) {
        prefix.boundary = turnBoundary(page?.lines?.[0]);
        prefix.store = LOC.hostKey("cx-filter-counts-v2:" + (window.TSU_UID || 0) + ":" + sid);
        prefix.stamp = JSON.stringify([path,stat.size,stat.mtime,historyFloor,prefix.cut]);
        try {
          const cached = JSON.parse(sessionStorage.getItem(prefix.store) || localStorage.getItem(prefix.store));
          if (!Number.isFinite(cached?.counts?.all) || !Array.isArray(cached.errors)) return;
          TSU_TERM.migrateIgnoredTurns(agent.id, cached.errors);
          const previousStamp = !packed && extendedRevision && JSON.stringify([path,...extendedRevision,historyFloor,prefix.cut]);
          if (cached.stamp === prefix.stamp || cached.stamp === previousStamp) {
            prefix.counts = cached.counts;
            prefix.errors = cached.errors;
            prefix.source = "stored";
            if (cached.stamp !== prefix.stamp || cached.boundary !== prefix.boundary) storeFilterCounts(prefix);
          } else if (!packed && prefix.boundary && cached.boundary) {
            const [oldPath,size,mtime,floor,cut] = JSON.parse(cached.stamp);
            if (oldPath === path && floor === historyFloor && size < stat.size && mtime <= stat.mtime &&
                Number.isSafeInteger(cut) && cut >= floor && cut < size && cut <= prefix.cut) {
              prefix.previous = {...cached,cut};
            }
          }
        } catch (_) {}
      }
      // Build full filter history lazily via rt.filterReady() when a filter is actually opened,
      // instead of decompressing and parsing multi-GB rollouts in the background on every tab open.
    }
    function prepareFilterPrefix(countsOnly) {
      if (!prefix) return Promise.resolve(null);
      if (prepared) return countsOnly ? prepared : prepared.then(result =>
        result && !result.rows ? prepareFilterPrefix(false) : result);
      const snapshot = prefix, current = () => snapshot === prefix && snapshot.g === gen;
      prepared = (async () => {
        let base = countsOnly && snapshot.previous || null;
        if (base) {
          const bytes = await LOC.read(snapshot.path, {offset:base.cut, max:4096});
          if (!current()) return null;
          if (turnBoundary(dec(bytes).split("\n",1)[0]) !== base.boundary) base = null;
        }
        const history = new Runtime(aid,{...info},true);
        indexing = history.session().turns;
        let decoding = Promise.resolve(), decodeError;
        async function decode(frame) {
          if (!current() || decodeError) return;
          const bytes = Uint8Array.fromBase64 ? Uint8Array.fromBase64(frame) : Uint8Array.from(atob(frame), ch => ch.charCodeAt(0));
          const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
          await history.readHistory((await new Response(stream).text()).split("\n"),current,false);
        }
        // Decode in journal order while the host is still reading later frames.
        await readFilterFrames(snapshot.path,sid,snapshot.cut,current,frame => {
          decoding = decoding.then(() => decode(frame)).catch(error => { decodeError = error; });
        }, base?.cut);
        await decoding;
        if (decodeError) throw decodeError;
        if (!current()) return null;
        await history.readHistory([],current,true);
        if (!current()) return null;
        const rows = history.session().turns;
        snapshot.errors = rows.filter(TSU_TERM.turnHasError).map(TSU_TERM.errorKeys);
        snapshot.counts = TSU_TERM.messageCounts(null, rows, agent.id);
        if (base) {
          snapshot.errors = base.errors.concat(snapshot.errors);
          for (const key of Object.keys(snapshot.counts)) snapshot.counts[key] += base.counts[key] || 0;
        }
        snapshot.source = base ? "incremental" : "rebuilt";
        delete snapshot.previous;
        storeFilterCounts(snapshot);
        scheduleTabErrors();
        // The menu may reuse the decoded rows for an immediate selection.
        // Neither the count index nor a settled promise should own them.
        return base ? snapshot : {...snapshot, rows};
      })().finally(() => { if (current()) prepared = indexing = null; });
      return prepared;
    }
    // undefined while loading, null for a complete transcript, or its prepared prefix.
    rt.filterSnapshot = function () {
      if (!loading || loadingNow || retryHistoryAt || questionGeneration !== gen) return undefined;
      return prefix && !prefix.counts ? undefined : prefix || null;
    };
    rt.filterPreview = () => !loadingNow && prefix?.counts ? prefix : null;
    rt.filterReady = async function (options) {
      await rt.historyReady();
      if (retryHistoryAt) throw new Error("无法读取完整会话记录");
      if (options?.countsOnly && prefix?.counts) return prefix;
      return prepareFilterPrefix(!!options?.countsOnly);
    };
    rt.filterTail = snapshot => snapshot.packed ? [] : turns.slice(snapshot.anchor ? turns.indexOf(snapshot.anchor) : 0);
    rt.filterTurns = snapshot => snapshot?.rows && prefix && snapshot.g === gen ?
      snapshot.rows.concat(snapshot.packed ? [] : turns.slice(snapshot.anchor ? turns.indexOf(snapshot.anchor) : 0)) : turns;
    rt.useFilterHistory = async function (snapshot) {
      if (snapshot === undefined || (snapshot && !snapshot.rows)) snapshot = await rt.filterReady();
      if (!snapshot || !prefix || snapshot.g !== gen) return;
      installing = true;
      try {
        while (readingHistory) await new Promise(resolve => setTimeout(resolve, 12));
        if (!prefix || snapshot.g !== gen) return;
        const remove = snapshot.packed ? turns.length : snapshot.anchor ? turns.indexOf(snapshot.anchor) : 0;
        if (remove < 0) throw new Error("会话历史已变更，请重新打开筛选");
        const suffix = turns.slice(remove);
        turns.length = 0;
        for (const turn of snapshot.rows) turns.push(turn);
        for (const turn of suffix) turns.push(turn);
        historyStart = historyFloor; inherited = false; parentCursor = null;
        prefix = prepared = indexing = null;
        restorePromptOrder();
        emit("reset");
        return true;
      } finally { installing = false; }
    };
    let retryHistoryAt = 0;
    rt.questionsReady = () => {
      if (!loading) load();
      return (loading || Promise.resolve()).then(() => info.path && preloadQuestions(info.path, gen, true)).catch(console.warn);
    };
    rt.historyReady = async () => { await (loading || load()); await questionLoad; };
    function load() {
      var g = ++gen;
      statusCheckAt = 0;
      tailFragments = [];
      partialBytes = 0;
      prefix = prepared = indexing = null;
      retryHistoryAt = 0;
      loadingNow = true;
      rt.historyProgress = -1; emit("historyProgress");
      const pathReady = withPath();
      loading = pathReady.then(async function (pth) {
        if (g !== gen) return;
        if (!pth) { rt.tabLightReady = !!(info.fresh || info.live); liveBusy(); emit("reset"); emit("status"); return; }
        if (pth.endsWith(".zst")) {
          historyFloor = 0; pendingFloorSize = null;
          const zstKey = LOC.hostKey("cx-zst-v1:" + pth);
          const [zstStat, cachedZst] = await Promise.all([
            LOC.stat(pth).catch(() => null),
            LOC.cachedHistory(zstKey).catch(() => []),
          ]);
          if (g !== gen) return;
          const [zstMeta, zstPayload] = cachedZst || [];
          let latest, detail;
          if (zstStat && zstMeta?.size === zstStat.size && zstMeta?.mtime === zstStat.mtime && zstPayload?.latest) {
            latest = zstPayload.latest;
            detail = zstPayload.detail;
          } else {
            [latest, detail] = await Promise.all([listTurns(null, 4, "full"),
              forkRecords.has(sid) ? null : cxRpc("thread/read", {threadId:sid, includeTurns:false})]);
            if (g !== gen) return;
            if (zstStat && latest?.data) {
              LOC.cacheHistory(zstKey, {size:zstStat.size, mtime:zstStat.mtime}, [{latest, detail}], 0).catch(() => {});
            }
          }
          if (g === gen) applyOrigin(forkFromThread(detail?.result?.thread) || forkRecords.get(sid));
          if (g !== gen) return;
          children.clear(); rt.tasks.length = 0;
          const recent = latest.data.slice().reverse();
          for (const turn of recent) for (const item of turn.items) {
            const at = item.completedAtMs || item.startedAtMs || (turn.startedAt || 0) * 1000;
            if (item.type === "subAgentActivity") childActivity(item, at);
            if (item.type === "collabAgentToolCall") legacyChildActivity(item, at);
          }
          var rows = recent.flatMap(turn => historyTurn(turn, agent.id));
          readChildIndex(g).catch(() => {});
          turns.length = 0;
          turns.push(...rows);
          restorePromptOrder();
          historyStart = 0; parentCursor = latest.nextCursor; inherited = !!parentCursor;
          offset = 0; cur = previousNativeTurn = reportedEnd = null; running = null; liveBusy(); rt.tabLightReady = true;
          seedFilterHistory(g, zstStat);
          emit("reset"); emit("status");
          return;
        }
        var st = await LOC.stat(pth);
        if (g !== gen) return;
        if (!st) throw new Error("会话记录不存在");
        // The first record also identifies children restored directly from a cached path.
        // Never tail a partly written fork or an unclassified file on a failed first read.
        pendingFloorSize = st.size; offset = historyFloor = historyStart = st.size; inherited = false;
        const cacheKey = LOC.hostKey("cx-origin:" + pth);
        let stamp;
        try { stamp = JSON.parse(localStorage.getItem(cacheKey) || sessionStorage.getItem(cacheKey) || "null"); } catch (_) {}
        let meta = stamp?.size === st.size && stamp.mtime === st.mtime ? stamp.meta : null;
        if (!meta) {
          const reply = await LOC.exec({cmd:"python3 -c " + shq(childBoundaryPython) + " bound " + shq(pth) + " " + shq(sid)});
          if (g !== gen) return;
          if (reply.code) throw new Error("无法读取 Codex 会话的历史分界");
          meta = JSON.parse(reply.out);
          if (meta.start >= 0 && meta.start <= st.size) {
            const serialized = JSON.stringify({size:st.size, mtime:st.mtime, meta});
            try { localStorage.setItem(cacheKey, serialized); } catch (_) {
              try { sessionStorage.setItem(cacheKey, serialized); } catch (_) {}
            }
          }
        }
        applyOrigin(meta);
        if (Number.isSafeInteger(meta.start) && meta.start >= 0 && meta.start <= st.size) {
          historyFloor = historyStart = offset = meta.start; pendingFloorSize = null;
        }
        return openPage(st).then(async function (page) {
          if (g !== gen) return;
          pendingPolls.clear(); awaitingReceipt = null; compactSince = compactEnd = 0; turns.length = 0; cur = previousNativeTurn = reportedEnd = null; byCall = {}; sessOf = {}; cellSources.clear(); running = null; runAt = 0;
          journalTurnId = tailTurnId = progress = null;
          historyStart = page.start; inherited = false; parentCursor = undefined; firstRawTurn = null;
          startOfSegment(page);
          children.clear(); rt.tasks.length = 0;
          if (page.lines.length > 500) {
            let sliceStart = performance.now();
            for (let li = 0; li < page.lines.length; li++) {
              feedLine(page.lines[li]);
              if ((li & 63) === 63 && performance.now() - sliceStart > 16) {
                await new Promise(resolve => setTimeout(resolve, 0));
                if (g !== gen) return;
                sliceStart = performance.now();
              }
            }
          } else {
            page.lines.forEach(feedLine);
          }
          readChildIndex(g).catch(() => {});
          offset = page.end;
          sess.updated = st.mtime;
          turns.forEach(function (t) { if (t !== cur || !running) settle(t); });
          liveBusy(); rt.tabLightReady = true;
          seedFilterHistory(g, st, page);
          emit("reset"); emit("status");
        });
      }).catch(function (e) {
        if (g !== gen) return;
        retryHistoryAt = Date.now() + 10000;
        turns.length = 0;
        if (!info.fresh) turns.push({note:tr("无法读取会话：" + e.message), at:0});
        emit("reset");
      })
        .then(function () {
          if (g !== gen) return;
          loadingNow = false;
          scheduleTabErrors();
          if (!readingHistory) { rt.historyProgress = null; emit("historyProgress"); }
        });
      questionLoad = loading.then(() => g === gen && info.path ? preloadQuestions(info.path, g, false) : null)
        .catch(console.warn)
        .then(() => { if (g === gen) questionGeneration = g; });
      return loading;
    }
    var goalReadAt = 0, readingGoal = false;
    function syncGoal(idle) {
      if (readingGoal || Date.now() - goalReadAt < (idle && !agent.goal ? 15000 : 4000) || !/^[a-f0-9-]{36}$/i.test(sid)) return;
      readingGoal = true;
      goalReadAt = Date.now();
      var id = sid;
      pollRead("thread/goal/get", { threadId: id }).then(function (reply) {
        if (id !== sid || !reply.result || !("goal" in reply.result)) return;
        var g = reply.result.goal;
        var next = g && g.status === "active" ? { text: g.objective, usedSeconds: Number.isFinite(g.timeUsedSeconds) ? g.timeUsedSeconds : null, checking: false, iterations: 0 } : null;
        if (next && agent.goal?.text === next.text && "usedSeconds" in agent.goal) { agent.goal.usedSeconds = next.usedSeconds; return; }
        if (!next && !agent.goal) return;
        agent.goal = next;
        emit("config");
        emit("status");
      }).finally(function () { readingGoal = false; });
    }
    var pollWarningAt = 0, tailFragments = [], partialBytes = 0;
    var lastStatAt = 0, lastStatSize = 0, lastSubmitAt = 0, lastAcceptedAt = 0, lastReceiptAt = 0;
    rt.journalReadStartedAt = () => subs.length ? pollStartedAt : 0;
    rt.retainedHistory = () => ({turns:turns.length, indexedTurns:indexing?.length || 0, subscribers:subs.length,
      filterSource:prefix?.source, indexedUntil:prefix?.counts ? prefix.cut : undefined});
    rt.deliverySample = function (includeIdle) {
      const pending = sentWait.filter(entry => !entry.err && !entry.receivedAt);
      if (!includeIdle && !busy && !pending.length && Date.now() - lastSubmitAt > 60000) return null;
      return {sid, turn:running, startedAt:running ? runAt : 0, progressSince:rt.progressSince(), working:busy, subscribers:subs.length, pending:pending.length, lastSubmitAt, lastAcceptedAt, lastReceiptAt,
        oldestMs:pending.length ? Date.now() - pending[0].at : 0,
        accepted:pending.filter(x => x.acceptedAt && !x.q).length, queued:serverQueue.length,
        awaitingJournal:sentWait.filter(x => x.receivedAt).length, reconnecting:!!rt.reconnectLabel(),
        terminalInteractionAt:liveObserver?.terminalAt || 0,
        loading:loadingNow, polling:!!pollStartedAt, pollStartedAt, lastStatAt, fileBytes:lastStatSize, consumedBytes:offset};
    };
    function poll() {
      if (!subs.length && !sendingCount && !proc?.alive()) return;
      if (!quotaRequest && Date.now() - quotaReadAt >= 60000) readAccountQuota();
      if (!rt.readOnly) {
        refreshInput();
        checkTerminalChoice();
        if (info.live && !running && !historyOnly && !document.hidden) syncServiceTier();
        const idle = !busy && !running && !inputLabel && !sendingCount && !serverQueue.length &&
          !sentWait.some(entry => !entry.err) && Date.now() - lastSubmitAt > 15000;
        syncGoal(idle);
        syncQueue(idle);
      }
      if (loadingNow) return;
      if (retryHistoryAt) { if (Date.now() >= retryHistoryAt) load(); return; }
      if (!info.path || info.path.endsWith(".zst")) return;
      if (pollStartedAt) { pollAgain = true; return; }
      pollStartedAt = Date.now();
      var g = gen;
      LOC.stat(info.path).then(function (st) {
        if (g !== gen || !st) return;
        lastStatAt = Date.now(); lastStatSize = st.size;
        if (pendingFloorSize !== null) { if (st.size !== pendingFloorSize) return load(); return; }
        if (st.size < offset + partialBytes || offset < historyFloor) return load(); // 文件变短了（被改写）：重建
        if (st.size <= offset + partialBytes) { liveBusy(); return; } // 没新写的：在不在跑也要重新看（Codex 退出了、一问停在半截，转圈要停）
        var readAt = offset + partialBytes;
        return LOC.read(info.path, { offset: readAt, max: Math.min(st.size - readAt, TAIL) }).then(function (buf) {
          if (g !== gen) return;
          const chunk = new Uint8Array(buf);
          if (!chunk.length) return;
          if (!chunk.includes(10)) {
            tailFragments.push(chunk);
            partialBytes += chunk.length;
            pollAgain = st.size > offset + partialBytes;
            return;
          }
          var r = linesOf(partialBytes ? concatBytes(tailFragments.concat([chunk])) : chunk, false);
          tailFragments = [];
          partialBytes = 0;
          var before = turns.length, touched = new Set();
          try {
            r.lines.forEach(function (l) { var t = feedLine(l); if (t) touched.add(t); });
          } catch (error) {
            // Some rows in this batch may already have changed. Rebuild from the journal.
            retryHistoryAt = Date.now() + 1000;
            throw error;
          }
          offset += r.end;
          sess.updated = st.mtime;
          turns.slice(before).forEach(function (t) { touched.delete(t); emit("append", t); });
          touched.forEach(function (t) { emit("turn", t); });
          emit("status");
          liveBusy();
        });
      }).catch(function (error) {
        if (g === gen && Date.now() >= pollWarningAt) {
          pollWarningAt = Date.now() + 10000;
          console.warn("Codex journal poll failed", sid, offset, error);
        }
      }).finally(function () { pollStartedAt = 0; if (pollAgain) { pollAgain = false; setTimeout(poll, 0); } });
    }
    // 在跑时读得勤（120ms）、闲着读得慢（700ms）——streaming 时才是一行一行地出来，不是 700ms 一整块（用户 2026-10-30：「block 一个 block 返回」）
    let releaseTimer = 0;
    function start() {
      clearTimeout(releaseTimer); releaseTimer = 0;
      document.addEventListener("tsu-cx-daemon", daemonChanged);
      document.addEventListener("tsu-cx-app-access", checkAccess);
      // The view subscribes before its pane finishes mounting.
      if (inputLabel) queueMicrotask(checkAccess);
      drainClock();
      if (busy) tickOn();
      if (!loading) load();
      clearTimeout(pollT);
      var loop = function () { pollT = setTimeout(loop, busy ? 120 : 700); poll(); };
      loop();
    }
    function stop() {
      document.removeEventListener("tsu-cx-daemon", daemonChanged);
      document.removeEventListener("tsu-cx-app-access", checkAccess);
      clearReview();
      stopLiveObserver();
      clearInterval(drainTimer);
      clearTimeout(pollT); pollT = 0;
      clearInterval(ticker); ticker = 0;
      scheduleRelease();
    }
    function scheduleRelease() {
      if (releaseTimer || historyOnly || subs.length) return;
      // Changing view modes briefly detaches every listener. Wait through
      // that hand-off; leave ongoing sends and their recovery state intact.
      releaseTimer = setTimeout(() => {
        releaseTimer = 0;
        if (subs.length || proc?.alive() || sendingCount || rt.queued || drains.size || reconnectingWrites.size) return;
        if (sentWait.length && !savePending()) return;
        ++gen;
        A.releaseExternal(rt);
      }, 2000);
    }

    // ---- 在跑吗：自己起的进程；或者记录里有一问开了头还没结束、文件刚写过（在 Codex 里跑着）----
    var turnEndedAt = 0;
    var busy = false, proc = null, outBuf = "", sentAt = 0, sendingCount = 0, dispatch = Promise.resolve();
    // 转圈那一行指着的一问：正在跑的那一问（记录里开了头、还没做完）；刚说完、记录里还没有新的一问：先空着（读到新的一问时 newTurn 换上）——
    //   不指着上一问（答完了的）：它会被当成还在跑（少了「Worked for」那一行，最后一段话只画到换行为止）
    //   从几点算：在 Codex 那边跑着的，从它开始那一刻（task_started）；这边刚说的，从现在
    // 在跑时每 120ms 一个 tick：转圈那一行的雪花照样转（同 Claude Code 的会话；原来只在有新事件时才画一次，停在「·」不动）
    var ticker = 0;
    function tickOn() { if (ticker || !subs.length) return; ticker = setInterval(function () { if (!busy) { clearInterval(ticker); ticker = 0; return; } if (document.hidden) return; emit("tick"); }, 120); } // 看不见时不转（同 claude.js）
    function setBusy(v) {
      if (v === busy) {
        if (v && rt.stream && running) {
          if (runAt) rt.stream.t0 = runAt;
          if (cur && !cur.stats) rt.stream.turn = cur;
        }
        return;
      }
      busy = v;
      if (v) tickOn();
      if (v) rt.stream = { t0: running && runAt ? runAt : Date.now(), turn: cur && running && !cur.stats ? cur : { parts: [] }, outTokens: 0, thinking: false, firstAt: Date.now(), verb: "Working", specialStatus: phase(), phaseAt: pendingComputer()?.t0 || compactSince || terminalWaitAt(), answer: "", ctl: { abort: function () {} } };
      else { rt.stream = null; clearInterval(ticker); ticker = 0; if (cur) { settle(cur); emit("turn", cur); } }
      emit("status"); emit("state");
      if (!historyOnly) document.dispatchEvent(new Event("tsu-cx"));
    }
    var statusCheckAt = 0, checkingStatus = false;
    function setTurnReconnect(v) {
      if (reconnectingTurn === v) return;
      reconnectingTurn = v;
      emit("status"); emit("state");
    }
    let liveRead = false, liveRetry = 0, liveVersion = -1, liveTurn = "";
    function stopLiveObserver() {
      const previous = liveObserver;
      liveObserver = null;
      updateDrain("subscription", false);
      previous?.process.kill();
    }
    function showPartial(row, item, text, phase) {
      const value = text.trimStart();
      if (!value || completionPrefix.startsWith(value) || value.startsWith(completionPrefix) ||
          row.parts.some(p => p.messageId === item || p.text === text)) return;
      const old = row.codexLiveText;
      if (old?.item === item && old.text === text && old.phase === phase) return;
      row.codexLiveText = {item, text, phase};
      lastTextChange = Date.now();
      messageStreaming = true;
      // A delta that only extends an incomplete line cannot change the view.
      if (window.STUDIO?.get("codexStream") !== "message" &&
          (!old || item !== old.item || phase !== old.phase || text.lastIndexOf("\n") !== old.text.lastIndexOf("\n")) &&
          (text.includes("\n") || old?.text.includes("\n"))) emit("turn", row);
    }
    function observeLiveText() {
      if (liveObserver?.turnId === running) return;
      if (liveObserver) stopLiveObserver();
      const observer = {turnId:running, item:"", text:"", terminalAt:0, commands:new Map(), inputs:new Map()};
      liveObserver = observer;
      let partial = "";
      function ended() {
        if (liveObserver !== observer) return;
        liveObserver = null;
        liveRetry = Date.now() + 3000;
        // Keep the original clock across explicit rejections, but not a lost socket.
        if (!observer.draining) updateDrain("subscription", false);
        if (observer.terminalAt || observer.commands.size) { syncPhase(); emit("status"); }
      }
      observer.process = LOC.proc({argv:["/usr/bin/perl","-e",CX_LIVE_PL,
        home() + "/.codex/app-server-control/app-server-control.sock","live",
        JSON.stringify({threadId:sid,turnId:running})]}, (chunk, stderr) => {
        if (stderr || liveObserver !== observer || observer.turnId !== running) return;
        const lines = (partial + chunk).split("\n");
        partial = lines.pop();
        let textChanged = false;
        for (const line of lines) {
          let event;
          try { event = JSON.parse(line); } catch (_) { continue; }
          if (event.subscriptionError || event.subscribed) {
            observer.draining = isDraining(event.subscriptionError);
            updateDrain("subscription", observer.draining);
            continue;
          }
          if (event.inputStatus) { updateInput(inputWait(event.inputStatus), Date.now()); continue; }
          if ("serviceTier" in event) { receiveTier(event); continue; }
          if ("retrying" in event || "compacting" in event) { liveStatus(event, observer.turnId); continue; }
          if (event.summary) {
            if (setProgressTitle(progressHeading(event.summary), Number(event.at) || Date.now())) emit("status");
            continue;
          }
          if (event.received) {
            const entry = sentWait.find(x => x.key === event.received);
            if (entry) {
              entry.receivedAt = lastReceiptAt = Date.now();
              if (entry.unconfirmed) storeFailure(entry, "");
              savePending(); emit("status"); poll();
            }
            continue;
          }
          if (event.commandId && Number.isFinite(event.startedAt)) {
            if (event.startedAt) observer.commands.set(event.commandId, {
              id:event.commandId, t0:event.startedAt, cmd:String(event.command || byCall[event.commandId]?.input.command || "")
            });
            else observer.commands.delete(event.commandId);
            emit("status");
            continue;
          }
          if (typeof event.terminalProcess === "string") {
            observer.terminalAt = event.terminalProcess ? Date.now() : 0;
            syncPhase();
            emit("status");
            continue;
          }
          const p = event.params;
          if (event.method === "item/reasoning/summaryTextDelta") {
            const key = p.itemId + "." + p.summaryIndex;
            if (observer.headerKey !== key) { observer.headerKey = key; observer.header = ""; }
            if (observer.header != null && observer.header.length < 512) {
              observer.header += p.delta;
              const title = progressHeading(observer.header);
              if (title) {
                observer.header = null;
                if (setProgressTitle(title, Number(event.emittedAtMs) || Date.now())) emit("status");
              }
            }
            continue;
          }
          if (event.method === "item/started" && p.item?.type === "agentMessage") {
            observer.phase = p.item.phase === "final_answer" ? "final" : p.item.phase === "commentary" ? "progress" : "";
            continue;
          }
          if (event.method === "item/commandExecution/terminalInteraction") {
            const part = byCall[p.itemId] || sessOf[p.processId];
            if (p.stdin && (p.processId || p.itemId)) {
              const entries = observer.inputs.get(p.processId) || observer.inputs.get(p.itemId) || [];
              entries.push(p.stdin);
              if (p.processId) observer.inputs.set(p.processId, entries);
              if (p.itemId) observer.inputs.set(p.itemId, entries);
              if (part) { part.terminalInputs = entries; emit("turn", part.turn || cur); }
            }
            continue;
          }
          if (typeof p?.delta !== "string") continue;
          if (observer.item !== p.itemId) { observer.item = p.itemId; observer.text = ""; }
          observer.text += p.delta;
          textChanged = true;
        }
        if (textChanged && cur) showPartial(cur, observer.item, observer.text, observer.phase);
      }, ended);
      observer.process.started.catch(ended);
    }
    async function readLiveText() {
      if (liveRead || !subs.length || !running || running === "?" || historyOnly || rt.readOnly || daemon.restarting || restartTurn === running ||
          Date.now() < liveRetry) return;
      if (!windowsHost()) { observeLiveText(); return; }
      if (!cur) return;
      liveRead = true;
      const turnId = running, row = cur;
      if (liveTurn !== turnId) { liveVersion = -1; liveTurn = turnId; }
      try {
        const view = await window.nadosNative.call("codex.rpc", {live:{threadId:sid, turnId, version:liveVersion}});
        if (!view || !Number.isInteger(view.version)) throw new Error("No live text");
        if (running !== turnId || row !== cur || !subs.length) return;
        liveStatus(view, turnId);
        if (view.version !== liveVersion && view.item && view.text) showPartial(row, view.item, view.text, view.phase);
        liveVersion = view.version;
      } catch (_) { liveRetry = Date.now() + 10000; }
      finally { liveRead = false; }
    }
    // Large turns can exceed the journal page limit. Recover just the native
    // turn identity and clock from Codex instead of reading older tool output.
    function recoverActiveTurn(turn) {
      if (!turn?.id || turn.status !== "inProgress" || (running && running !== "?")) return;
      const start = turn.startedAt * 1000 || queueTime(turn.id);
      if (turnEndedAt && start && start + 999 < turnEndedAt) return;
      if (progress && ((progress.id && progress.id !== turn.id) || progress.since < start)) progress = null;
      if (progress) progress.id = turn.id;
      running = journalTurnId = turn.id;
      runAt = start || rt.stream?.t0 || Date.now();
      reportedEnd = null;
      setTurnReconnect(false);
      setBusy(true);
      syncPhase();
      readLiveText();
      emit("status");
    }
    function liveBusy() {
      if (restartTurn !== running) restartTurn = null;
      if (!running) stopLiveObserver();
      readLiveText();
      checkTurnActivity();
      syncPhase();
      if (proc && proc.alive()) return;
      var now = Date.now(), recent = now - (sess.updated || 0) < 60000;
      var catalogBusy = info.live?.status === "busy" && info.live.sampledAt > turnEndedAt && now - info.live.sampledAt < 30000;
      if (!running || recent || catalogBusy) setTurnReconnect(false);
      setBusy(catalogBusy || !!running);
      // A quiet file and a daemon that has unloaded the thread do not end a turn.
      // Reconcile its own ID. A restart can interrupt it without writing turn_aborted.
      const missing = (!running || running === "?") && catalogBusy && !historyOnly && !rt.readOnly && subs.length;
      if (!missing && !restartTurn && (!running || recent || catalogBusy)) return;
      if (checkingStatus || now < statusCheckAt) return;
      var turnId = running, seen = offset, generation = gen, ended = turnEndedAt;
      checkingStatus = true; statusCheckAt = now + 10000;
      // Appending more tool output while the header is in flight is fine.
      // A newer turn or a completion must always win over the snapshot.
      const current = () => generation === gen && turnId === running && !proc?.alive() &&
        (missing ? ended === turnEndedAt && subs.length && !rt.readOnly : seen === offset && !sendingCount);
      listTurns(null, 1, "notLoaded").then(function (result) {
        if (!current()) return;
        var turn = result.data[0];
        restartTurn = null;
        if (missing) { recoverActiveTurn(turn); return; }
        if (!turn || turn.id !== turnId) return;
        setTurnReconnect(false);
        if (turn.status === "inProgress") { setBusy(true); return; }
        // Windows reads history through a separate stdio app-server. It cannot
        // attest that a live turn owned by the terminal was interrupted.
        // The owning process records a real interruption as turn_aborted.
        if (turn.status === "interrupted" && windowsHost()) return;
        if (!["interrupted", "completed", "failed"].includes(turn.status)) return;
        var row = ensureTurn(runAt);
        reportedEnd = {id:turnId, status:turn.status, row};
        running = null; pendingPolls.clear(); compactSince = 0;
        stopLiveObserver();
        turnEndedAt = Math.max(turnEndedAt, now);
        if (turn.status === "completed" && turn.completedAt) {
          row.last = turn.completedAt * 1000;
          row.stats = {secs:Math.max(1, Math.round((turn.durationMs ?? row.last - runAt) / 1000)), verb:"Worked", at:row.last};
        } else if (turn.status === "interrupted") row.error = "Interrupted · Codex";
        else if (turn.status === "failed") setTurnFailure(row,turn.error,turn.id);
        settle(row, turn.status === "interrupted" ? (turn.completedAt ? turn.completedAt * 1000 : row.last) : null);
        setBusy(false); emit("turn", row); emit("status");
      }).catch(function () {
        if (!missing && current()) { restartTurn = null; setTurnReconnect(true); }
      }).finally(function () { checkingStatus = false; });
    }
    var live = function () { var x = byId[sid]; return !!(x && x.live); };
    rt.elsewhere = function () { return !rt.readOnly && live() && !(proc && proc.alive()); };
    rt.canInject = function () { return !rt.readOnly; };
    rt.hint = function () { return rt.readOnly ? tr("其他账号的会话 · 只读") : ""; }; // 能说话就不写提示（输入框就是普通的输入框）
    // 新会话（TSU_CONNECTORS.newSession）：Codex 不让事先定 id——第一句用 codex exec 建出来，它一开头报 thread.started（会话 id），
    // 这时把这个运行时也登记到 cx:<真 id> 下，开着它的标签页换成看真 id（布局记住的就是真的），再找它的记录文件接着读
    function rekey(real, historicalAlias) {
      real = String(real || "").toLowerCase();
      if (!real || real === sid) return;
      clearReview();
      var old = "cx:" + sid, nu = "cx:" + real;
      if (!historicalAlias) newKeep(sid, { real: real });
      if (window.TSU_VERIFICATION_RUN && !historicalAlias && sid.startsWith("new-") && /^[a-f0-9-]{36}$/.test(real)) {
        var directory = shq(LOC.info().home + "/Library/Application Support/Vibing Studio/verification-sessions");
        LOC.exec({cmd: 'mkdir -p ' + directory + ' && touch ' + directory + '/cx-' + real}).catch(console.error);
      }
      if (modelSel) cxModelKeep(real, modelSel);
      if (effortSel) info.reasoningEffort = effortSel;
      var previousKey = pendingKey; pendingKey = "tsu-cx-awaiting-log:" + real; savePending();
      try { sessionStorage.removeItem(previousKey); } catch (e) {}
      sid = real; sess.id = agent.current = real; agent.id = nu; rt.sid = real;
      A.registerExternal(nu, rt);
      if (window.TSU_TERM && TSU_TERM.panes) TSU_TERM.panes().forEach(function (p) { if (p.program && p.program.agentId === old) p.run(TSU_TERM.makeView(p, nu), true); });
      if (historicalAlias) return;
      var tries = 0, look = function () {
        scan(true).then(function () {
          var x = byId[real];
          if (!x) { if (++tries < 15) setTimeout(look, 1500); return; }
          Object.assign(info, x); info.fresh = false; sess.title = agent.name = x.title || sess.title;
          load(); emit("config");
        });
      };
      setTimeout(look, 600);
    }
    // 模型：真在用的是记录里最近一次 turn_context 的；这边选的（-m，下一句起）记在这台设备上。可选的：默认设置里的 + 这台 Mac 上的会话用过的
    var modelSel = cxModels()[sid] || "";
    // Service tier belongs to the thread. Neither its model nor its reasoning
    // effort indicates priority. Never write the user's global config.
    let serviceTier, tierRead, tierVersion = 0, tierReadAt = 0;
    function receiveTier(source) {
      if (!source || !("serviceTier" in source)) return;
      const tier = source.serviceTier || "default";
      tierVersion++;
      tierReadAt = Date.now();
      if (tier === serviceTier) return;
      serviceTier = tier;
      emit("config"); emit("status");
    }
    function syncServiceTier(force) {
      if (rt.readOnly || historyOnly || sid.startsWith("new-")) return;
      if (tierRead) return tierRead;
      if (!force && (serviceTier !== undefined || Date.now() - tierReadAt < 30000)) return;
      const id = sid, version = tierVersion;
      tierReadAt = Date.now();
      tierRead = cxRpc("thread/resume", {threadId:id, excludeTurns:true}).then(reply => {
        if (id === sid && version === tierVersion) receiveTier(reply?.result);
      }).finally(() => { tierRead = null; });
      return tierRead;
    }
    rt.currentFast = () => {
      const tier = serviceTier ?? info.recordedTier ?? (sid.startsWith("new-") ? CXDEF.tier || "default" : undefined);
      return tier == null ? null : tier === "priority" || tier === "fast";
    };
    rt.footerEffort = (showTier = true) => [
      rt.currentEffort(), showTier && rt.currentFast() === true && "Fast"
    ].filter(Boolean).join(" ");
    rt.prepareEffort = () => Promise.all([rt.prepareChoices(), syncServiceTier(true)]);
    rt.setFast = function (enabled) {
      if (rt.readOnly || typeof enabled !== "boolean") return false;
      const params = {threadId:sid, serviceTier:enabled ? "priority" : "default"};
      if (sid.startsWith("new-")) { receiveTier(params); return true; }
      const update = dispatch.then(async () => {
        const reply = await updateSettings(params);
        if (!reply.result) throw new Error(reply.error?.message || "Codex 未确认 Fast 设置");
        if (params.threadId === sid) receiveTier(params);
        return true;
      });
      dispatch = update.catch(() => {});
      return update;
    };
    async function updateSettings(params) {
      let reply = await sessionWrite(() => cxRpc("thread/settings/update", params));
      if (/thread not found|not loaded|no active worker/i.test(reply.error?.message || "")) {
        reply = await sessionWrite(() => cxSeq([["thread/resume", {threadId:params.threadId, excludeTurns:true}], ["thread/settings/update", params]]));
      }
      return reply;
    }
    rt.model = function () { var real = agent.model || "", pending = !!modelSel && !!real && modelSel !== real, id = pending ? modelSel : real || modelSel; return { id: id, name: pending ? tr(cxName(id) + " · 下一句起") : cxName(id) || "Codex", window: sess.window || 272000, pending: pending }; };
    // 可选的模型：Codex 自己的目录（app-server 的 model/list：GPT-6 Astra、GPT-5.6 Sol……同 Codex App 的选择器，名字、默认的那个都照它）；
    //   读不到（守护进程没在跑）才退回：默认设置里的 + 这台 Mac 上的会话用过的
    let effortVersion = 0;
    rt.prepareChoices = async function () {
      const id = sid, version = effortVersion;
      var read = !id.startsWith("new-") && cxRpc("thread/read", {threadId:id, includeTurns:false});
      var [, reply] = await Promise.all([cxCatalog(), read]);
      // The menu is usable while refreshing. A late read cannot undo a selection.
      if (id !== sid || version !== effortVersion) return;
      var thread = reply?.result?.thread;
      if (thread?.model) agent.model = info.model = thread.model;
      if (thread?.reasoningEffort) info.reasoningEffort = thread.reasoningEffort;
    };
    cxCatalog().then(() => emit("config")).catch(() => {});
    rt.models = function () {
      var cat = CXCAT.list, ids = [], add = function (x) { if (x && ids.indexOf(x) < 0) ids.push(x); };
      if (cat && cat.length) { var out = cat.map(function (m) { return { id: m.id, name: m.name, desc: m.desc, def: m.def }; }); [agent.model, modelSel].forEach(function (x) { if (x && !out.some(function (m) { return m.id === x; })) out.push({ id: x, name: cxName(x), desc: "", more: true }); }); return out; }
      add(CXDEF.model); add(agent.model); add(modelSel); LIST.forEach(function (x) { add(x.model); }); return ids.map(function (id) { return { id: id, name: cxName(id), desc: "" }; });
    };
    rt.setModel = function (id) {
      if (rt.readOnly) return false;
      id = String(id || "").trim();
      if (!id) return false;
      var profile = cxProfile(id);
      if (profile && effortSel && !profile.efforts.includes(effortSel)) {
        effortSel = ""; cxEffortKeep(sid, "");
      }
      modelSel = id; cxModelKeep(sid, id);
      emit("config"); emit("status");
      return true;
    };
    var effortSel = sid.startsWith("new-") ? cxEfforts()[sid] || "" : "";
    rt.efforts = () => cxLevels(rt.model().id);
    rt.currentEffort = function () {
      var profile = cxProfile(rt.model().id);
      var level = effortSel || info.reasoningEffort || agent.effort || CXDEF.effort;
      return profile && !profile.efforts.includes(level) ? profile.defaultEffort : level || "";
    };
    rt.setEffort = function (v) {
      if (rt.readOnly) return false;
      v = String(v || "").toLowerCase().trim();
      if (!rt.efforts().includes(v)) return false;
      if (sid.startsWith("new-")) {
        effortSel = agent.effort = v; cxEffortKeep(sid, v);
        emit("config"); emit("status");
        return true;
      }
      var params = {threadId:sid, effort:v, model:modelSel || undefined};
      var update = dispatch.then(async function () {
        var reply = await updateSettings(params);
        if (!reply.result) throw new Error(reply.error?.message || "Codex 未确认推理强度");
        effortVersion++;
        effortSel = ""; info.reasoningEffort = agent.effort = v;
        cxEffortKeep(sid, ""); emit("config"); emit("status");
        return true;
      });
      dispatch = update.catch(() => {});
      return update;
    };
    // 发话时带上这边选的模型、推理强度（下一句起）；附的图（[Image: "…"]，见 rt.send）→ --image=路径，话里去掉
    function runOpts() { var o = []; if (modelSel) o.push("-m", modelSel); var level = rt.currentEffort(); if (level) o.push("-c", "model_reasoning_effort=" + level); return o; }
    function takeShots(text) { var ims = []; text = String(text || "").replace(/\[Image: "([^"\n]+)"\] ?/g, function (all, p) { ims.push("--image=" + p); return ""; }).trim(); return { text: text, args: ims }; }
    rt.agentName = function () { return ""; };
    function runExec(text) {
      outBuf = "";
      var mk = info.fresh && !info.path && /^new-/.test(sid), mm = runOpts(), sh = takeShots(text);
      text = sh.text;
      var argv = mk ? ["codex", "exec"].concat(sh.args, ["--json", "--skip-git-repo-check", "-C", info.cwd || home()], mm, [text]) : ["codex", "exec", "resume", sid].concat(sh.args, mm, ["--json", "--skip-git-repo-check", text]);
      var mine = proc = LOC.proc({ argv: argv, cwd: info.cwd || "" }, function (s, isErr) {
        if (isErr) { if (/\berror\b/i.test(s) && !/^\s*(WARN|INFO)/.test(s)) rt.record("codex", s.trim().slice(0, 600)); return; }
        outBuf += s;
        var ls = outBuf.split("\n");
        outBuf = ls.pop();
        ls.forEach(function (l) {
          var j; try { j = JSON.parse(l); } catch (e) { return; }
          var tid = j.type === "thread.started" ? j.thread_id : j.msg && j.msg.type === "session_configured" ? j.msg.session_id : "";
          if (tid && mk) rekey(tid);
          var em = j.type === "error" ? j.message : j.type === "turn.failed" ? j.error && j.error.message : j.msg && j.msg.type === "error" ? j.msg.message : null;
          if (em !== null && em !== undefined) rt.record("codex", String(em || "error").slice(0, 600));
        });
      }, function (code) {
        if (proc !== mine && proc) return; // 已经又起了一个（这一个是被打断的）：不动它
        proc = null; setBusy(false); poll(); scheduleRelease();
        if (code && code !== 143 && code !== 130) rt.record("codex", "Codex 已退出（" + code + "）");
        if (rt.queued) { var q = rt.queued; rt.queued = null; emit("status"); setTimeout(function () { rt.send(q.text); }, 300); } // 排着的（几句拼成的一条）一次发出去
      });
      eof(proc);
      setBusy(true);
      setTimeout(poll, 400);
    }
    // codex exec 的 stdin 是接着的管道时会一直读到头（把读到的接在话后面）：起来就关掉 stdin，不然它一直等着
    function eof(p) { if (p && p.close && p.started) p.started.then(function () { p.close(); }, function () {}); }
    // 排进正开在 Codex 里的会话（官方的 codex queue：守护进程收下，它闲着马上开始、忙着排在后面）
    function queueIn(text, steerTurn, entry) {
      sentAt = Date.now(); liveBusy();
      var sh = takeShots(text);
      var input = sh.args.map(function (arg) { return {type: "localImage", path: arg.slice("--image=".length)}; });
      if (sh.text) input.push({type: "text", text: sh.text});
      var clientId = entry?.key || crypto.randomUUID();
      var request = () => steerTurn
        ? cxRpc("turn/steer", {threadId: sid, expectedTurnId: steerTurn, clientUserMessageId: clientId, input: input})
        : cxSeq([["thread/resume", {threadId: sid, excludeTurns: true}], ["thread/queue/add", {threadId: sid, clientUserMessageId: clientId, input: input}]]);
      return sessionWrite(request, entry, steerTurn).then(function (reply) {
        if (steerTurn && reply && reply.error && /no active turn|turn (?:has |already )?(?:ended|completed)|expected.*turn.*(?:mismatch|got)|no turn in progress/i.test(reply.error.message || "")) {
          return startTurn(text, entry);
        }
        if (steerTurn && /thread not found|no active worker/i.test(String(reply?.error?.message || ""))) return startTurn(text, entry);
        if (!reply || reply.result == null) throw new Error(String(reply && reply.error && (reply.error.message || reply.error) || "无响应"));
        if (!steerTurn || reply.result.turnId === steerTurn) {
          lastAcceptedAt = Date.now();
          if (entry && !entry.err && sentWait.includes(entry)) {
            entry.acceptedAt = lastAcceptedAt;
            savePending();
            emit("status");
          }
        }
        setTimeout(poll, 600);
      });
    }
    async function sendToLoadedTurn(text, fallbackTurn, entry) {
      if (fallbackTurn && fallbackTurn !== "?") return queueIn(text, fallbackTurn, entry);
      var statusReply = await cxRpc("thread/read", {threadId: sid, includeTurns: false});
      var state = statusReply?.result?.thread?.status?.type;
      if (state === "idle" || state === "notLoaded") return startTurn(text, entry);
      var reply = await cxRpc("thread/turns/list", { threadId: sid, limit: 1, sortDirection: "desc", itemsView:"notLoaded" });
      var turns = reply && reply.result && reply.result.data;
      if (!Array.isArray(turns)) {
        return startTurn(text, entry);
      }
      var latest = turns[0];
      if (latest && latest.status === "inProgress") {
        recoverActiveTurn(latest);
        return queueIn(text, latest.id, entry);
      }
      return startTurn(text, entry);
    }
    async function startTurn(text, entry, fresh) {
        var sh = takeShots(text), input = sh.args.map(arg => ({type: "localImage", path: arg.slice(8)}));
        if (sh.text) input.push({type: "text", text: sh.text});
        var params = {threadId: sid, clientUserMessageId: entry.key, input: input, model: modelSel || undefined, effort: rt.currentEffort() || undefined};
        const previousJournalTurn = journalTurnId;
        var started = await sessionWrite(() => fresh ? cxRpc("turn/start", params) : cxSeq([["thread/resume", {threadId: sid, excludeTurns: true}], ["turn/start", params]]), entry);
        if (!started.result?.turn?.id) throw new Error(String(started.error?.message || started.error || "Codex 未确认发送"));
        lastAcceptedAt = Date.now();
        if (sentWait.includes(entry) && !entry.err) {
          entry.acceptedAt = lastAcceptedAt;
          savePending(); emit("status");
        }
        effortSel = "";
        if (journalTurnId === previousJournalTurn && journalTurnId !== started.result.turn.id) {
          running = started.result.turn.id;
          sentAt = runAt = Date.now();
          setBusy(true);
        }
        setTimeout(poll, 400);
    }
    rt.send = function (text, imgs, options) {
      if (rt.readOnly) return false;
      text = String(text || "").trim();
      imgs = (imgs || []).filter(function (x) { return x && (x.data || x.path); });
      if (!text && !imgs.length) return false;
      var sh = takeShots(text);
      var entry = {key: crypto.randomUUID(), paths: sh.args.map(arg => arg.slice(8)), text: sh.text, at: Date.now(), q: !!options?.queue, waitingDispatch: true };
      if (imgs.length) Object.defineProperty(entry, "previewImages", {value:imgs, configurable:true});
      lastSubmitAt = entry.at;
      sentWait.push(entry);
      sendingCount++;
      savePending(); emit("status");
      dispatch = dispatch.then(async function () {
        if (imgs.length) {
          try { entry.paths = await saveShots(imgs); }
          catch (error) {
            var index = sentWait.indexOf(entry);
            if (index >= 0) sentWait.splice(index, 1);
            savePending();
            emit("edit", {text, images:imgs});
            rt.record("Codex", "图片发送失败：" + error.message);
            return;
          }
          text = entry.paths.map(path => '[Image: "' + path + '"]').concat(text || []).join(" ");
          savePending();
        }
        if (sid.startsWith("new-")) {
          var created = await sessionWrite(() => cxRpc("thread/start", {cwd: info.cwd || home(), model: modelSel || undefined, serviceTier}));
          if (!created.result?.thread?.id) throw new Error(created.error?.message || created.error || "Codex 未创建会话");
          receiveTier(created.result);
          rekey(created.result.thread.id);
          await startTurn(text, entry, true);
        } else if (options?.queue) {
          await queueIn(text, null, entry);
        } else {
          await sendToLoadedTurn(text, running, entry);
        }
      }).catch(function (err) {
        sentAt = 0;
        const ambiguous = !entry.waitingDispatch && /^(?:timeout|noreply|badjson|无响应|Codex 未确认发送)$/i.test(err.message);
        storeFailure(entry, err.message, ambiguous);
      }).finally(function () { sendingCount--; liveBusy(); scheduleRelease(); });
      return true;
    };
    // 打断：这边起的 codex exec 停掉它；正开在 Codex 里、正在跑的一问：请守护进程停下这一问（turn/interrupt，同在 Codex 里按 Esc）
    rt.interrupt = function () {
      if (rt.readOnly) return false;
      if (proc && proc.alive()) { proc.kill(); return true; }
      if (!running || running === "?") return false;
      var tid = running;
      cxRpc("turn/interrupt", { threadId: sid, turnId: tid }).then(function (j) {
        if (j && j.error) rt.record("Esc", "没能打断 Codex：" + String(j.error.message || j.error).slice(0, 200));
        setTimeout(poll, 400);
        if (rt.queued) { var q = rt.queued; rt.queued = null; emit("status"); queueIn(q.text); } // ctrl+enter 排着的：停下来以后排进去
      });
      return true;
    };
    // 权限模式 Codex 没有 Shift+Tab 这一套
    rt.canInterrupt = function () { return !rt.readOnly && (!!(proc && proc.alive()) || !!(running && running !== "?")); };
    // ---- / 命令：Codex 自己的命令这边做（问它的 app-server 守护进程 / 在这台 Mac 上跑），不当话发给模型——
    //   以前原样发过去：「/effort max」「/rename xx」模型当成一句话来答，命令一个都不生效。回 false：不是命令（交回去当话发）
    rt.command = function (line) {
      var m = /^\/(\S+)\s*([\s\S]*)$/.exec(String(line || "").trim());
      if (!m) return false;
      var c = m[1].toLowerCase(), arg = m[2].trim(), made = !/^new-/.test(sid), say = function (res) { rt.record(line, res); };
      if (rt.readOnly && !["status", "diff", "mcp", "new", "clear", "exit", "quit"].includes(c) && !(c === "effort" && !arg) && !(c === "goal" && !arg)) {
        say(tr("其他账号的会话为只读"));
        return true;
      }
      var needThread = function () { if (made) return true; say("先说一句建出这段会话，再用 /" + c); return false; };
      var fail = function (j) { var e = j && j.error; e = e && e.message || e || "no reply"; say(e === "noconn" ? "Codex 的守护进程没在跑（打开 Codex app 或终端里的 codex 以后再试）" : "Codex 没做成：" + String(e).slice(0, 300)); };
      var cwd = info.cwd || home();
      switch (c) {
        case "effort":
          rt.prepareChoices().then(async function () {
            if (!arg) return say("Reasoning effort: " + rt.currentEffort() + " · options: " + rt.efforts().join(" / "));
            if (!await rt.setEffort(arg)) return say("Effort must be one of: " + rt.efforts().join(", "));
            say("Set reasoning effort to " + rt.currentEffort());
          }).catch(err => say(err.message));
          return true;
        case "rename":
          if (!arg) { say("Usage: /rename <name>"); return true; }
          if (!needThread()) return true;
          cxRpc("thread/name/set", { threadId: sid, name: arg }).then(function (j) {
            if (!j || j.result === undefined) return fail(j);
            sess.title = agent.name = arg; if (byId[sid]) byId[sid].title = arg;
            emit("config"); say("Renamed to " + arg);
          });
          return true;
        case "compact":
          if (!needThread()) return true;
          if (busy) { say("Codex 正在答：等这一问答完再压缩"); return true; }
          say("Compacting conversation…");
          // 正开在 Codex 里的：直接压；没开着的：先在守护进程里载入（thread/resume）再压，等它压完（thread/compacted）
          (live() ? cxRpc("thread/compact/start", { threadId: sid }) : cxSeq([["thread/resume", { threadId: sid, excludeTurns: true }], ["thread/compact/start", { threadId: sid }]], '"method":"(thread/compacted|turn/completed)"', 300)).then(function (j) {
            if (!j || j.result === undefined) return fail(j);
            say("Compacted"); setTimeout(poll, 600);
          });
          return true;
        case "goal":
          if (!needThread()) return true;
          if (!arg) { say(agent.goal ? "Goal: " + agent.goal.text : "No goal set · /goal <objective> to set one, /goal clear to clear"); return true; }
          if (/^(clear|off|stop|cancel|none)$/i.test(arg)) { cxRpc("thread/goal/clear", { threadId: sid }).then(function (j) { if (!j || j.result === undefined) return fail(j); agent.goal = null; emit("config"); say("Goal cleared"); }); return true; }
          cxRpc("thread/goal/set", { threadId: sid, objective: arg, status: "active" }).then(function (j) { if (!j || j.result === undefined) return fail(j); agent.goal = { text: arg, usedSeconds: j.result?.goal?.timeUsedSeconds ?? 0, checking: false, iterations: 0 }; emit("config"); say("Goal set: " + arg); });
          return true;
        case "review":
          if (!needThread()) return true;
          var tgt = !arg ? { type: "uncommittedChanges" } : /^base\s+(\S+)$/i.exec(arg) ? { type: "baseBranch", branch: /^base\s+(\S+)$/i.exec(arg)[1] } : /^[0-9a-f]{7,40}$/i.test(arg) ? { type: "commit", sha: arg } : { type: "custom", instructions: arg };
          (live() ? cxRpc("review/start", { threadId: sid, target: tgt }) : cxSeq([["thread/resume", { threadId: sid, excludeTurns: true }], ["review/start", { threadId: sid, target: tgt }]], '"method":"turn/completed"', 900)).then(function (j) { if (!j || j.result === undefined) return fail(j); setTimeout(poll, 600); });
          say("Reviewing " + (tgt.type === "uncommittedChanges" ? "uncommitted changes" : tgt.type === "baseBranch" ? "changes against " + tgt.branch : tgt.type === "commit" ? "commit " + tgt.sha : "with your instructions") + "…");
          return true;
        case "fork":
          if (!needThread()) return true;
          cxRpc("thread/fork", { threadId: sid }).then(function (j) {
            var t = j && j.result && (j.result.thread || j.result), nid = t && (t.id || t.threadId);
            if (!nid) return fail(j);
            say("Forked into a new thread (" + String(nid).slice(0, 8) + ")");
            scan(true).then(function () { if (window.TSU_TERM && TSU_TERM.agent) TSU_TERM.agent("cx:" + String(nid).toLowerCase()); });
          });
          return true;
        case "new": case "clear":
          newSession(cwd); return true;
        case "init":
          rt.send(CX_INIT); return true;
        case "diff":
          LOC.exec({ cmd: "cd " + shq(cwd) + " && git rev-parse --is-inside-work-tree >/dev/null 2>&1 || { echo '(not a git repository)'; exit 0; }; git status --short | head -60; echo; git --no-pager diff --stat | tail -40" }).then(function (r) { say(String(r && r.out || "").trim().slice(0, 6000) || "No changes"); }, function (e) { say(String(e && e.message || e)); });
          return true;
        case "status":
          readAccountQuota().then(function (snapshot) {
            var rl = snapshot?.rl, windows = rt.quotaBuckets();
            var ctx = rt.ctx(), lines = [
              "Model: " + (rt.model().id || CXDEF.model || "default") + (effortSel ? " (reasoning " + effortSel + ")" : ""),
              "Directory: " + cwd.replace(home(), "~"),
              "Session: " + (made ? sid : "not started yet") + (live() ? " · open in Codex" : ""),
              "Context: " + (ctx.tokens ? Math.round(ctx.pct) + "% used (" + Math.round(ctx.tokens / 1000) + "k / " + Math.round(ctx.window / 1000) + "k)" : "—"),
              windows.length ? "Limits: " + windows.map(w => w.name + " " + Math.round(100 - w.remaining * 100) + "% used").join(" · ") + (rl.plan_type ? " · " + rl.plan_type : "") : ""
            ];
            say(lines.filter(Boolean).join("\n"));
          });
          return true;
        case "mcp":
          cxRpc("mcpServerStatus/list", {}).then(function (j) {
            var d = j && j.result && j.result.data;
            if (!d) return fail(j);
            say(d.length ? d.map(function (x) { return "• " + x.name + ((x.tools && x.tools.length) ? " (" + x.tools.length + " tools)" : ""); }).join("\n") : "No MCP servers configured");
          });
          return true;
        case "exit": case "quit":
          return false; // 交回去（关掉这个视图）
      }
      // 自己的提示词（~/.codex/prompts/名字.md → /prompts:名字）：读出来当话发（$ARGUMENTS 换成后面的参数）
      if (/^prompts:/.test(c)) {
        LOC.read(home() + "/.codex/prompts/" + c.slice(8) + ".md").then(function (b) {
          var t = dec(b).replace(/^---[\s\S]*?\n---\n/, "").replace(/\$ARGUMENTS/g, arg).trim();
          if (t) rt.send(t); else say("Empty prompt");
        }, function () { say("No such prompt: ~/.codex/prompts/" + c.slice(8) + ".md"); });
        return true;
      }
      say("Unrecognized command '/" + c + "'. Type \"/\" for a list of supported commands.");
      return true;
    };
    rt.canCycle = function () { return false; };
    rt.footerModelName = () => cxName(agent.model) || rt.model().name;
    rt.footerFields = function (showTier = true) {
      var bits = [];
      if (sess.window && sess.ctx) {
        // Codex rounds the remaining fraction after reserving its 12k baseline.
        var usable = sess.window - 12000;
        var remaining = usable > 0 ? Math.max(0, usable - Math.max(0, sess.ctx - 12000)) / usable : 0;
        bits.push("Context " + (100 - Math.round(remaining * 100)) + "% used");
      }
      var quota = rt.quotaLabel();
      if (quota) bits.push(quota);
      return bits.concat([rt.footerModelName(), rt.footerEffort(showTier)]).filter(Boolean);
    };
    rt.quotaBuckets = function () { return currentLimits()?.buckets || []; };
    rt.quotaLabel = function () {
      var buckets = rt.quotaBuckets(), main = buckets.find(w => w.name === "weekly") || buckets[0];
      return main ? main.name + " " + Math.round(main.remaining * 100) + "% left" : "";
    };
    rt.limits = currentLimits;
    // ← 那一块：这台 Mac 上的 Codex 会话——正开在 Codex 里的算「在干活」（刚写过）/「等你回复」，其余最近的 15 个是「已完成」；最前面是现在这个
    rt.island = function () {
      var me = { id: sid, name: "current session", current: true, st: busy ? "working" : "needs", at: Date.now(), cwd: info.cwd || "", title: info.title || "", right: info.fresh && !info.path ? "send a prompt to start" : busy ? "working" : clip(info.last || "send a prompt to continue", 200) };
      var needs = busy ? [] : [me], working = busy ? [me] : [], done = [];
      LIST.forEach(function (x) {
        if (x.id === sid || x.archived) return;
        var it = { id: x.id, name: x.title, cwd: x.cwd || "", at: x.mtime || 0, st: x.live ? x.live.status : "done", right: clip(x.last || "", 200) };
        if (x.live && x.live.status === "busy") working.push(it); else if (x.live) { it.term = true; it.right = "Open in Codex · continue it there"; needs.push(it); } else if (done.length < 15) done.push(it);
      });
      return Promise.resolve({ groups: [{ title: "Needs input", items: needs }, { title: "Working", items: working }, { title: "Completed", items: done }].filter(function (g) { return g.items.length; }), running: working.length - (busy ? 1 : 0) });
    };
    if (historyOnly) rt.readHistory = async function (lines, current, finish = true) {
      let deadline = performance.now() + 4;
      for (const line of lines) {
        feedLine(line);
        if (performance.now() >= deadline) {
          await new Promise(resolve => setTimeout(resolve, 0));
          if (!current()) return;
          deadline = performance.now() + 4;
        }
      }
      if (finish) turns.forEach(t => settle(t));
    };
  }

  // /init（同 Codex 的 prompt_for_init_command.md）
  var CX_INIT = "Generate a file named AGENTS.md that serves as a contributor guide for this repository.\nYour goal is to produce a clear, concise, and well-structured document with descriptive headings and actionable explanations for each section.\nFollow the outline below, but adapt as needed — add sections if relevant, and omit those that do not apply to this project.\n\nDocument Requirements\n\n- Title the document \"Repository Guidelines\".\n- Use Markdown headings (#, ##, etc.) for structure.\n- Keep the document concise. 200-400 words is optimal.\n- Keep explanations short, direct, and specific to this repository.\n- Provide examples where helpful (commands, directory paths, naming patterns).\n- Maintain a professional, instructional tone.\n\nRecommended Sections\n\nProject Structure & Module Organization\n- Outline the project structure, including where the source code, tests, and assets are located.\n\nBuild, Test, and Development Commands\n- List key commands for building, testing, and running locally (e.g., npm test, make build).\n- Briefly explain what each command does.\n\nCoding Style & Naming Conventions\n- Specify indentation rules, language-specific style preferences, and naming patterns.\n- Include any formatting or linting tools used.\n\nTesting Guidelines\n- Identify testing frameworks and coverage requirements.\n- State test naming conventions and how to run tests.\n\nCommit & Pull Request Guidelines\n- Summarize commit message conventions found in the project's Git history.\n- Outline pull request requirements (descriptions, linked issues, screenshots, etc.).\n\n(Optional) Add other sections if relevant, such as Security & Configuration Tips, Architecture Overview, or Agent-Specific Instructions.";
  // 每段会话选的模型（-m）；默认模型：~/.codex/config.toml 的 model
  var cxModels = function () { try { return JSON.parse(localStorage.getItem("tsu-cx-model") || "{}") || {}; } catch (e) { return {}; } };
  function cxModelKeep(sid, id) { var m = cxModels(); m[sid] = id; try { localStorage.setItem("tsu-cx-model", JSON.stringify(m)); } catch (e) { /* 满了 */ } }
  // 推理强度（Codex 的 model_reasoning_effort）：同模型，每段会话这边选的，发话时带 -c model_reasoning_effort=…
  var cxEfforts = function () { try { return JSON.parse(localStorage.getItem("tsu-cx-effort") || "{}") || {}; } catch (e) { return {}; } };
  function cxEffortKeep(sid, v) { var m = cxEfforts(); m[sid] = v; try { localStorage.setItem("tsu-cx-effort", JSON.stringify(m)); } catch (e) { /* 满了 */ } }
  var CXDEF = { model: "" };
  (LOC.ready || Promise.resolve()).then(function () { return LOC.read(home() + "/.codex/config.toml"); }).then(function (b) { var cfg = dec(b).split(/^\s*\[/m)[0], m = /^\s*model\s*=\s*"([^"]+)"/m.exec(cfg); if (m) CXDEF.model = m[1]; CXDEF.effort = /^\s*model_reasoning_effort\s*=\s*"([^"]+)"/m.exec(cfg)?.[1]; CXDEF.tier = /^\s*service_tier\s*=\s*"([^"]+)"/m.exec(cfg)?.[1]; }, function () {});
  // 新开的会话（new-…，说第一句之前 Codex 还没给 id）：记着目录；说了以后记着它的真 id（刷新后布局里还是 new-… 的，照样找到它）
  var NEWS = "tsu-cx-new";
  var newMap = function () { try { return JSON.parse(localStorage.getItem(NEWS) || "{}") || {}; } catch (e) { return {}; } };
  function newKeep(nid, o) {
    var m = newMap();
    m[nid] = Object.assign(m[nid] || { at: Date.now() }, o);
    Object.keys(m).forEach(function (k) { if (Date.now() - (m[k].at || 0) > 30 * 864e5) delete m[k]; });
    try { localStorage.setItem(NEWS, JSON.stringify(m)); } catch (e) { /* 满了 */ }
  }
  function ensure(sid, info) {
    sid = info?.path && idOf(info.path) || threadId(sid);
    var nw = /^new-/.test(sid) ? newMap()[sid] : null;
    if (nw && nw.real) return ensure(nw.real, info);
    if (nw && !info) info = { cwd: nw.cwd || "", title: tr("新会话"), fresh: true };
    var aid = "cx:" + sid, x = byId[sid] || {};
    let rt = A.registeredExternal(aid);
    if (!rt) { rt = new Runtime(aid, Object.assign({}, info, x, {id: sid})); A.registerExternal(aid, rt); }
    else if (info) rt.adopt(Object.assign({}, info, x));
    return rt;
  }
  // 新会话（TSU_CONNECTORS.newSession("codex", 目录, 第一句?)）：开标签页（用现在的外壳）；第一句 codex exec 在那个目录里建出来
  // opts：{ model, effort }——新会话那张草稿里选的（第一句话起就用：-m、-c model_reasoning_effort=）
  function newSession(cwd, prompt, opts) {
    var nid = "new-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), x = { cwd: cwd, title: tr("新会话"), fresh: true, mtime: Date.now() };
    newKeep(nid, { cwd: cwd });
    var rt = ensure(nid, x), tw = window.TSU_TERM && TSU_TERM.front ? TSU_TERM.front() : null;
    if (opts && opts.model && rt.setModel) rt.setModel(opts.model);
    var p = tw && tw.side && tw.side.viewCX ? tw.side.viewCX(nid, x) : null;
    if (opts?.effort) {
      rt.prepareChoices().then(function () {
        if (!rt.setEffort(opts.effort)) throw new Error("当前模型不支持 " + opts.effort);
        if (prompt) rt.send(prompt);
      }).catch(function (err) {
        if (prompt) rt.fire("edit", {text:prompt});
        rt.record("/effort", err.message);
      });
    } else if (prompt) rt.send(prompt);
    return { id: nid, aid: "cx:" + nid, pane: p || null };
  }
  // 刷新后（布局里记着 cx:<会话>）、搜索、侧栏：第一次用到时现建（还没扫到的：先扫一遍再找它的文件）
  A.setExternalResolver(function (aid) { return on() ? ensure(aid.slice(3)) : null; }, "cx");
  var API = {
    // 新会话草稿用：Codex 自己的模型目录（读不到就是默认设置里的、用过的）、推理强度
    modelList: function () { var cat = CXCAT.list; if (cat && cat.length) return cat.map(function (m) { return { id: m.id, name: m.name, def: m.def }; }); var ids = []; [CXDEF.model].concat(LIST.map(function (x) { return x.model; })).forEach(function (x) { if (x && ids.indexOf(x) < 0) ids.push(x); }); return ids.map(function (id) { return { id: id, name: cxName(id), def: id === CXDEF.model }; }); },
    efforts: cxLevels, prepareChoices: cxCatalog, defModel: function () { return CXDEF.model || ""; },
    runningStatus: () => scanError ? "读取 Codex 会话失败 · " + scanError : lastScan ? "无运行中或已打开的会话" : "正在读取会话…",
    status: function () { return scanError ? "读取 Codex 会话失败 · " + scanError : lastScan ? "暂无会话" : "正在读取会话…"; },
    waitingSessions: () => LIST.filter(x => x.live?.inputWait && !x.archived && !x.verification &&
      !(A.registeredExternal("cx:" + x.id)?.inputResolvedAt >= x.live.sampledAt)),
    list: function () {
      var rows = LIST.map(x => !x.live && A.registeredExternal("cx:" + x.id)?.state() === "working"
        ? {...x, live: {kind: "codex", status: "busy", since: x.mtime}} : x);
      for (var aid of window.TSU_TERM?.openSessionIds?.() || []) {
        if (!aid.startsWith("cx:")) continue;
        var id = aid.slice(3), rt = A.registeredExternal(aid);
        if (!byId[id] && rt) rows.push({...rt.info, id, title:rt.agent.name, mtime:rt.session().updated || rt.info.mtime || 0});
      }
      return rows;
    }, refresh: scan, ensure: ensure, id: function (sid) { return "cx:" + sid; }, get: function (sid) { return byId[threadId(sid)] || null; }, newSession: newSession,
    // 标签页里记着的 id（可能是 new-…）→ 现在的真 id
    real: function (sid) { var nw = /^new-/.test(sid) ? newMap()[sid] : null; return nw && nw.real || threadId(sid); },
  };
  if (CON && CON.provide) CON.provide("codex", { newSession: newSession });
  window.TSU_CODEX_USAGE = readAccountQuota;
  window.TSU_CODEX = on() ? API : null;
  async function installSessionTool() {
    if (!LOC.studioHelper || window.nadosNative?.remote) return;
    try {
      const path = await LOC.studioHelper("studio_session.py");
      const result = await LOC.exec({cmd: "python3 " + shq(path) + " install"});
      if (result.code) console.warn("studio-session install:", result.err || result.out);
    } catch (error) { console.warn("studio-session install:", error); }
  }
  if (CON) CON.watch(function (id, v) { if (id !== "codex") return; window.TSU_CODEX = v ? API : null; if (v) { installSessionTool(); scan(true); } else { LIST = []; document.dispatchEvent(new Event("tsu-cx")); } });
  if (on()) setTimeout(function () { installSessionTool(); scan(true); }, 1200);
  setInterval(function () {
    if (!on() || document.hidden) return;
    if (document.hasFocus() || LIST.some(x => x.live?.status === "busy") || Date.now() - lastScan >= 60000) scan();
  }, 10000);
  window.addEventListener("focus", function () { if (on()) scan(); });
})();
