// studio.js —— Vibe Code Studio：用户怎么看、怎么控制一个 coding agent（和 agent 怎么跑解耦；装它们的是 Terminal-Coding-Browser，见 browser.js）。
// 外观守 TUI 的规矩：等宽字、终端的颜色、Claude Code 那套符号（⏺ ⎿ ✻ ◼ ◻ ✔ ❯）；GUI 给的是交互的自由——每个部件都能拖动调整、能关、能点、能滚。
// 结构学 VS Code：编辑区（标签页：终端、agent、文件、设置…）· 右侧栏（一节一节能折叠：视图、任务、状态、上下文）· 下面板（终端，⌘J）· 状态栏
//   · 命令面板（⇧⌘P）· 快速打开（⌘P）· 设置是个标签页（⌘,，样子同 Claude Code 的 /config）· 文件在标签页里打开（默认只看，「编辑」才改）
// 「元素」：页面交出有类型的数据，放在哪由用户定：行内（页面自己画在正文里）· 状态栏 · 右侧栏 · 隐藏（按「站点:元素」记在本机）
//   三条路交元素：HTML 页面（paimon.code）STUDIO.set(面板, 元素)；任何终端程序 OSC 7700（ESC ] 7700 ; base64(JSON) BEL，
//   JSON = { v:1, op:"set", el } | { op:"remove", id } | { op:"clear" }；shell 里有 TCB=1，命令行里用 tcb）；改不了的程序（Claude Code）走适配层，
//   读它写在磁盘上的（~/.claude/tasks/<会话>/*.json、sessions、会话记录）
// 元素：{ id, type, title?, data, site?, events? }，type：
//   tasks { items: [{ id, subject, status: pending | in_progress | completed, activeForm? }] } · status { busy, label, t0?, detail? }
//   context { tokens, window, model? } · kv { rows: [[键, 值]] } · form { fields: [{ key, label, desc?, kind: "seg" | "toggle", options?: [[值, 名]], value } | { head }] }
(function () {
  "use strict";
  // Suppress inherited Chromium title bubbles while a pointer is over a control.
  // File references have their own path preview.
  if (/^Win/.test(navigator.platform)) {
    let control, title;
    function restore() {
      if (control?.getAttribute("title") === "") control.setAttribute("title", title);
      control = null;
    }
    document.addEventListener("pointerover", event => {
      const el = event.target.closest?.("[title]");
      if (control === el) return;
      restore();
      if (!el?.title || event.pointerType === "touch" || el.closest("[data-file-path-hint],.st-ft-name")) return;
      control = el;
      title = el.title;
      el.title = "";
    }, true);
    document.addEventListener("pointerout", event => {
      if (control && !control.contains(event.relatedTarget)) restore();
    }, true);
  }

  var root = document.documentElement;
  var LOC = function () { return window.TSU_LOCAL; };
  // 设置文件（~/.paimon/studio.json）用哪一份：iPad 借 Mac 用时（remote.js）不读写 Mac 上那份——iPad 的字号、配色、布局记在 iPad 自己这里（同网页版），不去改 Mac 的
  var SLOC = function () { var N = window.nadosNative; return N && N.remote ? null : LOC(); };
  // App 里连着另一台 Mac 的窗口（remote.js 的 hybrid）：设置是这台的（字号、配色、风格跟着人走），~/.paimon/studio.json 经这台 App 的桥读写（TSU_HOSTLOCAL）
  var HYB = function () { var N = window.nadosNative; return !!(N && N.hybrid); };
  var FLOC = function () { return HYB() ? window.TSU_HOSTLOCAL || null : SLOC(); };
  var T = function () { return window.TSU_TERM; };
  // Claude Code 的支持是扩展（ext.js）：默认不装；没装时这里跟它有关的（设置那一区、搜索它的会话、终端里 claude 的状态）都不出现
  var ccOn = function () { return !!(window.TSU_EXT && TSU_EXT.on("claude-code")); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var home = function () { var i = LOC() && LOC().info(); return i ? i.home : ""; };
  var tilde = function (p) { var h = home(); return h && (p === h || String(p).indexOf(h + "/") === 0) ? "~" + p.slice(h.length) : p; };
  var dur = function (ms) { var s = Math.max(0, Math.floor(ms / 1000)), m = Math.floor(s / 60), h = Math.floor(m / 60); return ms > 0 && ms < 1000 ? "<1s" : s < 60 ? s + "s" : m < 60 ? m + "m " + (s % 60) + "s" : h + "h " + (m % 60) + "m"; }; // 不到 1 秒写 <1s（同左边对话里的）
  var kfmt = function (n) { return window.TSU_FMT_TOK ? TSU_FMT_TOK(n) : String(n || 0); };
  var SPIN = ["·", "✢", "✳\uFE0E", "✶", "✻", "✽", "✽", "✻", "✶", "✳\uFE0E", "✢", "·"]; // ✳ 后面带 U+FE0E（文字样式）：iPad、iPhone 上不带的话它画成绿底的 emoji ✳️
  var spin = function () { return SPIN[Math.floor(Date.now() / 120) % SPIN.length]; };
  var termapp = function () { return root.classList.contains("termapp"); };
  var store = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch (e) { return d; } };
  var keep = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 满了 */ } };
  var allWins = function () { return T() && T().wins ? T().wins().filter(function (w) { return w.open; }) : []; };
  var allPanes = function () { return T() && T().panes ? T().panes() : []; };

  // ======== 放在哪：行内 · 状态栏 · 右侧栏 · 隐藏 ========
  var SLOTS = [["inline", "行内"], ["status", "状态栏"], ["side", "辅助侧栏"], ["hidden", "隐藏"]];
  var DEFAULT = { "paimon:tasks": "inline", "paimon:status": "inline", "paimon:view": "hidden", "claude:tasks": "status", "claude:status": "status", "claude:context": "status", "claude:view": "hidden" };
  var pref = store("st-slots", null);
  if (!pref) { // 旧的（底栏 / 检查器）换成新名字
    pref = {};
    var old = store("vs-slots", {});
    Object.keys(old).forEach(function (k) { pref[k] = { footer: "status", inspector: "side" }[old[k]] || old[k]; });
  }
  var SLOTP = {}; // 预览：菜单里指着「放进右侧栏」那一项时临时换的位置（不存）
  function slotOf(site, id, real) {
    var k = site + ":" + id, s = (!real && SLOTP[k]) || pref[k] || DEFAULT[k] || "status";
    if (s === "inline" && site !== "paimon") s = "status"; // 行内只有自己画正文的页面（paimon.code）才有
    if (k === "paimon:tasks" && s === "status") s = "drawer"; // agent 的任务清单不放全局的状态栏了：以前放那儿的算「Agent 底部抽屉」
    return s;
  }
  function place(site, id, slot) {
    pref[site + ":" + id] = slot;
    keep("st-slots", pref);
    placed(site, id);
  }
  function placed(site, id) {
    allPanes().forEach(function (p) { if (p.els && p.els[id] && p.els[id].site === site && p.renderNow) p.renderNow(); });
    allWins().forEach(renderSoon);
    if (site === "paimon" && id === "tasks") familyChanged();
  }
  // ======== agent 这一级的「任务」一家子：任务清单、后台任务、子 Agent。位置定死（有规律才好找，不让人挪）：
  //   VS Code 风格——辅助侧栏的 Agent 那一层；Claude App——右边「后台任务 · <agent>」卡片；macOS 的窗口、Pure Terminal——这个标签页最下面（tdrawer.js）。
  //   每一块单独显示 / 隐藏（设置 › 对话 › 显示、对话 ··· › 显示；任务清单还有 ⌃T）；每一块的标题行点一下收起（只剩标题：进度、正在做的那一项）、再点展开，按 agent 记着。
  //   终端界面、图形界面一样；Paimon 的 agent 和连接器的会话（Claude Code、Codex）一样 ========
  function familyHost() { return root.classList.contains("st-os-claude") ? "card" : /\bst-(macos|os-terminal)\b/.test(root.className) ? "drawer" : "side"; }
  // 任务翻译（translate.js；设置 › 对话 › 任务翻译）：显示译文，原文放在 title 里；ctx = 哪个 agent 的（同一个 agent 的一起翻，用词一致）
  var trT = function (s, ctx) { return s && window.TSU_TRANSLATE ? TSU_TRANSLATE.text(s, ctx) : s; };
  var trTitle = function (t, s) { return t !== s ? ' title="' + esc(String(s)) + '"' : ""; };
  var acfg = function () { return (window.TSU_AGENTS && TSU_AGENTS.cfg) || {}; };
  // ⌃T：这个 agent 的任务清单这次显示还是不显示（同 Claude Code：不存，默认按「任务清单」开关）。显示时那块地方关着就打开（辅助侧栏 / 卡片）
  var TODO_T = {};
  function goalElapsed(goal) {
    if (!goal) return null;
    if ("usedSeconds" in goal) return Number.isFinite(goal.usedSeconds) ? Math.max(0,goal.usedSeconds) * 1000 : null;
    var start = goal.at || goal.set;
    return start ? Math.max(0,Date.now() - start) : null;
  }
  function sideGoalEnabled(agent) {
    var cfg = acfg(), connector = agent?.connector || "paimon";
    var placement = cfg.connectorFooter || {};
    var choice = placement[connector + ".sideGoal"];
    return choice == null ? placement[connector + ".goal"] === "off" : choice === "on";
  }
  function todoShown(aid) { if (aid && aid in TODO_T) return TODO_T[aid]; return acfg().taskList !== false; }
  function toggleTodo(aid) { var v = !todoShown(aid); if (aid) TODO_T[aid] = v; if (v) revealFamily(); familyChanged(); return v; }
  // 标题行：这一块收起 / 展开（存；按 agent + 哪一块）。收起、展开是换 class（高度动画），不重画
  var FFOLD = store("st-ffold", {});
  var famFolded = function (aid, sec) { return !!FFOLD[aid + ":" + sec]; };
  function toggleFamFold(aid, sec) { var k = aid + ":" + sec; FFOLD[k] = !famFolded(aid, sec); keep("st-ffold", FFOLD); applyFold(document); }
  function applyFold(box) { if (box && box.querySelectorAll) { box.querySelectorAll(".st-fsec[data-aid]").forEach(function (x) { x.classList.toggle("folded", famFolded(x.dataset.aid, x.dataset.sec)); }); tickDurs(box); } }
  // 在跑的后台任务、子 Agent 用了多久：每秒就地改那几个字（「任务」一家子、Agent 活动；HTML 不变就不重画）
  function tickDurs(box) { (box || document).querySelectorAll(".st-tick[data-t0]").forEach(function (e) { var t0 = +e.dataset.t0, t = t0 ? dur(Date.now() - t0) : ""; if (e.textContent !== t) e.textContent = t; }); }
  setInterval(function () { if (!document.hidden) tickDurs(document); }, 1000);
  var TDONE = false; // 清单里做完的那些：收成一行「n 项已完成」，点开看
  var FDONE = {}; // 后台任务、子 Agent 里跑完的那些：aid:bg / aid:sub → 展开着
  function toggleTodoDone() { TDONE = !TDONE; familyChanged(); }
  var TDET = {}; // 点开看详情的后台任务 / 子 Agent（agent:任务）：就地展开命令、输出、结果
  // 这个面板的任务清单：终端界面交出来的元素；别的（图形界面、连接器的会话）按运行时现拿。还有没做完的才算（同 Claude Code：全做完就不显示）
  function tasksOf(P) {
    var el = P && P.els && P.els.tasks;
    if (el && (el.site || "paimon") === "paimon") return (el.data && el.data.items) || [];
    var pr = P && P.program, aid = pr && pr.agentId, rt = null;
    if (!aid || !window.TSU_AGENTS) return [];
    try { rt = TSU_AGENTS.runtime(aid); } catch (e) { rt = null; }
    var it = rt && rt.todo ? rt.todo() || [] : [];
    // 全做完了也列着（收成「n 项已完成」，点开看历史）：入口不因为做完就没了
    return it.map(function (x) { return { id: x.id, subject: x.subject, status: x.status, activeForm: x.activeForm }; });
  }
  var TWRAP = {}; // 任务清单里点开换行的那几项（agent:id）
  var todoHead = function () { return "步骤"; };
  function todoStatsHtml(it) {
    var done = it.filter(function (x) { return x.status === "completed"; }).length;
    var doing = it.filter(function (x) { return x.status === "in_progress"; }).length;
    var open = it.length - done - doing;
    var chips = [];
    if (doing) chips.push('<span class="st-fstat doing">' + esc(enUI() ? doing + " in progress" : doing + " 进行中") + "</span>");
    if (open) chips.push('<span class="st-fstat">' + esc(enUI() ? open + " pending" : open + " 待办") + "</span>");
    if (done) chips.push('<span class="st-fstat done">' + esc(enUI() ? done + " completed" : done + " 已完成") + "</span>");
    return chips.length ? '<div class="st-fstats">' + chips.join("") + "</div>" : "";
  }
  // 清单的一行行：在做的在前、没开始的其次，做完的收成「n 项已完成」
  function todoRowsHtml(it, aid, opts) {
    var flat = !!(opts && opts.flat), raw = !!(opts && opts.raw);
    var done = it.filter(function (x) { return x.status === "completed"; }), doing = it.filter(function (x) { return x.status === "in_progress"; }), open = it.filter(function (x) { return x.status !== "completed" && x.status !== "in_progress"; });
    var row = function (x) {
      // 字形同 Claude Code 的任务清单：■ 进行中（橙）、◻ 待办（灰）、✔ 完成（绿，划掉）——▶ 是后台任务在跑，不用在这里
      // 放不下的：点一下换行展开全文，再点一下收回（按 agent + 这一项记着，重画也不丢）
      var d = x.status === "completed", g = d ? "✔" : x.status === "in_progress" ? "■" : "◻", t0 = x.subject || x.activeForm || "", t = raw ? t0 : trT(t0, aid), ti = raw ? "" : trTitle(t, t0), wk = aid + ":" + (x.id || t0), wr = !flat && !!TWRAP[wk];
      return '<div class="st-todoi ' + (d ? "done" : x.status === "in_progress" ? "doing" : "open") + (wr ? " wrap" : "") + '"' + (flat ? "" : ' data-st="todo-wrap-' + esc(wk) + '"') + '><i class="st-tg ' + (d ? "st-tgok" : x.status === "in_progress" ? "st-tgdo" : "st-dim") + '">' + g + "</i>" + (d ? '<s class="st-cut"' + ti + ">" + esc(t) + "</s>" : '<span class="st-cut"' + ti + ">" + esc(t) + "</span>") + "</div>";
    };
    if (flat) return '<div class="st-todo">' + done.concat(doing, open).map(row).join("") + "</div>";
    return '<div class="st-todo">' + doing.concat(open).map(row).join("") + (done.length ? '<div class="st-todoi st-tdone" data-st="tasks-done"><i class="st-dchev' + (TDONE ? " open" : "") + '"></i><span>' + esc(done.length + " 项已完成") + "</span></div>" + (TDONE ? done.map(row).join("") : "") : "") + "</div>";
  }
  // 正在运行（前台）：左边对话里最后那一块工具调用（同一套标题、计数、收起，跟「后台任务」「子 Agent」一样）
  var FG_SKIP = /^(Agent|Task|TodoWrite|TaskCreate|TaskUpdate|TaskGet|TaskList|TaskStop|TaskOutput|SendMessage|ToolSearch|AskUserQuestion)$/;
  var isFg = function (p) { return !!p && p.kind === "tool" && !p.asyncLaunched && !(p.input && p.input.run_in_background) && (!FG_SKIP.test(p.name) || (p.name === "TaskOutput" && p.status === "running")); };
  var fgKey = function (p) { return p.id || String(p.t0 || ""); };
  // 真的还在跑：状态是 running，而且在正在答的这一问里（会话重读、这一问已经完了还挂着 running 的，算跑完）
  var fgRun = function (p, rt) { if (p.status !== "running" || !rt) return false;
    var turn = rt.stream?.turn;
    if (!turn && rt.agent?.connector === "agy" && rt.state() === "working") {
      if (rt.plannerFrame && !rt.plannerFrame.done && Number.isFinite(p.step) && rt.plannerFrame.step > p.step) return false;
      turn = rt.session().turns.at(-1);
    }
    return !!turn?.parts?.includes(p); };
  var FG_GRP = function (p) { return (p.name === "Read" || p.name === "Grep" || p.name === "Glob" || p.name === "LS" || /^mcp__/.test(p.name) || (p.name === "Bash" && !p.sys)) && !(p.edits && p.edits.length); };
  // Count foreground calls across the loaded session, including its live turn.
  function fgBatch(aid, rt) {
    const calls = new Map();
    const live = rt.stream?.turn;
    function collect(turn) {
      for (const part of turn?.parts || []) {
        if (isFg(part)) calls.set(part.id || part, part);
      }
    }
    for (const turn of rt.session?.().turns || []) if (turn !== live) collect(turn);
    collect(live);
    return Array.from(calls.values());
  }
  // 标题同左边那一条：命令写它的说明（没有就命令第一行），读、列写路径（调用时所在目录里的写相对的，家目录下的 ~/…），搜写「"模式"」
  var fgPath = function (fp, cwd) {
    fp = String(fp || ""); cwd = String(cwd || "").replace(/\/+$/, "");
    if (cwd && fp.indexOf(cwd + "/") === 0) return fp.slice(cwd.length + 1);
    var li = window.TSU_LOCAL && TSU_LOCAL.info ? TSU_LOCAL.info() : null, home = li && li.home;
    return home && fp.indexOf(home + "/") === 0 ? "~" + fp.slice(home.length) : fp;
  };
  function fgTitle(p, rt) {
    var a = p.input || {}, cwd = p.cwd || (rt && rt.session && rt.session().cwd) || "";
    if (p.name === "wait" && a.cell_id) return p.waitTarget?.label || String(a.cell_id);
    if (p.name === "Bash") return String(a.description || String(a.command || "").split("\n")[0]).replace(/\s+/g, " ").trim();
    if (p.name === "Grep" || p.name === "Glob") return '"' + String(a.pattern || "").replace(/\s+/g, " ").trim() + '"';
    var f = a.file_path || a.notebook_path || a.path;
    if (f) return fgPath(f, cwd);
    return String(a.url || a.query || a.description || a.prompt || p.name).replace(/\s+/g, " ").trim();
  }
  function famData(P) {
    var pr = P && P.program, aid = pr && pr.agentId, rt = null;
    if (!aid || !window.TSU_AGENTS) return null;
    try { rt = TSU_AGENTS.runtime(aid); } catch (e) { rt = null; }
    if (!rt) return null;
    var c = acfg(), ts = rt.tasks || [];
    // 正在前台跑的（这一问里还没结果的工具调用）：不是后台任务、不是任务清单；子 agent 在「子 Agent」里，管任务清单的那几个不算
    var fg = fgBatch(aid, rt), fgOn = /^c[cx]:/.test(aid) || fg.length > 0 || (rt.agent?.connector === "agy" && rt.terminalWorking && /Running command\b/i.test(rt.liveStatus || "")); // 连接器的会话：「正在运行」一直在（没在跑时留着上一批）
    // 进到子 agent 里看（只读的标签页）：右边是它的主 agent（点一下回去）和主 agent 的其它子 agent（它自己那一行标出来）——关系是相互的
    var par = rt.info && rt.info.sub && rt.info.parent ? String(rt.info.parent) : "";
    if (par) {
      var prt = null; try { prt = TSU_AGENTS.runtime("cc:" + par); } catch (e) { prt = null; }
      var sibs = prt && c.subList !== false ? (prt.tasks || []).filter(function (x) { return x.kind !== "shell"; }).sort(taskOrder) : [];
      return { aid: aid, fg: fg, fgOn: fgOn, goal: null, todo: [], schedules: [], sh: [], sa: sibs, main: { sid: par, rt: prt, me: String(rt.sid || "").replace(/^sub-/, "") } };
    }
    return { aid: aid, fg: fg, fgOn: fgOn, goal: rt.agent?.goal?.text && sideGoalEnabled(rt.agent) ? rt.agent.goal : null, schedules: rt.schedules || [], todo: c.taskList !== false && todoShown(aid) ? tasksOf(P) : [], sh: c.bgList === false ? [] : ts.filter(function (x) { return x.kind === "shell"; }).sort(taskOrder), sa: c.subList === false ? [] : ts.filter(function (x) { return x.kind !== "shell"; }).sort(taskOrder) };
  }
  // 一条后台任务 / 子 Agent 的详情（点那一行就地展开）：命令或任务说明、最后的输出 / 结果
  // 连接器的会话（rt.taskDetail：Claude Code 的后台命令读它的输出文件、子 agent 读它自己的记录，只读）：读回来就重画，在跑的每 2 秒再读一次；
  // 什么都读不到时写为什么（没记下输出文件、文件不在了……），不是一句「还没有输出」
  var TDC = {}, tdcT = 0;
  var tkey = function (x) { return (x && (x.id || x.toolUseId)) || ""; }; // 一条任务的键：它的 ID；没拿到 ID 的（没在后台起来的命令）用那次工具调用的 id
  function tdRt(aid) { try { return window.TSU_AGENTS ? TSU_AGENTS.runtime(aid) : null; } catch (e) { return null; } }
  function tdFetch(aid, id) {
    var k = aid + ":" + id, c = TDC[k] || (TDC[k] = { aid: aid, id: id, at: 0, busy: false, d: null }), rt = tdRt(aid);
    if (c.busy || !rt || !rt.taskDetail) return;
    c.busy = true; c.at = Date.now();
    rt.taskDetail(id).then(function (d) { c.busy = false; var was = JSON.stringify(c.d); c.d = d || { why: "找不到这条任务" }; if (JSON.stringify(c.d) !== was && TDET[k]) familyChanged(); }, function (e) { c.busy = false; c.d = { why: "读不了：" + (e && e.message || e) }; if (TDET[k]) familyChanged(); });
  }
  function tdTick() {
    var ks = Object.keys(TDC).filter(function (k) { return TDET[k]; });
    if (!ks.length) { clearInterval(tdcT); tdcT = 0; return; }
    ks.forEach(function (k) { var c = TDC[k], rt = tdRt(c.aid), t = rt && (rt.tasks || []).filter(function (x) { return tkey(x) === c.id; })[0]; if (t && t.status === "running" && Date.now() - c.at > 1800) tdFetch(c.aid, c.id); });
  }
  // 输出的最后一段：滚动条停在最底下（column-reverse），同终端里看 tail
  function tdTail(text) { return '<div class="td-out" style="display:flex;flex-direction:column-reverse"><pre>' + esc(text.length > 16000 ? "…" + text.slice(-16000) : text) + "</pre></div>"; }
  function tdBody(t, d) {
    var why = d.why ? '<div class="td-none">' + esc(d.why) + "</div>" : "";
    if (t.kind === "shell") { var hasOut = (d.output || []).length; return (hasOut ? tdTail(d.output.join("\n")) : d.error ? tdTail(d.error) : "") + (d.error && !hasOut ? "" : why); } // 没起来的命令：写它为什么没起来
    var steps = (d.last || []).map(function (x) { return "· " + x.text; }).join("\n"), rep = String(d.result || t.result || d.error || "");
    // 子 agent：跑完的看它交回的报告；在跑的（还没有报告）看它最近几步
    return (rep && t.status !== "running" ? tdTail(rep) : steps ? tdTail(steps) : rep ? tdTail(rep) : "") + why;
  }
  function taskDet(t, aid) {
    var head = t.prompt || t.desc || "", rt = aid ? tdRt(aid) : null, body;
    if (t.kind === "shell") {
      var command = (t.cmd || "").trim();
      var label = (t.desc || command).replace(/^\[\d{2}:\d{2}:\d{2}\]\s*/, "").trim();
      head = command && command !== label ? "$ " + command : "";
    }
    if (rt && rt.taskDetail) {
      var k0 = tkey(t), c = TDC[aid + ":" + k0];
      if (!c || (c.d && c.d.status && c.d.status !== t.status && Date.now() - c.at > 500)) tdFetch(aid, k0);
      if (!tdcT) tdcT = setInterval(tdTick, 2000);
      c = TDC[aid + ":" + k0];
      body = c && c.d ? tdBody(t, c.d) : '<div class="td-none">读取中…</div>';
    } else {
      var log = (t.log || []).slice(-10).map(function (x) { return x.text || x.summary || x.name || ""; }).filter(Boolean).join("\n"), o = String(t.result || t.error || log || "").trim();
      body = o ? '<pre class="td-out">' + esc(o.length > 2400 ? "…" + o.slice(-2400) : o) + "</pre>" : "";
    }
    if (!head && !body) return "";
    return '<div class="td-det">' + (head ? '<pre class="td-cmd">' + esc(head.slice(0, 600)) + "</pre>" : "") + body + "</div>";
  }
  // 画出来：一块一块（标题行 + 内容）；没有东西可画就是空字符串。收起没收起不在字符串里（放进去以后 applyFold 按记下的加 class）
  // only：只画哪几块（["todo", "bg"]：辅助侧栏在面板的 Agent 那一层开着时；["sub"]：面板的 Agent 那一层）；不给就是全部
  // ---- Teyvat 的会话：右侧栏是它自己的东西（不是 Claude Code 那一套任务清单 / 后台任务）——
  //   状态：同它的状态栏（Working / Waiting / Hibernating / Paused）、在哪儿跑；等着的写等什么、醒来要做什么（next_steps）；休眠的写几点醒、休眠时的说明
  //   意图：它给自己写的打算（MemoryData/<id>/intentions.txt，它的 intentions 工具）——编号的是待办、✓ 开头的是做完的，别的行照原样（小标题、说明）
  //   后台命令：Execute 转到后台的（Created 的那些）——在跑的走时间；跑完的收成「n 个已结束」，点一行看命令和输出 ----
  function tyFamilyHtml(P) {
    var aid = P.program.agentId, rt = null;
    try { rt = TSU_AGENTS.runtime(aid); } catch (e) { rt = null; }
    if (!rt || !rt.tyPanel) return "";
    var d = rt.tyPanel(), st = d.state || {}, now = Date.now();
    var sec = function (k, title, extra, body) {
      return '<div class="st-fsec" data-aid="' + esc(aid) + '" data-sec="' + k + '"><div class="st-fh" data-st="fam-fold" title="收起 / 展开"><i class="st-fchev"></i><span class="st-ft">' + esc(title) + "</span>" + (extra || "") +
        '</div><div class="st-fb"><div class="st-fbi">' + body + "</div></div></div>";
    };
    var fe = function (ms) { var s0 = Math.floor(Math.max(0, ms) / 1000); if (s0 < 60) return s0 + "s"; if (s0 < 3600) { var m0 = Math.floor(s0 / 60), r0 = s0 % 60; return r0 ? m0 + "m " + r0 + "s" : m0 + "m"; } return Math.floor(s0 / 3600) + "h " + Math.floor(s0 % 3600 / 60) + "m"; };
    var wrapK = function (k) { return !!TWRAP[aid + ":" + k]; };
    // 状态
    var stRows = "", where = st.mode === "bg" ? "后台运行" : st.mode === "fg" ? "在终端里运行（前台）" : "没有在运行", model = rt.model ? rt.model().id : "";
    var line = function (cls, ico, label, tail) { return '<div class="st-todoi st-tyst ' + cls + '"><i class="st-tg">' + ico + '</i><span class="st-cut">' + esc(label) + "</span>" + (tail || "") + "</div>"; };
    var note = function (k, text) { var op = wrapK(k); return '<div class="st-todoi st-tynote' + (op ? " wrap" : "") + '" data-st="todo-wrap-' + esc(aid + ":" + k) + '"><i class="st-tg"></i><span class="st-cut st-dim">' + esc(text) + "</span></div>"; };
    if (st.state === "working") {
      stRows += line("doing", "●", "Working", '<span class="st-tick st-dim" data-t0="' + ((st.work && st.work.t0) || 0) + '"></span>');
      if (st.work && st.work.act) stRows += note("act", st.work.act.verb + (st.work.tokens ? " · " + kfmt(st.work.tokens) + " tokens" : ""));
    } else if (st.state === "waiting") {
      var w = st.wait || {};
      stRows += line("open", "❄︎", w.forUser ? "Waiting for user" : "Waiting", '<span class="st-dim">' + esc(w.secs ? fe(now - (w.t0 || now)) + " / " + fe(w.secs * 1000) : "") + "</span>");
      if (w.title) stRows += note("wtitle", w.title);
      if (w.next) stRows += note("wnext", "醒来后：" + w.next);
    } else if (st.state === "hibernating") {
      var h = st.hib || {};
      stRows += line("open", "❄︎", "Hibernating", '<span class="st-tick st-dim" data-t0="' + (h.t0 || 0) + '"></span>');
      if (h.until) stRows += note("hwake", "到 " + h.until + " 醒来");
      if (h.summary) stRows += note("hsum", h.summary);
    } else if (st.state === "paused") stRows += line("open", "❄︎", "Paused", "");
    else stRows += line("open", "○", "没有在运行", "");
    stRows += '<div class="st-todoi st-tynote"><i class="st-tg"></i><span class="st-cut st-dim">' + esc(where + (model ? " · " + model : "")) + "</span></div>";
    // 意图
    var il = String(d.intentions || "").split("\n").filter(function (l) { return l.trim(); }), nDone = 0, nTodo = 0;
    // 行内的 Markdown（**粗**、`代码`、*斜*）：照样子画，不露出星号、反引号（以前原样显示）
    var inl = function (s) { return esc(s).replace(/`([^`]+)`/g, '<code class="st-ic">$1</code>').replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*\s][^*]*)\*(?!\*)/g, "$1<i>$2</i>"); };
    // 哪种行：标题（【…】、★ …、# …）粗体；编号的是待办（左边一栏编号）；✓ 的是做完的；- • → 开头的、接在编号后面的说明是普通的一行（不加粗，接在上一条下面缩进）
    var afterItem = false;
    var intHtml = il.map(function (l, i) {
      var t = l.trim(), done = /^[✓✅☑]\s?/.test(t), todo = /^\d+[.)、]\s*/.test(t), head = /^(【.*】|#+\s|★|☆|■|▶)/.test(t), bullet = /^([-•·→＊*]\s|→)/.test(t), k = "int:" + i, op = wrapK(k);
      var dk = ' data-st="todo-wrap-' + esc(aid + ":" + k) + '"';
      if (done) { nDone++; afterItem = true; return '<div class="st-todoi done' + (op ? " wrap" : "") + '"' + dk + '><i class="st-tg st-tgok">✔</i><s class="st-cut">' + inl(t.replace(/^[✓✅☑]\s?/, "")) + "</s></div>"; }
      if (todo) { nTodo++; afterItem = true; var m = /^(\d+)[.)、]\s*([\s\S]*)$/.exec(t); return '<div class="st-todoi open' + (op ? " wrap" : "") + '"' + dk + '><i class="st-tg st-dim">' + esc(m[1]) + '</i><span class="st-cut">' + inl(m[2]) + "</span></div>"; }
      if (head) { afterItem = false; return '<div class="st-todoi st-tyhead' + (op ? " wrap" : "") + '"' + dk + '><i class="st-tg"></i><span class="st-cut">' + inl(t.replace(/^#+\s*/, "").replace(/^【(.*)】$/, "$1")) + "</span></div>"; }
      return '<div class="st-todoi st-tyline' + (afterItem && !bullet ? " st-tycont" : "") + (op ? " wrap" : "") + '"' + dk + '><i class="st-tg st-dim">' + (bullet ? "·" : "") + '</i><span class="st-cut">' + inl(t.replace(/^([-•·→＊*]\s|→\s?)/, "")) + "</span></div>";
    }).join("");
    // 后台命令
    var bg = (d.bg || []).map(function (q) { var dn = q.done, run = !dn && !q.lost; return { q: q, status: run ? "running" : q.lost ? "lost" : dn.err ? "error" : "done", t0: q.t0 || 0 }; });
    var bgRow = function (x) {
      var q = x.q, dn = q.done, k = "bg:" + q.recId, op = wrapK(k), title = String((q.input && q.input.title) || "").trim() || String((q.input && q.input.command) || "").split("\n")[0];
      var ico = x.status === "running" ? '<i class="st-tg st-fgdot">●</i>' : x.status === "error" ? '<i class="st-tg st-tgerr">✗</i>' : x.status === "lost" ? '<i class="st-tg st-dim">○</i>' : '<i class="st-tg st-tgok">✔</i>';
      var tail = x.status === "running" ? '<span class="st-tick st-dim" data-t0="' + x.t0 + '"></span>' : '<span class="st-dim">' + esc(x.status === "lost" ? (q.lostWhy === "gone" ? "已结束" : "没有结果") : dn.sum) + "</span>";
      var det = "";
      if (op) {
        var outL = dn ? (dn.lines || []).filter(function (l, i, all) { return i < all.length - 1 || String(l).trim(); }) : [];
        det = '<div class="st-fgdet"><pre>' + esc("$ " + String((q.input && q.input.command) || "").slice(0, 4000)) + "</pre>" + '<div class="st-dim st-tyid">' + esc(q.recId) + "</div>" +
          (outL.length ? '<pre class="st-tyout">' + esc(outL.slice(-60).join("\n")) + "</pre>" : "") + "</div>";
      }
      return '<div class="st-prw st-frow' + (x.status === "running" ? " run" : " fin") + (op ? " wrap" : "") + '" data-st="todo-wrap-' + esc(aid + ":" + k) + '">' + ico + ' <span class="st-cut">' + esc(title) + '</span><span class="st-fill"></span>' + tail + "</div>" + det;
    };
    var live = bg.filter(function (x) { return x.status === "running"; }), fin = bg.filter(function (x) { return x.status !== "running"; }), fOpen = !!FDONE[aid + ":bg"];
    var bgHtml = live.map(bgRow).join("") + (fin.length ? '<div class="st-todoi st-tdone" data-st="fam-done-bg"><i class="st-dchev' + (fOpen ? " open" : "") + '"></i>' + esc(fin.length + " 个已结束") + "</div>" + (fOpen ? fin.slice().reverse().map(bgRow).join("") : "") : "");
    return '<div class="st-fam st-tyfam" data-aid="' + esc(aid) + '">' + sec("tystate", "状态", "", stRows) +
      (il.length && acfg().taskList !== false ? sec("tyint", "意图", '<span class="st-fill"></span><span class="st-dim st-fhtime">' + esc((nTodo ? nTodo + " 待办" : "") + (nTodo && nDone ? " · " : "") + (nDone ? nDone + " 完成" : "")) + "</span>", intHtml) : "") +
      (bg.length && acfg().bgList !== false ? sec("tybg", "后台命令 · " + live.length + " 运行中 · " + fin.length + " 已结束", "", bgHtml) : "") + "</div>";
  }
  function familyHtml(P, only) {
    if (P && P.program && /^ty:/.test(String(P.program.agentId || ""))) return only && only.indexOf("todo") < 0 && only.indexOf("bg") < 0 ? "" : tyFamilyHtml(P);
    var d = famData(P);
    if (d && only) { if (only.indexOf("todo") < 0) { d.schedules = []; d.todo = []; d.fg = []; d.fgOn = false; } if (only.indexOf("bg") < 0) d.sh = []; if (only.indexOf("sub") < 0) d.sa = []; }
    // 「详情」那一块（辅助侧栏 ··· 里勾上才有；只在 Claude Code 的会话里）：几项要紧的（创建、工作时长、Token、子 Agent）+「全部详情…」（ccinfo.js）
    var infoOn = !!(d && (!only || only.indexOf("todo") >= 0) && acfg().infoList === true && /^cc:/.test(d.aid) && !/^cc:sub-/.test(d.aid) && window.TSU_CCINFO);
    if (!d || !(d.goal || d.main || d.fgOn || d.todo.length || d.schedules.length || d.sh.length || d.sa.length || infoOn)) return "";
    var aid = d.aid;
    // /goal 在跑：最上面一行「◎ Goal · 条件 · active 1d」（同 Claude Code 输入框上面那句 ◎ /goal active (1d)）；放不下的点一下换行
    var gl = d.goal, gAge = goalElapsed(gl) || 0, gk = aid + ":goal";
    var goalHtml = gl ? '<div class="st-fgoal' + (TWRAP[gk] ? " wrap" : "") + '" data-st="todo-wrap-' + esc(gk) + '"><i class="st-tg st-fgi">◎</i><span class="st-cut" title="' + esc(gl.text) + '"><b>Goal</b> ' + esc(trT(gl.text, aid)) + '</span><span class="st-fill"></span><span class="st-dim">' + (gl.checking ? "checking…" : "active" + (gAge >= 864e5 ? " " + Math.floor(gAge / 864e5) + "d" : gAge >= 36e5 ? " " + Math.floor(gAge / 36e5) + "h" : gAge >= 6e4 ? " " + Math.floor(gAge / 6e4) + "m" : "")) + "</span></div>" : "";
    var sec = function (k, title, extra, body) {
      // 收着的直接画成收着的（class 在字符串里）：重画时不会先展开再收一遍（那样看着是上下跳）；只有点标题行才有往上收 / 往下展开的动画
      return '<div class="st-fsec" data-aid="' + esc(aid) + '" data-sec="' + k + '"><div class="st-fh" data-st="fam-fold" title="收起 / 展开"><i class="st-fchev"></i><span class="st-ft">' + esc(title) + "</span>" + (extra || "") +
        '</div><div class="st-fb"><div class="st-fbi">' + body + "</div></div></div>";
    };
    // 点开看详情的：那一行也换行显示全文。子 Agent：Claude Code 的会话里点一下进去看它自己的记录（只读的标签页）；Paimon 的就地看详情
    var saAid = d.main ? "cc:" + d.main.sid : aid; // 子 agent 的标签页里：列的是主 agent 的子 agent（点了开那一个）
    // 子 agent 再开的子 agent：挂在它下面一层（再往下也一样，最多四层）；点一行同样进去看它自己的记录
    var nestRows = function (x, ownerAid, depth) {
      if (x.kind === "shell" || !/^cc:/.test(ownerAid) || depth > 4 || !window.TSU_CLAUDE || !TSU_CLAUDE.subTasks) return "";
      var kids = TSU_CLAUDE.subTasks(x, tdRt(ownerAid));
      if (!kids.length) return "";
      var kAid = "cc:sub-" + x.id;
      return '<div class="st-sanest" style="--nd:' + depth + '">' + kids.slice().sort(taskOrder).map(function (k) { var op = !!TDET[kAid + ":" + tkey(k)], me = d.main && k.id === d.main.me; return subRow(k, kAid, "st-frow" + (op ? " wrap" : "") + (me ? " st-me" : ""), "sub-open") + nestRows(k, kAid, depth + 1); }).join("") + "</div>";
    };
    var row1 = function (x) { var ra = x.kind === "shell" ? aid : saAid, op = !!TDET[ra + ":" + tkey(x)], me = d.main && x.id === d.main.me; return (x.kind === "shell" ? taskRow(x, aid, "st-frow" + (op ? " wrap" : ""), "task-det") : subRow(x, ra, "st-frow" + (op ? " wrap" : "") + (me ? " st-me" : ""), /^(cc|cx|agy):/.test(ra) ? "sub-open" : "task-det")) + (op ? taskDet(x, ra) : "") + nestRows(x, ra, 1); };
    // 在跑的一行行列着；跑完的（完成、失败、停了）收成一行「n 个已结束」，点开看（同任务清单的「n 项已完成」）；统计数字全部收进展开后的顶部小胶囊条里
    var liveBadge = function (n) {
      return n > 0 ? '<span class="st-flive" title="' + esc(enUI() ? n + " running" : n + " 运行中") + '"><i class="st-flivedot"></i>' + n + "</span>" : "";
    };
    var procStats = function (items) {
      if (!items || !items.length) return "";
      var running = items.filter(function (x) { return x.status === "running"; }).length;
      var unknown = items.filter(function (x) { return x.status === "unknown"; }).length;
      var finished = items.length - running - unknown;
      var chips = [];
      if (running) chips.push('<span class="st-fstat run">' + esc(enUI() ? running + " running" : running + " 运行中") + "</span>");
      if (unknown) chips.push('<span class="st-fstat warn">' + esc(enUI() ? unknown + " unknown" : unknown + " 状态未知") + "</span>");
      if (finished) chips.push('<span class="st-fstat">' + esc(enUI() ? finished + " finished" : finished + " 已结束") + "</span>");
      return chips.length ? '<div class="st-fstats">' + chips.join("") + "</div>" : "";
    };
    var rows = function (l, k, rf) {
      rf = rf || row1;
      var live = l.filter(x => x.status === "running" || x.status === "unknown"), fin = l.filter(x => x.status !== "running" && x.status !== "unknown"), open = !!FDONE[aid + ":" + k];
      return procStats(l) + live.map(rf).join("") + (fin.length ? '<div class="st-todoi st-tdone" data-st="fam-done-' + k + '"><i class="st-dchev' + (open ? " open" : "") + '"></i>' + esc(fin.length + " 个已结束") + "</div>" + (open ? fin.map(rf).join("") : "") : "");
    };
    var runningOf = function (items) { return (items || []).filter(function (x) { return x.status === "running"; }).length; };
    var cur = d.todo.filter(function (x) { return x.status === "in_progress"; })[0];
    // 正在运行（前台）：一条一行，同后台任务那一行（在跑的 ● 闪、写用时；跑完的打勾、划掉、写用了多久）；不是命令的写工具名（Fetch、Update……）
    //   点一下换行看全，下面是完整的命令 / 路径（再点收回）
    var FGN = { Read: "Read", Edit: "Update", MultiEdit: "Update", Write: "Write", Grep: "Search", Glob: "Search", WebFetch: "Fetch", WebSearch: "Web Search", NotebookEdit: "Update", LS: "List" };
    var fgRtm = null; try { fgRtm = TSU_AGENTS.runtime(aid); } catch (e) { fgRtm = null; }
    var fgItems = d.fg.map(function (p) { return { p: p, status: fgRun(p, fgRtm) ? "running" : p.status === "error" ? "error" : "done", t0: p.t0 || 0 }; }).sort(taskOrder);
    if (fgRtm?.agent?.connector === "agy" && fgRtm.runningCommands?.length && !fgItems.some(x => x.status === "running")) {
      var liveFg = fgRtm.runningCommands.filter(c => c && (c.cmd || c.summary)).map(c => {
        var cmd = String(c.cmd || "").trim(), summary = String(c.summary || "").trim();
        var t0 = Number(c.t0) || fgRtm.activitySince || 0;
        return { p: { kind: "tool", id: "rc:" + c.id, name: "Bash", status: "running", commandSummary: summary, input: { command: cmd, description: summary && summary !== cmd ? summary : "" }, t0: t0 }, status: "running", t0: t0 };
      });
      if (liveFg.length) fgItems = liveFg.concat(fgItems);
    }
    // The terminal can announce a command before its transcript row arrives.
    var waitingForCommandRow = fgRtm?.agent?.connector === "agy" && fgRtm.terminalWorking &&
      /Running command\b/i.test(fgRtm.liveStatus || "") && !fgItems.some(x => x.status === "running");
    var fgRow = function (x) {
      var p = x.p, a = p.input || {}, run = x.status === "running", grp = FG_GRP(p), nm = grp ? "" : FGN[p.name] || String(p.name).replace(/^mcp__([^_]+(?:_[^_]+)*)__/, "$1 · "), wk = aid + ":fg:" + fgKey(p);
      var raw = fgTitle(p, fgRtm), what = trT(raw, aid), op = !!TWRAP[wk], took = run ? "" : p.t0 && p.t1 && p.t1 >= p.t0 ? dur(p.t1 - p.t0) : "";
      var full = String(p.waitTarget?.command || a.command || a.file_path || a.notebook_path || a.path || a.pattern || a.url || a.query || "").trim();
      var ico = run ? '<i class="st-tg st-fgdot">●</i>' : taskIco(x), tl = (nm ? nm + " " : "") + what;
      return '<div class="st-prw st-frow st-fgrow' + (run ? " run" : " fin") + (op ? " wrap" : "") + '" data-st="todo-wrap-' + esc(wk) + '">' + ico + " " + (run ? '<span class="st-cut"' + trTitle(tl, raw) + ">" + esc(tl) + "</span>" : '<s class="st-cut"' + trTitle(tl, raw) + ">" + esc(tl) + "</s>") + '<span class="st-fill"></span>' +
        (run ? '<span class="st-tick st-dim" data-t0="' + (p.t0 || 0) + '"></span>' : '<span class="st-dim">' + esc(took) + "</span>") + "</div>" +
        (op && full && full !== raw ? '<div class="st-fgdet"><pre>' + esc((p.name === "Bash" ? "$ " : "") + full.slice(0, 4000)) + "</pre></div>" : "");
    };
    // 这一块一共多久（左边那一组的标题不再写）：从第一条开始算；还在这一问里跑着的每秒走，跑完的写总共用了多久
    // 主 agent 那一行（同 Claude Code 的 ● main）：名字、在不在跑（在跑的写它在干什么）、点一下回到它的标签页
    var mainHtml = "";
    if (d.main) {
      var mr = d.main.rt, mbusy = !!(mr && mr.stream), mname = (mr && mr.agent && mr.agent.name) || (mr && mr.info && mr.info.title) || d.main.sid.slice(0, 8), mact = "";
      if (mbusy && mr.stream.turn && mr.stream.turn.parts) { var lastP = mr.stream.turn.parts.filter(function (p) { return p.kind === "tool" && p.status === "running"; }).pop(); if (lastP) mact = String((lastP.input && (lastP.input.description || lastP.input.command || lastP.input.file_path)) || lastP.name).replace(/\s+/g, " ").trim(); }
      var nestedPar = /^sub-/.test(d.main.sid); // 再往下一层的子 agent：上面那一行是开它的那个子 agent，不是主 agent（名字不带标签页上的「↳」）
      if (nestedPar) mname = String(mname).replace(/^↳\s*/, "");
      mainHtml = sec("main", nestedPar ? "上一级 Agent" : "主 Agent", "", '<div class="st-prw st-frow st-mainrow" data-st="open-main-' + esc(d.main.sid) + '" title="' + esc(mname) + '"><i class="st-tg st-maindot">●</i> <b class="st-fgn">' + (nestedPar ? "parent" : "main") + '</b> <span class="st-cut">' + esc(mname) + '</span><span class="st-fill"></span><span class="st-dim">' + esc(mbusy ? (mact ? trT(mact, aid) : "运行中") : "空闲") + "</span></div>");
    }
    var workflows = new Map(), ordinaryAgents = [];
    for (var task of d.sa) {
      if (!/^task-\d+$/.test(task.workflow)) { ordinaryAgents.push(task); continue; }
      if (!workflows.has(task.workflow)) workflows.set(task.workflow, []);
      workflows.get(task.workflow).push(task);
    }
    var workflowRows = Array.from(workflows, ([key, tasks]) => ({
      key, tasks, status: tasks.some(t => t.status === "running") ? "running" : "done"
    }));
    if (famTui() && P && P.toHtml) return familyTuiHtml(P, d, fgItems);
    // 右上角「TUI / 图形」的切换先关掉（TUI 的样子不能折叠，没做好）：<div class="st-fmode"><button … data-st="fam-tui">TUI</button></div>
    var todoDoing = d.todo.filter(function (x) { return x.status === "in_progress"; }).length;
    var bgProcs = d.sh.filter(function (x) { return !x.daemon; });
    var daemonProcs = d.sh.filter(function (x) { return !!x.daemon; });
    return '<div class="st-fam" data-aid="' + esc(aid) + '">' + goalHtml + mainHtml +
      (d.todo.length ? sec("todo", todoHead(d.todo), (cur ? (function (s0) { var t = trT(s0, aid); return '<span class="st-fcur"' + trTitle(t, s0) + ">" + esc(t) + "</span>"; })(cur.activeForm || cur.subject) : "") + liveBadge(todoDoing), todoStatsHtml(d.todo) + todoRowsHtml(d.todo, aid)) : "") +
      (d.fgOn ? sec("fg", "前台进程", liveBadge(waitingForCommandRow ? 1 : runningOf(fgItems)), waitingForCommandRow ? '<div class="st-prw st-frow"><i class="st-tg st-fgdot">●</i> Running command…</div>' + rows(fgItems, "fg", fgRow) : fgItems.length ? rows(fgItems, "fg", fgRow) : '<div class="st-dim st-fgnone">还没有运行过命令</div>') : "") +
      (bgProcs.length ? sec("bg", "后台进程", liveBadge(runningOf(bgProcs)), rows(bgProcs, "bg")) : "") +
      (daemonProcs.length ? sec("daemon", "常驻进程", liveBadge(runningOf(daemonProcs)), rows(daemonProcs, "daemon")) : "") +
      (d.schedules.length ? sec("cron", "定时计划", liveBadge(runningOf(d.schedules)), rows(d.schedules, "cron", function (x) {
        var start = Date.parse(x.createdAt), end = Date.parse(x.endedAt);
        var due = x.once && Number(x.duration) > 0 ? start + Number(x.duration) * 1000 : NaN;
        var stamp = Number.isFinite(end) ? end : Number.isFinite(due) ? due : start;
        var time = Number.isFinite(stamp) ? new Date(stamp).toLocaleTimeString("en-GB", {hour:"2-digit", minute:"2-digit"}) : x.clock || "";
        var label = Number.isFinite(end) ? "结束时间" : Number.isFinite(due) ? "预计触发时间" : "创建时间";
        var timing = x.cron && !Number.isFinite(end) ? x.cron : time;
        return '<div class="st-prw st-frow">' + taskIco(x) + ' <span class="st-cut" title="' + esc(x.desc) + '">' + esc(x.desc) + '</span><span class="st-fill"></span><span class="st-dim" title="' + esc(x.cron && timing === x.cron ? x.cron : label + " " + time) + '">' + esc(timing) + '</span></div>';
      })) : "") +
      (workflowRows.length ? sec("workflows", "工作流", liveBadge(runningOf(workflowRows)), workflowRows.map(({key, tasks}) =>
        sec("workflow-" + key, key, liveBadge(runningOf(tasks)), rows(tasks, key))).join("")) : "") +
      (ordinaryAgents.length ? sec("sub", "子 Agent", liveBadge(runningOf(ordinaryAgents)), rows(ordinaryAgents, "sub")) : "") +
      (infoOn ? sec("info", "详情", "", TSU_CCINFO.summaryHtml(aid.slice(3), familyChanged)) : "") + "</div>";
  }
  // 右侧栏这一块的 TUI 样子（右上角「TUI / 图形」换，只记在这台设备上，不进设置）：同 Claude Code 终端里的写法——
  //   ◎ Goal、Running 下面一条条 ⏺ 工具(参数)、Todos 的 ☐ / ☒、Background commands、Agents，用时写在后面
  //   先关掉（不能折叠、长清单一长串）：以前选过 TUI 的也回到图形的样子。要恢复：换回 localStorage.getItem("tsu-fam-tui") === "1"，上面加回按钮
  var famTui = function () { return false; };
  function familyTuiHtml(P, d, fgItems) {
    var E = "\x1b[", R = E + "0m", B = E + "1m", D = E + "2m", S = E + "9m", OR = E + "38;2;215;119;87m", GR = E + "38;2;78;186;101m", RD = E + "38;2;255;107;128m", LV = E + "38;2;177;185;249m", aid = d.aid, L = [];
    var dot = function (st) { return (st === "running" ? OR : /error|fail|kill|stop/.test(String(st)) ? RD : GR) + "⏺" + R; };
    var took = function (x) { var t0 = x.t0 || 0, t1 = x.end || x.t1 || (x.ms ? t0 + x.ms : 0); return x.status === "running" ? (t0 ? dur(Date.now() - t0) : "") : t0 && t1 ? dur(t1 - t0) : ""; };
    var gap = function () { if (L.length) L.push(""); };
    if (d.goal) L.push(LV + "◎ " + R + D + "Goal: " + R + trT(d.goal.text, aid) + (goalElapsed(d.goal) != null ? D + " · active " + dur(goalElapsed(d.goal)) + R : ""));
    if (d.fgOn && fgItems.length) { gap(); L.push(B + "Running" + R); fgItems.forEach(function (x) { var p = x.p, a = p.input || {}, arg = String(a.description || a.command || a.file_path || a.pattern || a.url || a.query || "").replace(/\s+/g, " "), t = took(x); L.push("  " + dot(x.status) + " " + p.name + (arg ? "(" + arg.slice(0, 80) + ")" : "") + (t ? D + " · " + t + R : "")); }); }
    if (d.todo.length) { gap(); L.push(B + "Todos" + R); d.todo.forEach(function (t) { var c = trT(String(t.content || t.subject || ""), aid); L.push("  " + (t.status === "completed" ? D + "☒ " + S + c : t.status === "in_progress" ? B + "☐ " + c : "☐ " + c) + R); }); }
    if (d.schedules.length) { gap(); L.push(B + "定时任务" + R); d.schedules.forEach(function (x) { L.push("  " + dot(x.status) + " " + x.desc + " · " + x.status); }); }
    if (d.sh.length) { gap(); L.push(B + "Background commands" + R); d.sh.forEach(function (x) { var t = took(x); L.push("  " + dot(x.status) + " " + String(x.desc || x.cmd || "").replace(/\s+/g, " ").slice(0, 90) + D + " · " + (x.status === "running" ? "running" : x.status) + (t ? " " + t : "") + R); }); }
    if (d.sa.length) { gap(); L.push(B + "Agents" + R); d.sa.forEach(function (x) { var t = took(x); L.push("  " + dot(x.status) + " " + String(x.desc || x.name || "").replace(/\s+/g, " ").slice(0, 80) + D + (x.tools ? " · " + x.tools + " tool uses" : "") + " · " + (x.status === "running" ? "running" : x.status) + (t ? " " + t : "") + R); }); }
    return '<div class="st-fam st-famtui" data-aid="' + esc(aid) + '"><div class="st-fmode"><button type="button" class="st-fmodeb" data-st="fam-tui" title="' + esc("换回图形的样子") + '">' + esc("图形") + '</button></div><pre class="term terminal-style-ui st-ftui">' + P.toHtml(L, 400) + "</pre></div>";
  }
  // 要显示任务清单时，那块地方得看得见：VS Code 风格打开辅助侧栏（Agent 那一层），Claude App 打开右边的「后台任务」卡片
  function revealFamily(aid, section, pane) {
    var tw = pane?.win || T()?.front?.(), h = familyHost();
    if (!tw) return;
    if (section && famFolded(aid, section)) toggleFamFold(aid, section);
    if (h === "side") { var ch = false; if (sideAuto(tw)) { tw.sideForce = tw.ws.active; ch = true; } if (!L.side) { L.side = true; ch = true; } if (L.sideLevel === "global") { L.sideLevel = "meta"; ch = true; } if (ch) { saveL(); render(tw); } }
    else if (h === "drawer" && pane) window.TSU_TDRAWER?.paint(pane);
    else if (h === "card") { var tg = tw.el.querySelector('.ca-tog[data-c="tasks"]:not(.on)'); if (tg) tg.click(); }
  }
  // 有变化（开关、⌃T、收起、做完的展开）：辅助侧栏、卡片、标签页底下都重画
  function familyChanged() {
    allWins().forEach(function (w) { familyPaint(w); });
    if (window.TSU_TDRAWER) TSU_TDRAWER.sync();
  }
  // 只重画「任务」这一块（辅助侧栏、Claude App 的卡片）：内容没变就不动 DOM
  function familyPaint(tw) {
    if (!tw || !tw.st) return;
    var h = familyHost();
    if (h === "side") { if (L.side && L.sideLevel !== "global" && tw.open) sideBody(tw, parts(tw)); footSubs(tw); }
    else if (h === "card") renderPanel(tw);
  }
  // 子 Agent 在面板的 Agent 那一层（agent 的底部：在跑的那一行下面、输入框上面）时，辅助侧栏只放任务清单、后台任务
  // 子 Agent 在 agent 标签页自己的底部（输入框、状态信息下面，同 Claude Code 的样子；live.js subRows、gui.js subs）：辅助侧栏、Claude App 的卡片里就不再列
  // 现在：子 Agent 回到辅助侧栏（任务清单 → 后台任务 → 子 Agent 一家子）、Claude App 的卡片里；agent 的底部只有在跑的那一行、输入框、状态行
  var subsInFoot = function () { return false; };
  // 面板的 Agent 那一层里的「子 Agent」：在跑的、跑完的，一行一个（点一下就地看详情；标题行收起 / 展开）。插在输入框上面——
  // 终端界面：面板里那份 agent 界面的输入栏上面；图形界面：搬进来的那一列里、输入框上面
  function footSubs(tw) {
    var S = tw && tw.st, sp = tw && tw.sidePane, gv = S && S.docked, on = subsInFoot(tw);
    var holder = gv && gv.dockCol ? gv.dockCol() : sp && sp.el.isConnected && !sp.el.hidden ? sp.el : null;
    if (sp && sp.el !== holder) { var ob = sp.el.querySelector(":scope > .st-fsubs"); if (ob && !ob.hidden) { ob.hidden = true; ob.dataset.h = ""; } }
    if (!holder) return;
    var box = holder.querySelector(":scope > .st-fsubs");
    if (!box) {
      if (!on) return;
      box = document.createElement("div");
      box.className = "st-fsubs";
      holder.insertBefore(box, holder.querySelector(gv ? ":scope > .gv-comp" : ":scope > .foot"));
    }
    var h = on ? familyHtml(agentPaneFor(tw), ["sub"]) : "";
    if (box.dataset.h === h && box.hidden === !h || famPress) return;
    box.dataset.h = h;
    box.innerHTML = h;
    box.hidden = !h;
    applyFold(box);
    if (!gv && sp && sp.fit) { sp.fit(); if (sp.stick) sp.stick(); }
  }
  // 当前那个 agent 的事件（任务清单、后台任务变了）：马上重画；另外每秒一遍（用了多久在走）
  var famSubs = new Map();
  setInterval(function () {
    if (document.hidden) return;
    allWins().forEach(function (w) {
      var P = agentPaneFor(w), aid = P && P.program && P.program.agentId, s = famSubs.get(w); // 跟着的那个 agent（编辑区当前的不是 agent 时，是最近用的那个）
      if (!s || s.aid !== aid || s.pane !== P) {
        if (s && s.off) s.off();
        var rt = null;
        if (aid && window.TSU_AGENTS) try { rt = TSU_AGENTS.runtime(aid); } catch (e) { rt = null; }
        // 对话里每来一点（turn，干活时一秒好几次）不必每次都重拼整份任务：最多 0.4 秒一次；任务、状态变了马上画
        var raf = 0, turnT = 0, turnAt = 0, off = rt && rt.on ? rt.on(function (type) {
          if (type === "tasks" || type === "status" || type === "state") { cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { familyPaint(w); }); }
          else if (type === "turn" && !turnT) turnT = setTimeout(function () { turnT = 0; turnAt = performance.now(); familyPaint(w); }, Math.max(0, 400 - (performance.now() - turnAt)));
        }) : null;
        // A disposed window disappears from allWins() before the next tick.
        // Tie its task subscription and queued paints to the pane itself.
        function detach() {
          P?.closeSignal?.removeEventListener("abort", detach);
          cancelAnimationFrame(raf);
          clearTimeout(turnT);
          if (typeof off === "function") off();
          famSubs.delete(w);
        }
        famSubs.set(w, { aid: aid, pane: P, off: detach, rt: rt });
        P?.closeSignal?.addEventListener("abort", detach, {once:true});
      }
      // 每秒一遍只为用时在走：没东西在跑就不重画（以前每秒把整份任务清单、几百条后台任务拼一遍）
      var rt1 = (famSubs.get(w) || {}).rt;
      if (aid && rt1 && (rt1.stream || (rt1.tasks || []).some(function (x) { return x.status === "running"; }))) familyPaint(w);
      // 面板的 Agent 那一层跟着的 agent 换了（关了标签页、换了编辑器组）而没有重画：跟上
      if (footOn() && w.st) { var fsp = w.sidePane, fid = P && sideAgent(P); if (fid ? !fsp || !fsp.program || fsp.program.agentId !== fid || !fsp.el.isConnected || fsp.el.hidden : fsp && !fsp.el.hidden) renderPanel(w); }
    });
  }, 1000);
  if (window.TSU_AGENTS && TSU_AGENTS.on) TSU_AGENTS.on(function (t) { if (t === "cfg") { familyChanged(); allWins().forEach(function (w) { statusSoon(w); }); } }); // 设置里的开关（任务清单、后台任务、子 Agent）
  // 对话 ··· 里我这边加的几项：显示 ›（任务清单 ⌃T、后台任务、子 Agent、状态信息）；在跑的时候还有「停止」（不放在显眼的地方：发送键一直是发送）
  function agentMenuItems(MI0, aid) {
    MI0 = MI0 || MI;
    var A = window.TSU_AGENTS;
    if (!A || !A.setCfg) return [];
    var rt = null; if (aid) try { rt = A.runtime(aid); } catch (e) { rt = null; }
    var info = acfg().footInfo !== false;
    var out = [{ sep: true }, { label: "显示", icon: MI0.sliders || MI0.layout, items: function () { return famToggles(aid, MI0).concat([{ sep: true }, { label: "状态信息", icon: MI0.info || MI0.status, checked: info, run: function () { A.setCfg("footInfo", !info); } }]); } }];
    if (rt && rt.stream && rt.interrupt) out.push({ sep: true }, { label: "停止", icon: MI0.stop, keys: "Esc", run: function () { rt.interrupt(); } });
    return out;
  }
  // 「显示」里「任务」一家子的那三项（辅助侧栏的 ···、对话 ··· 一样）：任务清单勾的是这个 agent 现在看不看得到（⌃T 只管这一个 agent；这里改的是全部）
  function famToggles(aid, MI0) {
    var A = window.TSU_AGENTS;
    MI0 = MI0 || MI;
    if (!A || !A.setCfg) return [];
    var chk = function (k, label, icon) { var on = acfg()[k] !== false; return { label: label, icon: icon, checked: on, run: function () { A.setCfg(k, !on); familyChanged(); } }; };
    if (/^ty:/.test(String(aid || ""))) return [chk("taskList", "意图", MI0.checklist || MI0.status), chk("bgList", "后台命令", MI0.term || MI0.status)]; // Teyvat：右侧栏是它的意图、转到后台的命令（没有任务清单、子 Agent）
    var on = todoShown(aid);
    // 任务翻译（translate.js）：就在任务这一家子的菜单里开——选一种语言，任务清单、后台任务、子 Agent、运行状态那一句都翻过去（翻过的缓存着，不重复花钱）
    var TRL = [["off", "关"], ["display", "跟随显示语言"], ["zh", "简体中文"], ["en", "English"], ["ja", "日本語"], ["ko", "한국어"], ["fr", "Français"], ["de", "Deutsch"], ["es", "Español"]];
    var trNow = acfg().translateTasks || "off";
    var trItem = { label: "任务翻译", icon: MI0.web, value: (TRL.filter(function (x) { return x[0] === trNow; })[0] || TRL[0])[1], items: function () { return TRL.map(function (x) { return { label: x[1], radio: true, checked: (acfg().translateTasks || "off") === x[0], run: function () { A.setCfg("translateTasks", x[0]); familyChanged(); } }; }); } };
    var agent = aid && A.runtime(aid)?.agent;
    var goalItem = agent && (agent.goal || agent.connector === "codex") ? { label: "Goal", sym:"target", svg:MI.target, icon: MI.target, checked: sideGoalEnabled(agent), run: function () {
      A.setCfg("connectorFooter", Object.assign({}, acfg().connectorFooter, { [(agent.connector || "paimon") + ".sideGoal"]: sideGoalEnabled(agent) ? "off" : "on" }));
      familyChanged();
    } } : null;
    return [goalItem, { label: "步骤", icon: MI0.checklist || MI0.status, keys: "⌃T", checked: on, run: function () { TODO_T = {}; A.setCfg("taskList", !on); if (!on) revealFamily(); familyChanged(); } }, chk("bgList", "后台进程", MI0.term), chk("subList", "子 Agent", MI0.fork || MI0.agent),
      /^cc:/.test(aid || "") && !/^cc:sub-/.test(aid || "") && window.TSU_CCINFO ? { label: "详情", icon: MI0.info, checked: acfg().infoList === true, run: function () { A.setCfg("infoList", acfg().infoList !== true); familyChanged(); } } : null, // 默认不开
      { sep: true }, trItem].filter(Boolean);
  }
  function previewSlot(site, id, slot) { var k = site + ":" + id; if (slot) SLOTP[k] = slot; else delete SLOTP[k]; placed(site, id); }

  // ======== 元素：记在面板上（P.els = { id: 元素 }）========
  var same = function (a, b) { try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; } };
  // 只在真的变了、而且显示在窗口的部件上时才重画：以前对话每更新一次（转圈的字、「几秒」、对话的设置那一组每次都是新的数组）都整窗重画一遍——
  //   开着大会话时一次三百多毫秒、一秒一两次，整台电脑都跟着卡（2026-10-13 用户报的）。藏起来的、行内的（页面自己画）不用重画；只在状态栏的只重画状态栏那一行
  function set(P, el) {
    if (!P || !el || !el.id || !el.type) return;
    P.els = P.els || {};
    var old = P.els[el.id];
    var unchanged = old && old.type === el.type && old.title === el.title && old.site === el.site && !!old.left === !!el.left && same(old.data, el.data) && (old.fields === el.fields || same(old.fields, el.fields));
    P.els[el.id] = el; // 回调（change、click）用新的
    if (unchanged || !P.win) return;
    var slot = slotOf(el.site || "paimon", el.id);
    if (el.id !== "tasks" && (slot === "hidden" || slot === "inline")) return;
    if (el.id !== "tasks" && slot === "status" && old) return statusSoon(P.win);
    renderSoon(P.win);
  }
  function remove(P, id) { if (P && P.els && P.els[id]) { delete P.els[id]; if (P.win) renderSoon(P.win); } }
  function clear(P, site) {
    if (!P || !P.els) return;
    var n = 0;
    Object.keys(P.els).forEach(function (id) { if (!site || P.els[id].site === site) { delete P.els[id]; n++; } });
    if (n && P.win) renderSoon(P.win);
  }
  function list(P) { return P && P.els ? Object.keys(P.els).map(function (k) { return P.els[k]; }) : []; }
  function inlineOn(P, id) {
    if (id === "tasks") return false; // 任务清单不在对话里：在 agent 的右边（辅助侧栏 / Claude App 的卡片 / 标签页最下面），见上面「任务」一家子
    if (P && P.side && P.win && P.win.ws.active) P = P.win.ws.active; // 右侧栏里的那份：按编辑区那份交出来的元素算（Claude Code 的状态默认在状态栏）
    var pr = P && P.program, el = P && P.els && P.els[id];
    return slotOf(el ? el.site : pr && pr.claude ? "claude" : "paimon", id) === "inline";
  }
  var TITLES = { tasks: "任务", status: "状态", context: "上下文", view: "视图" };
  var titleOf = function (el) { return el.title && el.id !== "status" ? el.title : TITLES[el.id] || TITLES[el.type] || el.id; };

  // ---- 每种元素怎么画（终端的样子）：一行的（状态栏）、一块的（右侧栏、状态栏点开的）----
  function bar(f, n) { var k = Math.round(Math.max(0, Math.min(1, f)) * n); return '<span class="st-lav">' + "▰".repeat(k) + '</span><span class="st-dim">' + "▱".repeat(n - k) + "</span>"; }
  var TYPES = {
    tasks: {
      line: function (el) {
        var it = (el.data && el.data.items) || [], done = it.filter(function (x) { return x.status === "completed"; }).length, cur = it.filter(function (x) { return x.status === "in_progress"; })[0];
        if (!it.length) return "";
        if (cur) return "▶ " + esc(trT(cur.activeForm || cur.subject)) + ' <span class="st-dim">' + done + "/" + it.length + "</span>";
        return done === it.length ? '<span class="st-green">✔</span> <span class="st-dim">' + it.length + " 项已全部完成</span>" : '◻ <span class="st-dim">' + done + "/" + it.length + "</span>";
      },
      block: function (el) {
        var it = (el.data && el.data.items) || [];
        if (!it.length) return '<div class="st-dim">（无任务）</div>';
        var done = it.filter(function (x) { return x.status === "completed"; }), doing = it.filter(function (x) { return x.status === "in_progress"; }), open = it.filter(function (x) { return x.status === "pending"; });
        return '<div class="st-dim">' + it.length + " tasks (" + done.length + " done, " + doing.length + " in progress, " + open.length + " open)</div>" + todoRowsHtml(it); // 在做的在前，做完的收成「n 项已完成」
      },
    },
    status: {
      line: function (el) {
        var d = el.data || {}, bits = [];
        if (!d.label && !d.busy) return "";
        if (d.busy && d.t0) bits.push(dur(Date.now() - d.t0));
        if (d.detail) bits.push(d.detail);
        return (d.busy ? '<span class="st-orange">' + spin() + " " + esc(d.label || "Working") + "…</span>" : '<span class="st-dim">' + esc(d.label || "空闲") + "</span>") + (bits.length ? ' <span class="st-dim">(' + esc(bits.join(" · ")) + ")</span>" : "");
      },
      block: function (el) { return '<div class="st-cut">' + (TYPES.status.line(el) || '<span class="st-dim">空闲</span>') + "</div>"; },
    },
    context: {
      line: function (el) { var d = el.data || {}, f = d.window ? (d.tokens || 0) / d.window : 0; return d.tokens ? '<span class="st-dim">上下文</span> ' + bar(f, 6) + ' <span class="st-dim">' + Math.round(f * 100) + "%</span>" : ""; },
      block: function (el) { var d = el.data || {}, f = d.window ? (d.tokens || 0) / d.window : 0; return "<div>" + bar(f, 16) + " " + Math.round(f * 100) + '%</div><div class="st-dim st-cut">' + kfmt(d.tokens) + " / " + kfmt(d.window) + " tokens" + (d.model ? " · " + esc(d.model) : "") + "</div>"; },
    },
    // 一段字（状态栏上的一格：权限级别、余额这些）；el.click 有的话点一下就执行它
    text: {
      line: function (el) { var d = el.data || {}; return d.text ? '<span class="' + esc(d.cls || "") + '">' + esc(d.text) + "</span>" : ""; },
      block: function (el) { return '<div class="st-cut">' + TYPES.text.line(el) + "</div>"; },
    },
    kv: {
      line: function (el) { var r = ((el.data && el.data.rows) || [])[0]; return r ? '<span class="st-dim">' + esc(el.title || r[0]) + "</span> " + esc(el.title ? r[0] + " " + r[1] : r[1]) : ""; },
      block: function (el) { return ((el.data && el.data.rows) || []).map(function (r) { return '<div class="st-cut"><span class="st-dim">' + esc(r[0]) + "</span>  " + esc(r[1]) + "</div>"; }).join(""); },
    },
    form: {
      line: function (el) { return '<span class="st-dim">' + esc(titleOf(el)) + "</span>"; },
      block: function (el) { return formRows(typeof el.fields === "function" ? el.fields() : (el.data && el.data.fields) || [], el.id); },
    },
  };
  // 表单（右侧栏的「视图」）：一行一项，选项排在右边，当前那个反色（同 TUI 的标签）；点一下就换
  function formRows(fields, elId) {
    return fields.map(function (f) {
      if (f.head) return '<div class="st-dim st-fhead0">' + esc(f.head) + "</div>";
      var opts = f.kind === "toggle" ? [[true, "开"], [false, "关"]] : f.options || [];
      return '<div class="st-frow"><span class="st-flab" title="' + esc(f.desc || f.label) + '">' + esc(f.label) + '</span><span class="st-fopts">' +
        opts.map(function (o) { var on = o[0] === f.value; return '<span class="st-opt' + (on ? " on" : "") + '" data-el="' + esc(elId) + '" data-key="' + esc(f.key) + '" data-v="' + esc(JSON.stringify(o[0])) + '">' + esc(o[1]) + "</span>"; }).join("") + "</span></div>";
    }).join("");
  }
  function formChange(P, el, key, raw) {
    var v; try { v = JSON.parse(raw); } catch (e) { v = raw; }
    if (el.change) el.change(key, v);
    else if (el.events && P.shell && P.shell.pty && P.shell.type) P.shell.type(osc({ op: "change", id: el.id, key: key, value: v })); // 程序要事件：写回它的 stdin
    if (P.win) renderSoon(P.win);
  }

  // ======== 窗口的部件：右侧栏、下面板、状态栏——都能拖动调整、能关 ========
  var WSUF = (function () { var N0 = window.nadosNative; if (N0 && N0.hybrid) return ":mac:" + N0.mac; var n = parseInt(new URLSearchParams(location.search).get("win") || "1", 10) || 1; return n > 1 ? ":" + n : ""; })(); // App 的第几个窗口：各记各的布局（连着另一台 Mac 的窗口按那台记，同 live.js）
  var L = store("st-layout" + WSUF, { side: false, panel: false, panelH: 240, status: true, fold: {} }); // 右侧栏默认关着（同 VS Code 的辅助侧栏）
  if (!(L.sideR > 0)) L.sideR = 0.5; // 右侧栏的宽度：占编辑区加右侧栏的几成（默认一半）
  // 右侧栏显示哪些内容（它右上角的 ··· 勾选）：输入框，以及对话里的哪几种（默认只有输入框：输入与管理）
  var realSide = function () { return L.sideView || { composer: true }; };
  var SVP = null; // 预览：··· 里指着的那一项临时换过来的样子（不存；移开、关菜单就回去）
  var sideView = function () { var v = realSide(); return SVP ? Object.assign({}, v, SVP) : v; };
  var sideMini = function (sv) { var m = sv.minimap; return m === true || m === "transparent" ? "show" : m || SET_DEF.minimap; }; // 右侧栏里对话的缩略图（默认同编辑区的默认）
  var anyKind = function (sv) { return Object.keys(sv).some(function (k) { return k !== "composer" && k !== "minimap" && sv[k]; }); };
  var saveL = function () { keep("st-layout" + WSUF, L); };
  // 全局的底部面板（终端、Agent 活动）：以前开着的收起来一次；之后只在你自己打开（⌘J、新建终端、在终端中继续）时出来
  if (!L.panelOff1) { L.panel = false; L.panelOff1 = 1; saveL(); }
  function parts(tw) {
    if (tw.st) return tw.st;
    var main = tw.el.querySelector(".tmain") || tw.panesEl.parentNode, body = tw.el.querySelector(".body"), lab = main.parentNode;
    var mid = document.createElement("div"), grip = document.createElement("i"), side = document.createElement("div"), panel = document.createElement("div"), status = document.createElement("div");
    mid.className = "st-mid";
    main.insertBefore(mid, tw.panesEl);
    // 编辑区和下面的面板是一列（面板属于上面的编辑区）；右侧栏在这一列旁边，从顶一直到底
    var ecol = document.createElement("div");
    ecol.className = "st-ecol";
    mid.appendChild(ecol);
    ecol.appendChild(tw.panesEl);
    grip.className = "st-grip";
    side.className = "st-aside terminal-style-ui";
    // 右侧栏：和左边的侧栏是同一种东西——标题行（对话 · ··· 显示哪些内容）、上面是分区（任务清单、上下文……）、下面是对话（输入框）
    // 标题行左边「Agent | 全局」两层：Agent——跟着编辑区当前的那个 agent（下面的分区、输入框）；全局——全局助手（globalagent.js：看各个 agent、调布局）
    // 标题行：跟着的那个 agent 的名字（sideBody 放进来）、「···」。没有 Agent / 全局 的切换（全局助手在面板的「助手」视图里）
    var metaTabIco = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="2.8" width="11" height="10.4" rx="1.6"/><path d="M5.2 6h5.6M5.2 8.2h3.6M5.2 10.4h4.6"/></svg>';
    if (!L.sideMetaDef) { L.sideMetaDef = true; L.sideLevel = "meta"; saveL(); }
    side.innerHTML = '<span class="st-shdr"><span class="st-act st-acttop st-sidelv"><button data-st="side-lv-meta" class="st-sidelv-tab" aria-label="Metadata" title="Metadata">' + metaTabIco + '<span>Metadata</span></button><button data-st="side-lv-agent" class="st-sidelv-tab" aria-label="History" title="History">' + MI.history + '<span>History</span></button></span><span class="st-fill"></span><button class="st-hbtn" data-st="side-views" title="更多操作"></button></span><div class="st-shdr st-sidehdr"></div><div class="st-smeta" hidden></div><div class="st-sbody"></div><div class="st-meta-view" hidden></div><div class="st-sactsplit" hidden></div><div class="st-sact tr-host" hidden></div><div class="st-scomp" hidden></div><div class="st-sglob" hidden></div>';
    side.querySelector('[data-st="side-lv-agent"]').hidden = localStorage.getItem("st-secondary-details-hidden") === "true";
    side.querySelector('[data-st="side-lv-meta"]').hidden = localStorage.getItem("st-secondary-meta-hidden") === "true";
    // 摆法（.tlab 是一张网格，见 studio.css）：主侧栏 | 编辑区 在上，面板在下面、从主侧栏底下一直到编辑区（同 VS Code 面板「左对齐」）；
    // 右侧栏在最右边，从顶一直到底
    lab.appendChild(grip);
    lab.appendChild(side);
    panel.className = "st-panel";
    // 面板（同 VS Code 的面板）：最上面单独一行是面板的总控「··· 显示哪些视图 | 放大 · 关闭」；下面几个视图并排：终端（右边一列终端）、Agent 活动（全局：按 agent 分组）；
    // 「后台任务」只给 Claude App 右边的卡片用（当前这个会话的）。每个 agent 自己的后台任务、子 Agent 在它那个标签页底下（tdrawer.js）
    // 面板是全局的（终端、Agent 活动这些视图并排）；agent 的底部（在跑的那一行、输入框、状态信息、子 Agent）在它自己的标签页里（同一块地方，见 live.js / gui.js 的底部）
    panel.innerHTML = '<i class="st-pgrip"></i><div class="st-ptop"><div class="st-ptabs" role="tablist"></div><button class="st-hbtn st-ptmore" data-st="pvtabs-more" title="更多视图" hidden></button><span class="st-fill"></span><span class="st-ptacts"></span><button class="st-hbtn" data-st="panel-views" title="视图"></button><i class="st-psep"></i><button class="st-hbtn" data-st="panel-max" title="放大"></button><button class="st-hbtn" data-st="panel-close" title="关闭面板 (⌘J)"></button></div>' +
      '<div class="st-pagent" hidden></div>' +
      '<div class="st-pviews"><div class="st-pv" data-v="term"><div class="st-pvh" data-st="pv-fold-term"></div><div class="st-pvb"><div class="st-pbody"></div><div class="st-tlist"></div></div></div>' +
      '<div class="st-pv" data-v="activity"><div class="st-pvh" data-st="pv-fold-activity"></div><div class="st-pvb st-plist st-actv"></div></div>' +
      '<div class="st-pv" data-v="system"><div class="st-pvh" data-st="pv-fold-system"></div><div class="st-pvb st-plist st-sysv"></div></div>' +
      '<div class="st-pv" data-v="assistant"><div class="st-pvh" data-st="pv-fold-assistant"></div><div class="st-pvb st-pglob"></div></div>' +
      '<div class="st-pv" data-v="tasks"><div class="st-pvh" data-st="pv-fold-tasks"></div><div class="st-pvb st-plist"></div></div></div>';
    lab.appendChild(panel);
    status.className = "st-status terminal-style-ui";
    body.appendChild(status);
    var S = tw.st = { mid: mid, lab: lab, side: side, grip: grip, panel: panel, status: status, terms: [], cur: 0 };
    lab.classList.add("st-grid");
    // 右侧栏的宽度：没拖过 = 340px（studio.css 的默认；以前默认占一半，太宽）；拖过 = 记下占几成（L.sideR，L.sideRUser 标着是自己拖的）
    var asideCol = function () { if (L.sideRUser && L.sideR > 0) lab.style.setProperty("--aside-col", "calc(" + L.sideR + " * (100% - 6px))"); else lab.style.removeProperty("--aside-col"); };
    asideCol();
    panelHeight(tw);
    // 右侧栏：拖左边缘调宽，双击恢复成默认的宽度
    var sideW = function (r) { if (r) { L.sideR = r; L.sideRUser = true; } else { L.sideRUser = false; } asideCol(); fitTerms(tw); };
    drag(grip, "x", function () { return side.offsetWidth; }, function (w0, d) { var W0 = lab.clientWidth || 1, sg = lab.classList.contains("st-sright") ? -1 : 1; sideW(Math.max(220, Math.min(Math.round(W0 * 0.75), w0 - sg * d)) / W0); }, function () { sideW(0); });
    // 下面板：拖上边缘调高，双击恢复。Agent 那一层自己记一个高度（L.panelHA；没拖过 = 贴着内容，双击回到贴着内容）
    drag(panel.querySelector(".st-pgrip"), "y", function () { return panel.offsetHeight; }, function (h0, d) {
      var h = Math.max(90, Math.min(Math.round(lab.clientHeight * 0.85), h0 - d));
      if (footOn()) { L.panelHA = h; panelHeight(tw); footFit(tw); } else { L.panelH = h; panel.style.height = L.panelH + "px"; }
      fitTerms(tw);
    }, function () { if (footOn()) { L.panelHA = 0; panelHeight(tw); footFit(tw); } else fitPanel(tw); fitTerms(tw); });
    // 双击面板的标题栏（同双击上边缘）：调到正合适的高度——Agent 活动是它的内容正好放下（会话表 + 整机），终端是窗口的四成；已经是这个高度就回到原来的
    panel.querySelector(".st-ptop").addEventListener("dblclick", function (e) { if (footOn() || e.target.closest("button, [data-st], input")) return; fitPanel(tw); fitTerms(tw); saveL(); });
    side.addEventListener("click", function (e) { click(tw, e); });
    status.addEventListener("click", function (e) { click(tw, e); });
    status.addEventListener("pointerover", previewStat);
    status.addEventListener("pointerout", leaveStat);
    status.addEventListener("pointercancel", cancelStatPreview);
    status.addEventListener("scroll", () => popEl?.placeStat?.());
    panel.addEventListener("contextmenu", function (e) { var r = e.target.closest(".st-trow"); if (!r) return; e.preventDefault(); e.stopPropagation(); termMenu(tw, +r.dataset.st.slice(5), { x: e.clientX, y: e.clientY }); });
    panel.querySelector(".st-ptop").addEventListener("contextmenu", function (e) { if (footOn()) return; var b = e.target.closest("[data-st]"); toolbarMenu(e, "panel", [{ id: "panel-max", label: "最大化面板大小", icon: ICO.max }], b && b.dataset.st === "panel-max" ? "panel-max" : null, function () { renderPanel(tw); }); }); // Agent 那一层：交给下面那个（只管这一层的）
    // 面板的 Agent 那一层上右键（标题行、在跑的那一行、子 Agent、输入框那一带）：显示哪几块、Agent / 全局、隐藏面板。输入框里、选着字时照常
    panel.addEventListener("contextmenu", function (e) {
      if (e.defaultPrevented || !footOn() || !e.target.closest(".st-pagent, .st-ptop")) return;
      if (e.target.closest("input, textarea, [contenteditable='true'], [contenteditable='']") || String(window.getSelection() || "").trim()) return;
      e.preventDefault();
      menu(function () { return footMenu(tw); }, { x: e.clientX, y: e.clientY });
    });
    panel.addEventListener("click", function (e) { click(tw, e); });
    var ctx = function (e) {
      var el = e.target.closest("[data-sec], .st-item"), P = tw.ws.active, id = el && (el.dataset.sec || el.dataset.el);
      if (!id || !P || !P.els || !P.els[id]) return;
      e.preventDefault();
      placeMenu(P.els[id], e.clientX, e.clientY);
    };
    // 辅助侧栏上右键：只管这一块的（显示哪几块、Agent / 全局、隐藏辅助侧栏）；全局助手自己有菜单的地方、输入框里、选着字时不管
    side.addEventListener("contextmenu", function (e) {
      if (e.defaultPrevented || e.target.closest("input, textarea, [contenteditable='true'], [contenteditable='']") || String(window.getSelection() || "").trim()) return;
      e.preventDefault(); e.stopPropagation();
      menu(function () { return e.target.closest(".st-sidelv,.st-aside > .st-shdr:first-child") ? secondaryActivityMenu(tw, side) : asideMenu(tw); }, { x: e.clientX, y: e.clientY });
    });
    status.addEventListener("contextmenu", function (e) { cancelStatPreview(); if (popEl?.statAnchor) closePop(); e.preventDefault(); menu(function () { return statusMenu(tw); }, { x: e.clientX, y: e.clientY }); });

    return S;
  }
  // 拖一条边：axis x / y；get() 起始尺寸；move(起始尺寸, 位移)；reset() 双击
  function drag(handle, axis, get, move, reset) {
    handle.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      var p0 = axis === "x" ? e.clientX : e.clientY, s0 = get();
      root.classList.add(axis === "x" ? "st-drag-x" : "st-drag-y");
      var mv = function (ev) { move(s0, (axis === "x" ? ev.clientX : ev.clientY) - p0); };
      var up = function () { handle.removeEventListener("pointermove", mv); handle.removeEventListener("pointerup", up); handle.removeEventListener("pointercancel", up); root.classList.remove("st-drag-x", "st-drag-y"); saveL(); };
      handle.addEventListener("pointermove", mv);
      handle.addEventListener("pointerup", up);
      handle.addEventListener("pointercancel", up);
    });
    handle.addEventListener("dblclick", function () { reset(); saveL(); });
  }
  function click(tw, e) {
    var P = tw.ws.active, t = e.target;
    var opt = t.closest(".st-opt");
    if (opt && P && P.els && P.els[opt.dataset.el]) return formChange(P, P.els[opt.dataset.el], opt.dataset.key, opt.dataset.v);
    var act = t.closest("[data-st]");
    if (act) return action(tw, act.dataset.st, act);
    var sec = t.closest(".st-shead");
    if (sec) { var id = sec.parentNode.dataset.sec; L.fold[id] = !L.fold[id]; saveL(); return render(tw); }
    var item = t.closest(".st-item");
    if (item && P && P.els && P.els[item.dataset.el]) { var el0 = P.els[item.dataset.el]; if (el0.click) { el0.click(); return renderSoon(tw); } return pop(tw, el0, item); }
  }
  function action(tw, what, el) {
    famPress = false; // 点完了（click 在 pointerup 之后）：这一下要的重画马上做——以前按着的标记要等 pointerup 的下一拍才清，这一下的重画被跳过，等下一秒的定时重画才展开（「n 个已结束」点了要等一两秒）
    if (what === "stat-chart") return openStatChart(el, true);
    if (what === "reload") return reloadAllForUpdate();
    if (what === "apply-update") return applyOfferedUpdate();
    if (what === "app-update") return appUpdateNow();
    if (what === "rdp-opts" && window.TSU_RDP && TSU_RDP.options) { var rp = tw && tw.ws ? tw.ws.active : null; if (rp && rp.program && rp.program.page === "macdesk" && window.TSU_MACDESK) return TSU_MACDESK.options(rp.program); return TSU_RDP.options(rp && rp.program); }
    if (what === "preview-close") { parts(tw).previewImg = null; return render(tw); }
    if (what === "side-close") return toggleSide(tw, false);
    if (/^side-lv-/.test(what)) { L.sideLevel = what === "side-lv-meta" ? "meta" : "agent"; saveL(); if (L.sideLevel === "meta") window.TSU_LEDGER?.sync?.(true); return render(tw); }
    if (what === "side-views") return menu(function () { return asideMenu(tw); }, { el: el, side: "below-end" });
    if (what === "panel-close") return togglePanel(tw, false);
    if (/^ptab-/.test(what)) return panelTab(tw, what.slice(5)); // 面板的视图：agent 的底部 · 终端 · Agent 活动
    if (/^pvtab-/.test(what)) { L.pvTab = what.slice(6); saveL(); renderPanel(tw); fitTerms(tw); return; } // 面板顶上的视图标签（同 VS Code：终端、Agent 活动、助手……一次看一个）
    if (what === "pvtabs-more") return menu(function () { return (parts(tw).pvHidden || []).map(function (v) { var pv = PVIEWS.filter(function (x) { return x[0] === v; })[0]; return { label: pv ? pv[1] : v, run: function () { L.pvTab = v; saveL(); renderPanel(tw); fitTerms(tw); } }; }); }, { el: el, side: "below" });
    if (what === "panel-views") return menu(function () { return PVIEWS.filter(function (pv) { return pvAvail(pv[0]); }).map(function (pv) { var on = pvOn(pv[0], true); return { label: pv[1], icon: { term: MI.term, activity: TRACE_ICO, system: SYS_ICO, tasks: ICO.pvtasks }[pv[0]], sym: { term: "terminal", activity: "timeline.selection", system: "waveform.path.ecg", tasks: "list.bullet", assistant: "sparkles" }[pv[0]], checked: on, run: function () { L.pvOff = L.pvOff || {}; L.pvOff[pv[0]] = on; saveL(); renderPanel(tw); fitTerms(tw); }, preview: function (p) { PVP = p ? (function () { var o = {}; o[pv[0]] = !on; return o; })() : null; renderPanel(tw); fitTerms(tw); } }; }); }, { el: el, side: "below-end" }); // 不再有「以标签页显示」：标签页是唯一的样子（用户定的）；每一项都带图标（系统菜单里用 SF Symbols）
    if (/^pv-fold-/.test(what) && Date.now() - (parts(tw).pvDragged || 0) < 400) return; // 刚拖完：不算点
    if (/^pv-fold-/.test(what)) { var v0 = what.slice(8); L.pvFold = L.pvFold || {}; L.pvFold[v0] = !L.pvFold[v0]; saveL(); renderPanel(tw); return fitTerms(tw); }
    // 一条后台任务 / 子 Agent：task-open-<任务>[@<agent>]——带 agent 的是「Agent 活动」里的（先到那个 agent 的标签页，再在那里打开详情）；不带的是当前这个
    if (/^task-(open|stop)-/.test(what)) {
      var tid = what.slice(10), at = tid.lastIndexOf("@"), aid = at > 0 ? tid.slice(at + 1) : "", P1 = tw.ws.active;
      if (at > 0) tid = tid.slice(0, at); else aid = P1 && P1.program && P1.program.agentId;
      if (!aid || !window.TSU_AGENTS) return;
      if (what.indexOf("task-stop-") === 0) { var t0 = (TSU_AGENTS.runtime(aid).tasks || []).filter(function (x) { return x.id === tid; })[0]; if (t0 && t0.ctl && t0.ctl.abort) t0.ctl.abort(); familyChanged(); return renderPanel(tw); }
      var P2 = at > 0 ? agentPane(tw, aid) : P1;
      if (P2 && P2.program && P2.program.openTask) P2.program.openTask(tid);
      return;
    }
    if (/^agent-open-/.test(what)) return void agentPane(tw, what.slice(11));
    if (/^agent-done-/.test(what)) { var ad = what.slice(11); ACTD[ad] = !ACTD[ad]; return renderPanel(tw); }
    if (/^todo-wrap-/.test(what)) { if (String(window.getSelection() || "").trim()) return; var wk0 = what.slice(10); if (TWRAP[wk0]) delete TWRAP[wk0]; else TWRAP[wk0] = 1; return familyChanged(); } // 任务清单的一项：换行展开全文 / 收回
    if (what === "tasks-done") return toggleTodoDone(); // 任务清单里「n 项已完成」：展开 / 收起（侧栏、卡片、抽屉一起）
    if (/^fam-done-(bg|daemon|sub|fg|cron|task-\d+)$/.test(what)) { var fs0 = el && el.closest ? el.closest(".st-fsec") : null, fk = (fs0 ? fs0.dataset.aid : "") + ":" + what.slice(9); FDONE[fk] = !FDONE[fk]; return familyChanged(); } // 「n 个已结束」：展开 / 收起
    if (/^hist-filt-(all|files|cmd|err)$/.test(what)) {
      histFilter = what.slice(10);
      return render(tw);
    }
    if (/^hist-jump-(\d+)$/.test(what)) {
      var hIdx = +what.slice(10), hAp = agentPaneFor(tw);
      if (hAp) {
        if (hAp !== tw.ws.active) { if (tw.ws.show) tw.ws.show(hAp); else if (tw.ws.activate) tw.ws.activate(hAp); }
        var hRt = (hAp.program && hAp.program.rt) || (window.TSU_AGENTS && hAp.program && hAp.program.agentId ? TSU_AGENTS.runtime(hAp.program.agentId) : null);
        var hTurns = (hRt && hRt.session && hRt.session().turns) || [];
        var hTurn = hTurns[hIdx];
        if (hTurn && hAp.program && hAp.program.reveal) hAp.program.reveal(hTurn);
        if (el && el.classList) {
          var hList = el.closest(".st-ht-list");
          if (hList) hList.querySelectorAll(".st-ht-row.is-picked").forEach(function (n) { n.classList.remove("is-picked"); });
          el.classList.add("is-picked");
          clearTimeout(el._hpt);
          el._hpt = setTimeout(function () { el.classList.remove("is-picked"); }, 1400);
        }
      }
      return;
    }
    if (what === "side-agent") { var ap = agentPaneFor(tw); if (ap && ap !== tw.ws.active) { if (tw.ws.show) tw.ws.show(ap); if (ap.focus) ap.focus(); } return; } // 辅助侧栏标题行上 agent 的名字：切到它的标签页
    if (what === "new-agent") return newAgent(tw);
    if (what === "fam-tui") { localStorage.setItem("tsu-fam-tui", famTui() ? "0" : "1"); return familyChanged(); } // 右侧栏这一块：TUI ↔ 图形
    if (what === "fam-fold") { var fs = el && el.closest(".st-fsec"); if (fs) toggleFamFold(fs.dataset.aid, fs.dataset.sec); return; } // 「任务」一家子某一块的标题行：收起 / 展开
    if (what === "cc-info") { if (window.TSU_CCINFO && el && el.dataset.sid) TSU_CCINFO.open(el.dataset.sid); return; } // 「详情」那一块的「全部详情…」
    if (/^open-main-/.test(what)) { var ms0 = what.slice(10); if (tw.side && tw.side.viewCC) tw.side.viewCC(ms0); return; } // 子 agent 的标签页里点「main」：回到主 agent
    if (/^sub-open-/.test(what)) { // 子 Agent：进去看它自己的记录（Claude Code 的：只读的标签页，已经开着就跳过去）；没有记录可看的就地看详情
      var sk = what.slice(9), sa = sk.lastIndexOf("@"), sAid = sa > 0 ? sk.slice(sa + 1) : "", sKey = sa > 0 ? sk.slice(0, sa) : sk, sRt = sAid ? tdRt(sAid) : null;
      var sT = sRt ? (sRt.tasks || []).filter(function (x) { return tkey(x) === sKey; })[0] : null;
      const visible = tw.ws.visible ? tw.ws.visible() : tw.ws.leaves(tw.ws.tab().root).map(leaf => leaf.pane);
      const source = visible.find(p => p.el.contains(el)) || visible.find(p => p.program?.agentId === sAid) || tw.ws.active;
      if (sT && /^cx:/.test(sAid)) return window.STUDIO.openCodexChild(sT.id, sT.desc, source);
      if (sT && /^agy:/.test(sAid) && tw.side?.viewAgy) return tw.side.viewAgy(sT.id, source);
      if (sT?.id && sT.transcript && window.TSU_CLAUDE?.openSub) return TSU_CLAUDE.openSub(sT, sRt, tw, source);
      var sdk = sAid + ":" + sKey; if (TDET[sdk]) delete TDET[sdk]; else TDET[sdk] = 1; familyChanged(); return;
    }
    if (/^task-det-/.test(what)) { var dk = what.slice(9), da = dk.lastIndexOf("@"); if (da > 0) { dk = dk.slice(da + 1) + ":" + dk.slice(0, da); if (TDET[dk]) delete TDET[dk]; else TDET[dk] = 1; familyChanged(); } return; } // 一条后台任务 / 子 Agent：就地看详情
    if (what === "panel-max") { tw.st.panel.classList.toggle("max"); return fitTerms(tw); }
    if (what === "panel-new") return newTerm(tw, null, null, shellCmd(getv("defaultShell")));
    if (what === "panel-new-menu") return menu(function () { return newTermMenu(tw); }, { el: el, side: "below-end" });
    if (what.indexOf("term-") === 0) { tw.st.cur = +what.slice(5); renderPanel(tw); return; }
    if (what.indexOf("kill-") === 0) return killTerm(tw, +what.slice(5));
    if (what === "cwd") { var P = tw.ws.active; if (P && P.shell && P.shell.cwd && window.TSU_BROWSER) TSU_BROWSER.go(P.shell.cwd(), null); }
  }
  // 连接器的介绍页（扩展详情）：辅助侧栏暂时收起（宽度给介绍页），离开这一页自动恢复——设置里的开关（L.side）不动。
  //   这时右上角的开关画成虚线的侧栏（「暂时收起」：还在、点一下就出来）；点了就这一页里开着（tw.sideForce），离开这一页再回来又收起
  //   同样的还有：浏览器、更新内容、快捷键、设置这些「页面」——右侧栏是 Agent 的（目标、在跑的、后台任务），看网页、看说明时用不上；
  //   对话、终端、文件（看 Agent 改的东西时常要对着它的进度）照旧
  var SIDE_OFF_PAGES = { extension: 1, web: 1, changelog: 1, keys: 1, settings: 1, explorer: 1 };
  var sideAuto = function (tw) { var P = tw && tw.ws && tw.ws.active, pg = P && P.program && P.program.page; return !!(L.side && pg && SIDE_OFF_PAGES[pg] && tw.sideForce !== P); };
  var sideVis = function (tw) { return !!L.side && !sideAuto(tw); };
  function toggleSide(tw, on) {
    parts(tw);
    if (on === undefined && sideAuto(tw)) { tw.sideForce = tw.ws.active; render(tw); compMoved(); return; } // 暂时收起着：点一下就是在这一页里打开
    L.side = on === undefined ? !L.side : !!on; saveL(); render(tw); compMoved();
  }
  // 输入框换了地方（右侧栏开关、右侧栏的「输入框」勾没勾）：编辑区里的 agent 重画（输入框、转圈、任务清单跟着走）
  function compMoved() { allPanes().forEach(function (p) { if (!p.side && p.program && p.program.agentId && p.renderLater) p.renderLater(); }); }
  function setSideView(tw, k, v) { var sv = Object.assign({}, realSide()); sv[k] = v; L.sideView = sv; saveL(); sideRefresh(tw, k === "composer"); }
  function sideRefresh(tw, comp) { render(tw); if (comp) compMoved(); var sp = tw.sidePane; if (sp && sp.program) sp.renderNow(); }
  // 预览一项：on = 看看换过去的样子，off = 回到原来的
  var sidePrev = function (tw, k, v) { return function (on) { SVP = on ? (function () { var o = {}; o[k] = v; return o; })() : null; sideRefresh(tw, k === "composer"); }; };
  // 右侧栏（Agent 那一层）的 ···：这里只放这个 agent 的「任务」一家子——勾选显示哪几块（同设置、对话 ··· 里的「显示」）。对话、输入框不放这里
  function sideMenu(tw) { return asideMenu(tw, true); }
  // 辅助侧栏上右键 / ···：Agent 那一层——这里显示哪几块（任务清单 ⌃T、后台任务；子 Agent 在面板里时就不在这里列）；两层：Agent / 全局；隐藏辅助侧栏
  function sideLv() { return (L.sideLevel || "meta") === "agent" ? "agent" : "meta"; }
  function secondaryActivityMenu(tw, side) {
    const button = side.querySelector('[data-st="side-lv-agent"]');
    const metaBtn = side.querySelector('[data-st="side-lv-meta"]');
    const mainRight = getv("sideBarPos") === "right";
    return [
      metaBtn ? { label: "Metadata", icon: MI.info, checked: !metaBtn.hidden, run: function () {
        metaBtn.hidden = !metaBtn.hidden;
        localStorage.setItem("st-secondary-meta-hidden", String(metaBtn.hidden));
        if (metaBtn.hidden && sideLv() === "meta" && button && !button.hidden) { L.sideLevel = "agent"; saveL(); render(tw); }
      } } : null,
      { label: "History", icon: MI.history, checked: !button.hidden, run: function () {
        button.hidden = !button.hidden;
        localStorage.setItem("st-secondary-details-hidden", String(button.hidden));
        if (button.hidden && sideLv() === "agent" && metaBtn && !metaBtn.hidden) { L.sideLevel = "meta"; saveL(); render(tw); }
      } },
      { sep: true },
      actMenu(tw).find(item => item.label === "活动栏大小"),
      { label: mainRight ? "将辅助侧栏移到右侧" : "将辅助侧栏移到左侧", icon: mainRight ? MI.sideR : MI.sideL,
        run: function () { setv("sideBarPos", mainRight ? "left" : "right"); } }
    ].filter(Boolean);
  }
  function asideMenu(tw, dots) {
    var P = agentPaneFor(tw), aid = P && P.program && P.program.agentId;
    var hideItem = { label: "隐藏辅助侧栏", icon: MI.sideR, keys: "⌥⌘I", run: function () { toggleSide(tw, false); } };
    if (sideLv() === "meta") {
      var en = enUI(), items = [];
      var refreshIco = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path d="M13 8a5 5 0 1 1-1.3-3.4M13.2 2.7v2.7h-2.7"/></svg>';
      items.push({ label: en ? "Refresh metadata" : "刷新元数据", icon: refreshIco, run: function () { window.TSU_LEDGER?.sync?.(true); render(tw); } });
      var sid = aid ? agentSessionId(aid) : "";
      if (sid) items.push({ label: en ? "Copy Session ID" : "复制 Session ID", icon: COPY_ICO, run: function () { navigator.clipboard?.writeText?.(sid).catch(function () {}); } });
      var A0 = window.TSU_AGENTS, rt0 = aid && A0 && A0.runtime ? A0.runtime(aid) : null, ses0 = rt0 && rt0.session ? rt0.session() : null;
      var cwd0 = (ses0 && ses0.cwd) || (rt0 && rt0.cwd && rt0.cwd()) || "";
      if (cwd0) items.push({ label: en ? "Copy directory" : "复制工作目录", icon: COPY_ICO, run: function () { navigator.clipboard?.writeText?.(cwd0).catch(function () {}); } });
      return items.concat([{ sep: true }, hideItem]);
    }
    var enH = enUI();
    var revOn = localStorage.getItem("st-hist-rev") === "1";
    var famOn = localStorage.getItem("st-hist-fam") === "1";
    var histItems = [
      { label: enH ? "Newest first" : "倒序排列", checked: revOn, run: function () { localStorage.setItem("st-hist-rev", revOn ? "0" : "1"); render(tw); } },
      { label: enH ? "Jump to latest turn" : "跳到最新一轮", disabled: !aid, run: function () {
        if (!P) return;
        var hRt = (P.program && P.program.rt) || (aid && window.TSU_AGENTS && TSU_AGENTS.runtime ? TSU_AGENTS.runtime(aid) : null);
        var hTurns = (hRt && hRt.session && hRt.session().turns) || [];
        for (var hi = hTurns.length - 1; hi >= 0; hi--) {
          if (hTurns[hi] && !hTurns[hi].compact && (hTurns[hi].ask !== undefined || hTurns[hi].error)) {
            if (P !== tw.ws.active && tw.ws.show) tw.ws.show(P);
            if (P.program && P.program.reveal) P.program.reveal(hTurns[hi]);
            break;
          }
        }
      } },
      { sep: true },
      { label: enH ? "Show live tasks & processes" : "显示任务与后台详情", checked: famOn, run: function () { localStorage.setItem("st-hist-fam", famOn ? "0" : "1"); render(tw); } },
    ];
    if (famOn) {
      var fam = famToggles(aid).filter(function (x) { return !(x.label === "子 Agent" && subsInFoot(tw)); });
      if (fam.length) histItems.push({ label: enH ? "Detail sections" : "详情区块", items: fam });
    }
    return histItems.concat([{ sep: true }, hideItem]);
  }
  // agent 的底部上右键：显示哪几块（运行状态行、状态信息、子 Agent）、隐藏面板——只管这一块
  function footMenu(tw) {
    var A = window.TSU_AGENTS, c = acfg(), items = [];
    if (A && A.setCfg) {
      // 运行状态行：这个 agent 的标签页有自己的一套筛选（Claude Code 的会话默认套着预设）就改它的那一套，不然只改设置（被它那一套盖着，点了没反应）
      var P = agentPaneFor(tw), TT = window.TSU_TERM, fullV = !!(P && P.view && P.view.vals && TT && TT.viewAcc);
      var wl0 = fullV && "workLine" in P.view.vals ? P.view.vals.workLine : c.workLine;
      var wOn = (wl0 || "full") !== "hidden", sOn = c.subList !== false, iOn = c.footInfo !== false;
      var redrawAll = function () { if (TT && TT.front && TT.front()) (TT.front().ws.all ? TT.front().ws.all() : []).forEach(function (p) { if (p.renderNow) p.renderNow(); }); };
      items.push({ label: "运行状态行", icon: MI.workline, checked: wOn, run: function () {
          var v = wOn ? "hidden" : "full";
          if (fullV) return TT.viewAcc(P.view, function (prev) { P.renderNow(); if (!prev && window.TSU_VSPLIT && TSU_VSPLIT.setView) TSU_VSPLIT.setView(P, 0, P.view); }).setMode("workLine", v);
          if (A.setCfg("workLine", v)) redrawAll();
        } },
        { label: "状态信息", icon: MI.info, checked: iOn, run: function () { A.setCfg("footInfo", !iOn); } },
        { label: "子 Agent", icon: MI.fork, checked: sOn, run: function () { A.setCfg("subList", !sOn); familyChanged(); } }, { sep: true });
    }
    return items.concat([{ label: "隐藏面板", icon: MI.panel, keys: "⌘J", run: function () { togglePanel(tw, false); } }]);
  }
  // 辅助侧栏的两层：Agent · 全局，单选
  function levelItems(which, tw) {
    var cur = L.sideLevel || "agent";
    var go = function (lv) { return function () { action(tw, "side-lv-" + lv); }; };
    return [{ label: "Agent", radio: true, checked: cur === "agent", run: go("agent") }, { label: "全局", radio: true, checked: cur === "global", run: go("global") }];
  }
  // ======== 面板的 Agent 那一层 = agent 的底部（同 VS Code 面板的位置）：跟着的那个 agent（同辅助侧栏：编辑区当前的，不是 agent 时是最近用的）的
  //   在跑的那一行（转圈、用时、token，排着的）· 输入框 · 状态信息（权限、余额、上下文、模型）。agent 标签页里就只剩对话。
  //   只在 VS Code 风格；面板关着（⌘J）、切到「全局」那一层时，输入框、在跑的那一行回到 agent 标签页自己下面，输入不会没地方。终端界面的 agent（图形界面的下一步）
  var sideAgent = function (P) { var pr = P && P.program; return pr && pr.agentId && !pr.gui ? pr.agentId : null; };
  // 面板现在是哪个视图：agent（跟着的那个 agent 的底部）· term（终端）· activity（Agent 活动）。以前的「全局」那一层算终端
  var pTab = function () { if (!L.panelTab) L.panelTab = L.panelLevel === "global" ? "term" : "agent"; return L.panelTab; };
  // agent 的底部不放面板里了：同 agent 的标签页是一块地方（输入框、在跑的那一行、状态信息、子 Agent 都在标签页自己下面）。这些面板里的代码留着不用（footOn 一直是 false）
  var footOn = function () { return false; };
  function composerAway(P) { return !!(footOn() && P && !P.side && sideAgent(P)); }
  // 输入框在面板里：焦点给那里（先跟上跟着的那个 agent）
  function focusSide(tw) {
    if (!tw || !footOn()) return false;
    renderPanel(tw);
    var gv = tw.st && tw.st.docked, gta = gv && gv.dockCol ? gv.dockCol().querySelector("textarea") : null;
    if (gta) { gta.focus({ preventScroll: true }); return true; } // 图形界面：搬进来的那一列的输入框
    var sp = tw.sidePane;
    if (!sp || !sp.el.isConnected || sp.el.parentNode.hidden || !sp.program) return false;
    if (sp.program.focus) sp.program.focus(); else sp.ta.focus({ preventScroll: true });
    return true;
  }
  function fitPanel(tw) {
    var S = parts(tw), panel = S.panel, lab = panel.parentNode, maxH = Math.round(((lab && lab.clientHeight) || innerHeight) * 0.8), want = 0;
    var host = Array.prototype.filter.call(panel.querySelectorAll(".st-pv:not([hidden]):not(.folded) .tr-host"), function (x) { return x.getClientRects().length; })[0];
    if (host) {
      var top = host.querySelector(".am-top"), split = host.querySelector(".am-split"), body = host.querySelector(".am-body"), foot = host.querySelector(".am-footw");
      var hb = body ? body.scrollHeight : 0, hf = foot ? foot.scrollHeight : 0, content = split && split.classList.contains("h") ? Math.max(hb, hf) : hb + hf + 1;
      var chrome = panel.offsetHeight - host.clientHeight; // 面板的标题栏、边框
      want = (top ? top.offsetHeight : 0) + content + chrome + 6;
    } else want = Math.round(((lab && lab.clientHeight) || innerHeight) * 0.4);
    want = Math.max(140, Math.min(maxH, want));
    if (Math.abs(panel.offsetHeight - want) < 6 && L.panelHPrev) { want = L.panelHPrev; L.panelHPrev = 0; } else L.panelHPrev = panel.offsetHeight;
    L.panelH = want; panel.style.height = want + "px";
  }
  // 面板多高：全局那一层用记下的高度（L.panelH）；Agent 那一层默认贴着内容（在跑的那一行、输入框多高就多高，上限是窗口的一半多），拖过就用拖的那个（L.panelHA）
  function panelHeight(tw) {
    var S = tw && tw.st;
    if (!S || S.panel.classList.contains("max")) return;
    S.panel.style.height = footOn() ? (L.panelHA ? L.panelHA + "px" : "") : L.panelH + "px";
  }
  var footCap = function (S) { return Math.max(120, Math.round((S.lab.clientHeight || 600) * 0.6)); };
  function footFit(tw) { var sp = tw && tw.sidePane; if (sp && sp.program && sp.el.isConnected && sp.fit) { sp.compact = !L.panelHA; sp.el.classList.toggle("compact", sp.compact); sp.fit(); if (sp.stick) sp.stick(); } }
  function syncFoot(tw, S) {
    var host = S.panel.querySelector(".st-pagent"), on = footOn(), AP = on ? agentPaneFor(tw) : null, id = AP && sideAgent(AP);
    var gv = AP && AP.program && AP.program.gui && AP.program.dock ? AP.program : null; // 图形界面的 agent：把它输入框那一列整列搬进来（gui.js V.dock）
    if (S.footWas !== on) { var first = S.footWas === undefined; S.footWas = on; if (!first) compMoved(); } // 换了风格、开关面板、换了层：agent 标签页里的输入框跟着来回
    S.panel.classList.toggle("st-plv-agent", on);
    S.panel.querySelectorAll(".st-plv > button").forEach(function (b) { b.classList.toggle("on", b.dataset.st === (on || (L.panelLevel || "agent") === "agent" ? "panel-lv-agent" : "panel-lv-global")); });
    S.panel.querySelector(".st-pviews").hidden = on;
    host.hidden = !on;
    panelHeight(tw);
    // 换了跟着的 agent、面板关了 / 到了全局那一层：搬进来的那一列还回去（它里面的「子 Agent」那块收起来）
    if (S.docked && (S.docked !== gv || !on)) { try { var ob = S.docked.dockCol && S.docked.dockCol().querySelector(":scope > .st-fsubs"); if (ob) ob.hidden = true; S.docked.dock(null); } catch (e) { /* 那个界面已经没了 */ } S.docked = null; }
    if (!on) { S.footShown = false; return; }
    var msg = host.querySelector(":scope > .st-pempty"), dk = host.querySelector(":scope > .st-gdock");
    if (gv) {
      if (msg) msg.hidden = true;
      if (tw.sidePane) tw.sidePane.el.hidden = true;
      if (!dk) { dk = document.createElement("div"); dk.className = "st-gdock"; host.appendChild(dk); }
      dk.hidden = false;
      if (S.docked !== gv) { gv.dock(dk); S.docked = gv; }
      S.footShown = false;
      footSubs(tw);
      return;
    }
    if (dk) dk.hidden = true;
    // 一个 agent 都没开：说一句
    if (!id) {
      if (!msg) { msg = document.createElement("div"); msg.className = "st-dim st-pempty"; host.appendChild(msg); }
      if (msg.textContent !== "没有打开的 agent") msg.textContent = "没有打开的 agent";
      msg.hidden = false;
      if (tw.sidePane) tw.sidePane.el.hidden = true;
      S.footShown = false;
      return;
    }
    if (msg) msg.hidden = true;
    var sp = T().sidePane(tw), fresh = !S.footShown;
    sp.el.hidden = false;
    if (sp.el.parentNode !== host) {
      host.appendChild(sp.el);
      sp.maxH = function () { var fs = sp.el.querySelector(":scope > .st-fsubs"); return footCap(S) - 30 - (fs && !fs.hidden ? fs.offsetHeight : 0); }; // 贴着内容时最高多少（减去面板标题行、子 Agent 那一块）
      // 在面板里换 agent（/名字）、退出：交给编辑区（面板跟着编辑区的那个）
      sp.onRun = function (prog) {
        var m = agentPaneFor(tw) || tw.ws.active, cur = sideAgent(m);
        if (prog.agentId && prog.agentId === cur) return false;
        if (prog === sp.shell) { if (m && m.program && m.program.exit) m.program.exit(); return true; }
        if (prog.agentId) { if (cur) m.run(T().agentView(m, prog.agentId)); else T().agent(prog.agentId); }
        return true;
      };
    }
    sp.view = {}; // 对话一条都不画：只有在跑的那一行、输入框、状态信息
    sp.compact = !L.panelHA;
    sp.el.classList.toggle("compact", sp.compact);
    sp.el.classList.remove("nofoot");
    if (!sp.program || sp.program.agentId !== id) { sp.ta.value = ""; sp.run(T().agentView(sp, id), true); }
    else if (fresh) { if (sp.program.syncDraft) sp.program.syncDraft(); sp.renderLater(); }
    S.footShown = true;
    footSubs(tw);
  }
  function togglePanel(tw, on) {
    var S = parts(tw);
    L.panel = on === undefined ? !L.panel : !!on;
    saveL();
    familyChanged(); // 子 Agent 在面板和辅助侧栏之间换地方
    if (footOn()) { renderPanel(tw); compMoved(); if (L.panel) setTimeout(function () { focusSide(tw); }, 0); layBar(tw); return; } // Agent 那一层：输入框挪到面板里，焦点给它
    renderPanel(tw); // 面板关了：搬进去的那一列（图形界面）还回去
    compMoved(); // 面板关了 / 在全局那一层：输入框回到 agent 标签页自己下面
    if (L.panel && !S.terms.length) newTerm(tw); else renderPanel(tw);
    if (L.panel && S.terms[S.cur] && S.terms[S.cur].term) setTimeout(function () { S.terms[S.cur].term.focus(); }, 0);
    layBar(tw); // 右上角那几个开关的样子跟着（开着是实的）
  }
  // 面板的两层：Agent / 全局
  // 面板换一个视图：agent 的底部 · 终端 · Agent 活动（同 VS Code 面板上面那排）
  function panelTab(tw, tab) {
    var S = parts(tw);
    if (["agent", "term", "activity"].indexOf(tab) < 0 || pTab() === tab) return;
    L.panelTab = tab;
    saveL();
    if (tab === "agent") S.panel.classList.remove("max"); // 放大是终端那些看得多一点用的；agent 的底部贴着内容
    renderPanel(tw);
    compMoved();
    familyChanged(); // 子 Agent 在面板和辅助侧栏之间换地方
    if (tab === "term" && L.panel && !S.terms.length) newTerm(tw);
    fitTerms(tw);
    if (tab === "agent") setTimeout(function () { focusSide(tw); }, 0);
  }
  // 打开面板里的某个视图（菜单栏 › 显示 › 终端 / Agent 活动）：面板开着、这个视图显示着、展开着。
  // 以前的「后台任务」「子 Agent」都到「Agent 活动」；Claude App 里是右边「后台任务」那张卡片（点标题栏上它的开关）
  function panelView(tw, v) {
    if (noPanel()) { // 没有面板了：Agent 活动 → 活动监视器标签页；终端 → 新的终端标签页
      if (v === "term") { var i0 = LOC() && LOC().info ? LOC().info() : null; tw.ws.newTab({ sh: { cwd: (i0 && i0.home) || "", pty: true } }); }
      else openPage(tw, "activity", "");
      return;
    }
    if (v === "agents" || v === "tasks" || v === "activity") v = pvAvail("activity") ? "activity" : "tasks";
    if (v === "tasks" && root.classList.contains("st-os-claude")) { var tg = tw.el.querySelector('.ca-tog[data-c="tasks"]:not(.on)'); if (tg) tg.click(); return; }
    var S = parts(tw);
    L.pvOff = L.pvOff || {}; delete L.pvOff[v];
    if (L.pvFold) delete L.pvFold[v];
    saveL();
    if (!L.panel) togglePanel(tw, true); else renderPanel(tw);
    if (v === "term" && S.terms[S.cur] && S.terms[S.cur].term) setTimeout(function () { S.terms[S.cur].term.focus(); }, 0);
    fitTerms(tw);
  }
  // 状态栏右键的菜单：隐藏状态栏；这个标签页交出来、放在状态栏的每一项（勾掉 = 隐藏，勾上 = 回到状态栏），指着就预览
  function statusMenu(tw) {
    var P = tw.ws.active, items = [{ label: "隐藏状态栏", icon: MI.status, run: function () { setv("statusBar", false); } }];
    // 最右边的系统状态：显示哪几个（勾掉就不读那一样）。不放「打开活动监视器」（用户 2026-10-28：谁要这个；点状态栏上的数就打开它）
    var on0 = statsOn(true);
    const systemItems = STATS.filter(([key]) => statAvailable(key));
    items = items.concat([{ sep: true }, { header: true, label: "系统状态" }], systemItems.map(function (x) {
      var on = on0.indexOf(x[0]) >= 0;
      return { label: enUI() ? x[2] : x[1], checked: on, run: function () {
        const rate = RATE_KEYS.includes(x[0]);
        const nx = STATS.map(y => y[0]).filter(k => RATE_KEYS.includes(k) === rate && (k === x[0] ? !on : on0.includes(k)));
        setv(rate ? "statusRates" : "statusStats", nx);
        loadTick();
      } };
    }));
    var els = list(P).filter(function (el) {
      if (!TYPES[el.type]) return false;
      var site = el.site || "paimon", k = site + ":" + el.id, cur = slotOf(site, el.id, true);
      return cur === "status" || cur === "hidden" && (DEFAULT[k] || "status") === "status";
    });
    if (els.length) items = items.concat([{ sep: true }], els.map(function (el) {
      var site = el.site || "paimon", on = slotOf(site, el.id, true) === "status", to = on ? "hidden" : "status";
      return { label: titleOf(el), icon: MI.status, checked: on, run: function () { place(site, el.id, to); }, preview: function (p) { previewSlot(site, el.id, p ? to : null); } };
    }));
    return items;
  }
  // 顶栏右键：顶栏上的每一样（地址栏、布局控件，以及平时不放的新建标签页、标签页概览）显示 / 隐藏，同 VS Code
  const titleNewTabAvailable = false;
  var TITLE_ITEMS = [["address", "地址栏"], ["newTab", "新建标签页"], ["layout", "布局控件"], ["overview", "标签页概览"], ["control", "控制中心"], ["notifications", "通知"]];
  var TBP = null; // 预览：指着的那一项临时换过来
  var titleOn = function (k, real) { if (k === "newTab" && !titleNewTabAvailable) return false; if (!real && TBP && k in TBP) return TBP[k]; var t = getv("titleBar") || {}; return k in t ? !!t[k] : !!SET_DEF.titleBar[k]; };
  function applyTitle() { TITLE_ITEMS.forEach(function (x) { root.classList.toggle("st-tb-" + x[0], titleOn(x[0])); }); }
  function titleMenu() {
    return TITLE_ITEMS.filter(([key]) => key !== "newTab" || titleNewTabAvailable).map(function (x) {
      var on = titleOn(x[0], true);
      const icon = {address: MI.web, layout: LAY_ICONS.custom, newTab: ICO.plus, overview: LAY_ICONS.overview, control: LAY_ICONS.control, notifications: LAY_ICONS.notifications}[x[0]];
      return { label: x[1], icon, svg: x[0] === "address" ? undefined : icon, checked: on, run: function () { var t = Object.assign({}, SET_DEF.titleBar, getv("titleBar") || {}); t[x[0]] = !on; setv("titleBar", t); }, preview: function (p) { TBP = p ? (function () { var o = {}; o[x[0]] = !on; return o; })() : null; applyTitle(); } };
    });
  }
  function toggleStatus(on) { setv("statusBar", on === undefined ? !getv("statusBar") : !!on); }
  // 底部面板只在 Claude App 风格里还有（它的卡片在那张网格里）；别的风格没有面板了（用户 2026-10-13）：
  //   原来的开关（标题栏那个、⌘J、菜单里的「面板」）换成状态栏的开关；Agent 活动是「活动监视器」标签页；终端是标签页
  var noPanel = function () { return !root.classList.contains("st-os-claude"); };
  var panelOrStatus = function (tw, on) { if (noPanel()) toggleStatus(on); else togglePanel(tw, on); };

  // ---- TUI 的小菜单（放在哪、状态栏点开的一块）：等宽字、一圈细线、❯ 指着的那项 ----
  var popEl = null;
  function closePop() {
    if (!popEl) return;
    popEl.detachListeners?.();
    if (popEl.statAnchor) {
      cancelStatPreview();
      popEl.statAnchor.setAttribute("aria-expanded","false");
      window.removeEventListener("resize", popEl.placeStat);
      window.removeEventListener("blur", dismissStatPreview);
    }
    popEl.remove();
    popEl = null;
  }
  function popAt(html, x, y, below, io = false) {
    closePop();
    var box = popEl = document.createElement("div");
    box.className = "st-pop terminal-style-ui" + (io ? " agy-quota-popup st-io-pop" : "");
    if (io) box.append(html);
    else box.innerHTML = html;
    document.body.appendChild(box);
    var w = box.offsetWidth, h = box.offsetHeight;
    box.style.left = Math.max(6, Math.min(innerWidth - w - 6, x)) + "px";
    box.style.top = Math.max(6, below ? y : y - h - 6) + "px";
    setTimeout(function () {
      if (box !== popEl) return;
      const off = e => {
        if (box.querySelector(".st-io-chart") && e.target.closest('[data-st="stat-chart"]')) return;
        if (!box.contains(e.target)) closePop();
      };
      const esc2 = e => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        closePop();
      };
      box.detachListeners = () => {
        document.removeEventListener("pointerdown", off, true);
        document.removeEventListener("keydown", esc2, true);
      };
      document.addEventListener("pointerdown", off, true);
      document.addEventListener("keydown", esc2, true);
    }, 0);
    return box;
  }
  function placeMenu(el, x, y) {
    var site = el.site || "paimon", cur = slotOf(site, el.id);
    var opts = SLOTS.filter(function (s) { return s[0] !== "inline" || site === "paimon"; });
    var box = popAt('<div class="st-dim">「' + esc(titleOf(el)) + "」放在</div>" + opts.map(function (s) {
      return '<div class="st-mi" data-slot="' + s[0] + '">' + (s[0] === cur ? '<span class="st-lav">❯ ' + s[1] + " ✔</span>" : "  " + s[1]) + "</div>";
    }).join(""), x, y, true);
    box.addEventListener("click", function (e) { var m = e.target.closest("[data-slot]"); if (m) { place(site, el.id, m.dataset.slot); closePop(); } });
  }
  function pop(tw, el, item) {
    var r = item.getBoundingClientRect(), t = TYPES[el.type];
    if (!t) return;
    popAt('<div class="st-b">' + esc(titleOf(el)) + '</div>' + t.block(el) + '', r.left, r.top);
  }

  // ---- 画 ----
  var rq = new Map();
  function renderSoon(tw) { if (!tw || rq.has(tw)) return; rq.set(tw, requestAnimationFrame(function () { rq.delete(tw); render(tw); })); }
  var sq = new Map(); // 只重画状态栏那一行（整窗重画排着的话就不用了）
  function statusSoon(tw) { if (!tw || rq.has(tw) || sq.has(tw)) return; sq.set(tw, requestAnimationFrame(function () { sq.delete(tw); if (!rq.has(tw) && tw.open) statusBar(tw); })); }
  // agent 这一级（辅助侧栏的 Agent 那一层、Claude App 的「后台任务」卡片）跟着哪个 agent：编辑区当前的是 agent（Paimon 的、Claude Code / Codex 的会话，终端界面、图形界面）就是它；
  // 不是（设置、文件、别的页面）就是这个窗口里最近用过的那个 agent 标签页，它关了就是随便一个还开着的——不留一块没意义的空白
  function agentPaneFor(tw) {
    var ws = tw && tw.ws, P = ws && ws.active, isAg = function (p) { return !!(p && !p.side && !p.closed && p.program && p.program.agentId); };
    if (isAg(P)) { tw._lastAgentP = P; return P; }
    var all = ws && ws.all ? ws.all() : [], last = tw && tw._lastAgentP;
    if (isAg(last) && all.indexOf(last) >= 0) return last;
    return all.filter(isAg)[0] || null;
  }
  var agentName = function (aid) { var a = null; try { a = aid && window.TSU_AGENTS ? TSU_AGENTS.get(aid) : null; } catch (e) { a = null; } return (a && a.name) || ""; };
  // 辅助侧栏会话 metadata（可扩展条目列表：当前显示 Session ID，后续可按项追加更多元数据）
  function agentSessionId(aid) {
    if (!aid) return "";
    var rt = null;
    try { rt = window.TSU_AGENTS ? TSU_AGENTS.runtime(aid) : null; } catch (e) { rt = null; }
    var sid = (rt && rt.sid) || (rt && rt.session && rt.session() && rt.session().id) || "";
    if (!sid) sid = String(aid).replace(/^(?:cc|cx|pi|agy|dsh|ty):/, "");
    if (String(aid).indexOf("cx:") === 0 && window.TSU_CODEX && TSU_CODEX.real) {
      sid = TSU_CODEX.real(sid) || sid;
    }
    return String(sid || "");
  }
  var COPY_ICO = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1.5"/><path d="M10.5 5.5V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5"/></svg>';
  var CHECK_ICO = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.2 8.4l3.1 3.1 6.5-6.8"/></svg>';
  function bindCopyHost(el) {
    if (!el || el._copyBound) return;
    el._copyBound = true;
    el.addEventListener("click", function (ev) {
      var btn = ev.target && ev.target.closest && ev.target.closest(".st-scopy");
      if (!btn) return;
      ev.preventDefault();
      ev.stopPropagation();
      var val = btn.dataset.copyVal || "", lbl = btn.dataset.copyLabel || "";
      if (!val) return;
      var done = function () {
        btn.classList.add("copied");
        btn.innerHTML = CHECK_ICO;
        clearTimeout(btn._ct);
        btn._ct = setTimeout(function () { btn.classList.remove("copied"); btn.innerHTML = COPY_ICO; }, 1400);
        toast(lbl ? (enUI() ? "Copied " + lbl : "已复制" + lbl) : (enUI() ? "Copied" : "已复制"));
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).then(done, function () {});
      }
    });
  }
  function sessionMetaDetailHtml(AP, aid) {
    var en = enUI();
    if (!aid) return '<div class="st-empty st-noag"><div>' + (en ? "No open session" : "没有打开的会话") + '</div><div class="st-dim">' + (en ? "Open a session to inspect its token ledger and metadata." : "打开一个会话即可查看 Token 明细与元数据。") + "</div></div>";
    var sid = agentSessionId(aid) || aid;
    var rt = AP && AP.program && AP.program.rt || (window.TSU_AGENTS && TSU_AGENTS.runtime ? TSU_AGENTS.runtime(aid) : null);
    var ses = rt && rt.session ? rt.session() : null;
    var info = (rt && rt.info) || {};
    var conn = aid.startsWith("agy:") ? "Google Antigravity"
      : aid.startsWith("cx:") ? "Codex"
      : aid.startsWith("cc:") ? "Claude Code"
      : aid.startsWith("pi:") ? "pi"
      : aid.startsWith("dsh:") ? "DeepSeek Harness"
      : aid.startsWith("ty:") ? "Teyvat"
      : "Paimon";
    var item = null;
    try {
      if (aid.startsWith("agy:") && window.TSU_AGY?.list) item = TSU_AGY.list().find(function (x) { return x.sessionId === sid; });
      else if (aid.startsWith("cx:") && window.TSU_CODEX?.list) item = TSU_CODEX.list().find(function (x) { return x.id === sid; });
      else if (aid.startsWith("cc:") && window.TSU_CC?.list) item = TSU_CC.list().find(function (x) { return x.id === sid; });
      else if (aid.startsWith("pi:") && window.TSU_PI?.list) item = TSU_PI.list().find(function (x) { return x.id === sid; });
      else if (aid.startsWith("dsh:") && window.TSU_DSH?.list) item = TSU_DSH.list().find(function (x) { return x.id === sid; });
      else if (aid.startsWith("ty:") && window.TSU_TEYVAT?.list) item = TSU_TEYVAT.list().find(function (x) { return x.id === sid; });
    } catch (_) {}
    var rowHtml = function (k, vHtml, opt) {
      opt = opt || {};
      var cp = opt.copy ? '<button type="button" tabindex="-1" class="st-scopy" data-copy-val="' + esc(opt.copy) + '" data-copy-label="' + esc(opt.copyLabel || k) + '" title="' + esc(en ? "Copy " + k : "复制 " + k) + '">' + COPY_ICO + "</button>" : "";
      return '<div class="st-meta-row"><span class="st-meta-k">' + esc(k) + '</span><span class="st-meta-v' + (opt.cls ? " " + opt.cls : "") + '"' + (opt.title ? ' title="' + esc(opt.title) + '"' : "") + ">" + vHtml + "</span>" + cp + "</div>";
    };
    var tokPair = function (n) {
      var fmt = window.TSU_FMT_TOK ? TSU_FMT_TOK(n) : String(n);
      return esc(Number(n).toLocaleString()) + (n >= 1000 ? '<span class="st-meta-sub">(' + esc(fmt) + ")</span>" : "");
    };
    var LGD = window.TSU_LEDGER;
    var rec = LGD && LGD.row ? LGD.row(aid) : null;
    if (!rec && LGD && LGD.seed) LGD.seed();
    var tokRows = "";
    if (rec) {
      var inT = rec[0] || 0, outT = rec[1] || 0, cacheT = rec[2] || 0, cwT = rec[3] || 0, novel = rec[4] || 0;
      var rk = LGD.rank(novel || (inT + outT));
      tokRows += rowHtml(en ? "Rank" : "评级", esc(rk[1]), { cls: "rank ts-lg-r" + rk[2] });
      if (inT || outT || cacheT) {
        tokRows += rowHtml(en ? "Input (uncached)" : "输入（不含缓存读）", tokPair(inT));
        if (cwT > 0) tokRows += rowHtml(en ? "Cache write" : "缓存写入", tokPair(cwT));
        tokRows += rowHtml(en ? "Output" : "输出", tokPair(outT));
        tokRows += rowHtml(en ? "Cache read" : "缓存读取", tokPair(cacheT));
        if (inT + cacheT > 0) {
          var ratio = ((cacheT / (inT + cacheT)) * 100).toFixed(1) + "%";
          tokRows += rowHtml(en ? "Cache hit ratio" : "缓存命中率", esc(ratio));
        }
        tokRows += rowHtml(en ? "Total" : "合计", tokPair(inT + outT + cacheT));
      }
      if (novel > 0) tokRows += rowHtml(en ? "Exp (novel)" : "履历（新词）", tokPair(novel));
    } else {
      var pending = LGD && LGD.pending && LGD.pending() > 0;
      tokRows = '<div class="st-meta-row"><span class="st-meta-k">' + (pending ? (en ? "Syncing ledger…" : "正在同步 Token 履历…") : (en ? "No token records" : "暂无 Token 统计")) + "</span></div>";
    }
    var infoRows = rowHtml(en ? "Connector" : "连接器", esc(conn));
    infoRows += rowHtml("Session ID", esc(sid), { cls: "mono", title: sid, copy: sid, copyLabel: " Session ID" });
    var model = info.model || ses?.model || item?.model || "";
    var effort = info.reasoningEffort || item?.reasoningEffort || "";
    if (model) infoRows += rowHtml(en ? "Model" : "模型", esc(effort ? model + " · " + effort : model), { title: effort ? model + " · " + effort : model });
    var cwd = info.cwd || ses?.cwd || (rt && rt.cwd && rt.cwd()) || item?.cwd || "";
    if (cwd) {
      var h0 = home();
      var shortCwd = h0 && (cwd === h0 || cwd.indexOf(h0 + "/") === 0) ? "~" + cwd.slice(h0.length) : cwd;
      infoRows += rowHtml(en ? "Directory" : "工作目录", esc(shortCwd), { cls: "mono", title: cwd, copy: cwd, copyLabel: en ? "directory" : "目录" });
    }
    var working = !!window.TSU_BROWSER?.tabActive(AP) || !!(rt && (rt.stream || (rt.state && rt.state() === "working")));
    var stText = rt?.readOnly || item?.readOnly ? (en ? "Read-only" : "只读")
      : item?.archived ? (en ? "Archived" : "已归档")
      : working ? (en ? "Active" : "活跃中")
      : (en ? "Idle" : "空闲");
    infoRows += rowHtml(en ? "Status" : "状态", esc(stText));
    if (ses && Array.isArray(ses.turns)) infoRows += rowHtml(en ? "Turns" : "对话轮次", esc(String(ses.turns.length)));
    var upd = item?.updatedAt ? Date.parse(item.updatedAt) : (item?.mtime || item?.updated || 0);
    if (upd && Number.isFinite(upd)) {
      var dStr = new Date(upd).toLocaleString(en ? "en-US" : "zh-CN", { hour12: false });
      infoRows += rowHtml(en ? "Updated" : "最近活跃", esc(dStr), { title: dStr });
    }
    var srcPath = item?.path || item?.file || info.path || "";
    if (srcPath) {
      var shortP = home() && srcPath.indexOf(home() + "/") === 0 ? "~" + srcPath.slice(home().length) : srcPath;
      infoRows += rowHtml(en ? "Source" : "日志文件", esc(shortP), { cls: "mono", title: srcPath, copy: srcPath, copyLabel: en ? "path" : "路径" });
    }
    return '<div class="st-meta-sec">' + tokRows + "</div>" +
      '<div class="st-meta-sec">' + infoRows + "</div>";
  }
  window.addEventListener("tsu-ledger-updated", function () {
    if (L.side && sideLv() === "meta") allWins().forEach(renderSoon);
  });
  function agentMetadata(AP, aid) {
    if (!aid) return [];
    var rows = [];
    var sid = agentSessionId(aid);
    if (sid) rows.push({ key: "sessionId", label: "Session ID", hideLabel: true, value: sid, copy: sid, copyLabel: " Session ID", mono: true });
    return rows;
  }
  var histFilter = "all";
  var HT_EDIT_RE = /^(Edit|MultiEdit|Write|NotebookEdit|edit_file|write_file|write_to_file|replace_file_content|multi_replace_file_content|apply_patch)$/i;
  var HT_CMD_RE = /^(Bash|shell|local_shell|run_command|exec_command|command_status)$/i;
  var HT_SUB_RE = /^(Agent|Task|invoke_subagent|subagent)$/i;
  function htClock(ms) {
    if (!ms || !Number.isFinite(ms)) return "";
    var d = new Date(ms);
    return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
  }
  function htDur(ms) {
    if (!ms || ms < 1000) return "";
    var s = Math.round(ms / 1000);
    if (s < 60) return s + "s";
    var m = Math.floor(s / 60);
    if (m < 60) return m + "m" + (s % 60 ? " " + (s % 60) + "s" : "");
    return Math.floor(m / 60) + "h " + (m % 60) + "m";
  }
  function htTok(n) {
    if (!n || n <= 0) return "";
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, "") + "k";
    return String(Math.round(n));
  }
  function htFilePath(p) {
    var inp = p && p.input;
    if (!inp || typeof inp !== "object") return "";
    var raw = inp.file_path || inp.path || inp.Path || inp.TargetFile || inp.notebook_path || inp.target || "";
    if (typeof raw !== "string" || !raw) return "";
    var clean = raw.replace(/\\/g, "/").replace(/\/+$/, "");
    var base = clean.split("/").pop() || clean;
    return base.slice(0, 48);
  }
  function historyTimelineHtml(AP, aid) {
    var en = enUI();
    if (!aid || !AP) return "";
    var rt = (AP.program && AP.program.rt) || (window.TSU_AGENTS && TSU_AGENTS.runtime ? TSU_AGENTS.runtime(aid) : null);
    var ses = rt && rt.session ? rt.session() : null;
    var turns = (ses && ses.turns) || [];
    var liveTurn = rt && rt.stream ? rt.stream.turn : null;
    var items = [], prevBeforeComp = false, nAll = 0, nFiles = 0, nCmd = 0, nErr = 0;
    for (var i = 0; i < turns.length; i++) {
      var t = turns[i];
      if (!t) continue;
      if (t.compact) {
        items.push({ kind: "sep", at: t.at || 0, label: en ? "Context compacted" : "上下文已压缩" });
        prevBeforeComp = false;
        continue;
      }
      if (prevBeforeComp && !t.beforeCompaction) {
        items.push({ kind: "sep", at: t.at || 0, label: en ? "Context compacted" : "上下文已压缩" });
      }
      prevBeforeComp = !!t.beforeCompaction;
      var hasErr = !!(t.error || (window.TSU_TERM && TSU_TERM.turnHasError && TSU_TERM.turnHasError(t)));
      var askRaw = t.ask != null ? String(t.ask) : "";
      var askClean = askRaw.replace(/\s+/g, " ").trim();
      if (t.system && !hasErr && !askClean) continue;
      if (t.ask === undefined && !hasErr && !(t.parts && t.parts.length)) continue;
      var files = new Set(), cmdN = 0, subN = 0, errN = t.error ? 1 : 0, firstT = 0, lastT = 0;
      var parts = t.parts || [];
      for (var j = 0; j < parts.length; j++) {
        var p = parts[j];
        if (!p) continue;
        if (p.t0 && (!firstT || p.t0 < firstT)) firstT = p.t0;
        if (p.t1 && p.t1 > lastT) lastT = p.t1;
        if (p.status === "error" || p.isError || p.is_error) { errN++; hasErr = true; }
        if (p.kind !== "tool") continue;
        var pn = String(p.name || "");
        if (HT_EDIT_RE.test(pn)) {
          var bn = htFilePath(p);
          files.add(bn || ("file-" + files.size));
        } else if (HT_CMD_RE.test(pn)) cmdN++;
        else if (HT_SUB_RE.test(pn)) subN++;
      }
      var live = liveTurn === t;
      var ms = Number(t.ms || t.duration || (t.stats && t.stats.ms) || 0);
      if (!ms && !live) {
        var endAt = t.last || (t.stats && t.stats.at) || lastT || 0;
        var startAt = t.at || firstT || 0;
        if (endAt > startAt && endAt - startAt < 86400000) ms = endAt - startAt;
      }
      var u = t.usage || (t.stats && t.stats.usage) || t.stats || null;
      var tok = 0;
      if (u && typeof u === "object") {
        tok = (Number(u.input_tokens || u.in || u.input || 0) || 0) + (Number(u.output_tokens || u.out || u.output || 0) || 0);
      }
      var title = askClean || (t.system ? (en ? "System event" : "系统事件") : hasErr ? (en ? "Request error" : "请求异常") : (en ? "Turn #" + (nAll + 1) : "第 " + (nAll + 1) + " 轮"));
      if (title.length > 110) title = title.slice(0, 109) + "…";
      var fileNames = Array.from(files).filter(function (f) { return f.indexOf("file-") !== 0; });
      nAll++;
      if (files.size > 0) nFiles++;
      if (cmdN > 0) nCmd++;
      if (hasErr) nErr++;
      items.push({
        kind: "turn", idx: i, num: nAll, title: title, at: t.at || firstT || 0,
        live: live, hasErr: hasErr, errN: errN,
        filesN: files.size, fileTip: fileNames.slice(0, 12).join(", ") + (fileNames.length > 12 ? " …" : ""),
        cmdN: cmdN, subN: subN, ms: ms, tok: tok,
      });
    }
    var pills = [
      ["all", en ? "All" : "全部", nAll],
      ["files", en ? "Files" : "改文件", nFiles],
      ["cmd", en ? "Commands" : "命令", nCmd],
      ["err", en ? "Errors" : "错误", nErr],
    ];
    var bar = '<div class="st-ht-bar" role="tablist">' + pills.map(function (pl) {
      var on = histFilter === pl[0];
      return '<button type="button" role="tab" aria-selected="' + on + '" class="st-ht-pill' + (on ? " on" : "") + (pl[0] === "err" && pl[2] > 0 ? " has-err" : "") + '" data-st="hist-filt-' + pl[0] + '">' +
        esc(pl[1]) + (pl[2] > 0 && pl[0] !== "all" ? '<span class="st-ht-pc">' + pl[2] + "</span>" : "") + "</button>";
    }).join("") + "</div>";
    var rev = localStorage.getItem("st-hist-rev") === "1";
    var view = items.filter(function (it) {
      if (it.kind === "sep") return histFilter === "all";
      if (histFilter === "files") return it.filesN > 0;
      if (histFilter === "cmd") return it.cmdN > 0;
      if (histFilter === "err") return it.hasErr;
      return true;
    });
    if (rev) view = view.slice().reverse();
    // Collapse consecutive or edge compaction dividers
    var clean = [];
    for (var k = 0; k < view.length; k++) {
      if (view[k].kind === "sep" && (!clean.length || clean[clean.length - 1].kind === "sep")) continue;
      clean.push(view[k]);
    }
    while (clean.length && clean[clean.length - 1].kind === "sep") clean.pop();
    var body;
    if (!nAll) {
      body = '<div class="st-ht-empty">' + esc(en ? "No turns recorded yet" : "暂无对话记录") + "</div>";
    } else if (!clean.length) {
      body = '<div class="st-ht-empty">' + esc(en ? "No matching turns" : "没有符合筛选条件的轮次") + "</div>";
    } else {
      body = '<div class="st-ht-list">' + clean.map(function (it) {
        if (it.kind === "sep") {
          return '<div class="st-ht-sep"><span>' + esc(it.label) + (it.at ? " · " + htClock(it.at) : "") + "</span></div>";
        }
        var chips = [];
        if (it.filesN > 0) chips.push('<span class="st-ht-chip"' + (it.fileTip ? ' title="' + esc(it.fileTip) + '"' : "") + ">" + (en ? it.filesN + (it.filesN === 1 ? " file" : " files") : "改 " + it.filesN + " 文件") + "</span>");
        if (it.cmdN > 0) chips.push('<span class="st-ht-chip">' + (en ? it.cmdN + " cmd" : it.cmdN + " 命令") + "</span>");
        if (it.subN > 0) chips.push('<span class="st-ht-chip">' + (en ? it.subN + " sub" : it.subN + " 子代理") + "</span>");
        if (it.errN > 0) chips.push('<span class="st-ht-chip is-err">' + (en ? it.errN + " err" : it.errN + " 错误") + "</span>");
        var dTxt = it.live ? (en ? "running" : "运行中") : htDur(it.ms);
        if (dTxt) chips.push('<span class="st-ht-chip is-dim">' + esc(dTxt) + "</span>");
        var tTxt = htTok(it.tok);
        if (tTxt) chips.push('<span class="st-ht-chip is-dim">' + esc(tTxt) + " tok</span>");
        var stCls = it.live ? " is-live" : it.hasErr ? " is-err" : "";
        return '<button type="button" class="st-ht-row' + stCls + '" data-st="hist-jump-' + it.idx + '" title="' + esc(it.title) + '">' +
          '<span class="st-ht-rail"><i class="st-ht-dot"></i></span>' +
          '<span class="st-ht-main">' +
            '<span class="st-ht-top"><span class="st-ht-title">' + esc(it.title) + '</span>' +
            (it.at ? '<span class="st-ht-time">' + htClock(it.at) + "</span>" : "") + "</span>" +
            (chips.length ? '<span class="st-ht-meta">' + chips.join('<span class="st-ht-mid">·</span>') + "</span>" : "") +
          "</span></button>";
      }).join("") + "</div>";
    }
    return '<div class="st-ht">' + bar + body + "</div>";
  }
  function sideBody(tw, S) {
    var sc = S.side.querySelector(".st-scomp");
    if (sc && !sc.hidden) { sc.hidden = true; S.sideShown = false; }
    S.side.classList.remove("chat");
    var AP = agentPaneFor(tw), aid = AP && AP.program.agentId, nm = agentName(aid);
    var hdr = S.side.querySelector(".st-sidehdr");
    bindCopyHost(hdr);
    var lab = S.side.querySelector(".st-sagent");
    if (!lab) { lab = document.createElement("span"); lab.className = "st-sagent"; hdr.prepend(lab); }
    var displayName = nm || aid || "";
    var lh = aid ? '<span class="st-cut">' + esc(displayName) + "</span>" : "";
    if (lab.dataset.h !== lh) { lab.dataset.h = lh; lab.innerHTML = lh; }
    lab.hidden = !aid;
    lab.classList.toggle("away", !!aid && AP !== tw.ws.active);
    lab.classList.toggle("busy", !!window.TSU_BROWSER?.tabActive(AP)); // 在跑：标志是橙的；闲着是灰的
    var nameCopy = hdr.querySelector(".st-scopy-name");
    if (!nameCopy) {
      nameCopy = document.createElement("button");
      nameCopy.type = "button";
      nameCopy.tabIndex = -1;
      nameCopy.className = "st-scopy st-scopy-name";
      nameCopy.innerHTML = COPY_ICO;
      hdr.appendChild(nameCopy);
    }
    nameCopy.hidden = !aid || !displayName;
    nameCopy.dataset.copyVal = displayName;
    nameCopy.dataset.copyLabel = enUI() ? "name" : "名称";
    nameCopy.title = enUI() ? "Copy name" : "复制名称";
    var metaEl = S.side.querySelector(".st-smeta");
    if (metaEl) metaEl.hidden = true;
    var metaView = S.side.querySelector(".st-meta-view");
    var isMetaTab = sideLv() === "meta";
    var sb = S.side.querySelector(".st-sbody");
    if (isMetaTab && metaView) {
      if (metaEl) metaEl.hidden = true;
      sb.hidden = true;
      metaView.hidden = false;
      bindCopyHost(metaView);
      var mvh = sessionMetaDetailHtml(AP, aid);
      if (metaView.dataset.h !== mvh) { metaView.dataset.h = mvh; metaView.innerHTML = mvh; }
      return;
    }
    if (metaView) metaView.hidden = true;
    var timeline = aid && AP ? historyTimelineHtml(AP, aid) : "";
    var showFam = localStorage.getItem("st-hist-fam") === "1";
    var fam = showFam && familyHost() === "side" && AP ? familyHtml(AP, subsInFoot(tw) ? ["todo", "bg"] : null) : "";
    var enEmpty = enUI();
    var empty = aid ? "" :
      '<div class="st-empty st-noag"><div>' + (enEmpty ? "No open session" : "没有打开的会话") + '</div><div class="st-dim">' + (enEmpty ? "Open or start a session to browse turns and jump straight to milestones." : "打开或新建一个会话，这里会显示每轮时间线并支持一键跳转。") + "</div>" + (!window.TSU_CONNECTORS || TSU_CONNECTORS.on("paimon") ? '<button type="button" class="st-btn" data-st="new-agent">' + (enEmpty ? "New Agent" : "新建 Agent") + "</button>" : "") + "</div>";
    var html = (S.previewImg ? '<div class="st-sec st-prev"><div class="st-prevh"><span class="st-cut">预览 · ' + esc(S.previewImg.title || "") + '</span><span class="st-fill"></span><span class="st-x" data-st="preview-close" title="关闭预览">×</span></div><div class="st-prevb"><img src="' + esc(S.previewImg.src) + '" alt=""></div></div>' : "") +
      (timeline || fam ? timeline + fam : (S.previewImg ? "" : empty));
    sb.hidden = false;
    if (S.sideHtml !== html && !famPress) { var top = sb.scrollTop; S.sideHtml = html; sb.innerHTML = html; applyFold(sb); sb.scrollTop = top; }
  }
  // 正按在「任务」一家子或时间线上：先不换内容（每秒重画一次用时；这时换了，这一下点击就丢了）
  var famPress = false;
  document.addEventListener("pointerdown", function (e) { famPress = !!(e.target && e.target.closest && e.target.closest(".st-fam, .st-ht")); }, true);
  ["pointerup", "pointercancel"].forEach(function (t) { document.addEventListener(t, function () { setTimeout(function () { famPress = false; }, 0); }, true); });
  // 新建一个 agent，在新标签页里开（同标签栏「+」里的「新建 Agent」；Claude App 风格是开一张新会话的草稿）
  function newAgent(tw) {
    if (root.classList.contains("st-os-claude") && window.TSU_CLAUDEAPP && TSU_CLAUDEAPP.newSession) return TSU_CLAUDEAPP.newSession();
    var A = window.TSU_AGENTS;
    if (!A || !A.create || !tw || !tw.side || !tw.side.open) return;
    var ag = A.create({});
    if (ag && ag.id) tw.side.open(ag.id, "tab");
  }
  function render(tw) {
    if (!tw || !tw.open || !termapp()) return;
    if (!tw.stViewBack) {
      tw.stViewBack = true;
      if (tw.side && tw.side.takeLegacyTabsPref && tw.side.takeLegacyTabsPref()) { L.leftView = "tabs"; saveL(); }
      var initV = (L.leftView && (L.leftView === "tabs" || L.leftView === "agents" || VIEWS[L.leftView] || /^(search|extensions)$/.test(L.leftView))) ? L.leftView : "agents";
      tw.stView = initV;
      if (tw.side && tw.side.setView) tw.side.setView(initV);
      setTimeout(function () { showView(tw, initV, false, true); }, 0);
    }
    var S = parts(tw), P = tw.ws.active, els = list(P);
    if (tw.sideForce && tw.sideForce !== P) tw.sideForce = null; // 离开了点开过侧栏的那一页：下次再来照旧收起
    var sideV = sideVis(tw);
    // 右侧栏
    S.mid.classList.toggle("st-aside-on", sideV);
    S.lab.classList.toggle("st-aside-on", sideV);
    // 辅助侧栏的两层：Agent（下面原来那些）/ 全局（全局助手，globalagent.js 挂进 .st-sglob）
    // 辅助侧栏只有 agent 这一级（跟着的那个 agent 的任务、后台任务）；全局助手在面板的「助手」视图里。没有 Agent / 全局 的切换
    var lvG = false, gh = S.side.querySelector(".st-sglob");
    if (L.side) {
      var hb0 = S.side.querySelector('[data-st="side-views"]');
      if (!hb0.innerHTML) hb0.innerHTML = ICO.more;
      S.side.classList.toggle("st-lv-global", lvG);
      var curLv = sideLv() === "meta" ? "side-lv-meta" : "side-lv-agent";
      S.side.querySelectorAll(".st-sidelv > button").forEach(function (b) { b.classList.toggle("on", b.dataset.st === curLv); });
      gh.hidden = !lvG;
    }
    // 一块出错不连累别的（后面的标题栏布局按钮、面包屑照样画）；错还是报出去
    var later = function (e) { setTimeout(function () { throw e; }, 0); };
    try {
      if (lvG) {
        S.side.querySelector(".st-sbody").hidden = true;
        var sag = S.side.querySelector(".st-sagent");
        if (sag) sag.hidden = true;
        var sc = S.side.querySelector(".st-scomp");
        if (!sc.hidden) { sc.hidden = true; S.sideShown = false; }
        TSU_GLOBAL.mount(tw, gh);
      } else if (L.side) {
        sideBody(tw, S);
      }
      // 「Agent 活动」挪到了右侧栏：在它下面（窄的版式，一行一个会话）
      var sa = S.side.querySelector(".st-sact");
      if (sa) {
        var onS = L.actAt === "side" && sideVis(tw) && !lvG && !!window.TSU_TRACE, spl = S.side.querySelector(".st-sactsplit");
        if (sa.hidden === onS) sa.hidden = !onS;
        if (spl && spl.hidden === onS) spl.hidden = !onS;
        if (L.actH && !sa.classList.contains("sized")) { sa.classList.add("sized"); sa.style.height = L.actH + "px"; }
        if (onS) TSU_TRACE.render(sa);
      }
    } catch (e) { later(e); }
    statusBar(tw, S, P, els);
    try { renderPanel(tw); } catch (e) { later(e); }
    try { syncAct(tw); } catch (e) { later(e); }
    layBar(tw);
    crumbs(tw);
    syncWorkspaceMinSize(tw, S);
  }
  // 非聚焦模式下窗口最小宽高 = 聚焦内容区最小宽高（380×300）+ 当前可见外围区（活动栏、主侧栏、辅助侧栏、顶栏、状态栏）
  var lastMinSig = "", minSizeRaf = 0;
  function bindMinSizeWatch(tw, S) {
    var lab = (S && S.lab) || (tw && tw.el && tw.el.querySelector(".tlab"));
    if (!lab || lab._minWatched) return;
    lab._minWatched = true;
    var kick = function () { syncWorkspaceMinSize(tw, parts(tw)); };
    try {
      var mo = new MutationObserver(kick);
      mo.observe(lab, { attributes: true, attributeFilter: ["class", "style"] });
      var pan = tw.el.querySelector(".st-panel");
      if (pan) mo.observe(pan, { attributes: true, attributeFilter: ["class", "style"] });
      var st = tw.el.querySelector(".st-status");
      if (st) mo.observe(st, { attributes: true, attributeFilter: ["hidden", "style"] });
    } catch (e) {}
    try {
      if (typeof ResizeObserver === "function") {
        var ro = new ResizeObserver(kick);
        [".st-act", ".tside", ".st-aside", ".st-panel"].forEach(function (sel) {
          var n = tw.el.querySelector(sel);
          if (n) ro.observe(n);
        });
      }
    } catch (e) {}
  }
  function syncWorkspaceMinSize(tw, S) {
    if (!tw || !tw.el) return;
    bindMinSizeWatch(tw, S);
    if (!window.nadosNative?.local || root.classList.contains("st-focus") || root.classList.contains("st-phone")) return;
    if (minSizeRaf) cancelAnimationFrame(minSizeRaf);
    minSizeRaf = requestAnimationFrame(function () {
      minSizeRaf = 0;
      if (!tw || !tw.open || root.classList.contains("st-focus")) return;
      var el = tw.el, lab = (S && S.lab) || el.querySelector(".tlab");
      var ecol = el.querySelector(".st-ecol");
      var ecolR = ecol ? ecol.getBoundingClientRect() : null;
      var wOf = function (node) { return node && node.offsetParent ? Math.round(node.getBoundingClientRect().width) : 0; };
      var hOf = function (node) { return node && node.offsetParent ? Math.round(node.getBoundingClientRect().height) : 0; };
      var sideHidden = !!(lab && (lab.classList.contains("off") || lab.classList.contains("ts-drawer")));
      var asideShown = !!(lab && lab.classList.contains("st-aside-on"));
      var actW = wOf(el.querySelector(".st-act"));
      var sideW = sideHidden ? 0 : (wOf(el.querySelector(".tside")) + wOf(el.querySelector(".ts-grip")) + 6);
      var asideW = asideShown ? (wOf(el.querySelector(".st-aside")) + wOf(el.querySelector(".tlab > .st-grip"))) : 0;
      var padX = lab ? Math.round((parseFloat(getComputedStyle(lab).paddingLeft) || 0) + (parseFloat(getComputedStyle(lab).paddingRight) || 0) + 4) : 12;
      var fallbackChromeW = actW + sideW + asideW + padX;
      var chromeW = (ecolR && ecolR.width > 382) ? Math.max(0, Math.round(innerWidth - ecolR.width)) : fallbackChromeW;
      var barH = hOf(el.querySelector(".bar"));
      var statusH = hOf(el.querySelector(".st-status"));
      var panelNode = el.querySelector(".st-panel.on");
      var panelH = panelNode && panelNode.offsetParent ? Math.min(160, hOf(panelNode)) : 0;
      var padY = lab ? Math.round((parseFloat(getComputedStyle(lab).paddingTop) || 0) + (parseFloat(getComputedStyle(lab).paddingBottom) || 0) + 4) : 8;
      var fallbackChromeH = barH + statusH + panelH + padY;
      var chromeH = (ecolR && ecolR.height > 302) ? Math.max(0, Math.round(innerHeight - ecolR.height)) : fallbackChromeH;
      var minW = 380 + chromeW;
      var minH = 300 + chromeH;
      var sig = minW + "x" + minH;
      if (sig === lastMinSig) return;
      lastMinSig = sig;
      nadosNative.call("window.minSize", { w: minW, h: minH }).catch(function () {});
    });
  }
  function kickMinSize() {
    var tw = window.TSU_TERM && TSU_TERM.front && TSU_TERM.front();
    if (tw) syncWorkspaceMinSize(tw, parts(tw));
  }
  document.addEventListener("studio-focus-group", function () { lastMinSig = ""; setTimeout(kickMinSize, 30); });
  window.addEventListener("pointerup", function () { setTimeout(kickMinSize, 0); }, true);
  window.addEventListener("resize", kickMinSize);
  // ---- 状态栏右侧的系统读数，右键可逐项显示或隐藏。
  //   App 里两秒问一次原生（system.load：不起进程）；老版本的 App、Linux 版用一条很轻的命令兜底。Mac 后台只保留低频采样，状态栏关着时不读 ----
  const RATE_KEYS = ["diskIO", "networkIO"];
  const STATS = [
    ["cpu", "处理器", "CPU"], ["gpu", "图形处理器", "GPU"], ["mem", "内存", "Memory"],
    ["disk", "磁盘剩余", "Disk Free"], ["diskIO", "磁盘读写", "Disk Read / Write"],
    ["networkIO", "网络上行与下行", "Network Upload / Download"], ["battery", "电池", "Battery"]
  ];
  const LOAD = { v: null, busy: false, prev: null, rates: {}, battery: null, nextBattery: 0, readingBattery: false };
  function statAvailable(key) {
    if (key === "battery") return !!LOAD.battery;
    return !RATE_KEYS.includes(key) || !!appInfo?.systemIO;
  }
  function statsOn(includeUnavailable = false) {
    // Keep the existing selection (including a hidden battery) when adding rates.
    const saved = getv("statusStats"), rates = getv("statusRates");
    return STATS.map(x => x[0]).filter(key => {
      if (!includeUnavailable && !statAvailable(key)) return false;
      if (RATE_KEYS.includes(key)) return !Array.isArray(rates) || rates.includes(key);
      return !Array.isArray(saved) || saved.includes(key);
    });
  }
  // Use a separate baseline per window and device. A new drive, an interface
  // reset or a long pause should never show as a burst of traffic.
  function byteRates(key, devices, now, maxInterval) {
    const previous = LOAD.rates[key];
    if (key === "networkIO" && (!devices || !previous || now <= previous.time || now - previous.time > maxInterval))
      networkSamples.length = 0;
    if (!devices) { delete LOAD.rates[key]; return null; }
    const seconds = previous ? (now - previous.time) / 1000 : 0;
    if (previous && seconds >= 0 && seconds < .1) return LOAD.v?.[key] || null;
    LOAD.rates[key] = { time: now, devices };
    if (!previous || seconds <= 0 || seconds > maxInterval / 1000) return null;
    const totals = [0, 0];
    for (const [id, pair] of Object.entries(devices)) {
      const before = previous.devices[id];
      if (!before) continue;
      for (let i = 0; i < 2; i++) {
        let delta = pair[i] - before[i];
        // Some macOS interfaces expose only the low word even in if_data64.
        if (key === "networkIO" && before[i] >= 0xc0000000 && before[i] < 0x100000000 && pair[i] < 0x40000000) delta += 0x100000000;
        if (delta > 0) totals[i] += delta / seconds;
      }
    }
    if (key === "networkIO") {
      networkSamples.push({start:previous.time, end:now, rates:totals});
      const since = now - 6000;
      while (networkSamples[0].end <= since) networkSamples.shift();
      const elapsed = now - Math.max(since, networkSamples[0].start);
      return totals.map((_, i) => networkSamples.reduce((sum, s) =>
        sum + s.rates[i] * (s.end - Math.max(since, s.start)), 0) / elapsed);
    }
    return totals;
  }
  // Battery changes much less often than CPU. Keep the last sample when
  // unchecked so it can still be re-enabled from the menu.
  function sampleBattery() {
    if (LOAD.readingBattery || Date.now() < LOAD.nextBattery || !appInfo?.commands?.includes("system.status")) return;
    if (LOAD.battery && !statsOn().includes("battery")) return;
    LOAD.readingBattery = true;
    window.nadosNative.call("system.status", {}).then(status => {
      const battery = status?.battery;
      LOAD.battery = Number.isFinite(battery?.level) ? battery : null;
      LOAD.nextBattery = Date.now() + (LOAD.battery ? 15000 : 300000);
      allWins().forEach(statusSoon);
    }).catch(() => { LOAD.nextBattery = Date.now() + 30000; })
      .finally(() => { LOAD.readingBattery = false; });
  }
  var enUI = function () { return !!(window.TSU_I18N && TSU_I18N.lang && TSU_I18N.lang() === "en"); };
  // Keep one sampler while the status bar is visible. Each line on stdin requests
  // one sample, so hiding the window never leaves a polling loop in PowerShell.
  let windowsSampler, samplePending;
  const windowsSampleCommand = `
    while ($mode = [Console]::ReadLine()) {
      $values = @{}
      if ($mode -ne 'basic') {
        $engines = @{}
        foreach ($row in (Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine -Property Name,UtilizationPercentage -ErrorAction SilentlyContinue)) {
          if ($row.Name -match '^pid_[0-9]+_(luid_.+_phys_[0-9]+_eng_[0-9]+)_engtype_') {
            $engine = $Matches[1]
            $engines[$engine] += [double]$row.UtilizationPercentage
          }
        }
        if ($engines.Count) { $values.gpu = [math]::Min(100.0,[double](($engines.Values | Measure-Object -Maximum).Maximum)) }
      }
      if ($mode -ne 'gpu') {
        $cpu = Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor -Filter "Name='_Total'" -ErrorAction SilentlyContinue
        if ($cpu) { $values.cpu = $cpu.PercentProcessorTime }
        $os = Get-CimInstance Win32_OperatingSystem -Property TotalVisibleMemorySize,FreePhysicalMemory -ErrorAction SilentlyContinue
        if ($os) { $values.memTotal = $os.TotalVisibleMemorySize * 1024; $values.memUsed = ($os.TotalVisibleMemorySize - $os.FreePhysicalMemory) * 1024 }
        $drive = [IO.DriveInfo]::new($env:SystemDrive)
        if ($drive.IsReady) { $values.diskFree = $drive.AvailableFreeSpace; $values.diskTotal = $drive.TotalSize }
      }
      [Console]::WriteLine((ConvertTo-Json -Compress -InputObject $values))
    }`;
  function stopWindowsSampler() {
    const worker = windowsSampler;
    windowsSampler = null;
    samplePending?.finish({});
    if (worker) worker.kill();
  }
  function readWindowsSample(mode) {
    if (samplePending) return samplePending.promise;
    if (!windowsSampler) {
      let buffer = "";
      const worker = LOC().proc({argv:["powershell.exe","-NoProfile","-NonInteractive","-Command",windowsSampleCommand]}, (chunk, stderr) => {
        if (stderr || windowsSampler !== worker) return;
        buffer += chunk;
        const newline = buffer.indexOf("\n");
        if (newline < 0) return;
        const line = buffer.slice(0,newline); buffer = buffer.slice(newline+1);
        try { samplePending?.finish(JSON.parse(line)); } catch (_) { samplePending?.finish({}); }
      }, () => { if (windowsSampler === worker) { windowsSampler = null; samplePending?.finish({}); } });
      windowsSampler = worker;
    }
    let finish;
    const promise = new Promise(resolve => { finish = resolve; });
    const timeout = setTimeout(stopWindowsSampler,15000);
    samplePending = {promise, finish(value) { clearTimeout(timeout); samplePending = null; finish(value); }};
    const active = windowsSampler;
    active.write(mode+"\n").catch(() => { if (windowsSampler === active) stopWindowsSampler(); });
    return promise;
  }
  const statHistory = Object.fromEntries(STATS.map(([key]) => [key, []]));
  const networkSamples = [];
  const statNames = {cpu:"CPU", gpu:"GPU", mem:"Mem", disk:"Disk", battery:"Battery"};
  // Bound writes to one hour-sized shard. Keep recent raw samples for short sessions.
  const hourMs = 3600000;
  let statStore, lastSave = 0, historyFile = "", restoring = false, writing = false, lastBackup = 0, archivedUntil = 0;
  // Keep a bounded disk copy independent of WebKit's origin and cache.
  async function restoreStatFile(store) {
    const local = LOC();
    if (!local || window.nadosNative?.remote || !local.ready) return;
    restoring = true;
    try {
      const host = await local.ready;
      if (store !== statStore || !host?.home || window.nadosNative?.platform !== "macos") return;
      const path = host.home + "/Library/Application Support/Vibing Studio/resource-history-v1.json";
      historyFile = path;
      const saved = JSON.parse(new TextDecoder().decode(await local.read(path, {max:4000000})));
      if (store !== statStore) return;
      const now = Date.now();
      for (const [key, samples] of Object.entries(statHistory)) {
        if (!Array.isArray(saved?.[key])) continue;
        const merged = new Map(samples.map(s => [s.time,s]));
        for (const row of saved[key]) {
          if (!Array.isArray(row) || !row.every(Number.isFinite)) continue;
          const [time,...rates] = row;
          if (time > now-24*hourMs && time <= now && rates.length === (RATE_KEYS.includes(key) ? 2 : 1)) {
            lastBackup = Math.max(lastBackup, time);
            if (!merged.has(time)) merged.set(time,{time,rates});
          }
        }
        statHistory[key] = Array.from(merged.values()).sort((a,b) => a.time-b.time);
      }
      archivedUntil = 0;
      const chart = popEl?.querySelector(".st-io-chart");
      if (chart) updateStatCharts(chart);
    } catch (_) { /* First launch or missing backup. Keep the hourly cache. */ }
    finally {
      if (store === statStore) {
        restoring = false;
        if (Date.now()-lastBackup >= 60000) backupStats(Date.now());
      }
    }
  }
  function backupStats(now) {
    if (!historyFile || restoring || writing || !Object.values(statHistory).some(a => a.length)) return;
    const data = {};
    for (const [key,samples] of Object.entries(statHistory)) {
      data[key] = samples.map(s => [s.time,...s.rates.map(Math.round)]);
    }
    writing = true;
    LOC().write(historyFile, JSON.stringify(data)).then(() => { lastBackup = now; },
      err => console.warn("Resource history write failed",err)).finally(() => { writing = false; });
  }
  function restoreStats(now) {
    const store = LOC()?.hostKey?.("st-stats-v1") || "st-stats-v1";
    if (store === statStore) return;
    statStore = store;
    historyFile = "";
    archivedUntil = lastBackup = lastSave = 0;
    restoreStatFile(store);
    for (const samples of Object.values(statHistory)) samples.length = 0;
    for (let h = Math.floor(now/hourMs)-24; h <= Math.floor(now/hourMs); h++) {
      try {
        const saved = JSON.parse(localStorage.getItem(store + ":" + h%25) || "null");
        if (saved?.hour !== h) continue;
        for (const [key, samples] of Object.entries(statHistory)) {
          for (const [time, ...rates] of saved[key] || []) {
            if (time > now-24*hourMs && time <= now && rates.every(Number.isFinite) &&
                rates.length === (RATE_KEYS.includes(key) ? 2 : 1)) samples.push({time,rates});
          }
        }
      } catch (_) {}
    }
  }
  function saveStats(now) {
    if (!statStore || now === lastSave) return;
    const hour = Math.floor(now/hourMs), saved = {hour};
    for (const [key, samples] of Object.entries(statHistory)) {
      saved[key] = [];
      for (let i = samples.length-1; i >= 0 && samples[i].time >= hour*hourMs; i--)
        saved[key].push([samples[i].time, ...samples[i].rates.map(Math.round)]);
      saved[key].reverse();
    }
    try { localStorage.setItem(statStore + ":" + hour%25, JSON.stringify(saved)); } catch (_) {}
    lastSave = now;
    if (now-lastBackup >= 60000) backupStats(now);
  }
  window.addEventListener("pagehide", () => saveStats(Date.now()));
  function recordStats(now, on, v) {
    restoreStats(now);
    const archive = Math.floor((now-300000)/30000)*30000;
    const values = {cpu:v.cpu, gpu:v.gpu, mem:v.memUsed, disk:v.diskFree, battery:LOAD.battery?.level,
      diskIO:v.diskIO, networkIO:v.networkIO};
    for (const [key, value] of Object.entries(values)) {
      const samples = statHistory[key];
      if (on.includes(key) && value != null) {
        const rates = Array.isArray(value) ? value : [value];
        if (rates.every(Number.isFinite) && now > (samples.at(-1)?.time || 0)) samples.push({time:now,rates});
      }
      while (samples.length && samples[0].time < now - 24*hourMs) samples.shift();
      // Archive complete buckets with the same averages shown in the 1h view.
      // Dropping all but the last reading changed the shape five minutes later.
      if (archive > archivedUntil && samples.length > 1) {
        let end = samples.length;
        while (end && samples[end-1].time >= archive) end--;
        let start = end;
        while (start && samples[start-1].time >= archivedUntil) start--;
        if (end-start > 1) {
          const kept = chartSamples(samples.slice(start,end),30000);
          samples.splice(start,end-start,...kept.map(({time,rates}) => ({time,rates})));
        }
      }
    }
    archivedUntil = archive;
    if (now-lastSave >= 10000 || Math.floor(now/hourMs) !== Math.floor(lastSave/hourMs)) saveStats(now);
    if (lastBackup && now-lastBackup < 10000 && on.some(k => statHistory[k]?.length === 1 && statHistory[k][0].time === now)) backupStats(now);
    const chart = popEl?.querySelector(".st-io-chart");
    if (chart) updateStatCharts(chart);
  }
  function pauseLoad(keepPinned = false) {
    networkSamples.length = 0;
    if (popEl?.statAnchor && !(keepPinned && popEl.pinned)) closePop();
    LOAD.rates = {};
    stopWindowsSampler();
  }
  let nextHiddenSample = 0;
  document.addEventListener("visibilitychange", () => {
    nextHiddenSample = 0;
    if (document.hidden) {
      saveStats(Date.now());
      backupStats(Date.now());
      pauseLoad(true);
    } else loadTick();
  });
  function loadTick() {
    if (LOAD.busy) return;
    var N = window.nadosNative, cmds = (appInfo && appInfo.commands) || [];
    const background = document.hidden || !allWins().some(w => w.st?.status?.offsetParent);
    if (!termapp() || !getv("statusBar") || (background &&
        (N?.platform !== "macos" || N.remote || !cmds.includes("system.load")))) {
      pauseLoad(background && getv("statusBar"));
      return;
    }
    if (background && Date.now() < nextHiddenSample) return;
    nextHiddenSample = background ? Date.now() + 15000 : 0;
    if (N && N.call && !appInfo) { LOAD.busy = true; nativeInfo().then(function () { LOAD.busy = false; loadTick(); }); return; }
    if (N?.call) sampleBattery();
    const on = statsOn();
    if (!on.length) { pauseLoad(); return; }
    if (on.every(k => k === "battery")) {
      stopWindowsSampler();
      recordStats(Date.now(), on, {});
      return;
    }
    const nativeLoad = N?.call && cmds.includes("system.load");
    let p;
    if (N?.platform === "windows" && LOC()?.proc) {
      const gpu = on.includes("gpu");
      if (nativeLoad && !gpu) stopWindowsSampler();
      p = nativeLoad ? Promise.all([N.call("system.load"), gpu ? readWindowsSample("gpu") : {}]).then(([basic, extra])=>Object.assign(basic,extra))
        : readWindowsSample(gpu ? "all" : "basic");
    } else p = nativeLoad ? N.call("system.load", {diskIO: on.includes("diskIO"), networkIO: on.includes("networkIO")}) : LOC()?.exec ? loadByShell() : null;
    if (!p) return;
    LOAD.busy = true;
    p.then(function (v) {
      if (!v || !getv("statusBar")) return;
      // Wall time includes Mac sleep. Discard that gap instead of attributing
      // all traffic during sleep to the first tick after waking.
      const now = Date.now();
      let warm = !LOAD.v && v.cpu == null && nativeLoad;
      for (const key of RATE_KEYS) {
        const counters = v[key];
        v[key] = byteRates(key, counters, now, background ? 25000 : 8000);
        if (counters && !v[key]) warm = true;
      }
      recordStats(now, on, v);
      if (warm && !background) setTimeout(loadTick, 300);
      if (v.cpu == null && LOAD.v?.cpu != null) v.cpu = LOAD.v.cpu;
      LOAD.v = v;
      if (background && !popEl?.statAnchor) return;
      allWins().forEach(function (w) { statusSoon(w); });
    }, function () {}).finally(function () { LOAD.busy = false; });
  }
  setInterval(loadTick, 2000);
  // 兜底：一条命令读全（macOS：ps 的 CPU 加起来、vm_stat、df、ioreg 的 GPU；Linux：/proc/stat 两次之间的差、/proc/meminfo、df、有 nvidia-smi 就读 GPU）
  function loadByShell() {
    if (/Windows/.test(navigator.userAgent)) return Promise.resolve(null);
    var linux = /Linux/.test(navigator.userAgent) && !/Mac/.test(navigator.platform || "");
    var cmd = linux ? "head -1 /proc/stat; grep -E '^(MemTotal|MemAvailable):' /proc/meminfo; echo __DF; df -kP / | tail -1; command -v nvidia-smi >/dev/null 2>&1 && { echo __GPU; nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits 2>/dev/null | head -1; }"
      : "echo __NCPU; sysctl -n hw.ncpu; echo __PS; ps -A -o %cpu= | awk '{s+=$1} END {print s}'; echo __MEM; sysctl -n hw.memsize; vm_stat; echo __DF; df -kP / | tail -1; echo __GPU; ioreg -r -d 1 -w 0 -c IOAccelerator 2>/dev/null | grep -o '\"Device Utilization %\"=[0-9]*' | head -1";
    return LOC().exec({ cmd: cmd }).then(function (r) {
      var o = String((r && (r.out || r.stdout)) || ""), v = {}, num = function (re) { var m = re.exec(o); return m ? +m[1] : null; };
      var dfl = (/__DF\n(.*)/.exec(o) || [])[1], dfc = dfl ? dfl.trim().split(/\s+/) : [];
      if (dfc.length >= 4) { v.diskFree = +dfc[3] * 1024; v.diskTotal = +dfc[1] * 1024; }
      var g = /__GPU\n\D*(\d+)/.exec(o); if (g) v.gpu = +g[1];
      if (linux) {
        var c = /^cpu\s+(.*)$/m.exec(o);
        if (c) { var t = c[1].trim().split(/\s+/).map(Number), tot = t.reduce(function (a, b) { return a + b; }, 0), idle = (t[3] || 0) + (t[4] || 0); if (LOAD.prev && tot > LOAD.prev[0]) v.cpu = Math.round((1 - (idle - LOAD.prev[1]) / (tot - LOAD.prev[0])) * 1000) / 10; LOAD.prev = [tot, idle]; }
        var mt = num(/MemTotal:\s+(\d+)/), ma = num(/MemAvailable:\s+(\d+)/);
        if (mt) { v.memTotal = mt * 1024; if (ma != null) v.memUsed = (mt - ma) * 1024; }
      } else {
        var nc = num(/__NCPU\n(\d+)/), ps = num(/__PS\n([\d.]+)/); if (nc && ps != null) v.cpu = Math.min(100, Math.round(ps / nc * 10) / 10);
        var pg = num(/page size of (\d+) bytes/) || 16384, pv = function (k) { var m = new RegExp(k + ":\\s+(\\d+)").exec(o); return m ? +m[1] : 0; };
        v.memTotal = num(/__MEM\n(\d+)/) || null;
        v.memUsed = (Math.max(0, pv("Anonymous pages") - pv("Pages purgeable")) + pv("Pages wired down") + pv("Pages occupied by compressor")) * pg;
      }
      return v;
    });
  }
  function rateText(bytes) {
    if (bytes > 0 && bytes < 10000) return "<0.01";
    const mb = bytes / 1e6;
    return mb.toFixed(mb >= 1000 ? 0 : mb >= 100 ? 1 : 2);
  }
  // Fixed wall-clock buckets keep earlier points still as new samples arrive.
  // Never average across a suspension or draw through a missing interval.
  function chartSamples(history, interval) {
    const result = [];
    let last, bucket;
    for (const s of history) {
      const gap = last && s.time - last.time > 65000;
      const id = Math.floor(s.time / interval);
      if (!bucket || gap || bucket.id !== id) {
        bucket = {id, time:s.time, rates:s.rates.slice(), count:1, gap};
        result.push(bucket);
      } else {
        bucket.count++;
        bucket.time = s.time;
        for (let i=0; i<s.rates.length; i++) bucket.rates[i] += (s.rates[i]-bucket.rates[i]) / bucket.count;
      }
      last = s;
    }
    return result;
  }
  function statScale(key, samples, previous) {
    const values = samples.flatMap(s => s.rates);
    const high = Math.max(0, ...values);
    let min = 0, max = 100;
    if (key === "mem" || key === "disk") {
      const unit = 1024 ** 3;
      const low = Math.min(high, ...values);
      const center = Math.round((high+low) / unit) * unit / 2;
      const half = Math.max(key === "mem" ? 1.5 : 1, Math.ceil((high-low)/unit*1.2 + .5) / 2) * unit;
      min = Math.max(0, center-half);
      max = center+half;
    } else if (RATE_KEYS.includes(key)) {
      const step = 10 ** Math.floor(Math.log10(Math.max(10000, high)));
      max = [1,2,5,10,20].find(n => n*step >= high*1.05)*step;
    }
    if (previous && values.length) {
      if (Math.min(...values) >= previous.yMin && high <= previous.yMax) return previous;
      min = Math.min(min, previous.yMin);
      max = Math.max(max, previous.yMax);
    }
    return {yMin:min, yMax:max};
  }
  function updateStatCharts(stack) {
    const on = statsOn();
    const selected = stack.dataset.stat;
    const keys = selected === "more" ? RATE_KEYS : [selected];
    if (!keys.some(k => on.includes(k))) return closePop();
    const mode = stack.dataset.range;
    const spanMs = mode === "24h" ? 24*hourMs : mode === "1h" ? hourMs : 300000;
    const interval = mode === "24h" ? 600000 : mode === "1h" ? 30000 : 4000;
    const end = Date.now();
    for (const key of keys) {
      const prev = stack.querySelector('[data-series="' + key + '"]');
      if (!on.includes(key)) { prev?.remove(); continue; }
      const same = prev?.dataset.range === mode;
      if (same && prev.matches(".is-scrub, :has(button:active)")) continue;
      const history = statHistory[key].filter(s => s.time >= end-spanMs);
      const last = history.at(-1);
      const now = last && end-last.time < 8000 ? last.time : end;
      const samples = chartSamples(history, interval);
      const paired = RATE_KEYS.includes(key);
      const names = key === "diskIO" ? ["R", "W"] : ["↑", "↓"];
      const rate = (i, v) => names[i] + " " + (v == null ? "—" : rateText(v));
      const bytes = key === "mem" || key === "disk";
      const format = v => bytes ? (v / 1073741824).toFixed(2) + " GB" : Math.round(v) + "%";
      const points = i => samples.map(s => ({t:s.time, v:s.rates[i], gap:s.gap}));
      const scale = statScale(key, samples, same && prev.statScale);
      const clock = t => new Date(t).toTimeString().slice(0,8);
      const ticks = (mode === "5m" ? [0,.2,.4,.6,.8,1] : [0,.25,.5,.75,1]).map(frac => ({
        frac, align:frac === 0 ? "l" : frac === 1 ? "r" : "",
        label:frac === 1 ? "now" : clock(now - (1-frac)*spanMs).slice(0, 5)
      }));
      const card = TSU_TERM.timelineCard({
        mode, switchOnPlot:false, choices:[["5m","5m"],["1h","1h"],["24h","24h"]],
        onSelect(next) {
          stack.dataset.range = next;
          try { localStorage.setItem("st-stat-range:" + selected, next); } catch (_) {}
          updateStatCharts(stack);
        },
        pts:points(0), secondary:paired ? points(1) : null, now, dataEnd:last?.time ?? now,
        tStart:now-spanMs, spanMs, ticks, snap:true,
        label:paired ? (key === "diskIO" ? "Disk" : "Network") : statNames[key],
        ...scale, gapMs:Infinity,
        fmtVal:paired ? (a,b) => rate(0,a) + "  " + rate(1,b) + " MB/s" : format,
        fmtTime:clock
      }, prev);
      card.statScale = last ? scale : null;
      card.dataset.range = mode;
      card.dataset.series = key;
      if (paired) {
        let readout = card.querySelector(".st-stat-readout");
        if (!readout) {
          readout = document.createElement("div");
          readout.className = "st-stat-readout";
          readout.innerHTML = '<span class="qt-series-0"></span><span class="qt-series-1"></span>';
          card.append(readout);
        }
        names.forEach((_, i) => { readout.children[i].textContent = rate(i, last?.rates[i]) + " MB/s"; });
      }
      if (!prev) stack.append(card);
    }
    if (popEl?.contains(stack)) popEl.placeStat();
  }
  let previewTimer = 0, leaveTimer = 0;
  function cancelStatPreview() {
    clearTimeout(previewTimer);
    clearTimeout(leaveTimer);
  }
  function dismissStatPreview() {
    cancelStatPreview();
    if (popEl?.statAnchor && !popEl.pinned) closePop();
  }
  function previewStat(e) {
    const button = e.target.closest("[data-stat]");
    if (!button || button.contains(e.relatedTarget) || e.pointerType === "touch" || e.buttons) return;
    if (popEl && (!popEl.statAnchor || popEl.pinned)) return;
    cancelStatPreview();
    if (popEl?.statAnchor === button) return;
    previewTimer = setTimeout(() => {
      if (button.isConnected && button.matches(":hover") && (!popEl || popEl.statAnchor && !popEl.pinned))
        openStatChart(button, false);
    }, popEl ? 65 : 140);
  }
  function leaveStat(e) {
    const anchor = e.target.closest("[data-stat]") || e.currentTarget;
    if (anchor.contains(e.relatedTarget)) return;
    cancelStatPreview();
    if (popEl?.statAnchor && !popEl.pinned)
      leaveTimer = setTimeout(dismissStatPreview, 180);
  }
  function openStatChart(button, pin) {
    if (popEl?.statAnchor === button) {
      cancelStatPreview();
      if (pin && popEl.pinned) return closePop();
      if (pin) popEl.pinned = true;
      return popEl;
    }
    cancelStatPreview();
    const stack = document.createElement("div");
    stack.className = "st-io-chart qt-charts";
    stack.dataset.stat = button.dataset.stat;
    stack.dataset.range = "5m";
    try {
      const range = localStorage.getItem("st-stat-range:" + stack.dataset.stat);
      if (["5m","1h","24h"].includes(range)) stack.dataset.range = range;
    } catch (_) {}
    updateStatCharts(stack);
    if (!stack.childElementCount) return;
    const box = popAt(stack, 0, 0, false, true);
    box.statAnchor = button;
    box.pinned = pin;
    button.setAttribute("aria-expanded","true");
    box.placeStat = () => {
      if (popEl !== box) return;
      if (!button.isConnected || !button.offsetWidth) return closePop();
      const r = button.getBoundingClientRect();
      const x = r.left + (r.width - box.offsetWidth)/2;
      box.style.left = Math.max(6, Math.min(innerWidth - box.offsetWidth - 6, x)) + "px";
      box.style.top = Math.max(6, r.top - box.offsetHeight - 6) + "px";
    };
    box.addEventListener("pointerenter", cancelStatPreview);
    box.addEventListener("pointerleave", leaveStat);
    window.addEventListener("resize", box.placeStat);
    window.addEventListener("blur", dismissStatPreview);
    box.placeStat();
    return box;
  }
  // Keep the actual hit targets alive across samples, even if other status items change.
  function updateStats(S, pane) {
    const v = LOAD.v || {}, on = statsOn(), readings = new Map();
    const gbValue = b => (b / 1073741824).toFixed(b >= 100 * 1073741824 ? 0 : 1);
    const gb = b => gbValue(b) + "GB";
    for (const key of on) {
      if (key === "cpu" || key === "gpu") {
        if (key === "cpu" || v[key] != null) readings.set(key, v[key] == null ? "—" : Math.round(v[key]) + "%");
      } else if (key === "mem" && v.memUsed != null) {
        readings.set(key, (v.memTotal > 0 ? gbValue(v.memUsed) + "/" + gb(v.memTotal) : gb(v.memUsed)) + " Occupied");
      } else if (key === "disk" && v.diskFree != null) {
        readings.set(key, gb(v.diskFree) + " Left");
      } else if (RATE_KEYS.includes(key)) {
        readings.set("more", STATS.filter(([k]) => RATE_KEYS.includes(k) && on.includes(k))
          .map(stat => stat[enUI() ? 2 : 1]).join(" · "));
      } else if (key === "battery" && LOAD.battery) {
        const { level, charging, plugged } = LOAD.battery;
        const state = charging ? "Charging" : !plugged ? "Discharging" : level >= 100 ? "Charged" : "Not Charging";
        readings.set(key, level + "% (" + state + ")");
      }
    }
    if (!S.meters && !readings.size) return;
    if (!S.meters) {
      S.meters = document.createElement("span");
      S.meters.className = "st-stat-group";
      S.status.append(S.meters);
    }
    const group = S.meters;
    for (const button of Array.from(group.children)) {
      if (readings.has(button.dataset.stat)) continue;
      if (popEl?.statAnchor === button) closePop();
      button.remove();
    }
    group.hidden = !readings.size;
    const size = pane?.foot?.style.getPropertyValue("--ttu-font-size") || "";
    if (group.style.getPropertyValue("--st-reading-size") !== size)
      group.style.setProperty("--st-reading-size", size);
    let i = 0;
    for (const [key,value] of readings) {
      let button = group.children[i++];
      if (button?.dataset.stat !== key) {
        const before = button;
        button = document.createElement("button");
        button.type = "button";
        button.dataset.stat = key;
        button.dataset.st = "stat-chart";
        button.setAttribute("aria-expanded","false");
        if (key === "more") {
          button.className = "st-io-more";
          button.innerHTML = ICO.more;
        }
        group.insertBefore(button, before || null);
      }
      if (key === "more") {
        if (button.getAttribute("aria-label") !== value) button.setAttribute("aria-label",value);
      } else {
        const text = statNames[key] + " " + value;
        if (button.textContent !== text) button.textContent = text;
      }
    }
  }
  // 状态栏（窗口最下面一整行，同 VS Code）：左边在哪、在做什么；右边状态、上下文、模型、文件的语言。
  //   转圈、「几秒」在走的时候每 240ms 只重画这一行（以前整个窗口的东西——面板、右侧栏、标题栏——都跟着重画一遍，菜单开着指一下都卡）
  function statusBar(tw, S, P, els) {
    S = S || parts(tw); P = P || tw.ws.active; els = els || list(P);
    S.status.hidden = !getv("statusBar");
    var showStats = !S.status.hidden && statsOn().length > 0;
    if (showStats && !S.statsVisible) queueMicrotask(loadTick);
    S.statsVisible = showStats;
    if (!showStats && popEl?.statAnchor && S.status.contains(popEl.statAnchor)) closePop();
    var updates = [];
    const showFooterUpdates = false;
    const offer = updateOffer();
    const targetVersion = offer?.version;
    const devLabel = developmentUpdateLabel(targetVersion);
    const notice = esc(devLabel || winText("新版本", "New Version"));
    if (showFooterUpdates) {
      if (updateReady && !appUpd && !windowsTarget) updates.push('<span class="st-item st-update" data-st="reload" title="重新载入以使用新版本">' + notice + '</span>');
      if (nagUpd()) updates.push('<span class="st-item st-update" data-st="app-update" title="' + esc(appUpd.platform === "windows" ? "Windows 应用更新 · " + appUpd.ver : appUpd.installer ? winText("下载安装包", "Download installer") + " " + appUpd.ver : "换上 Vibing Studio " + appUpd.ver + " 并重新打开：标签页、会话都会接回去；旧版留在 Application Support/Vibing Studio/previous") + '">' + esc(appUpd.platform === "windows" ? windowsLabel() : appUpd.installer ? L2("有新版本 · 下载安装包", "Update available · Download installer") : updFetch ? (remoteDl ? "正在下载最新的 App，下好就重启" : "正在准备重启…") : updWait === "idle" ? "会话停下来以后自动重启以更新" : updWait ? "按 ⌘Q 退出后自动换上新版本并重新打开" : (devLabel || winText("App 有新版本", "App update available")) + winText(" · 重启以更新", " · Restart to update")) + "</span>");
    }
    var topHtml = offer ? '<span class="st-item st-update" data-st="apply-update">' + notice + '</span>' : "";
    if (topHtml !== (S.topUpdateHtml || "")) {
      var bar = tw.el.querySelector(".bar");
      if (bar) {
        var top = bar.querySelector(".st-top-update");
        if (top) top.remove();
        if (topHtml) {
          top = document.createElement("div");
          top.className = "st-top-update";
          top.dataset.nodrag = "";
          top.innerHTML = topHtml;
          top.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
          top.addEventListener("click", function (e) { e.stopPropagation(); click(tw, e); });
          bar.insertBefore(top, bar.querySelector(".st-lay"));
        }
        S.topUpdateHtml = topHtml;
      }
    }
    if (getv("statusBar")) {
      var prog = P && P.program, cwd = P && P.shell && P.shell.cwd ? tilde(P.shell.cwd()) : "", left = [], rightI = [];
      var item = function (el) { var h = TYPES[el.type].line(el); return h ? '<span class="st-item" data-el="' + esc(el.id) + '" title="' + esc(titleOf(el)) + '">' + h + "</span>" : ""; };
      // 不是终端了：状态栏不再挂「›_ 当前目录」（只有底下终端面板里的终端才有目录）
      els.forEach(function (el) {
        if (slotOf(el.site || "paimon", el.id) !== "status" || !TYPES[el.type]) return;
        var h = item(el);
        if (!h) return;
        if (el.type === "tasks" || el.left) left.push(h); else rightI.push(h);
      });
      // agent 的上下文、模型不放这里：在 agent 底部、输入框下面（状态栏只放工作区的东西）
      if (prog && prog.page === "file") { var lang = window.TSU_HL ? TSU_HL.langName(prog.arg || "") : ""; if (lang) rightI.push('<span class="st-item st-dim">' + esc(lang) + "</span>"); rightI.push('<span class="st-item st-dim">UTF-8</span>'); }
      // 连着的远程桌面：分辨率、帧率、码率、编码、往返时间（每秒更新）；点一下出「连接选项」
      if (prog && prog.page === "rdp" && window.TSU_RDP && TSU_RDP.statusLine) { var rdl = TSU_RDP.statusLine(prog); if (rdl) rightI.push('<span class="st-item st-stat" data-st="rdp-opts" title="' + esc(enUI() ? "Connection options" : "连接选项") + '">' + esc(rdl) + "</span>"); }
      if (prog && prog.page === "macdesk" && window.TSU_MACDESK) { var mdl = TSU_MACDESK.statusLine(prog); if (mdl) rightI.push('<span class="st-item st-stat" data-st="rdp-opts" title="' + esc(enUI() ? "Connection options" : "连接选项") + '">' + esc(mdl) + "</span>"); }
      rightI.push(...updates);
      var sh = left.join('<span class="st-gap"></span>') + '<span class="st-fill"></span>' + rightI.join('<span class="st-gap"></span>');
      if (S.statusHtml !== sh) {
        S.statusHtml = sh;
        while (S.status.firstChild && S.status.firstChild !== S.meters) S.status.firstChild.remove();
        S.status.insertAdjacentHTML("afterbegin", sh);
      }
      updateStats(S, P);
    }
  }

  // 对话里点了 [Image #N]：在屏幕中间放大看（lightbox）；右侧栏那份预览（以前点了放这里）照旧能用：preview(tw, o)
  function preview(tw, o) { var S = parts(tw); S.previewImg = o; if (!L.side) toggleSide(tw, true); else render(tw); }
  // ======== 图片：悬停在 [Image #N] 上浮出一张小预览（离开就收）；点一下在屏幕中间放大，后面毛玻璃；点外面任何地方、Esc、同一个再点一下都关 ========
  // 悬停的小图按「哪张图」（data-img 键）认，不按元素认：对话每秒重画、[Image #N] 那个元素被换掉时——
  //   同一张图就只把位置对到新元素上（不重建、不闪）；鼠标下面已经不是这张图了（元素没了、滚走了、移开了）就收掉，不会卡在屏幕上
  var peekEl = null, peekFor = null, peekKey = "", peekT = 0, LB = null, ptX = -1, ptY = -1;
  var IMGREF = '.st-imgref, .st-citeref, a[href*="#vs-img:"]'; // [Image #N]、[Citing #N]，和读图工具那行「Read image (…)」的链接
  var peekKeyOf = function (ref) { var d = (ref && ref.dataset) || {}, h = /#vs-img:(\w+)/.exec((ref && ref.getAttribute && ref.getAttribute("href")) || ""); return h ? h[1] : d.cite ? "cite:" + d.cite : d.img || d.src || ""; };
  function peekHide() {
    clearTimeout(peekT);
    peekEl?.remove();
    peekEl = null; peekFor = null; peekKey = "";
  }
  const imageProblem = path => path ? (enUI() ? "Image not found at its original location" : "原位置找不到图片") :
    (enUI() ? "Unable to display this image" : "无法显示这张图片");
  function peekPlace() {
    if (!peekEl || !peekFor || !peekFor.isConnected) return;
    var im = peekEl.firstChild;
    if (im && im.tagName === "IMG" && !im.naturalWidth) return;
    var r = peekFor.getBoundingClientRect(), w = peekEl.offsetWidth, h = peekEl.offsetHeight, x = Math.min(Math.max(8, r.left), innerWidth - w - 8), y = r.top - h - 8;
    if (y < 8) y = Math.min(innerHeight - h - 8, r.bottom + 8); // 上面放不下：放下面
    peekEl.style.left = Math.round(x) + "px"; peekEl.style.top = Math.round(y) + "px"; peekEl.classList.add("on");
  }
  // 浮着的时候每 200ms 看一眼：挂着的元素被重画换掉了，就按鼠标位置找回同一张图的新元素；找不到（或已经不是它）就收
  function peekWatch() {
    if (!peekEl) return;
    if (!peekFor || !peekFor.isConnected) {
      var el = ptX >= 0 ? document.elementFromPoint(ptX, ptY) : null, r = el && el.closest && el.closest(IMGREF);
      if (r && peekKeyOf(r) === peekKey) { peekFor = r; peekPlace(); } else return peekHide();
    }
    peekT = setTimeout(peekWatch, 200);
  }
  function imgPeek(ref, on) {
    if (!on) return peekHide();
    if (LB) return;
    var k = peekKeyOf(ref);
    if (!k) return;
    if (peekEl && peekKey === k) { if (peekFor !== ref) { peekFor = ref; peekPlace(); } return; } // 同一张图/引用：不重建
    peekHide();
    peekFor = ref; peekKey = k;
    if (k.startsWith("cite:")) {
      var cite = window.TSU_CITE && TSU_CITE.get(k.slice(5));
      if (!cite) { peekFor = null; peekKey = ""; return; }
      peekEl = document.createElement("div");
      peekEl.className = "st-imgpeek st-citepeek";
      var lines = cite.text.split("\n");
      var hdr = document.createElement("div");
      hdr.className = "st-citepeek-hdr";
      hdr.textContent = (ref.dataset.name || ("Citing #" + cite.no)) + " · " + (lines.length + (en() ? (lines.length === 1 ? " line" : " lines") : " 行"));
      var pre = document.createElement("pre");
      pre.className = "st-citepeek-body";
      var previewText = lines.slice(0, 14).join("\n");
      if (previewText.length > 900) previewText = previewText.slice(0, 900) + "…";
      else if (lines.length > 14) previewText += "\n…";
      pre.textContent = previewText;
      peekEl.appendChild(hdr);
      peekEl.appendChild(pre);
      document.body.appendChild(peekEl);
      peekPlace();
      peekT = setTimeout(peekWatch, 200);
      return;
    }
    peekEl = document.createElement("div");
    peekEl.className = "st-imgpeek";
    var im = new Image(); im.alt = ""; im.decoding = "async";
    peekEl.appendChild(im);
    document.body.appendChild(peekEl);
    const current = () => peekKey === k && peekEl?.firstChild === im;
    const unavailable = () => {
      if (!current()) return;
      const path = TSU_IMG.missingPath(k);
      peekEl.classList.add("st-citepeek");
      const caption = document.createElement("div");
      caption.className = "st-citepeek-body";
      caption.textContent = imageProblem(path);
      peekEl.replaceChildren(caption);
      if (path) {
        const detail = document.createElement("div");
        detail.className = "st-citepeek-hdr st-imgpeek-path";
        detail.textContent = tilde(path);
        peekEl.prepend(detail);
      }
      peekPlace();
    };
    im.onload = () => { if (current()) peekPlace(); };
    im.onerror = unavailable;
    const src = TSU_IMG.srcOf(ref);
    if (src) im.src = src;
    else TSU_IMG.loadUrl(k).then(url => {
      if (!current()) return;
      if (url) im.src = url; else unavailable();
    }, unavailable);
    peekT = setTimeout(peekWatch, 200);
  }
  // 鼠标在哪：移到别处（不是这张图的 [Image #N]）就收；滚动、按下、按键、窗口失焦也收
  document.addEventListener("mousemove", function (e) {
    ptX = e.clientX; ptY = e.clientY;
    if (!peekEl) return;
    var r = e.target.closest && e.target.closest(IMGREF);
    if (!r || peekKeyOf(r) !== peekKey) peekHide();
    else if (r !== peekFor) { peekFor = r; peekPlace(); }
  }, true);
  ["mousedown", "keydown"].forEach(function (t) { document.addEventListener(t, peekHide, true); });
  // 滚动（手滚、对话自己跟着往下滚）：鼠标下面还是这张图就跟着挪过去，不是了就收
  document.addEventListener("scroll", function () {
    if (!peekEl) return;
    var el = ptX >= 0 ? document.elementFromPoint(ptX, ptY) : null, r = el && el.closest && el.closest(IMGREF);
    if (r && peekKeyOf(r) === peekKey) { peekFor = r; peekPlace(); } else peekHide();
  }, true);
  window.addEventListener("blur", peekHide);
  // 存在文件里的图（这边附的截图）刚读好：正浮着的就是它的话换上
  window.addEventListener("tsu-img", function (e) {
    if (!peekEl || peekKey !== (e.detail || "")) return;
    var im = peekEl.querySelector("img"), u = TSU_IMG.url(peekKey);
    if (im && u && im.src !== u) im.src = u;
  });
  function lightbox(src, key) {
    var same = LB && LB.src === src;
    if (LB) { modalClose(LB.M); if (same) return; }
    if (!src) return;
    peekHide();
    var box = document.createElement("div");
    box.className = "st-lbwin";
    var im = new Image(); im.alt = ""; im.decoding = "async";
    box.appendChild(im);
    var onKey = function (e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } };
    var close = function () { if (LB && LB.box === box) { lbShut = Date.now(); modalClose(LB.M); } };
    // noInert：看图不把整个 App 标成 inert——标一次要把几万个元素的样式全部重算（对话开得多时要大半秒，点了图要等一下才出来）；看图点哪儿都是关，用不着
    var M = modalOpen(box, { cls: "st-lb", noInert: true, onBackdrop: close, onClose: function () { document.removeEventListener("keydown", onKey, true); if (LB && LB.box === box) LB = null; } });
    M.layer.addEventListener("click", function (e) { if (!box.contains(e.target)) close(); }); // 图片以外（毛玻璃、四周）点一下就关
    document.addEventListener("keydown", onKey, true);
    LB = { M: M, box: box, src: src };
    im.onerror = () => {
      if (LB?.box !== box) return;
      close();
      toast(imageProblem());
    };
    im.onload = () => TSU_IMG.remember(key);
    im.src = src;
    void M.layer.offsetWidth; M.layer.classList.add("on"); // 先按没开的样子排一次版，再加 on：过渡照样有（不靠 requestAnimationFrame——窗口在后面时它不跑）
  }
  function citeModal(cite, title) {
    var src = "cite:" + cite.text;
    var same = LB && LB.src === src;
    if (LB) { modalClose(LB.M); if (same) return; }
    peekHide();
    var box = document.createElement("div");
    box.className = "st-citebox";
    var hdr = document.createElement("div");
    hdr.className = "st-citebox-hdr";
    var lines = cite.text.split("\n");
    var ttl = document.createElement("span");
    ttl.className = "st-citebox-title";
    ttl.textContent = (title || ("Citing #" + cite.no)) + " · " + lines.length + (en() ? (lines.length === 1 ? " line" : " lines") : " 行");
    var acts = document.createElement("div");
    acts.className = "st-citebox-acts";
    var copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.textContent = en() ? "Copy" : "复制";
    copyBtn.addEventListener("click", function () {
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(cite.text).catch(function () {});
      copyBtn.textContent = en() ? "Copied" : "已复制";
      setTimeout(function () { if (copyBtn.isConnected) copyBtn.textContent = en() ? "Copy" : "复制"; }, 1200);
    });
    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.textContent = "×";
    closeBtn.title = en() ? "Close" : "关闭";
    acts.appendChild(copyBtn);
    acts.appendChild(closeBtn);
    hdr.appendChild(ttl);
    hdr.appendChild(acts);
    var body = document.createElement("pre");
    body.className = "st-citebox-body";
    body.textContent = cite.text;
    box.appendChild(hdr);
    box.appendChild(body);
    var onKey = function (e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } };
    var close = function () { if (LB && LB.box === box) { lbShut = Date.now(); modalClose(LB.M); } };
    closeBtn.addEventListener("click", close);
    var M = modalOpen(box, { cls: "st-lb", noInert: true, onBackdrop: close, onClose: function () { document.removeEventListener("keydown", onKey, true); if (LB && LB.box === box) LB = null; } });
    M.layer.addEventListener("click", function (e) { if (!box.contains(e.target)) close(); });
    document.addEventListener("keydown", onKey, true);
    LB = { M: M, box: box, src: src };
    void M.layer.offsetWidth; M.layer.classList.add("on");
  }
  // 整页听一次：[Image #N]（TUI 对话、Claude App、GUI 里带 data-src 的）悬停浮出、点了放大；右侧栏预览里的图点了也放大
  document.addEventListener("mouseover", function (e) { var r = e.target.closest && e.target.closest(IMGREF); if (r) imgPeek(r, true); }, true);
  document.addEventListener("mouseout", function (e) { var r = e.target.closest && e.target.closest(IMGREF); if (r && !(e.relatedTarget && r.contains(e.relatedTarget))) imgPeek(r, false); }, true);
  // 刚在毛玻璃上按下关掉的：这一下的 click 会落到底下那个 [Image #N] 上——别又打开（反复点就开开关关、越堆越卡）
  var lbShut = 0, imageClick = 0;
  function imageUnavailable(key, at, request) {
    const path = TSU_IMG.missingPath(key);
    if (!path || !nativePick() || !SLOC()?.exec) return toast(imageProblem(path));
    const label = enUI() ? "Locate Image…" : "重新定位图片…";
    menu([
      {label: imageProblem(path), disabled: true},
      {label, run: async () => {
        try {
          const [file] = await nadosNative.call("fs.chooseFiles", {
            types: ["public.image"], multiple: false, prompt: enUI() ? "Choose" : "选择"
          }) || [];
          if (!file || request !== imageClick) return;
          const src = await TSU_IMG.relink(key, file);
          if (request !== imageClick) return;
          if (!src) return toast(imageProblem());
          lightbox(src);
        } catch (_) { if (request === imageClick) toast(imageProblem()); }
      }}
    ], at);
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest(IMGREF + ", .st-prevb img, .gv-imgs img, studio-attachment-thumb img");
    if (!t) return;
    e.preventDefault(); e.stopPropagation();
    if (!LB && Date.now() - lbShut < 350) return;
    const request = ++imageClick;
    if (t.matches(".st-citeref")) {
      var cite = window.TSU_CITE && TSU_CITE.get(t.dataset.cite);
      if (cite) citeModal(cite, t.dataset.name);
      return;
    }
    const key = peekKeyOf(t), src = TSU_IMG.srcOf(t);
    if (src) return lightbox(src, key);
    const at = {x:e.clientX, y:e.clientY}, pane = t.closest(".tpane");
    TSU_IMG.loadUrl(key).catch(() => "").then(url => {
      // A streaming redraw can replace the clicked span while the file is loading.
      if (request !== imageClick || !(pane || t).getClientRects().length) return;
      if (url) lightbox(url, key);
      else imageUnavailable(key, at, request);
    });
  }, true);

  // ======== 有新版本（同 VS Code 的「重启以更新」）：每分钟看一眼页面的脚本变了没有；变了状态栏右边出「有新版本」，点一下重新载入（终端会接回去）========
  var verSig = null, updateReady = false;
  // 界面的版本号（部署时写进 version.json）：现在跑的这一份（cur、built）、有新版本时新的那一个（next：「重新载入以更新（v0.2.301）」）、网站上最新的（site）。
  //   App 从这台 Mac 上读界面（TSU_UI_LOCAL）时，现在跑的、重新载入后会用的都是本机那份的 version.json——以前读的是网站上的：本机那份旧了也说「已是最新版本」
  var uiVer = { cur: "", built: "", next: "", site: "", siteAt: 0 };
  var verJ = function (j) { return j && j.version ? j : null; };
  function versionLabel(j) { return j?.version ? j.version + (j.devBuild ? " Dev " + j.devBuild : "") : ""; }
  function updateOffer() {
    const ui = updateReady && !windowsTarget ? {version:uiVer.next, reload:true} : null;
    if (!appUpd) return ui;
    if (ui?.version && appUpd.ver) {
      const [next, dev] = ui.version.split(" Dev "), [installed, build] = appUpd.ver.split(" Dev ");
      const order = next.localeCompare(installed, "en", {numeric:true});
      if (order > 0 || (!order && (+dev || Infinity) > (+build || Infinity))) return ui;
    }
    if (!nagUpd() && !ui) return null;
    return {version:appUpd.ver, reload:false};
  }
  function developmentUpdateLabel(version = updateOffer()?.version) {
    return / Dev \d+$/.test(version || "") ? version : "";
  }
  function reloadAllForUpdate() {
    var fallback = function () {
      try { localStorage.setItem("vs-ui-reload-all", String(Date.now())); } catch (_) {}
      var flush = window.TSU_FLUSH ? Promise.resolve(window.TSU_FLUSH()).catch(function () {}) : Promise.resolve();
      Promise.race([flush, new Promise(function (r) { setTimeout(r, 450); })]).then(function () { location.reload(); });
    };
    var N = window.nadosNative;
    if (N && N.call) {
      N.call("window.reloadAll").then(function (r) {
        if (!r || !r.ok) fallback();
      }, fallback);
      return;
    }
    fallback();
  }
  window.addEventListener("storage", function (e) {
    if (e.key !== "vs-ui-reload-all" || !e.newValue) return;
    if (window.TSU_WIN && TSU_WIN.standby) { location.reload(); return; }
    var flush = window.TSU_FLUSH ? Promise.resolve(window.TSU_FLUSH()).catch(function () {}) : Promise.resolve();
    flush.then(function () { location.reload(); });
  });
  async function applyOfferedUpdate() {
    if (updateReady) await refreshPendingVersion();
    const offer = updateOffer();
    if (offer?.reload) reloadAllForUpdate();
    else if (offer) return appUpdateNow();
  }
  var siteVerJ = function () { return fetch("version.json", { cache: "no-store", credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : null; }).then(verJ, function () { return null; }); };
  var localVerJ = function () {
    var LU = window.TSU_UI_LOCAL;
    if (!LU || !LU.dir || !FLOC() || !FLOC().read) return Promise.resolve(null);
    return FLOC().read(LU.dir + "/version.json").then(function (b) { try { return verJ(JSON.parse(new TextDecoder().decode(new Uint8Array(b)))); } catch (e) { return null; } }, function () { return null; });
  };
  var readVerJ = function () { return window.TSU_UI_LOCAL ? localVerJ() : siteVerJ(); }; // 重新载入后会用的那一份
  var readVer = function () { return readVerJ().then(function (j) { return versionLabel(j); }); };
  var loadedRelease = (LOC()?.ready || Promise.resolve()).then(readVerJ, readVerJ).then(function (j) {
    if (j) { uiVer.cur = versionLabel(j); uiVer.built = j.built || ""; uiVer.curBuild = +j.build || 0; }
    return j;
  });
  let pendingVersionRead;
  function refreshPendingVersion() {
    if (!pendingVersionRead) pendingVersionRead = readVerJ().then(j => {
      if (!j || +j.build < (uiVer.nextBuild || 0)) return;
      const next = versionLabel(j);
      if (uiVer.next !== next || uiVer.nextBuild !== +j.build) {
        uiVer.next = next;
        uiVer.nextBuild = +j.build;
        updateRevision = next + "/" + j.build;
        refreshUpdateIndicators();
        document.dispatchEvent(new Event("st-update-label"));
      }
    }).finally(() => { pendingVersionRead = null; });
    return pendingVersionRead;
  }
  document.addEventListener("st-update-ready", refreshPendingVersion);
  var updateRevision = "";
  var localVer = ""; // 本地界面：页面载入后第一次读到的 version.json
  function checkVersion(force) {
    if (updateReady) { if (!document.hidden || force === true) return refreshPendingVersion(); return; }
    if (document.hidden && force !== true) return;
    // App 从这台 Mac 上读界面文件（原生的 LocalUI）：看本地文件改没改（不问网站）；改了就是有新版本（点「重新载入以更新」/ ⌘R）
    var LU = window.TSU_UI_LOCAL, NN = window.nadosNative;
    if (LU && NN && NN.call) {
      var ready = function () { if (updateReady) return; updateReady = true; allWins().forEach(function (w) { renderSoon(w); syncAct(w); }); document.dispatchEvent(new Event("st-update-ready")); };
      NN.call("ui.stamp").then(function (r) { if (r?.stamp > LU.stamp) { updateRevision = String(r.stamp); ready(); } }, function () {});
      // 原生那边只看界面目录最上面一层的改动时间（只改了 studio/ 里的不算）：再看一眼目录里的 version.json——每次部署都会改它
      if (LU.dir && FLOC() && FLOC().read) FLOC().read(LU.dir + "/version.json").then(function (b) {
        var v = ""; try { v = versionLabel(JSON.parse(new TextDecoder().decode(new Uint8Array(b)))); } catch (e) { v = ""; }
        if (!v) return;
        if (!localVer) localVer = v; else if (v !== localVer) { uiVer.next = v; ready(); }
      }, function () {});
      return;
    }
    Promise.all(["studio/studio.js", "live.js", "studio/browser.js"].map(function (f) {
      return fetch(f, { method: "HEAD", cache: "no-store", credentials: "same-origin" }).then(function (r) { return r.ok ? r.headers.get("etag") || r.headers.get("last-modified") || "" : ""; }, function () { return ""; });
    })).then(function (tags) {
      if (!tags.every(Boolean)) return;
      var sig = tags.join("|");
      if (verSig === null) { verSig = sig; return; }
      if (sig !== verSig) { updateRevision = sig; updateReady = true; allWins().forEach(function (w) { renderSoon(w); syncAct(w); }); document.dispatchEvent(new Event("st-update-ready")); } // Claude App 的边栏（新建上面那张「有新版本」卡片）也听这个
    });
  }
  setTimeout(checkVersion, 4000);
  setInterval(checkVersion, window.TSU_UI_LOCAL ? 5000 : 60000); // 本地界面：本地文件，问一次很便宜

  // ======== App 本身（原生那部分）的新版本：编好的新版放在 ~/Library/Application Support/Vibing Studio/update/（tools/stage-app.sh），比现在跑的新就在状态栏写
  //   「App 有新版本 · 重启以更新」——不弹窗；你点了才换：先把手上的记下（TSU_FLUSH），交给一个独立的小脚本等 App 退出、把旧版挪到 previous/（留着，不进废纸篓）、
  //   新版放到原位、重新打开。App 自己终端标签页里还有程序在跑的，退出前它照常问一声 ========
  var appUpd = null, appBuild = 0;
  var UPD_DIR = function () { var I = LOC() && LOC().info ? LOC().info() : null; return I && I.home ? I.home + "/Library/Application Support/Vibing Studio/update" : ""; };
  // 每一版要怎么换（tools/release-mac.sh 写在 macos.json 里，按构建号记着）：native——App 本身的代码变了，要重启才生效，状态栏出「重启以更新」；
  //   files（只有带的小工具）、ui（只有带的界面）——不打扰：新版 App（有 app.restartToUpdate 的）退出时自己换上，下次打开就是新的。
  //   不知道的（自己放进来的、中间几版查不到的）照 native
  var UKK = "vs-app-upd-kind";
  var updKinds = function () { try { return JSON.parse(localStorage.getItem(UKK) || "{}") || {}; } catch (e) { return {}; } };
  function kindFor(m, cur) {
    var h = Array.isArray(m && m.history) ? m.history : [], rank = { ui: 0, files: 1, native: 2 };
    if (!h.length || !m.kind) return "native";
    if (Math.min.apply(null, h.map(function (x) { return +x.build || 0; })) > cur + 1) return "native"; // 跳过的那几版查不到
    var k = "ui";
    h.forEach(function (x) { var r = rank[x.kind] == null ? 2 : rank[x.kind]; if (+x.build > cur && +x.build <= +m.build && r > rank[k]) k = r === 2 ? "native" : x.kind; });
    return k;
  }
  var swapAtQuit = function () { return ((appInfo && appInfo.commands) || []).indexOf("app.restartToUpdate") >= 0; };
  var nagUpd = function () { return !!appUpd && (appUpd.kind === "native" || !swapAtQuit()); }; // 要提醒「重启以更新」的：改了 App 本身，或者这一版 App 退出时还不会自己换
  // 新版 App 的签名能不能用：签它的证书被 Apple 吊销了的，macOS 一打开就当恶意软件扔进废纸篓（2026-10-13 的 296 就是这样，原来的 App 也跟着没了）——
  //   这种不放进「待更新」、不给「重启以更新」，挪到 previous/（不删）。签名不完整的同样。没联网、查不了吊销的照旧
  var sigBad = {}, sigOkAt = {};
  var shq0 = function (x) { return "'" + String(x).replace(/'/g, "'\\''") + "'"; };
  function appSigProblem(appPath) {
    return LOC().exec({ cmd: "/usr/bin/codesign --verify --strict " + shq0(appPath) + " >/dev/null 2>&1 || echo SIGBAD; /usr/sbin/spctl -a -t exec -vv " + shq0(appPath) + " 2>&1 | head -4" }).then(function (r) {
      var o = String((r && (r.out || r.stdout)) || "") + String((r && (r.err || r.stderr)) || "");
      return /SIGBAD/.test(o) ? "签名不完整" : /REVOKED/i.test(o) ? "签它的证书已被 Apple 吊销" : "";
    }, function () { return ""; });
  }
  function setAside(dir, build) {
    var prev = dir.replace(/\/update$/, "/previous");
    return LOC().exec({ cmd: "U=" + shq0(dir) + "; P=" + shq0(prev) + '; [ -d "$U/Vibing Studio.app" ] && mkdir -p "$P" && mv "$U/Vibing Studio.app" "$P/rejected-' + (+build || 0) + '-$(date +%Y%m%d-%H%M%S).app"; echo OK' }).catch(function () {});
  }
  function checkAppUpdate(force) {
    var N = window.nadosNative, dir = UPD_DIR();
    if (!SLOC() || !N || !N.call || !dir || (document.hidden && !force)) return Promise.resolve();
    return (appBuild ? Promise.resolve(appBuild) : N.call("info").then(function (i) { appBuild = +(i && i.build) || 0; return appBuild; })).then(function (cur) {
      if (!cur) return;
      return LOC().read(dir + "/Vibing Studio.app/Contents/Info.plist").then(function (b) {
        var x = new TextDecoder().decode(new Uint8Array(b)), bv = /<key>CFBundleVersion<\/key>\s*<string>(\d+)<\/string>/.exec(x), sv = /<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/.exec(x);
        var dev = /<key>VibingDevBuild<\/key>\s*<integer>(\d+)<\/integer>/.exec(x);
        var nu = bv && +bv[1] > cur ? { build: +bv[1], ver: versionLabel({version:sv ? sv[1] : String(bv[1]), devBuild:dev?.[1]}), kind: updKinds()[bv[1]] || "native" } : null;
        if (nu && sigBad[nu.build]) nu = null;
        // 放进来的这一版：签名先查一遍（每版查一次）；不能用的挪走，不给「重启以更新」
        if (nu && !sigOkAt[nu.build]) {
          var nb = nu.build;
          return appSigProblem(dir + "/Vibing Studio.app").then(function (why) {
            if (why) { sigBad[nb] = why; console.warn("App update " + nb + " rejected: " + why); return setAside(dir, nb).then(function () { if (appUpd) { appUpd = null; allWins().forEach(function (w) { renderSoon(w); syncAct(w); }); } }); }
            sigOkAt[nb] = Date.now();
            if (JSON.stringify(nu) !== JSON.stringify(appUpd)) { appUpd = nu; allWins().forEach(function (w) { renderSoon(w); syncAct(w); }); }
          });
        }
        if (JSON.stringify(nu) !== JSON.stringify(appUpd)) { appUpd = nu; allWins().forEach(function (w) { renderSoon(w); syncAct(w); }); }
      }, function () { if (appUpd) { appUpd = null; allWins().forEach(function (w) { renderSoon(w); syncAct(w); }); } });
    }).catch(function () {});
  }
  setTimeout(checkAppUpdate, 6000);
  setInterval(checkAppUpdate, 30000);
  // ---- 别的 Mac：网站上发了新版（tools/release-mac.sh 放在 downloads/，macos.json 写着最新的是哪一版）——比现在跑的新、「待更新」里也还没有：
  //   自己下载（按这台 Mac 的芯片挑那一份）、解开放进「待更新」，状态栏照常出「App 有新版本 · 重启以更新」（同 tools/stage-app.sh 放的）。半小时内只看一次 ----
  var remoteBusy = false, remoteAt = 0;
  var remoteLast = null; // 最近一次查的结果：{ state: "latest"|"staged"|"error"|"skip", ver, error }
  function checkRemoteApp(force) {
    var N = window.nadosNative, dir = UPD_DIR();
    if (!SLOC() || !N || !N.call || !dir || location.protocol !== "https:") return Promise.resolve({ state: "skip" });
    if (remoteBusy) return remoteBusy;
    if (!force && Date.now() - remoteAt < 30 * 60000) return Promise.resolve(remoteLast || { state: "skip" });
    // 用本地界面的也查（以前跳过）：发出去的 App 记着编它那台 Mac 上仓库的路径，别的 Mac 上同一个用户名、「文稿」走 iCloud 时那个路径也在，
    //   它们用的就是本地界面——以前因此从不查新版。只在比现在跑的、「待更新」里放好的都新时才下（上面比的构建号），开发这台自己放进去的更新的不会被盖掉
    remoteAt = Date.now();
    var res = null, fin = function (r) { res = r || res || { state: "latest" }; remoteLast = res; return res; };
    var q = function (x) { return "'" + String(x).replace(/'/g, "'\\''") + "'"; };
    remoteBusy = Promise.all([N.call("info"), fetch("/downloads/macos.json", { cache: "no-store", credentials: "same-origin" }).then(function (r) { if (!r.ok) throw new Error("读不到版本信息（HTTP " + r.status + "）"); return r.json(); })]).then(function (rs) {
      var i = rs[0] || {}, m = rs[1], cur = +i.build || 0;
      if (i.platform !== "macos") return fin({ state: "skip" });
      if (!m || !(+m.build > cur)) return fin({ state: "latest", ver: i.version || "" }); // 没有更新的
      var uk = updKinds(); uk[m.build] = kindFor(m, cur); try { localStorage.setItem(UKK, JSON.stringify(uk)); } catch (e) { /* 满了 */ }
      if (appUpd && appUpd.build === +m.build && appUpd.kind !== uk[m.build]) { appUpd.kind = uk[m.build]; allWins().forEach(function (w) { renderSoon(w); syncAct(w); }); }
      if (appUpd && appUpd.build >= +m.build) return fin({ state: "staged", ver: appUpd.ver }); // 已经下好了
      if (sigBad[+m.build]) return fin({ state: "error", error: "新版本（" + (m.version || m.build) + "）" + sigBad[+m.build] + "，没有放进待更新" });
      var url = m[i.arch === "x86_64" ? "x86_64" : "arm64"];
      if (!url) return fin({ state: "error", error: "没有这种芯片的安装包" });
      remoteDl = m.version || String(m.build); allWins().forEach(function (w) { renderSoon(w); });
      return fetch("/" + String(url).replace(/^\/+/, ""), { credentials: "same-origin" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.arrayBuffer(); }).then(function (buf) {
        var zip = dir + "/download-" + m.build + ".zip", prev = dir.replace(/\/update$/, "/previous");
        return LOC().write(zip, new Uint8Array(buf)).then(function () {
          // 「待更新」里旧的那份先挪到 previous/（不删），再把新的解开放进去
          return LOC().exec({ cmd: "U=" + q(dir) + "; P=" + q(prev) + '; mkdir -p "$U"; if [ -d "$U/Vibing Studio.app" ]; then mkdir -p "$P" && mv "$U/Vibing Studio.app" "$P/staged-$(date +%Y%m%d-%H%M%S).app"; fi; /usr/bin/ditto -x -k ' + q(zip) + ' "$U" && echo OK' }).then(function (r) { if (!/OK/.test(String((r && (r.out || r.stdout)) || ""))) throw new Error("解开安装包没有成功"); })
            .then(function () { return appSigProblem(dir + "/Vibing Studio.app"); }).then(function (why) { // 签名不能用的（证书被吊销……）：不放进待更新
              if (!why) { sigOkAt[+m.build] = Date.now(); return; }
              sigBad[+m.build] = why;
              return setAside(dir, m.build).then(function () { throw new Error("新版本（" + (m.version || m.build) + "）" + why + "，没有放进待更新"); });
            });
        });
      }).then(function () { return checkAppUpdate(true); }).then(tidyAppCopies).then(function () { return fin({ state: "staged", ver: m.version || String(m.build) }); });
    }).catch(function (e) { console.warn("App update check:", e); return fin({ state: "error", error: String((e && e.message) || e) }); })
      .then(function (r) { remoteBusy = null; remoteDl = ""; allWins().forEach(function (w) { renderSoon(w); syncAct(w); }); return r; });
    return remoteBusy;
  }
  // ---- 旧版本不留成一份份 .app（用户 2026-10-13：「打开方式」里一长串；2026-10-14：iMac 上点程序坞一直打开的是 10 月 9 日那份旧的，权限开着也一直要）----
  //   换版本改成原地换（「应用程序」里那一份的文件夹不动，里面换成新的）；旧版打成 zip 放在 previous/rollback.noindex（回退用，不是 App）。
  //   这里收拾以前留下的：previous/ 里的一份份 .app 打成 zip、.app 挪进废纸篓；程序坞上指着它们的图标改指「应用程序」里那一份；
  //   被换下的「待更新」（staged-）、签名不能用的（rejected-）挪进废纸篓；下载的安装包留最近 3 个。同原生的 AppUpdate.swift（INSTALL_SH、TIDY_SH 两边一样）
  var INSTALL_SH = ["LSR=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister", "if [ -f \"$APP/Contents/MacOS/Paimon\" ] && /usr/sbin/lsof -t \"$APP/Contents/MacOS/Paimon\" >/dev/null 2>&1; then exit 0; fi", "mkdir -p \"$R\"", "OLDV=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' \"$APP/Contents/Info.plist\" 2>/dev/null || echo old)", "BACKUP=\"$R/Vibing Studio $OLDV $(date +%Y%m%d-%H%M%S)-$$.zip\"; if [ -d \"$APP\" ]; then /usr/bin/ditto -c -k --keepParent \"$APP\" \"$BACKUP\" || exit 1; fi", "copied=1; if [ -d \"$APP\" ]; then /usr/bin/rsync -a --delete \"$NEW/\" \"$APP/\" || copied=0; else /usr/bin/ditto \"$NEW\" \"$APP\" || copied=0; fi", "if ! /usr/bin/codesign --verify --strict \"$APP\" >/dev/null 2>&1; then /usr/bin/xattr -dr com.apple.FinderInfo \"$APP\" 2>/dev/null; /usr/bin/xattr -dr com.apple.ResourceFork \"$APP\" 2>/dev/null; fi", "checked=$(/usr/bin/codesign --verify --strict \"$APP\" 2>&1) || case \"$checked\" in *\"resource fork, Finder information\"*) if ! /usr/bin/codesign --verify --strict \"$NEW\" || ! /usr/bin/codesign --verify \"$APP\" || ! delta=$(/usr/bin/rsync -nrclp --delete --itemize-changes \"$NEW/\" \"$APP/\") || [ -n \"$delta\" ]; then copied=0; fi ;; *) copied=0 ;; esac", "if [ \"$copied\" != 1 ]; then RESTORE=$(mktemp -d \"$R/restore.XXXXXXXX\") || exit 1; /usr/bin/ditto -x -k \"$BACKUP\" \"$RESTORE\" && /usr/bin/rsync -ac --delete \"$RESTORE/${APP##*/}/\" \"$APP/\" || exit 1; /usr/bin/codesign --verify \"$APP\" || exit 1; rm -r \"$RESTORE\"; fi", "\"$LSR\" -u \"$NEW\" >/dev/null 2>&1; [ -d \"$NEW\" ] && mv \"$NEW\" \"$T/Vibing Studio update $(date +%Y%m%d-%H%M%S).inactive\"", "\"$LSR\" -f \"$APP\" >/dev/null 2>&1"];
  var TIDY_SH = ["LSR=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister", "for d in \"$P\" \"$P/rollback.noindex\"; do [ -d \"$d\" ] || continue; ls -1 \"$d\" | grep -E '\\.app$' | while IFS= read -r f; do a=\"$d/$f\"; \"$LSR\" -u \"$a\" >/dev/null 2>&1; mkdir -p \"$P/rollback.noindex\"; [ -e \"$P/rollback.noindex/${f%.app}.zip\" ] || /usr/bin/ditto -c -k --keepParent \"$a\" \"$P/rollback.noindex/${f%.app}.zip\"; mv \"$a\" \"$T/${f%.app} $(date +%H%M%S)-$$.app\"; done; done", "DB=\"$P/../dock-backup\"; mkdir -p \"$DB\"; F=\"$DB/dock-$(date +%Y%m%d-%H%M%S).plist\"; W=\"${F%.plist}-fixed.plist\"", "if /usr/bin/defaults export com.apple.dock \"$F\" 2>/dev/null && cp \"$F\" \"$W\"; then", "  PB=/usr/libexec/PlistBuddy; i=0; ok=0; ch=0", "  while $PB -c \"Print :persistent-apps:$i\" \"$W\" >/dev/null 2>&1; do u=$($PB -c \"Print :persistent-apps:$i:tile-data:file-data:_CFURLString\" \"$W\" 2>/dev/null); case \"$u\" in *'/Applications/Vibing%20Studio.app'*) ok=1;; esac; i=$((i+1)); done", "  i=0; while $PB -c \"Print :persistent-apps:$i\" \"$W\" >/dev/null 2>&1; do u=$($PB -c \"Print :persistent-apps:$i:tile-data:file-data:_CFURLString\" \"$W\" 2>/dev/null)", "    case \"$u\" in *'Application%20Support/Vibing%20Studio/'*|*'/.Trash/Vibing%20Studio'*)", "      if [ $ok = 1 ]; then $PB -c \"Delete :persistent-apps:$i\" \"$W\"; ch=1; continue; fi", "      $PB -c \"Set :persistent-apps:$i:tile-data:file-data:_CFURLString file:///Applications/Vibing%20Studio.app/\" \"$W\"; $PB -c \"Delete :persistent-apps:$i:tile-data:book\" \"$W\" 2>/dev/null; ok=1; ch=1;;", "    esac; i=$((i+1)); done", "  if [ $ch = 1 ]; then /usr/bin/defaults import com.apple.dock \"$W\" && /usr/bin/killall Dock; fi", "fi"];
  function tidyAppCopies() {
    var dir = UPD_DIR();
    if (!dir || !SLOC() || !LOC().exec) return Promise.resolve();
    var qq = function (x) { return "'" + String(x).replace(/'/g, "'\\''") + "'"; };
    var sh = [
      "LSR=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister",
      "U=" + qq(dir) + "; P=" + qq(dir.replace(/\/update$/, "/previous")) + "; T=\"$HOME/.Trash\"",
      "trash() { [ -e \"$1\" ] || return 0; \"$LSR\" -u \"$1\" >/dev/null 2>&1; b=$(basename \"$1\"); d=\"$T/$b\"; [ -e \"$d\" ] && d=\"$T/${b%.*} $(date +%H%M%S)-$$.${b##*.}\"; mv \"$1\" \"$d\"; }",
      "[ -d \"$U/Vibing Studio.app\" ] && \"$LSR\" -u \"$U/Vibing Studio.app\" >/dev/null 2>&1",
      "if [ -d \"$P\" ]; then ls -1 \"$P\" | grep -E '^(staged|rejected)-.*\\.app$' | while IFS= read -r f; do trash \"$P/$f\"; done; fi",
    ].concat(TIDY_SH, [
      "ls -1 \"$U\" 2>/dev/null | grep -E '^download-[0-9]+\\.zip$' | sort -t- -k2 -n -r | tail -n +4 | while IFS= read -r f; do trash \"$U/$f\"; done",
      // 系统里登记着的别的几份（废纸篓里的、测试用的、别处的旧版）：只取消登记（文件不动），「打开方式」里只剩「应用程序」里那一份和正在用的这一份（用户 2026-10-28）
      "KEEP='/Applications/Vibing Studio.app'; SELF=" + qq(appInfo && appInfo.bundle ? String(appInfo.bundle).replace(/\/Contents\/MacOS\/[^/]*$/, "") : "") + "; [ -n \"$SELF\" ] || SELF=$(ps -o comm= -p $PPID | sed 's|/Contents/MacOS/.*||')",
      "[ -n \"$SELF\" ] && \"$LSR\" -dump 2>/dev/null | awk '/^path:/ {p=$0; sub(/^path: */,\"\",p); sub(/ \\(0x[0-9a-f]+\\)$/,\"\",p)} /^identifier: *beer\\.paimon\\.terminal/ {print p}' | sort -u | while IFS= read -r a; do [ \"$a\" = \"$KEEP\" ] || [ \"$a\" = \"$SELF\" ] || \"$LSR\" -u \"$a\" >/dev/null 2>&1; done",
      "echo OK"]).join("\n");
    return LOC().exec({ cmd: sh }).catch(function () {});
  }
  setTimeout(function () { tidyAppCopies(); }, 25000);
  // 打开的是备份里、废纸篓里的那一份（老版本的 App 不会自己改去打开对的那份）：收拾好、退出这份、打开「应用程序」里那一份
  function relocateIfStray() {
    var dir = UPD_DIR(), N = window.nadosNative;
    if (!dir || !SLOC() || !LOC().exec || !N || !N.call) return;
    var check = appInfo && appInfo.bundle ? Promise.resolve({ out: appInfo.bundle }) : LOC().exec({ cmd: "ps -o comm= -p $PPID" }).catch(function () { return null; });
    Promise.resolve(check).then(function (r) {
      var path = String((r && (r.out || r.stdout)) || "").trim().replace(/\/Contents\/MacOS\/[^/]*$/, "");
      if (!/\.app$/.test(path) || !/\/Library\/Application Support\/Vibing Studio\/|\/\.Trash\//.test(path)) return;
      var qq = function (x) { return "'" + String(x).replace(/'/g, "'\\''") + "'"; };
      var sh = ["trap '' TERM HUP INT",
        "APP=\"/Applications/Vibing Studio.app\"; P=" + qq(dir.replace(/\/update$/, "/previous")) + "; T=\"$HOME/.Trash\"",
        "[ -d \"$APP\" ] || exit 0",
        "i=0; while pgrep -f " + qq(path + "/Contents/MacOS/") + " >/dev/null && [ $i -lt 600 ]; do sleep 0.2; i=$((i+1)); done",
        "pgrep -f " + qq(path + "/Contents/MacOS/") + " >/dev/null && exit 0"].concat(TIDY_SH, ["open \"$APP\""]).join("\n");
      if (window.STUDIO && STUDIO.toast) STUDIO.toast("正在换成「应用程序」里的 Vibing Studio…");
      LOC().write(dir + "/relocate.sh", new TextEncoder().encode(sh + "\n")).then(function () {
        return LOC().exec({ cmd: "/usr/bin/perl -e 'use POSIX qw(setsid); exit 0 if fork; setsid(); open STDIN, \"</dev/null\"; open STDOUT, \">/dev/null\"; open STDERR, \">&STDOUT\"; exec \"/bin/sh\", $ARGV[0]' " + qq(dir + "/relocate.sh") });
      }).then(function () {
        try { if (window.TSU_FLUSH) TSU_FLUSH(); } catch (e) { /* 记不了就算了 */ }
        return N.call("app.quit", { force: true }).catch(function () { return LOC().exec({ cmd: "osascript -e 'tell application id \"beer.paimon.terminal\" to quit'" }); });
      }).catch(function () {});
    });
  }
  setTimeout(function () { nativeInfo().then(relocateIfStray, function () {}); }, 6000);
  var remoteDl = ""; // 正在下载的那一版（⚙ 菜单里写「正在下载更新…」）
  setTimeout(function () { checkRemoteApp(); }, 5000);
  setInterval(function () { checkRemoteApp(); }, 60 * 60000);
  // 点了更新：独立的小脚本等 App 退出再换（同一时间只有一个在等——两个一起换会把刚换上的新版也挪走）；
  //   请 App 退出：新版 App 有 app.quit（同 ⌘Q：有程序在跑会先问）；老版本没有就用 AppleScript。2.5 秒后还开着：状态栏改成「按 ⌘Q 退出后自动换上」，脚本等 30 分钟
  var updT = 0, updWait = false;
  // 「重启以更新」点一下就重启（用户 2026-10-13：以前要点两次——退出时系统那个「要终止正在运行的进程吗」）：
  //   没有会话在工作、终端里没有别的程序在跑：直接重启（闲着的 Claude Code 之类重开后接着用）；
  //   有的话页面问一次——现在重启 / 等它们停下来自动重启 / 取消。老版本的 App（没有 app.running）照旧
  var waitIdleT = 0;
  function busyAgents() {
    var A = window.TSU_AGENTS, out = [];
    try { (A && A.liveRuntimes ? A.liveRuntimes() : []).forEach(function (rt) { if (rt && rt.stream && rt.agent && out.indexOf(rt.agent.name) < 0) out.push(rt.agent.name); }); } catch (e) { /* 没有就算了 */ }
    return out;
  }
  // Linux 版（linux/main.js 的 updater）：AppImage 装的已经把新版换上了（重开就是新的），deb 装的只给下载地址
  let windowsCheck, windowsPanel, windowsRestart, windowsTarget, windowsPhase = "checking", windowsDetail = "";
  const winText = (zh, en) => window.TSU_I18N?.lang?.() === "en" ? en : zh;
  function windowsLabel() {
    switch (windowsPhase) {
      case "checking": return winText("正在检查更新…","Checking for updates…");
      case "current": return winText("已是最新版本","Up to date");
      case "download": return winText("正在下载更新","Downloading update") + " " + windowsDetail;
      case "verify": return winText("正在校验更新…","Verifying update…");
      case "ready": return winText("重启以更新","Restart to update");
      case "restarting": return winText("正在重启…","Restarting…");
      case "error": return winText("更新失败","Update failed");
    }
  }
  function drawWindowsUpdate() {
    if (windowsPanel) {
      windowsPanel.querySelector("strong").textContent = windowsLabel();
      windowsPanel.querySelector("small").textContent = windowsPhase === "error" ? windowsDetail : "Vibing Studio " + (windowsTarget?.ver || appInfo?.version || "");
      const action = windowsPanel.querySelector(".st-win-update-action");
      action.hidden = !["ready","error"].includes(windowsPhase);
      action.textContent = windowsPhase === "ready" ? winText("重启以更新","Restart to update") : winText("重试","Retry");
    }
    allWins().forEach(w => { renderSoon(w); syncAct(w); });
    redrawSettings();
  }
  function winPhase(phase, detail = "") {
    windowsPhase = phase; windowsDetail = detail; drawWindowsUpdate();
  }
  function openWindowsUpdate() {
    if (!windowsPanel) {
      windowsPanel = document.createElement("aside");
      windowsPanel.className = "st-win-update";
      windowsPanel.innerHTML = '<section role="status"><strong></strong><small></small></section><button class="st-win-update-action"></button><button class="st-win-update-close">×</button>';
      const close = windowsPanel.querySelector(".st-win-update-close");
      close.ariaLabel = winText("关闭","Close");
      close.onclick = () => { windowsPanel.remove(); windowsPanel = null; };
      windowsPanel.querySelector(".st-win-update-action").onclick = async () => {
        if (windowsPhase === "error") return checkDesktopUpdate(true);
        return restartWindowsUpdate();
      };
      document.body.appendChild(windowsPanel);
    }
    drawWindowsUpdate();
  }
  async function restartWindowsUpdate() {
    if (windowsPhase !== "ready" || !windowsRestart) return;
    try {
      await checkDesktopUpdate(true);
      if (windowsPhase !== "ready" || !windowsRestart) { openWindowsUpdate(); return; }
      winPhase("restarting");
      await window.TSU_FLUSH?.();
      await windowsRestart();
      await window.nadosNative.call("app.quit");
    } catch (e) { winPhase("error", e.message); openWindowsUpdate(); }
  }
  async function windowsUpdateManifest() {
    const response = await fetch("downloads/windows.json", {cache:"no-store", credentials:"same-origin"});
    if (!response.ok) throw new Error("Windows 更新清单 · HTTP " + response.status);
    const index = await response.json(), entry = index[appInfo.arch];
    if (!/^\d+(?:\.\d+){2,4}$/.test(index.version)) throw new Error("无效的 Windows 版本号");
    const order = index.version.localeCompare(appInfo.version, "en", {numeric:true});
    if (order < 0 || (order === 0 && (index.devBuild || Infinity) <= (appInfo.devBuild || Infinity))) return null;
    if (!entry || !/^[a-f0-9]{64}$/.test(entry.sha256) || !entry.parts?.length || entry.parts.length > 128 ||
        !entry.parts.every(p => /^downloads\/windows\.nosync\/[\d.]+\/[a-z0-9.-]+\.part$/.test(p))) throw new Error("无效的 Windows 更新清单");
    return {platform:"windows",kind:"native",ver:versionLabel(index),build:0,entry};
  }
  async function stageWindowsUpdate(update) {
    const {entry} = update, dir = LOC().info().home + "/.vibing-studio/updates/" + entry.sha256;
    const script = await fetch("studio/windows-update.ps1", {cache:"no-store"});
    if (!script.ok) throw new Error("无法加载 Windows 更新程序");
    const helper = await script.text();
    await LOC().write(dir + "/apply.ps1", helper);
    if (!(await LOC().stat(dir + "/update.exe").catch(() => null))?.size) {
      for (const [i,part] of entry.parts.entries()) {
        winPhase("download", Math.round(i / entry.parts.length * 100) + "%");
        const response = await fetch(part,{credentials:"same-origin"});
        if (!response.ok) throw new Error("下载 Windows 更新 · HTTP " + response.status);
        await LOC().write(dir + "/" + i + ".part",new Uint8Array(await response.arrayBuffer()));
      }
    }
    const args = " -Digest " + entry.sha256 + " -Parts " + entry.parts.length;
    const source = "$ErrorActionPreference='Stop'; $dir=Join-Path $env:USERPROFILE '.vibing-studio/updates/" + entry.sha256 + "'; $file=Join-Path $dir 'apply.ps1'; & $file" + args;
    const powershell = text => "powershell.exe -NoProfile -NonInteractive -OutputFormat Text -EncodedCommand " + btoa(Array.from(new Uint8Array(new Uint16Array(Array.from(text,c=>c.charCodeAt(0))).buffer),b=>String.fromCharCode(b)).join(""));
    async function run(text) {
      const command = "try { " + text + " } catch { [Console]::Out.WriteLine([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($_.Exception.Message))); exit 1 }";
      const result = await LOC().exec({cmd:powershell(command)});
      if (!result.code) return;
      let reason = "";
      try {
        const bytes = Uint8Array.from(atob(result.out.trim()), c => c.charCodeAt(0));
        reason = new TextDecoder().decode(bytes).trim().split(/\r?\n/)[0];
      } catch {}
      throw new Error(reason || winText("更新程序未能执行（退出码 ", "Updater failed (exit code ") + result.code + ")");
    }
    winPhase("verify");
    await run(source);
    const owner = `$ErrorActionPreference='Stop'; $proc=Get-CimInstance Win32_Process -Filter ('ProcessId='+$PID)
      while($proc -and $proc.Name -ne 'Vibing Studio.exe'){ $proc=Get-CimInstance Win32_Process -Filter ('ProcessId='+$proc.ParentProcessId) }
      if(!$proc){throw 'Studio process unavailable'}
      $dir=Join-Path $env:USERPROFILE '.vibing-studio/updates/${entry.sha256}'; $file=Join-Path $dir 'apply.ps1';
      `;
    await run(owner + `Set-Content -LiteralPath (Join-Path $dir ('../pending-'+$proc.ProcessId)) -Value '${entry.sha256}';
      Start-Process powershell.exe -WindowStyle Hidden -ArgumentList ('-NoProfile -NonInteractive -File "'+$file+'" ${args} -Apply -StudioPid '+$proc.ProcessId)`);
    return () => run(owner + `$uninstaller=Join-Path (Split-Path $proc.ExecutablePath) 'Uninstall Vibing Studio.exe';
      if(-not (Test-Path -LiteralPath $uninstaller)){throw 'Restart to update requires the installed copy of Vibing Studio'}
      Set-Content -LiteralPath (Join-Path $dir ('restart-'+$proc.ProcessId)) -Value 1`);

  }
  function checkDesktopUpdate(force) {
    var N = window.nadosNative, cmds = (appInfo && appInfo.commands) || [];
    if (!N || !N.call || N.remote || !appInfo || !["linux", "windows"].includes(appInfo.platform) || cmds.indexOf("app.update") < 0) return;
    if (appInfo.platform === "windows") {
      if (!windowsCheck) windowsCheck = (async () => {
        if (!appUpd || windowsPhase === "error") winPhase("checking");
        const update = await windowsUpdateManifest();
        if (update && update.entry.sha256 === appUpd?.entry?.sha256 && ["ready","restarting"].includes(windowsPhase)) return;
        appUpd = null; windowsTarget = update;
        windowsRestart = null;
        if (!update) { winPhase("current"); return; }
        winPhase("download", "0%");
        windowsRestart = await navigator.locks.request("studio-update-" + update.entry.sha256, () => stageWindowsUpdate(update));
        appUpd = update;
        winPhase("ready");
      })().catch(e => winPhase("error", e.message)).finally(() => { windowsCheck = null; });
      return windowsCheck;
    }
    return N.call("app.update", force ? { check: true } : {}).then(function (u) {
      var nu = u && (u.state === "ready" || u.state === "available") ? { build: +(String(u.version).split(".")[3] || 0), ver: u.version, kind: "native", platform: appInfo.platform, installer: u.state === "available", url: u.url || "" } : null;
      if (JSON.stringify(nu) !== JSON.stringify(appUpd)) { appUpd = nu; allWins().forEach(function (w) { renderSoon(w); syncAct(w); }); }
      return u;
    }, function (e) { return { state: "error", error: String(e) }; });
  }
  if (window.nadosNative && nadosNative.on) nadosNative.on("app.update", function () { checkDesktopUpdate(); });
  setTimeout(function () { nativeInfo().then(function () { checkDesktopUpdate(); }); }, 8000);
  setInterval(function () { checkDesktopUpdate(); }, 30 * 60000);
  // 点的时候网站上已经发了比「待更新」里那份更新的（连着发了几版，后台一小时才看一次）：先下好最新的再重启——
  //   不然重开以后状态栏又是「重启以更新」，又要再点一次。下的时候状态栏写「正在下载最新的 App，下好就重启」；没联网、没登录、下不成的照旧换上已经下好的那份
  var updFetch = false;
  function appUpdateNow() {
    acknowledgeUpdates();
    if (appUpd && appUpd.platform === "windows") {
      return restartWindowsUpdate();
    }
    if (appUpd?.platform === "linux") return checkDesktopUpdate(true).then(u => {
      if (u?.err || u?.state === "error") return toast(u.err || u.error);
      if (appUpd?.installer) return nadosNative.call("openExternal", {url:appUpd.url});
      if (appUpd && u?.state === "ready") return nadosNative.call("app.restartToUpdate");
    }).catch(e => toast(String(e)));
    if (!appUpd || !UPD_DIR() || !LOC() || !LOC().exec || updFetch) return;
    updFetch = true; allWins().forEach(function (w) { renderSoon(w); });
    var go = function (r) {
      checkAppUpdate(true).then(function () {
        updFetch = false; allWins().forEach(function (w) { renderSoon(w); syncAct(w); });
        if (r?.state === "error") toast("没能更新：" + r.error); else if (appUpd && r) restartForUpdate();
      });
    };
    checkRemoteApp(true).then(go, function (e) { go({state:"error", error:String(e)}); });
  }
  function restartForUpdate() {
    var N = window.nadosNative, cmds = (appInfo && appInfo.commands) || [];
    if (!N || !N.call || cmds.indexOf("app.running") < 0) return doAppUpdate(false);
    N.call("app.running").then(function (r) {
      var busy = busyAgents(), progs = ((r && r.names) || []).filter(function (n, i, a) { return a.indexOf(n) === i && !/^(claude|codex|pi|genshin|node|zsh|bash|sh|fish|login|tmux|-zsh|-bash)$/.test(n); });
      if (!busy.length && !progs.length) return doAppUpdate(true);
      var lines = [];
      if (busy.length) lines.push("正在工作的会话：" + busy.join("、") + "（重启会打断这一问，重开后接着用）");
      if (progs.length) lines.push("终端里在跑的程序：" + progs.join("、") + "（会被结束）");
      var go = function () { clearInterval(waitIdleT); waitIdleT = 0; doAppUpdate(true); };
      var wait = function () {
        clearInterval(waitIdleT);
        updWait = "idle"; allWins().forEach(function (w) { renderSoon(w); });
        waitIdleT = setInterval(function () { if (!busyAgents().length) go(); }, 3000);
      };
      if (window.TSU_DESK && TSU_DESK.alert) TSU_DESK.alert({ title: "重启以更新到 " + (appUpd.ver || ""), message: lines.join("\n"), icon: "caution",
        buttons: [{ label: "取消", role: "cancel" }, { label: "等它们停下来再重启", run: wait }, { label: "现在重启", role: "default", run: go }] });
      else if (window.confirm(lines.join("\n") + "\n\n现在重启？")) go();
    }, function () { doAppUpdate(false); });
  }
  async function doAppUpdate(force) {
    var dir = UPD_DIR();
    if (!appUpd || !dir || !LOC() || !LOC().exec) return;
    if (window.TSU_FLUSH) await TSU_FLUSH();
    var q = function (x) { return "'" + String(x).replace(/'/g, "'\\''") + "'"; };
    var N = window.nadosNative;
    var quit = function () { var osa = function () { return LOC().exec({ cmd: "osascript -e 'tell application id \"beer.paimon.terminal\" to quit'" }); }; return N && N.call ? N.call("app.quit", force ? { force: true } : {}).catch(osa) : osa(); };
    var still = function () { setTimeout(function () { updWait = true; allWins().forEach(function (w) { renderSoon(w); }); }, 2500); }; // 还在跑（没退成、或在「要终止正在运行的进程吗」里点了取消）
    // 新版 App：退出时原生自己换上、再打开（AppUpdate.swift）——不用页面写脚本等着
    if (swapAtQuit()) { N.call("app.restartToUpdate", force ? { force: true } : {}).then(still, function () { updT = 0; still(); }); return; }
    if (updT && Date.now() - updT < 30 * 60000) { quit().then(still, still); return; } // 脚本已经在等：只再请一次退出
    updT = Date.now();
    var sh = ["PF=" + q(dir + "/swap.pid"),
      "if [ -f \"$PF\" ] && kill -0 \"$(cat \"$PF\")\" 2>/dev/null; then exit 0; fi", // 已经有一个在等：不再开第二个
      "echo $$ > \"$PF\"",
      "APP=\"/Applications/Vibing Studio.app\"", "NEW=" + q(dir + "/Vibing Studio.app"), "PREV=" + q(dir.replace(/\/update$/, "/previous")),
      "i=0; while pgrep -f \"$APP/Contents/MacOS/Paimon\" >/dev/null && [ $i -lt 9000 ]; do sleep 0.2; i=$((i+1)); done", // 等 App 退出：最多 30 分钟（自动退不了时按 ⌘Q）
      "pgrep -f \"$APP/Contents/MacOS/Paimon\" >/dev/null && exit 0", // 还没退：不换
      "[ -d \"$NEW\" ] || exit 0",
      // 换之前最后查一遍新版的签名：证书被吊销的，macOS 一打开就当恶意软件扔进废纸篓（原来的 App 已经挪走了，就一个都没有了）——不换，照旧打开原来的
      "if ! /usr/bin/codesign --verify --strict \"$NEW\" >/dev/null 2>&1 || /usr/sbin/spctl -a -t exec -vv \"$NEW\" 2>&1 | grep -q REVOKED; then mkdir -p \"$PREV\" && mv \"$NEW\" \"$PREV/rejected-$(date +%Y%m%d-%H%M%S).app\"; open \"$APP\"; exit 0; fi",
      // 原地换（同原生 AppUpdate.swift）：「应用程序」里那一份的文件夹不动，里面换成新的；旧版打成 zip 留着回退；以前留下的旧版 .app 收拾掉、程序坞改指这一份
      "P=" + q(dir.replace(/\/update$/, "/previous")) + "; R=\"$P/rollback.noindex\"; T=\"$HOME/.Trash\""].concat(INSTALL_SH, TIDY_SH, ["open \"$APP\""]).join("\n");
    // 脚本单独起一个会话（setsid）：App 退了它还在
    LOC().write(dir + "/swap.sh", new TextEncoder().encode(sh + "\n")).then(function () {
      return LOC().exec({ cmd: "/usr/bin/perl -e 'use POSIX qw(setsid); exit 0 if fork; setsid(); open STDIN, \"</dev/null\"; open STDOUT, \">/dev/null\"; open STDERR, \">&STDOUT\"; exec \"/bin/sh\", $ARGV[0]' " + q(dir + "/swap.sh") });
    }).then(quit).then(still, function (e) { updT = 0; if (window.TSU_DESK && TSU_DESK.alert) TSU_DESK.alert({ title: "没能开始更新", message: String(e && e.message || e), icon: "caution" }); });
  }

  // ======== 下面板：终端（⌘J），能开好几个；拖上边缘调高、⤢ 放大、× 关 ========
  function termOpts() {
    var fs = +(localStorage.getItem("tsu-font") || 12);
    return { fontFamily: monoStack(), fontSize: fs, lineHeight: Math.max(1, Math.round(fs * 1.3) / fs), cursorBlink: false, cursorStyle: "block", scrollback: 5000, allowProposedApi: true, macOptionIsMeta: true,
      theme: xtermTheme() };
  }
  var PKEY = "st-panel-terms";
  // ---- 终端的几种「配置文件」（同 VS Code 终端 + 旁边 ⌄）：默认的 shell 开起来以后换成这个 ----
  var SHELLS = [["zsh", "zsh", ""], ["bash", "bash", "exec bash -l"], ["tmux", "tmux", "tmux new -A -s vibing"], ["sh", "sh", "exec sh"]];
  var shellCmd = function (id) { var x = SHELLS.filter(function (y) { return y[0] === id; })[0]; return x ? x[2] : ""; };
  var TCOLORS = { red: "var(--st-red)", green: "var(--st-green)", yellow: "var(--st-yellow)", blue: "var(--st-blue)", orange: "var(--st-orange)", magenta: "#c678dd", cyan: "#56b6c2" };
  var TICONS = ["›_", "✦", "⚙", "◆", "●", "★", "⚡"];
  function newTermMenu(tw) {
    var def = getv("defaultShell") || "zsh";
    return [
      { label: "新建终端", keys: "⌃⇧`", icon: MI.term, run: function () { newTerm(tw, null, null, shellCmd(def)); } },
      { sep: true },
    ].concat(SHELLS.map(function (x) { return { label: x[1] + (x[0] === def ? "（默认）" : ""), icon: MI.term, run: function () { newTerm(tw, null, null, x[2]); } }; })).concat([
      { sep: true },
      { label: "配置终端设置", icon: MI.gear, run: function () { settings(tw, "terminal"); } },
      { label: "选择默认配置文件", icon: MI.term, value: (SHELLS.filter(function (x) { return x[0] === (getv("defaultShell") || "zsh"); })[0] || ["", ""])[1], items: function () { var cur = getv("defaultShell") || "zsh"; return SHELLS.map(function (x) { return { label: x[1], radio: true, checked: cur === x[0], run: function () { setv("defaultShell", x[0]); } }; }); } },
    ]);
  }
  // 终端列表里右键（同 VS Code）：重命名、换颜色、换图标、终止
  function termMenu(tw, i, at) {
    var S = parts(tw), t = S.terms[i];
    if (!t) return;
    menu(function () {
      return [
        { label: "重命名…", icon: MI.rename, run: function () { ask({ title: "终端名称", value: t.name || t.title, ok: "重命名" }).then(function (n) { if (n != null) { t.name = String(n).trim(); renderPanel(tw); } }); } },
        { label: "更改颜色", icon: MI.scheme, items: [{ label: "默认", radio: true, checked: !t.color, run: function () { t.color = ""; renderPanel(tw); } }].concat(Object.keys(TCOLORS).map(function (c) { return { label: { red: "红色", green: "绿色", yellow: "黄色", blue: "蓝色", orange: "橙色", magenta: "紫色", cyan: "青色" }[c], radio: true, checked: t.color === c, run: function () { t.color = c; renderPanel(tw); } }; })) },
        { label: "更改图标", icon: MI.image, items: TICONS.map(function (ic) { return { label: ic, radio: true, checked: (t.icon || "›_") === ic, run: function () { t.icon = ic; renderPanel(tw); } }; }) },
        { sep: true },
        { label: "终止终端", keys: "⌘⌫", icon: MI.close, run: function () { killTerm(tw, i); } },
      ];
    }, at);
  }
  function newTerm(tw, attach, cwd0, cmd) {
    var S = parts(tw);
    if (!window.Terminal || !LOC()) return;
    var P = tw.ws.active, cwd = cwd0 || (P && P.shell && P.shell.cwd ? P.shell.cwd() : "");
    if (noPanel() && !attach) {
      const dir = cwd || LOC().info?.()?.home || "";
      const pane = tw.ws.newTab({sh:{cwd:dir, pty:true}});
      if (cmd) pane?.shell?.type(cmd + "\r");
      return pane;
    }
    var host = document.createElement("div");
    host.className = "st-term";
    S.panel.querySelector(".st-pbody").appendChild(host);
    var term = new Terminal(termOpts()), fit = new FitAddon.FitAddon();
    term.loadAddon(fit);
    if (window.Unicode11Addon) try { term.loadAddon(new Unicode11Addon.Unicode11Addon()); term.unicode.activeVersion = "11"; } catch (e) { /* 照旧 */ }
    term.open(host);
    var glh = window.TSU_XGL ? TSU_XGL.attach(term, host) : null; // WebGL：挂、摘、丢了再挂见 xterm-gl.js
    if (window.WebLinksAddon) try { term.loadAddon(new WebLinksAddon.WebLinksAddon(function (e, uri) { if (e.metaKey && T()) (T().openUrl || T().openLink)(uri); })); } catch (e) { /* 照旧 */ }
    var t = { host: host, term: term, fit: fit, glh: glh, title: "zsh", ws: null };
    S.terms.push(t);
    S.cur = S.terms.length - 1;
    L.panel = true;
    saveL();
    renderPanel(tw);
    try { fit.fit(); } catch (e) { /* 还没尺寸 */ }
    var ws = t.ws = LOC().pty({ cols: term.cols, rows: term.rows, cwd: cwd, attach: attach || null });
    var typed = !cmd;
    ws.onmessage = function (e) {
      ws.feed(term, new Uint8Array(e.data)); // 积压多了叫原生先别读（流控），见 local.js
      if (!typed) { typed = true; setTimeout(function () { if (ws.readyState === 1) ws.send(cmd + "\r"); }, 250); } // shell 出了第一段（提示符）再敲命令
    };
    ws.onopen = function () { savePanel(tw); };
    ws.onclose = function () { var i = S.terms.indexOf(t); if (i >= 0) killTerm(tw, i, true); };
    term.onData(function (d) { if (ws.readyState === 1) ws.send(d); });
    term.onResize(function (sz) { if (ws.readyState === 1 && ws.resize) ws.resize(sz.cols, sz.rows); });
    // 这块终端自己的大小一变（开关主侧栏 / 辅助侧栏、Claude App 的侧栏和卡片、拖分隔条、窗口大小）就重新量行列：xterm 重排，伪终端收到新的行列（SIGWINCH），
    // 里面跑的 Claude Code 跟着重画（不然它按旧的宽度画，出「Rendered line … exceeds terminal width」）。等停下来（60ms 没再变）才量，藏着的时候不量
    var roT = 0;
    if (window.ResizeObserver) new ResizeObserver(function () { clearTimeout(roT); roT = setTimeout(function () { if (host.clientWidth && host.style.display !== "none") try { fit.fit(); } catch (e) { /* 藏着 */ } }, 60); }).observe(host);
    term.onTitleChange(function (s) { t.title = s || "zsh"; renderPanel(tw); });
    setTimeout(function () { term.focus(); }, 0);
    return t;
  }
  function killTerm(tw, i, gone) {
    var S = parts(tw), t = S.terms[i];
    if (!t) return;
    if (!gone && t.ws) try { t.ws.close(); } catch (e) { /* 已关 */ }
    if (t.glh) t.glh.dispose();
    try { t.term.dispose(); } catch (e) { /* 已关 */ }
    t.host.remove();
    S.terms.splice(i, 1);
    S.cur = Math.max(0, Math.min(S.cur, S.terms.length - 1));
    if (!S.terms.length) L.panel = false;
    saveL();
    savePanel(tw);
    renderPanel(tw);
  }
  function savePanel(tw) { keep(PKEY, (tw.st ? tw.st.terms : []).map(function (t) { return t.ws && t.ws.id; }).filter(Boolean)); }
  // 面板里的视图：终端；Agent 活动（全局那一级：所有 agent 在跑什么，按 agent 分组）；后台任务（只有 Claude App 右边的卡片用：当前这个会话自己的）。
  // 每个 agent 自己的后台任务、子 Agent 在它那个标签页底下（tdrawer.js），不在全局的面板里
  var PVIEWS = [["activity", "Agent 活动"], ["term", "终端"], ["assistant", "助手"], ["tasks", "后台任务"]]; // 整机的 CPU、内存、能耗、磁盘、网络、GPU 并进 Agent 活动（同活动监视器：上面页签、中间会话、底下一条），不再单独一个视图
  // 时间线的图标（Agent 活动）：几条长短不一、错开的横条（同 trace / 甘特图）
  var SYS_ICO = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 9.5h3l1.5-4 2.5 7 2-5 1 2h3"/></svg>'; // 系统资源：一条起伏的线（同活动监视器）
  var TRACE_ICO = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M2.5 4h6M5.5 8h8M3.5 12h5"/><path d="M1.5 2v12" stroke-width="1" opacity=".55"/></svg>';
  // 「助手」：全局助手（globalagent.js），以前在辅助侧栏的「全局」那一层；Claude App 风格里它有自己的卡片（标题栏上的 ✦）
  // 助手（Studio 自己的全局 agent）不在底部面板里了：在右侧栏右上角「···」里打开（整个右侧栏换成它，宽度就是右侧栏的宽）
  var pvAvail = function (v) { var ca = root.classList.contains("st-os-claude"); if (v === "activity" && L.actAt === "side") return false; if (v === "system") return !!window.TSU_TRACE && !!LOC(); return v === "term" || (v === "tasks" ? ca : v === "assistant" ? false : !ca); };
  var ACTD = {}; // 「Agent 活动」里展开了「n 个已完成」的那几个 agent
  // 以前是「后台任务」「子 Agent」两个全局视图：合成一个「Agent 活动」——记下的开关、顺序、大小、折叠跟过去（只换一次）
  (function () {
    if (L.pvMig2) return;
    var off = L.pvOff || {}, fold = L.pvFold || {}, sz = L.pvSize || {};
    if (off.tasks && off.agents) off.activity = true;
    if (fold.tasks && fold.agents) fold.activity = true;
    if (sz.tasks || sz.agents) sz.activity = (sz.tasks || 0) + (sz.agents || 0);
    delete off.agents; delete fold.agents; delete sz.agents; delete off.tasks; delete fold.tasks; delete sz.tasks;
    if (L.pvOrder) { var o = []; L.pvOrder.forEach(function (v) { var n = v === "tasks" || v === "agents" ? "activity" : v; if (o.indexOf(n) < 0) o.push(n); }); L.pvOrder = o; }
    L.pvOff = off; L.pvFold = fold; L.pvSize = sz; L.pvMig2 = 1;
    saveL();
  })();
  // 以前面板里放过 agent 的底部（Agent 那一层）、辅助侧栏有「全局」那一层：都没了。面板只放全局的（终端、Agent 活动、助手）——
  // 以前面板是拿来放 agent 底部的，这次先关着（要用再 ⌘J 打开）；收起着的视图全展开，不留一条空的窄条（只换一次）
  (function () {
    if (L.pmig4) return;
    if ((L.panelLevel || "agent") === "agent" || L.panelTab === "agent") L.panel = false;
    L.pvFold = {};
    delete L.panelLevel; delete L.panelTab; delete L.panelHA; delete L.sideLevel;
    L.pmig4 = 1;
    saveL();
  })();
  // 面板同 VS Code 只放终端：「Agent 活动」只列 Paimon 自己的 agent（Claude Code、Codex 的会话不在里面——平时一直是一句「没有正在运行的后台任务」），
  //   每个会话自己的后台任务、子 Agent 在右边的辅助侧栏；「助手」是 Studio 自己的全局 agent，和你的会话无关。两样默认不放进面板（只换一次）——
  //   入口都还在：面板右上「···」的视图里勾上、「显示 › Agent 活动」
  (function () {
    if (L.pvMig5) return;
    L.pvOff = Object.assign({}, L.pvOff || {}, { activity: true, assistant: true });
    delete L.pvOff.term;
    L.pvMig5 = 1;
    saveL();
  })();
  // 「Agent 活动」换成了时间线（trace.js）：面板默认就是它（第一个、开着），终端默认不放（要用在「···」里勾上），「以标签页显示」默认开
  (function () {
    if (L.pvMig6) return;
    L.pvOff = Object.assign({}, L.pvOff || {}, { term: true, assistant: true });
    delete L.pvOff.activity;
    L.pvOrder = ["activity", "term"].concat((L.pvOrder || []).filter(function (v) { return v !== "activity" && v !== "term"; }));
    L.pvTabs = true; L.pvTab = "activity";
    L.pvMig6 = 1;
    saveL();
  })();
  // 这个 agent 开着的那个标签页（没开就新开一个）：切过去，给回那个面板
  function agentPane(tw, aid) {
    var hit = null;
    (tw.ws.all ? tw.ws.all() : []).forEach(function (p) { if (!hit && !p.side && p.program && p.program.agentId === aid) hit = p; });
    if (hit) { if (tw.ws.show) tw.ws.show(hit); if (hit.focus) hit.focus(); return hit; }
    if (tw.side && tw.side.open) tw.side.open(aid, "tab");
    var p2 = tw.ws.active;
    return p2 && p2.program && p2.program.agentId === aid ? p2 : null;
  }
  // 后台任务 / 子 Agent 的先后：在跑的在前、新的在前；一行：状态、说明、用了多久、停止（aid 给了：是「Agent 活动」里的，点了先到那个 agent 的标签页）
  var taskOrder = function (a, b) { return (a.status === "running" ? 0 : 1) - (b.status === "running" ? 0 : 1) || (b.t0 || 0) - (a.t0 || 0); };
  // 状态字形：同任务清单的样子（◼ 在跑、✔ 完成、✗ 失败、■ 停了），固定一格宽（字都对齐）；颜色只给字形，不给字
  // ▶ 在跑（黄）、✔ 完成（绿）、✗ 失败（红）、■ 停了（灰，画成和字一样大的小方块）
  var taskIco = function (x) { return x.status === "running" ? '<span class="st-tg st-tgrun">▶</span>' : /fail|error/.test(x.status || "") ? '<span class="st-tg st-red">✗</span>' : /stop|kill/.test(x.status || "") ? '<span class="st-tg st-tgstop"></span>' : '<span class="st-tg st-tgok">✔</span>'; };
  // 在跑的那条用了多久：字不写进 HTML（不然每秒都不一样，整块每秒重画——指着的、点着的、收起的动画都被打断），放 data-t0，由 tickDurs 就地改字
  function taskRow(x, aid, cls, open) {
    var run = x.status === "running", took = run ? "" : x.ms ? dur(x.ms) : x.t1 ? dur(x.t1 - x.t0) : "", at = aid ? "@" + aid : "";
    var cmd = String(x.cmd || "").trim(), rawDesc = String(x.desc || "").trim(), summary = String(x.summary || "").trim();
    var clockMatch = /^(\[\d{2}:\d{2}:\d{2}\]\s+)/.exec(rawDesc), clockPrefix = clockMatch ? clockMatch[1] : (x.clock ? "[" + x.clock + "] " : "");
    var bareDesc = clockMatch ? rawDesc.slice(clockMatch[1].length).trim() : (x.clock && rawDesc.indexOf("[" + x.clock + "] ") === 0 ? rawDesc.slice(x.clock.length + 3).trim() : rawDesc);
    var trSrc = (summary && summary !== cmd) ? summary : (bareDesc && bareDesc !== cmd ? bareDesc : "");
    var lab = rawDesc || cmd || x.id;
    var tl = trSrc ? (clockPrefix && trSrc.indexOf(clockPrefix) !== 0 ? clockPrefix + trT(trSrc, aid) : trT(trSrc, aid)) : lab; // 任务翻译：剥离时间戳前缀后与气泡/对话正文共用同一缓存 key，只翻说明不翻命令
    return '<div class="st-prw' + (cls ? " " + cls : "") + '" data-st="' + (open || "task-open") + "-" + esc(tkey(x) + at) + '">' + taskIco(x) + " " + (run ? '<span class="st-cut"' + trTitle(tl, lab) + ">" + esc(tl) + "</span>" : '<s class="st-cut"' + trTitle(tl, lab) + ">" + esc(tl) + "</s>") /* 跑完的（完成、失败、停了）：同任务清单做完的，划掉 */ + '<span class="st-fill"></span><span class="st-dim' + (run ? ' st-tick" data-t0="' + (x.t0 || 0) : "") + '">' + esc(took) + "</span>" +
      "</div>"; // （以前行尾有个像复选框的「停止」：多数任务停不了，看着又像勾选框——去掉）
  }
  // 子 Agent 一行（同 Claude Code 的 agents 面板：「○ fork  Checking x.ts for …   4m 21s · ↓ 907.1k tokens」）：
  //   ○ 白色空心圆是子 agent（▶ 只给后台命令）；种类（fork、Explore……）淡的；在跑的写它在干嘛（最近一次工具调用），名字（说明）进去才看到（指着时也有）；
  //   跑完的淡色、划掉，写它的说明；右边用时 · ↓ token（同 Claude Code：最近一次的输入含缓存 + 一路的输出；跑完的用通知里的数）
  var tokN = function (n) { return window.TSU_FMT_TOK ? TSU_FMT_TOK(n) : String(+n || 0); };
  // fork（直接分叉出去的子 agent）：一个分叉的小图标代替「○ fork」（省地方）；别的种类照旧 ○ + 淡色的种类名
  var FORK_ICO = '<svg class="st-forki" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M5 5.372v.878c0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75v-.878a2.25 2.25 0 1 1 1.5 0v.878a2.25 2.25 0 0 1-2.25 2.25h-1.5v2.128a2.251 2.251 0 1 1-1.5 0V8.5h-1.5A2.25 2.25 0 0 1 3.5 6.25v-.878a2.25 2.25 0 1 1 1.5 0ZM5 3.25a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Zm6.75.75a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm-3 8.75a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Z"/></svg>';
  function subagentIcon(forked, gutter = false) {
    const text = forked ? "分叉子 Agent（继承父上下文）" : forked === false ? "子 Agent（独立上下文）" : "子 Agent";
    const label = esc(window.TSU_I18N?.t(text) || text);
    return '<span class="' + (gutter ? 'st-tg ' : '') + 'st-sadot" role="img" title="' + label + '" aria-label="' + label + '">' + (forked ? FORK_ICO : "○") + '</span>';
  }
  function forkOriginHtml(origin) {
    const en = enUI(), parent = origin.parentId;
    const label = origin.parentLabel || window.TSU_CODEX?.get(parent)?.title || (en ? "parent conversation" : "父会话");
    const name = '<button type="button" class="st-fork-source" data-parent="' + esc(parent) + '" data-child="' + esc(origin.childId) +
      '" title="' + (en ? "Show the fork in its parent conversation" : "查看父会话中的分叉位置") + '">' + esc(label) + '</button>';
    const time = origin.at ? new Date(origin.at).toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"}) : "";
    return '<span class="st-fork-origin">' + subagentIcon(true) + '<b>' + (en ? "Fork point" : "分叉点") + '</b>' + name +
      (origin.childLabel ? '<span class="st-branch-name">→ ' + esc(origin.childLabel) + '</span>' : '') +
      (time ? '<time>' + esc(time) + '</time>' : '') + '</span>';
  }
  async function showForkSource(parent, child) {
    const cx = window.TSU_CODEX, tw = T()?.front();
    if (!cx || !tw?.side) return;
    const pane = tw.side.viewCX(parent);
    if (!pane) return;
    const rt = cx.ensure(parent);
    await rt.historyReady();
    while (!pane.closed && tw.ws.active === pane && pane.program?.agentId?.startsWith("cx:") && cx.real(pane.program.agentId.slice(3)) === parent) {
      const turn = rt.session().turns.find(t => t.parts?.some(p => p.name === "Agent" && p.input?.childThreadId === child));
      if (turn && pane.program.revealCodexSpawn?.(turn, child)) return;
      if (!rt.more()) break;
      if (rt.historyProgress != null) {
        await new Promise(resolve => {
          const off = rt.on(type => {
            if (type === "historyProgress" && rt.historyProgress == null) { off(); resolve(); }
          });
        });
      } else if (!await rt.earlier()) break;
    }
    if (tw.ws.active === pane) toast(enUI() ? "The creation record is unavailable in this parent conversation." : "父会话中未找到这条创建记录。");
  }
  document.addEventListener("click", function (e) {
    const button = e.target.closest?.(".st-fork-origin button.st-fork-source");
    if (!button) return;
    e.preventDefault();
    showForkSource(button.dataset.parent, button.dataset.child).catch(() => toast(enUI() ? "Could not load the fork location." : "无法读取分叉位置。"));
  });
  function subRow(x, aid, cls, open) {
    var run = x.status === "running", finished = !run && x.status !== "unknown", at = aid ? "@" + aid : "", key = tkey(x), forkType = x.type === "fork", fork = x.forked ?? (forkType || undefined);
    var took = run ? "" : x.ms ? dur(x.ms) : x.end && x.t0 ? dur(x.end - x.t0) : "", tk = run ? x.tokLive || x.tokens || 0 : x.tokens || x.tokLive || 0;
    // 在干嘛、说明都翻（任务翻译开着时；原文放在指着时的提示里）
    var desc = x.desc || x.type || key, act = run && x.activity ? x.activity : "", ta = act ? trT(act, aid) : "", td = act || /^cx:/.test(aid) ? desc : trT(desc, aid), what = ta || td; // 行里只写一样：在干嘛 / 说明（只翻写出来的那一样）
    var tip = [fork ? "fork" : "", act || td !== desc ? desc : "", ta && ta !== act ? act : ""].filter(Boolean).join(" · ");
    // 两层：第一行是在干嘛 / 说明（占满整行，只在右边留用时），第二行淡的小字是种类、token——说明不再被右边那串挤成几个字，信息也都在
    var sub2 = [x.type && !forkType ? x.type : "", tk > 0 ? "↓ " + tokN(tk) + " tokens" : ""].filter(Boolean).join(" · ");
    var stateText = /^cx:/.test(aid) ? {unknown:"状态未知", stopped:"已中断", error:"失败"}[x.status] : "";
    if (stateText) sub2 = (window.TSU_I18N?.t(stateText) || stateText) + (sub2 ? " · " + sub2 : "");
    return '<div class="st-prw st-sarow st-sa2' + (cls ? " " + cls : "") + (finished ? " fin" : "") + '" data-st="' + open + "-" + esc(key + at) + '"' + (tip ? ' title="' + esc(tip) + '"' : "") + ">" +
      subagentIcon(fork, true) +
      '<span class="st-sabody"><span class="st-saline">' + (!finished ? '<span class="st-cut">' + esc(what) + "</span>" : '<s class="st-cut">' + esc(what) + "</s>") +
      '<span class="st-dim st-satime">' + (run ? '<span class="st-tick" data-t0="' + (x.resumedAt || x.t0 || 0) + '"></span>' : esc(took)) + "</span></span>" +
      (sub2 ? '<span class="st-dim st-sasub">' + esc(sub2) + "</span>" : "") + "</span></div>";
  }
  var hueOf = function (id) { var h = 0; String(id).split("").forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) % 360; }); return h; };
  // 全局那一级：底部面板的「Agent 活动」——一个 agent 一组：agent 一行（图标、名字、在干嘛、几个在跑），它在跑的任务缩进在下面，跑完的收成「n 个已完成」（点开看）。
  // 只看已经起来的 agent（不为了看一眼把每个都叫醒）；这次什么都没做过的不列
  // 所有打开着的会话都在这里（Claude Code、Codex、Paimon）：一个会话一组——标志、名字、在干嘛（在跑的前台命令的说明，译文）/ 空闲、用时；
  //   下面是它正在跑的前台命令、后台命令、子 Agent，跑完的收成「n 个已完成」。以前只列 Paimon 的 agent，平时永远是一句「没有正在运行的后台任务」
  function activityHtml() {
    var Ag = window.TSU_AGENTS, rts = Ag && Ag.liveRuntimes ? Ag.liveRuntimes().slice() : [], groups = [];
    // 连接器的会话（Claude Code、Codex）不在 liveRuntimes 里：按开着的标签页找它们的运行时
    if (Ag && Ag.runtime && window.TSU_TERM && TSU_TERM.panes) TSU_TERM.panes().forEach(function (p) {
      var id = p && p.program && p.program.agentId, r = null;
      if (!id || !/^c[cx]:/.test(id)) return;
      try { r = Ag.runtime(id); } catch (e) { r = null; }
      if (r && rts.indexOf(r) < 0) rts.push(r);
    });
    rts.forEach(function (rt) {
      var a = rt.agent;
      if (!a || a.deleted) return;
      var cn = /^cc:/.test(a.id || "") ? "cc" : /^cx:/.test(a.id || "") ? "cx" : /^pi:/.test(a.id || "") ? "pi" : /^ty:/.test(a.id || "") ? "ty" : "pm", ts = rt.tasks || [];
      var st = cn === "pm" ? (rt.state ? rt.state() : "idle") : rt.stream ? "working" : "idle";
      if (cn === "pm" && !ts.length && st !== "working") return;
      var tt = rt.stream && rt.stream.turn, fg = tt && tt.parts ? tt.parts.filter(function (p) { return isFg(p) && p.status === "running"; }) : [];
      groups.push({ a: a, cn: cn, rt: rt, st: st, fg: fg, run: ts.filter(function (x) { return x.status === "running"; }).sort(taskOrder), unknown: ts.filter(x => x.status === "unknown").sort(taskOrder), done: ts.filter(x => x.status !== "running" && x.status !== "unknown").sort(taskOrder) });
    });
    if (!groups.length) return '<div class="st-dim st-pempty">现在没有打开的会话</div>';
    var LG = window.TSU_LOGOS || {}, logo = function (g) { return g.cn === "cc" ? '<span class="st-alogo cc">' + (LG.claude || "") + "</span>" : g.cn === "cx" ? '<span class="st-alogo cx">' + (LG.codex || "›_") + "</span>" : g.cn === "pi" ? '<span class="st-alogo cx">' + (LG.pi || "") + "</span>" : g.cn === "ty" ? '<span class="st-alogo cx">' + (LG.teyvat || "") + "</span>" : '<span class="st-alogo pm">' + (LG.paimon || "✦") + "</span>"; };
    var fgLine = function (p, id) { var a0 = p.input || {}, raw = String(a0.description || a0.command || a0.file_path || a0.pattern || a0.url || p.name || "").replace(/\s+/g, " ").trim(), t = trT(raw, id); return '<div class="st-prw st-sub st-afg"><i class="st-tg st-fgdot">●</i> <span class="st-cut"' + trTitle(t, raw) + ">" + esc(t) + '</span><span class="st-fill"></span><span class="st-tick st-dim" data-t0="' + (p.t0 || 0) + '"></span></div>'; };
    groups.sort(function (x, y) { var r = function (g) { return g.st === "working" ? 0 : g.run.length ? 1 : 2; }; return r(x) - r(y) || String(x.a.name || "").localeCompare(String(y.a.name || "")); });
    var html = groups.map(function (g) {
      if (g.cn === "pm") return null;
      var id = g.a.id, s0 = g.rt.stream, what = g.st === "working" ? (g.fg.length ? "" : "运行中") : "空闲";
      var h = '<div class="st-arow st-acn' + (g.st === "working" ? " busy" : "") + '" data-st="agent-open-' + esc(id) + '">' + logo(g) + '<span class="st-cut st-aname">' + esc(g.a.name || id) + '</span><span class="st-fill"></span><span class="st-dim st-astate">' + (g.st === "working" && s0 ? '<span class="st-tick" data-t0="' + (s0.t0 || 0) + '"></span>' : esc(what)) + "</span></div>";
      h += g.fg.map(function (p) { return fgLine(p, id); }).join("");
      h += g.run.concat(g.unknown).map(function (x) { return x.kind === "shell" ? taskRow(x, id, "st-sub") : subRow(x, id, "st-sub", /^(cc|cx|agy):/.test(id) ? "sub-open" : "task-det"); }).join("");
      if (g.done.length) h += '<div class="st-prw st-adone" data-st="agent-done-' + esc(id) + '"><span class="ts-chev ' + (ACTD[id] ? "d" : "r") + '"></span><span>' + esc(g.done.length + " 个已完成") + "</span></div>" + (ACTD[id] ? g.done.map(function (x) { return x.kind === "shell" ? taskRow(x, id, "st-sub") : subRow(x, id, "st-sub", /^(cc|cx|agy):/.test(id) ? "sub-open" : "task-det"); }).join("") : "");
      return h;
    });
    groups = groups.filter(function (g, i) { if (html[i] === null) { g.keep = true; return true; } return false; }); // Paimon 的照原来的样子画（下面）
    var conn = html.filter(function (x) { return x !== null; }).join("");
    if (!groups.length) return conn;
    var rank = function (g) { return g.st === "working" ? 0 : g.run.length ? 1 : 2; }, ST = { working: "运行中", waiting: "等待中", idle: "空闲" };
    groups.sort(function (x, y) { return rank(x) - rank(y) || (y.a.active || 0) - (x.a.active || 0); });
    return conn + groups.map(function (g) {
      var id = g.a.id, h = '<div class="st-arow" data-st="agent-open-' + esc(id) + '"><span class="xb-ic sm" style="--h:' + hueOf(id) + '">' + ((window.TSU_LOGOS && TSU_LOGOS.paimon) || '<span class="xb-g">✦</span>') + '</span><span class="st-cut st-aname">' + esc(g.a.name || id) + '</span><span class="st-astate ' + esc(g.st) + '">' + esc(ST[g.st] || g.st) + '</span><span class="st-fill"></span>' + (g.run.length ? '<span class="st-dim">' + esc(g.run.length + " 个在运行") + "</span>" : "") + "</div>";
      h += g.run.concat(g.unknown).map(function (x) { return taskRow(x, id, "st-sub"); }).join("");
      if (g.done.length) h += '<div class="st-prw st-adone" data-st="agent-done-' + esc(id) + '"><span class="ts-chev ' + (ACTD[id] ? "d" : "r") + '"></span><span>' + esc(g.done.length + " 个已完成") + "</span></div>" + (ACTD[id] ? g.done.map(function (x) { return taskRow(x, id, "st-sub"); }).join("") : "");
      return h;
    }).join("");
  }
  // 「Agent 活动」开着时每秒刷一遍（用了多久在走；别的 agent 起了、跑完了任务）——没变就不动 DOM
  setInterval(function () {
    if (document.hidden || !L.panel || !window.TSU_TERM || !TSU_TERM.wins) return;
    TSU_TERM.wins().forEach(function (w) { if (w.open && w.st && w.st.panel && pvAvail("activity") && pvOn("activity")) renderPanel(w); });
  }, 1000);
  var PVP = null; // 预览：··· 里指着的那个视图临时显示 / 不显示
  function pvOn(v, real) { if (!real && PVP && v in PVP) return PVP[v]; return !(L.pvOff || {})[v]; }
  // 视图的顺序、大小（拖出来的，记着）
  function pvOrder() { var o = (L.pvOrder || []).filter(function (v) { return PVIEWS.some(function (p) { return p[0] === v; }); }); PVIEWS.forEach(function (p) { if (o.indexOf(p[0]) < 0) o.push(p[0]); }); return o; }
  function pvWeights(vs) {
    var sz = L.pvSize || {}, known = vs.filter(function (v) { return sz[v] > 0; }), avg = known.length ? known.reduce(function (n, v) { return n + sz[v]; }, 0) / known.length : 1;
    var w = vs.map(function (v) { return sz[v] > 0 ? sz[v] : (v === "term" ? 2 : 1) * avg; }), tot = w.reduce(function (a, b) { return a + b; }, 0);
    return w.map(function (x) { return Math.max(x, tot * 0.12); });
  }
  // 面板里的视图：拖两个视图中间的缝调大小，按住标题左右拖换顺序（同 VS Code）
  function pvDrag(tw, S) {
    var box = S.panel.querySelector(".st-pviews");
    if (box.dragBound) return;
    box.dragBound = true;
    var visible = function () { return Array.prototype.filter.call(box.children, function (x) { return x.classList.contains("st-pv") && !x.hidden; }); };
    var open = function () { return visible().filter(function (x) { return !x.classList.contains("folded"); }); };
    box.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      var grip = e.target.closest(".st-pvgrip"), head = !grip && e.target.closest(".st-pvh"), x0 = e.clientX;
      if (grip) {
        var el = grip.parentNode, exp = open(), i = exp.indexOf(el), prev = exp[i - 1]; // 左边最近的那个展开的视图（中间收起的竖条跟着走）
        if (i < 0 || !prev) return;
        e.preventDefault();
        exp.forEach(function (x) { x.style.flex = x.offsetWidth + " 1 0"; }); // 先都换成按像素的比例，拖的两个才好算
        var w1 = prev.offsetWidth, w2 = el.offsetWidth;
        S.pvBusy = true;
        root.classList.add("st-drag-x");
        var mv = function (ev) { var a = Math.max(90, Math.min(w1 + w2 - 90, w1 + ev.clientX - x0)); prev.style.flex = a + " 1 0"; el.style.flex = (w1 + w2 - a) + " 1 0"; fitTerms(tw); };
        var up = function () {
          window.removeEventListener("pointermove", mv, true); window.removeEventListener("pointerup", up, true);
          root.classList.remove("st-drag-x");
          S.pvBusy = false;
          L.pvSize = L.pvSize || {};
          open().forEach(function (x) { L.pvSize[x.dataset.v] = x.offsetWidth; });
          saveL(); fitTerms(tw);
        };
        window.addEventListener("pointermove", mv, true); window.addEventListener("pointerup", up, true);
        return;
      }
      if (!head || e.target.closest("button")) return;
      var src = head.parentNode, moved = false, line = null, at = -1;
      var mv2 = function (ev) {
        if (!moved && Math.abs(ev.clientX - x0) < 6) return;
        moved = true;
        var vis = visible(), xs = vis.map(function (x) { var r = x.getBoundingClientRect(); return r.left + r.width / 2; });
        at = xs.filter(function (m) { return ev.clientX > m; }).length;
        if (!line) { line = document.createElement("i"); line.className = "st-pvdrop"; box.appendChild(line); }
        var br = box.getBoundingClientRect(), ref = vis[at], lx = ref ? ref.getBoundingClientRect().left : br.right;
        line.style.left = (lx - br.left - 1) + "px";
      };
      var up2 = function () {
        window.removeEventListener("pointermove", mv2, true); window.removeEventListener("pointerup", up2, true);
        if (line) line.remove();
        if (!moved) return;
        S.pvDragged = Date.now(); // 这一下不算「点标题」（不折叠）
        var order = pvOrder(), vis = visible().map(function (x) { return x.dataset.v; }), v = src.dataset.v;
        var target = vis.filter(function (x) { return x !== v; })[Math.min(at - (vis.indexOf(v) < at ? 1 : 0), vis.length - 1)];
        order.splice(order.indexOf(v), 1);
        order.splice(target ? order.indexOf(target) : order.length, 0, v);
        if (at >= vis.length) { order.splice(order.indexOf(v), 1); order.push(v); }
        L.pvOrder = order; saveL(); renderPanel(tw);
      };
      window.addEventListener("pointermove", mv2, true); window.addEventListener("pointerup", up2, true);
    });
  }
  function pvFolded(v) { return !!(L.pvFold || {})[v]; }
  // 面板的视图一次看一个、顶上一排标签（同 VS Code 的面板：终端 · Agent 活动 · 助手，当前那个下面一道线）；「···」里能换回并排
  function pvTabsOn() { return root.classList.contains("st-os-vscode"); } // 面板的几个视图一律是标签页（没有别的样子可选）
  if (window.TSU_I18N && TSU_I18N.add) TSU_I18N.add({ "以标签页显示": "Show as Tabs", "更多视图": "More Views" });
  function renderPanel(tw) {
    if (noPanel() && L.panel) { L.panel = false; saveL(); } // 没有面板的风格：上次开着的也不再出来
    var S = parts(tw);
    S.panel.classList.toggle("on", !!L.panel);
    var top = S.panel.querySelector(".st-ptop");
    var tb = ["panel-views", "panel-max", "panel-close"].map(function (k) { return top.querySelector('[data-st="' + k + '"]'); });
    if (!tb[0].innerHTML) { tb[0].innerHTML = ICO.more; tb[2].innerHTML = ICO.close; }
    var PV_ICON = { term: ICO.pvterm, activity: TRACE_ICO, system: SYS_ICO, tasks: ICO.pvtasks, assistant: (window.TSU_LOGOS && TSU_LOGOS.paimon) || "✦" }; // 助手就是派蒙
    // 面板里不能什么都没有：一个视图都不显示、显示的全收起了——终端那个显示、展开（开着面板就有东西看）
    if (!root.classList.contains("st-os-claude")) {
      var vis = PVIEWS.filter(function (pv) { return pvAvail(pv[0]) && pvOn(pv[0]); });
      if (!vis.length && L.pvOff) { delete L.pvOff.term; saveL(); }
      if (vis.length && vis.every(function (pv) { return pvFolded(pv[0]); }) && L.pvFold) { delete L.pvFold[vis[0][0]]; saveL(); }
    }
    var maxed = S.panel.classList.contains("max"), mh = maxed ? ICO.restore : ICO.max;
    if (tb[1].dataset.h !== mh) { tb[1].dataset.h = mh; tb[1].innerHTML = mh; tb[1].title = maxed ? "还原面板大小" : "最大化面板大小"; }
    tb[1].hidden = tbHidden("panel", "panel-max") || footOn(); // Agent 那一层：放大、显示哪些视图都是全局那一层的事
    tb[0].hidden = footOn();
    top.querySelector(".st-psep").hidden = footOn();
    try { syncFoot(tw, S); } catch (e) { setTimeout(function () { throw e; }, 0); }
    // 「后台任务」卡片（Claude App）：当前这个会话的后台任务和子 Agent；标题写明是哪个 agent 的
    var P = agentPaneFor(tw), prog = P && P.program, fname = prog ? agentName(prog.agentId) : ""; // 跟着的那个 agent（同辅助侧栏的 Agent 那一层）
    var tabs = pvTabsOn() && !footOn(), tvis = pvOrder().filter(function (v) { return pvAvail(v) && pvOn(v); }), tact = tvis.indexOf(L.pvTab) >= 0 ? L.pvTab : tvis[0];
    S.panel.classList.toggle("st-ptabbed", tabs);
    PVIEWS.forEach(function (pv) {
      var v = pv[0], el = S.panel.querySelector('.st-pv[data-v="' + v + '"]'), folded = !tabs && pvFolded(v);
      if (!el) return;
      el.hidden = !pvAvail(v) || !pvOn(v) || (tabs && v !== tact);
      el.classList.toggle("folded", folded);
      var acts = v === "term" ? '<span class="st-fill"></span><span class="st-split-btn"><button class="st-hbtn" data-st="panel-new" title="新建终端 (⌃⇧`)">' + ICO.plus + '</button><button class="st-hbtn st-caret" data-st="panel-new-menu" title="启动配置文件…"><svg viewBox="0 0 16 16"><path d="M4.5 6.5L8 10l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg></button></span>' : "";
      var name = v === "tasks" && fname ? pv[1] + " · " + fname : pv[1];
      var hh = folded ? '<span class="ts-chev r"></span><span class="st-pvi">' + PV_ICON[v] + "</span>" : '<span class="ts-chev d"></span><span class="st-pvt">' + esc(name) + "</span>" + acts;
      var head = el.querySelector(".st-pvh");
      if (head.dataset.h !== hh) { head.dataset.h = hh; head.innerHTML = hh; }
      if (folded) head.title = name; else head.removeAttribute("title");
      if (v === "system") { var sb = el.querySelector(".st-pvb"); sb.classList.add("tr-host", "am-syshost"); if (!el.hidden && !folded && window.TSU_TRACE) TSU_TRACE.renderSys(sb); return; }
      if (v === "activity") { // 时间线（trace.js）：每个会话这段时间在干嘛；没有 trace.js 时才用老的列表
        var ab = el.querySelector(".st-pvb");
        if (window.TSU_TRACE) { ab.classList.add("tr-host"); if (!el.hidden && !folded) TSU_TRACE.render(ab); return; }
        var ah = activityHtml();
        if (ab.dataset.h !== ah) { ab.dataset.h = ah; ab.innerHTML = ah; tickDurs(ab); }
        return;
      }
      if (v === "assistant") { // 全局助手：面板开着、这个视图显示着、展开着才挂上去（它自己的输入框、工具都在里面）
        if (L.panel && !el.hidden && !folded && window.TSU_GLOBAL) try { TSU_GLOBAL.mount(tw, el.querySelector(".st-pvb")); } catch (e) { setTimeout(function () { throw e; }, 0); }
        return;
      }
      if (v === "term") {
        var lh = S.terms.map(function (t, i) { return '<div class="st-trow' + (i === S.cur ? " on" : "") + '" data-st="term-' + i + '"><span class="st-cut"><b class="st-ticon"' + (t.color ? ' style="color:' + TCOLORS[t.color] + '"' : "") + ">" + esc(t.icon || "›_") + "</b> " + esc(String(t.name || t.title).slice(0, 40)) + '</span><button class="st-hbtn st-tkill" data-st="kill-' + i + '" title="终止终端（结束此 Shell 进程）">' + ICO.trash + "</button></div>"; }).join("") || '<div class="st-dim st-pempty">无终端</div>';
        var tl = el.querySelector(".st-tlist");
        if (tl.dataset.h !== lh) { tl.dataset.h = lh; tl.innerHTML = lh; }
        return;
      }
      // 后台任务（Claude App 的卡片）：这个 agent 的「任务」一家子——任务清单、后台任务、子 Agent（同 VS Code 风格辅助侧栏的 Agent 那一层；这个风格没有辅助侧栏）
      var fh = familyHost() === "card" ? familyHtml(P, subsInFoot() ? ["todo", "bg"] : null) : ""; // 子 Agent 在 agent 自己的底部
      var bh = fh || '<div class="st-dim st-pempty">' + (prog && prog.agentId ? "这个会话现在没有任务" : "没有打开的 agent") + "</div>";
      var body = el.querySelector(".st-pvb");
      if (body.dataset.h !== bh) { body.dataset.h = bh; body.innerHTML = bh; applyFold(body); }
    });
    var pbox = S.panel.querySelector(".st-pviews"), ord = pvOrder();
    if (Array.prototype.map.call(pbox.querySelectorAll(":scope > .st-pv"), function (x) { return x.dataset.v; }).join() !== ord.join()) ord.forEach(function (v) { pbox.appendChild(pbox.querySelector(':scope > .st-pv[data-v="' + v + '"]')); });
    // 展开的视图按记下的比例分宽度；左边缘能拖（左边还有展开的视图才有）
    var shown = Array.prototype.filter.call(pbox.querySelectorAll(":scope > .st-pv"), function (x) { return !x.hidden; }), exp = shown.filter(function (x) { return !x.classList.contains("folded"); });
    var wts = pvWeights(exp.map(function (x) { return x.dataset.v; }));
    shown.forEach(function (x, i) {
      if (!x.querySelector(":scope > .st-pvgrip")) { var g0 = document.createElement("i"); g0.className = "st-pvgrip"; x.appendChild(g0); }
      var k = exp.indexOf(x);
      x.classList.toggle("first", i === 0);
      x.classList.toggle("nogrip", k < 1);
      if (!S.pvBusy) x.style.flex = k < 0 ? "" : wts[k] + " 1 0";
    });
    pvDrag(tw, S);
    pvTabsPaint(tw, S, tabs ? tvis : [], tact);
    S.terms.forEach(function (t, i) { t.host.style.display = i === S.cur ? "" : "none"; });
    if (L.panel) requestAnimationFrame(function () { fitTerms(tw); });
  }
  // 右侧栏里任务清单和 Agent 活动之间的分隔线：按住上下拖，Agent 活动那块跟着变高变矮（记住）
  document.addEventListener("pointerdown", function (e) {
    var spl = e.target.closest && e.target.closest(".st-sactsplit");
    if (!spl || e.button !== 0) return;
    var side = spl.parentNode, sa = side.querySelector(".st-sact");
    if (!sa) return;
    e.preventDefault();
    var y0 = e.clientY, h0 = sa.getBoundingClientRect().height, maxH = Math.max(140, side.getBoundingClientRect().height - 140);
    spl.classList.add("drag"); sa.classList.add("sized");
    var mv = function (ev) { var h = Math.max(120, Math.min(maxH, h0 + (y0 - ev.clientY))); sa.style.height = h + "px"; if (window.TSU_TRACE) TSU_TRACE.render(sa); };
    var up = function () { document.removeEventListener("pointermove", mv, true); document.removeEventListener("pointerup", up, true); spl.classList.remove("drag"); L.actH = Math.round(sa.getBoundingClientRect().height); saveL(); };
    document.addEventListener("pointermove", mv, true); document.addEventListener("pointerup", up, true);
  });
  // 「Agent 活动」挪到右侧栏 / 挪回面板（它右上角那个按钮）：挪过去时面板里只剩它的话面板收起来；挪回来时打开面板、选中它
  function moveActivity(to) {
    var tw = T() && T().front();
    if (!tw) return;
    if (noPanel()) { openPage(tw, "activity", ""); return; }
    L.actAt = to === "side" ? "side" : "panel"; saveL();
    if (L.actAt === "side") {
      if (!L.side) toggleSide(tw, true);
      var left = PVIEWS.filter(function (pv) { return pvAvail(pv[0]) && pvOn(pv[0]); });
      if (L.panel && !left.length) togglePanel(tw, false);
    } else {
      L.pvOff = L.pvOff || {}; delete L.pvOff.activity; L.pvTab = "activity"; saveL();
      if (!L.panel) togglePanel(tw, true);
    }
    render(tw);
  }
  function fitTerms(tw) { var S = tw.st; if (!S) return; S.terms.forEach(function (t, i) { if (i === S.cur) try { t.fit.fit(); } catch (e) { /* 藏着 */ } }); }
  // 面板顶上的视图标签：名字（大写，同 VS Code）、当前那个下面一道线；放不下的收进「»」菜单（当前那个总留着）；当前视图自己的按钮（终端的 + 新建、⌄ 配置）放到右边
  function pvTabsPaint(tw, S, vis, act) {
    var top = S.panel.querySelector(".st-ptop"), box = top && top.querySelector(".st-ptabs"), acts = top && top.querySelector(".st-ptacts"), more = top && top.querySelector(".st-ptmore");
    if (!box) return;
    var name = function (v) { var pv = PVIEWS.filter(function (x) { return x[0] === v; })[0]; return pv ? pv[1] : v; };
    var h = vis.map(function (v) { return '<div class="st-ptab' + (v === act ? " on" : "") + '" role="tab" aria-selected="' + (v === act) + '" draggable="true" data-st="pvtab-' + v + '" data-v="' + v + '"><span>' + esc(name(v)) + "</span></div>"; }).join("");
    if (box.dataset.h !== h) { box.dataset.h = h; box.innerHTML = h; }
    var ah = act === "term" && vis.length ? '<span class="st-split-btn"><button class="st-hbtn" data-st="panel-new" title="新建终端 (⌃⇧`)">' + ICO.plus + '</button><button class="st-hbtn st-caret" data-st="panel-new-menu" title="启动配置文件…"><svg viewBox="0 0 16 16"><path d="M4.5 6.5L8 10l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg></button></span>' : "";
    if (act === "activity" && vis.length && window.TSU_TRACE && TSU_TRACE.headActs) ah = TSU_TRACE.headActs(); // Agent 活动的按钮放在标题栏右边（同 VS Code），不在内容里再占一行
    if (acts.dataset.h !== ah) { acts.dataset.h = ah; acts.innerHTML = ah; }
    // 放不下：从后往前收（当前那个不收），收了的列在「»」里
    var tabsEls = Array.prototype.slice.call(box.children), hid = [];
    tabsEls.forEach(function (t) { t.hidden = false; });
    if (!more.innerHTML) more.innerHTML = '<svg viewBox="0 0 16 16"><path d="M4 4.5l3.5 3.5L4 11.5M8.5 4.5L12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    more.hidden = true;
    if (box.clientWidth && box.scrollWidth > box.clientWidth + 1) {
      more.hidden = false;
      for (var i = tabsEls.length - 1; i >= 0 && box.scrollWidth > box.clientWidth + 1; i--) { if (tabsEls[i].dataset.v === act) continue; tabsEls[i].hidden = true; hid.unshift(tabsEls[i].dataset.v); }
    }
    S.pvHidden = hid;
    if (!box.dndBound) { // 拖标签换顺序（同 VS Code）
      box.dndBound = true;
      var dragV = null;
      box.addEventListener("dragstart", function (e) { var t = e.target.closest(".st-ptab"); if (!t) return; dragV = t.dataset.v; try { e.dataTransfer.setData("text/plain", dragV); e.dataTransfer.effectAllowed = "move"; } catch (x) { /* 拖不了 */ } });
      box.addEventListener("dragover", function (e) { if (dragV) e.preventDefault(); });
      box.addEventListener("drop", function (e) {
        var t = e.target.closest(".st-ptab"); if (!dragV || !t || t.dataset.v === dragV) { dragV = null; return; }
        e.preventDefault();
        var r = t.getBoundingClientRect(), after = e.clientX > r.left + r.width / 2, o = pvOrder().filter(function (v) { return v !== dragV; }), at = o.indexOf(t.dataset.v) + (after ? 1 : 0);
        o.splice(at, 0, dragV); L.pvOrder = o; dragV = null; saveL(); renderPanel(tw);
      });
      box.addEventListener("dragend", function () { dragV = null; });
    }
  }
  // 刷新页面：面板里的终端接回原来的 shell
  function restorePanel(tw) {
    var ids = store(PKEY, []);
    if (!ids.length || !LOC()) return;
    ids.forEach(function (id) { if (LOC().want) LOC().want(id); });
    if (noPanel()) { // 没有面板了：原来面板里的终端（shell 还开着、里面可能还在跑东西）放进标签页，不丢
      ids.forEach(function (id) { tw.ws.newTab({ sh: { cwd: "", pty: true, pid: id } }); });
      keep(PKEY, []);
      return;
    }
    if (L.panel) ids.forEach(function (id) { newTerm(tw, id); });
  }

  // ======== 编辑区的页面：设置（⌘,）、文件（点路径）——同别的标签页，能关、能拖、能分屏 ========
  var PAGES = {};
  var IC = function (body) { return '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">' + body + "</svg>"; };
  var ICO = {
    back: IC('<path d="m9.6 3.3-4.7 4.7 4.7 4.7"/>'),
    forward: IC('<path d="m6.4 3.3 4.7 4.7-4.7 4.7"/>'),
    reload: IC('<path d="M12.8 7.8a4.8 4.8 0 1 1-1.4-3.3l1.1 1.1M12.5 2.3v3.3H9.2"/>'),
    json: IC('<path d="M6 2.5C4.8 2.5 4.3 3 4.3 4.2v1.6c0 .8-.5 1.4-1.3 1.7.8.3 1.3.9 1.3 1.7v1.6c0 1.2.5 1.7 1.7 1.7M10 2.5c1.2 0 1.7.5 1.7 1.7v1.6c0 .8.5 1.4 1.3 1.7-.8.3-1.3.9-1.3 1.7v1.6c0 1.2-.5 1.7-1.7 1.7"/>'),
    preview: IC('<rect x="2.4" y="1.6" width="11.2" height="12.8" rx="1.6"/><path d="M5 5h4"/><rect x="5" y="7.3" width="6" height="4" rx=".6" fill="currentColor" stroke="none"/>'),
    // Source: Microsoft VS Code, extensions/npm/images/code.svg.
    viewSource: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M4.32798 5.00905L1.2384 8.09746L4.32798 11.1859L3.5016 12.0123L0 8.51065V7.68427L3.5016 4.18267L4.32798 5.00905ZM12.4984 4.18267L11.672 5.00905L14.7616 8.09746L11.672 11.1859L12.4984 12.0123L16 8.51065V7.68427L12.4984 4.18267ZM4.56142 13.672L5.6049 14.1949L11.4409 2.52291L10.3974 2L4.56142 13.672V13.672Z"/></svg>',
    edit: IC('<path d="M10.8 2.7l2.5 2.5-7.6 7.6H3.2v-2.5z"/><path d="M9.3 4.2l2.5 2.5"/>'),
    save: IC('<path d="M3 3h8.2L13 4.8V13H3z"/><path d="M5.5 3v3h4.5V3M5.5 13V9.5h5V13"/>'),
    done: IC('<path d="M3.2 8.4l3 3 6.6-6.6"/>'),
    reveal: IC('<path d="M2 4.5h4l1.4 1.5H14v6.5H2z"/>'),
    open: IC('<path d="M7.2 3.8H4.2A1.4 1.4 0 0 0 2.8 5.2v6.6a1.4 1.4 0 0 0 1.4 1.4h6.6a1.4 1.4 0 0 0 1.4-1.4V8.8M9.6 2.8h3.6v3.6M13.2 2.8L7.6 8.4"/>'), // 用默认 App 打开
    dock: IC('<rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/><path d="M9.5 6.5L6 10M6 7v3h3"/>'),
    max: IC('<path d="M3 6V3h3M10 3h3v3M13 10v3h-3M6 13H3v-3"/>'),
    restore: IC('<path d="M6 3v3H3M10 3v3h3M10 13v-3h3M6 13v-3H3"/>'),
    close: IC('<path d="M4 4l8 8M12 4l-8 8"/>'),
    collapse: IC('<rect x="3" y="3" width="10" height="10" rx="1.5"/><path d="M5.8 8h4.4"/>'),
    plus: IC('<path d="M8 3v10M3 8h10"/>'),
    trash: IC('<path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5M7 7v4M9 7v4"/>'),
    stop: IC('<rect x="4.5" y="4.5" width="7" height="7" rx="1"/>'),
    // 面板的视图收起成竖条时的图标：终端（框里 >_）、后台任务（清单）
    pvterm: IC('<rect x="1.8" y="2.5" width="12.4" height="11" rx="1.6"/><path d="M4.6 6.2l2 1.8-2 1.8M8.2 10.4h3.2"/>'),
    pvtasks: IC('<path d="M6.5 4.5h7M6.5 8h7M6.5 11.5h7"/><circle cx="3.4" cy="4.5" r=".5"/><circle cx="3.4" cy="8" r=".5"/><circle cx="3.4" cy="11.5" r=".5"/>'),
    logo: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M10 4.5C10.5 9.2 12.8 11.5 17.5 12C12.8 12.5 10.5 14.8 10 19.5C9.5 14.8 7.2 12.5 2.5 12C7.2 11.5 9.5 9.2 10 4.5Z"/><path d="M18.5 2.8C18.7 4.6 19.4 5.3 21.2 5.5C19.4 5.7 18.7 6.4 18.5 8.2C18.3 6.4 17.6 5.7 15.8 5.5C17.6 5.3 18.3 4.6 18.5 2.8Z"/></svg>',
    more: '<svg viewBox="0 0 16 16" fill="currentColor"><circle cx="3.5" cy="8" r="1.15"/><circle cx="8" cy="8" r="1.15"/><circle cx="12.5" cy="8" r="1.15"/></svg>',
  };
  function page(P, kind, arg) {
    var def = PAGES[kind];
    if (!def) return null;
    var V = { page: kind, arg: arg }, host = document.createElement("div"), shown = false;
    host.className = "st-pg terminal-style-ui st-pg-" + kind;
    P.el.appendChild(host);
    // V.arg 可以变（页面里往下走：资源管理器进到某个 agent 的包里），地址、标题、恢复布局都跟着
    V.title = function () { return def.title(V.arg, V); };
    V.busy = function () { return false; };
    V.full = function () { return true; };
    V.noJump = function () { return true; };
    V.inputChanged = function () {};
    V.key = function () {};
    V.spec = function () { return { sh: P.shell.spec().sh, page: kind, arg: V.arg }; };
    V.address = function () { return def.address ? def.address(V.arg) : ""; };
    V.render = function () { host.style.display = ""; shown = true; def.render(host, P, V.arg, V); };
    V.detach = function () { host.style.display = "none"; shown = false; if (def.detach) def.detach(host, P, V.arg, V); };
    V.focus = function () { if (def.focus) def.focus(host, P, V.arg, V); else host.focus(); };
    V.redraw = function () { if (shown && !P.closed && P.program === V) { if (P.off) { P.dirty = true; P.prepareRestored?.(); return; } def.render(host, P, V.arg, V); } }; // 藏在同一组后面：露出来时再画
    V.shown = function () { return shown && !P.closed && P.program === V && !P.off && !P.preparing; }; // 藏在同一组后面的不算（内嵌网页的原生视图也跟着藏）
    V.go = function (a) { V.arg = a; V.redraw(); if (P.win) { P.win.persist(); P.win.syncTitles(); } }; // 页面里换地方
    V.tabActions = function () { return def.tabActions ? def.tabActions(host, P, V.arg, V) : []; };
    V.host = host;
    host.tabIndex = -1;
    return V;
  }
  // 打开一页：已经开着同一页就切过去（background 时保持当前焦点不动），不然新标签页
  function openPage(tw, kind, arg, opts) {
    tw = tw || (T() && T().front());
    if (!tw) return;
    var bg = !!(opts && opts.background);
    var hit = null;
    tw.ws.tabs.forEach(function (t, i) { tw.ws.leaves(t.root).forEach(function (l) { var pr = l.pane.program; if (!hit && pr && pr.page === kind && (pr.arg || null) === (arg || null)) hit = { i: i, p: l.pane }; }); });
    if (hit) {
      if (!bg) { tw.ws.select(hit.i); tw.ws.activate(hit.p); hit.p.focus(); }
      return hit.p;
    }
    var P = tw.ws.active, p = tw.ws.newTab({ sh: { cwd: P && P.shell && P.shell.cwd ? P.shell.cwd() : "" }, page: kind, arg: arg }, bg ? { background: true } : undefined);
    return p;
  }

  // ======== 快捷键（同 VS Code 的 Keyboard Shortcuts）：一张能搜的表——命令、快捷键（一个键一格）、适用于、来源 ========
  // 命令面板里的命令（带快捷键的）+ 下面这些不是命令、但有快捷键的操作
  var KEYS_EXTRA = [
    { title: "聚焦地址栏", keys: "⌘L", when: "全局" }, { title: "标签页概览", keys: "⇧⌘\\", when: "全局" }, { title: "历史记录", keys: "⌘Y", when: "全局" },
    { title: "切换到第 1–8 个标签页", keys: "⌘1…⌘8", when: "编辑器组" }, { title: "切换到最后一个标签页", keys: "⌘9", when: "编辑器组" },
    { title: "放大", keys: "⌘+", when: "全局" }, { title: "缩小", keys: "⌘-", when: "全局" }, { title: "实际大小", keys: "⌘0", when: "全局" },
    { title: "切换主侧栏", keys: "⌃⌘S", when: "全局" },
    { title: "插入换行", keys: "⇧Enter", when: "输入框" }, { title: "打开路径对应的文件", keys: "⌘+单击", when: "终端、对话" }, { title: "在浏览器中打开链接", keys: "⌘+单击", when: "终端、对话" },
  ];
  // 一串快捷键拆成一个个键帽：「⇧⌘P」→ ⇧ ⌘ P；「⌘K ⌘T」是先后两下
  function keycaps(k) {
    return String(k || "").split(" ").map(function (chord) {
      var caps = [], rest = chord;
      while (rest && /^[⌃⌥⇧⌘]/.test(rest)) { caps.push(rest[0]); rest = rest.slice(1); }
      if (rest) caps.push(rest);
      return '<span class="st-kchord">' + caps.map(function (c) { return '<kbd class="st-kc">' + esc(c) + "</kbd>"; }).join("") + "</span>";
    }).join('<span class="st-kthen"></span>').replace(/^/, '<span class="st-kcaps">') + "</span>";
  }
  var keysQ = "";
  function keyRows() {
    var rows = CMDS.filter(function (c) { return c.keys; }).map(function (c) { return { title: c.title, keys: c.keys, when: c.when0 || "全局", src: "系统", run: c.run }; }).concat(KEYS_EXTRA.map(function (x) { return Object.assign({ src: "系统" }, x); }));
    var seen = {}; rows = rows.filter(function (r) { var k = r.title + "|" + r.keys; if (seen[k]) return false; seen[k] = 1; return true; }); // 命令表和额外那几条里都有的（标签页概览）：只列一次
    return rows.sort(function (a, b) { return a.title.localeCompare(b.title, "zh-CN"); });
  }
  // 以前单独的「快捷键」标签页：留着给恢复出来的旧标签页用；新打开的都去 设置 › 快捷键（showPage 那里转过去）
  PAGES.keys = {
    title: function () { return "快捷键"; },
    address: function () { return "paimon.code/keys"; },
    render: function (host, P, arg, V) {
      var rows = keyRows();
      if (!host.querySelector(".st-kq")) {
        host.innerHTML = '<div class="st-keys"><div class="st-search"><input class="st-kq" placeholder="搜索快捷键" spellcheck="false" autocomplete="off"></div><div class="st-ktable"></div></div>';
        var inp = host.querySelector(".st-kq");
        inp.value = keysQ;
        inp.addEventListener("input", function () { keysQ = inp.value; V.redraw(); });
        inp.addEventListener("keydown", function (e) { if (e.key === "Escape" && inp.value) { inp.value = keysQ = ""; V.redraw(); } e.stopPropagation(); });
        host.querySelector(".st-ktable").addEventListener("dblclick", function (e) { var r = e.target.closest("[data-k]"); if (!r) return; var row = host.stRows[+r.dataset.k]; if (row && row.run) row.run(T() && T().front()); }); // 双击：执行这个命令
      }
      var q = keysQ.trim().toLowerCase().replace(/\s+/g, "");
      var shown = rows.filter(function (r) { return !q || (r.title + r.keys + r.when).toLowerCase().replace(/\s+/g, "").indexOf(q) >= 0; });
      host.stRows = shown;
      host.querySelector(".st-ktable").innerHTML = '<div class="st-krow st-khead"><span>命令</span><span>快捷键</span><span>适用于</span><span>来源</span></div>' +
        shown.map(function (r, i) { return '<div class="st-krow" data-k="' + i + '"><span class="st-cut">' + esc(r.title) + '</span><span>' + keycaps(r.keys) + '</span><span class="st-dim st-cut">' + esc(r.when) + '</span><span class="st-dim">' + esc(r.src) + "</span></div>"; }).join("") +
        (shown.length ? "" : '<div class="st-dim st-kempty">未找到结果</div>');
    },
    focus: function (host) { var i = host.querySelector(".st-kq"); if (i) i.focus(); },
  };

  // ---- 设置：只有「通用」和现在这个应用风格自己的（别的应用风格的设置在这里没有意义，不列出来）。
  //      左边只列顶级分区（通用、账号、这个风格的、Agent 的……），点一个右边就只看那一个分区（分区和分区不连着滚；分区里的小节连着滚）；搜索时列出所有分区里找到的。三个样子：
  //      VS Code（Pure Terminal 同）：上面搜索框；左边分区、中间这一区、右边「本页」（这一区的小节和各项）——三栏各自滚动；
  //      Claude App：一张表单，左边搜索、分组的分区（图标 + 名字），右边一行一项（名字在左、控件在右）；macOS：同系统设置（顶上一张标题卡片、分组的圆角卡片）。
  //      三级字号分得开：分区名（大）> 小节标题（像标题：VS Code 大一号带分隔线、Claude App 粗体、macOS 卡片上面的组名）> 一项的名字（正文），说明是淡的。
  //      每一项：名字、说明（VS Code 全显示，别的只显示必要的——「设置说明」可改）、控件——开关、下拉框（几选一）、输入框、滑块（有先后的）、
  //      两三个短选项的（Claude App 分段控件 / macOS 单选按钮）；和默认不一样的：名字后面一个小圆点（VS Code）。
  //      重画只换变了的：框架（搜索框、左边目录）留着，右边只换变了的那几行——换分区不闪、开关的动画走得完。窄的时候左边的分区变成上面一排。
  //      焦点：点控件、开下拉框都不会跑到搜索框（只有 ⌘F、或者焦点不在输入框里时直接打字才到搜索框）----
  var SECTIONS = {};
  var EMBEDS = {}; // 设置里交给别的文件画的那几块（STUDIO.embed(名字, fn(元素, 参数, 窗口))）
  // 设置左边的分组和顺序（别的文件登记的分区也在这里排；同 Claude 的 Settings / Desktop app / Customize）：
  //   设置——通用、账号、用量；App——外观、布局（Claude App 是侧边栏与卡片）、对话、终端；Agent——连接器（Paimon Code、Claude Code、Codex 各是它的第二级）；
  //   开发者——开了开发者功能才有。under：不在左边单列，挂在别的分区的第二级那一页里
  var SEC_META = {
    general: { group: "settings", order: 1 }, account: { group: "settings", order: 2 }, usage: { group: "settings", order: 3 },
    appearance: { group: "app", order: 10 }, layout: { group: "app", order: 11 }, sidebar: { group: "app", order: 11 }, desktop: { group: "app", order: 11 }, tabs: { group: "app", order: 11 },
    view: { group: "app", order: 12 }, terminal: { group: "app", order: 13 },
    // Paimon 不是连接器（不接外面的 CLI），是 Studio 内置的助手：左边单独一项，在「连接器」下面（用户定的）
    connectors: { group: "agents", order: 20 }, paimon: { group: "agents", order: 21, title: "Paimon", desc: "内置助手：监看其他 Agent 的运行" }, claude: { under: "connectors/claude-code" },
    keys: { group: "app", order: 14 }, advanced: { group: "adv", order: 80 }, about: { group: "adv", order: 85 }, developer: { group: "dev", order: 90 },
  };
  var GROUPS = { settings: "Studio", app: "应用", agents: "Agent", adv: "", dev: "开发者" }; // adv：不写组名，只空一点——「高级」单独在最下面 // 第一组不再叫「设置」：窗口标题、搜索框已经写了两遍「设置」
  function addSettings(id, sec) { if (id === "view") sec = viewPaged(sec); if (id === "paimon") sec = paimonPage(sec); SECTIONS[id] = Object.assign(sec, SEC_META[id] || {}); }
  // Paimon 那一页最上面：开 / 关（内置助手，默认关着；开关在它自己这一页，不在连接器列表里）；开着才列它自己的设置（模型、工具……）
  function paimonPage(sec) {
    var f0 = sec.fields, ch0 = sec.change, C = function () { return window.TSU_CONNECTORS; };
    sec.fields = function (tw) {
      var on = !!(C() && C().on("paimon")), head = [{ key: "pmOn", label: "启用 Paimon", desc: "Studio 内置助手：不直接编写代码，负责监看正在运行的 Agent，并在需要时提醒和协助", must: true, kind: "toggle", value: on, def: false }];
      return on ? head.concat(f0 ? f0(tw) : []) : head;
    };
    sec.change = function (k, v, tw) { if (k === "pmOn") { if (C()) C().set("paimon", !!v); redrawSettings(); return; } return ch0 ? ch0(k, v, tw) : undefined; };
    return sec;
  }
  // 设置 › 对话（live.js 登记的，三十来项）：分两级，好找——第一级：视图预设（一排卡片）、内容（消息、思考……）、显示（时间戳、任务清单、翻译……）；
  //   「工具（调用与结果）」「Agent 消息」「系统」各是一页第二级（第一级最后一行一个，右边写现在的样子）。项和改法还是 live.js 的，这里只按小节标题分页。
  //   工具每一类的说明（Read、Glob、Grep……）一直显示：光看「读取与搜索」不知道管哪些工具
  var VIEW_PAGES = { "工具（调用与结果）": "tools", "Agent 消息": "agent", "系统": "system" };
  function viewPaged(sec) {
    var fields0 = sec.fields;
    sec.pages = { tools: { title: "工具（调用与结果）", nav: "工具（调用与结果）" }, agent: { title: "Agent 消息" }, system: { title: "系统" } };
    sec.fields = function (tw) {
      var pg = "";
      var list = (fields0 ? fields0(tw) : []).map(function (f) {
        if ("head" in f) { pg = VIEW_PAGES[f.head] || ""; return pg ? { head: "", page: pg } : f; } // 这一页的标题就是它的名字：页里不再写一遍
        if (!pg) return f;
        var o = Object.assign({}, f, { page: pg });
        if (/^tool[A-Z]/.test(f.key) && f.kind === "seg") o.must = true;
        return o;
      });
      // 「译文出现方式」跟在「回复翻译」后面（它只管回复翻译）
      var keyAt = function (key) { for (var i = 0; i < list.length; i++) if (list[i].key === key) return i; return -1; }, a = keyAt("translateShow"), b = keyAt("translateReplies");
      if (a >= 0 && b > a) list.splice(b, 0, list.splice(a, 1)[0]);
      return list;
    };
    // 去第二级那一行右边：工具——几类显示、几类隐藏；Agent 消息——「全部」那一档；系统——几项显示
    sec.summary = function (p) {
      var fs = p.fields.filter(function (f) { return !("head" in f); }), lab = function (f) { var o = (f.options || []).filter(function (x) { return x[0] === f.value; })[0]; return o ? o[1] : ""; };
      var shown = function (f) { return f.kind === "toggle" ? !!f.value : f.value !== "hidden"; };
      if (p.id === "tools") { var ts = fs.filter(function (f) { return /^tool[A-Z]/.test(f.key) && f.kind === "seg"; }), on = ts.filter(shown).length; return !ts.length ? "" : on === ts.length ? "都显示" : !on ? "都隐藏" : on + " 类显示，" + (ts.length - on) + " 类隐藏"; }
      if (p.id === "agent") { var am = fs.filter(function (f) { return f.key === "agentMsgs"; })[0]; return am ? lab(am) : ""; }
      var sw = fs.filter(function (f) { return f.kind === "toggle" || f.kind === "seg"; }), n = sw.filter(shown).length;
      return !sw.length ? "" : n === sw.length ? "都显示" : !n ? "都隐藏" : n + " 项显示，" + (sw.length - n) + " 项隐藏";
    };
    return sec;
  }
  // page：这一区的第二级（"" 是第一级）。没有 ‹ › 的历史：只有上下两级——第二级的标题「分区 › 这一页」里点分区（或 Esc）回第一级
  var setState = { sec: "", page: "", q: "", sel: "", jump: "", scroll: {} };
  // 顶上的 ‹ ›（同系统设置、浏览器）：去过的页（分区 + 第二级）一条条记着，‹ 回上一页、› 再往前；在中间又去了别处，前面的就不要了
  var setHist = { list: [], i: -1 };
  function histPush() { var k = setState.sec + "/" + (setState.page || ""); if (setHist.list[setHist.i] === k) return; setHist.list = setHist.list.slice(0, setHist.i + 1); setHist.list.push(k); if (setHist.list.length > 60) setHist.list.shift(); setHist.i = setHist.list.length - 1; }
  var secIds = function (tw) { return Object.keys(SECTIONS).filter(function (k) { return !SECTIONS[k].under && (!SECTIONS[k].show || SECTIONS[k].show(tw)); }).sort(function (a, b) { return (SECTIONS[a].order || 50) - (SECTIONS[b].order || 50); }); };
  var trL = function (s) { return s && window.TSU_I18N && TSU_I18N.lang() !== "zh" ? TSU_I18N.t(s) : ""; }; // 显示成英文时，搜英文也找得到
  var ddLabel = function (f) { var o = (f.options || []).filter(function (x) { return x[0] === f.value; })[0]; return o ? o[1] : f.value === "custom" ? "自定义" : String(f.value == null ? "" : f.value); };
  // 设置页现在是哪个样子：vscode（Pure Terminal 也用它）/ claude / macos
  var ssStyle = function () { return root.classList.contains("st-macos") ? "macos" : root.classList.contains("st-os-claude") ? "claude" : "vscode"; };
  var NA = "在此应用风格下不可用"; // 选不了的选项（应用风格定死了的）：灰着，写这句
  // 说明显示不显示：默认只显示必要的（must，或别的文件定的项在 DESC_MUST 里）；「设置说明」选「详细」全显示
  var DESC_MUST = { "paimon:recap": 1, "paimon:sandbox": 1, "terminal:copyOnSelect": 1 };
  function descOn(f, key) {
    if (!f.desc) return false;
    return getv("settingsDesc") === "all" || !!(f.must || DESC_MUST[key]);
  }
  // 选项的字体（界面字体、代码字体：每一项用它自己的字画）
  var optFont = function (f, o) { var ff = f.fontOf ? f.fontOf(o[0]) : ""; return ff ? ' style="font-family:' + esc(ff).replace(/"/g, "&quot;") + '"' : ""; };
  function setRow(S, k, f, i, q) {
    var key = k + ":" + f.key, di = ' data-i="' + i + '"', ctl, sty = ssStyle(), dOn = descOn(f, key), desc = dOn ? '<div class="ss-desc">' + esc(f.desc) + "</div>" : "";
    // 一整块交给别的文件画（连接器那一页里它装的钩子、MCP、插件……：EMBEDS[名字](元素, 参数, 窗口)，ssBody 之后挂上）
    if (f.kind === "embed") return '<div class="ss-row ss-embedrow" data-k="' + esc(key) + '"><div class="ss-embed" data-embed="' + esc(f.embed) + '" data-arg="' + esc(f.arg || "") + '"></div></div>';
    var na = f.na || {}, os0 = f.options || [], isCards = os0.length > 1 && (f.cards || f.key === "$preset");
    // 几个短选项画成分段控件：一眼看全、点一下就换（下拉框要点开才知道有什么）。VS Code 四个以内、每个不长（中文按两格算）；Claude App 三个以内
    var wid = function (s) { return String(s).replace(/[\u2e80-\u9fff\uff00-\uffef]/g, "  ").length; };
    var segOK = os0.length > 1 && (sty === "vscode" ? os0.length <= 4 && os0.every(function (o) { return wid(o[1]) <= 12; }) && os0.reduce(function (n, o) { return n + wid(o[1]); }, 0) <= 34 : os0.length <= 3 && os0.every(function (o) { return String(o[1]).length <= 14; }));
    // 开关（同 macOS 系统设置：钮滑过去、底填上强调色）；灰着的写原因（disabled 给一句话时，比如「在此应用风格下不可用」）
    if (f.kind === "toggle") { ctl = '<label class="ss-checkrow"><input type="checkbox" role="switch" class="ss-check"' + di + (f.value ? " checked" : "") + (f.disabled ? " disabled" + (typeof f.disabled === "string" ? ' title="' + esc(f.disabled) + '"' : "") : "") + ">" + (dOn ? '<span class="ss-desc">' + esc(f.desc) + "</span>" : "") + "</label>"; desc = ""; }
    else if (f.kind === "number") ctl = '<input class="ss-input ss-num" type="number"' + di + ' value="' + esc(f.value) + '"' + (f.min != null ? ' min="' + f.min + '"' : "") + (f.max != null ? ' max="' + f.max + '"' : "") + ">";
    else if (f.kind === "text") ctl = '<input class="ss-input" type="text"' + di + ' value="' + esc(f.value || "") + '" spellcheck="false" autocomplete="off" placeholder="' + esc(f.placeholder || "") + '"' + (f.fontOf && f.value ? optFont(f, [f.value]) : "") + ">" + (f.suggest ? '<button class="ss-sugbtn" data-i="' + i + '" title="选择">' + ICO.more + "</button>" : "");
    else if (f.kind === "info") ctl = '<span class="ss-info' + (f.cls ? " " + f.cls : "") + '">' + esc(f.value) + "</span>"; // 只看的（账户名、余额）
    else if (f.kind === "keys") ctl = keycaps(f.keys); // 快捷键：一个个键帽
    else if (f.kind === "button") ctl = '<button type="button" class="ss-btn' + (f.primary ? " primary" : "") + (f.danger ? " danger" : "") + '" data-sact="' + esc(f.act) + '">' + esc(f.text || f.label) + "</button>";
    else if (f.kind === "avatar") ctl = '<button type="button" class="ss-avbtn" title="更换头像">' + avatarHtml(40) + '<i class="ss-avshuf">' + SHUFFLE + "</i></button>"; // 自己的头像：指着出现「换一个」，点一下换下一种
    else if (f.kind === "meter") { // 一长条：限额用了多少（快满了变橙、变红）；cls left 是「还剩多少」（剩得少了变色）
      var pv = +f.pct || 0, lvl = f.cls === "left" ? (pv < 5 ? " hot" : pv < 20 ? " warm" : "") : (pv >= 95 ? " hot" : pv >= 80 ? " warm" : "");
      ctl = '<div class="ss-meter' + lvl + '" role="meter" aria-valuenow="' + Math.round(pv) + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + pv.toFixed(1) + '%"></i></div><span class="ss-mt">' + esc(f.text) + "</span>";
    } else if (f.kind === "line") ctl = ""; // 只有一行字（结论、没有数据）
    else if (f.kind === "stat") ctl = f.pct != null ? '<div class="ss-ubar' + (f.warn ? " warn" : "") + '" role="meter" aria-valuenow="' + Math.round(f.pct) + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + Math.max(0, Math.min(100, +f.pct || 0)).toFixed(1) + '%"></i></div><span class="ss-upct">' + esc(f.pctText || "") + "</span>" : ""; // 一个大的数（余额）、下面淡的一行；右边一条细的长条和「已用 x%」
    else if (f.kind === "pairs") ctl = '<div class="ss-prs">' + (f.pairs || []).map(function (x) { return '<span class="ss-pr"><span>' + esc(x[0]) + "</span><b>" + esc(x[1]) + "</b></span>"; }).join("") + "</div>"; // 几对「名字 值」排成一行
    else if (f.kind === "nav") ctl = (f.value ? '<span class="ss-navv">' + esc(f.value) + "</span>" : "") + (f.sw ? '<input type="checkbox" role="switch" class="ss-check ss-navsw"' + di + ' data-tk="' + esc(f.sw.key) + '"' + (f.sw.value ? " checked" : "") + (f.sw.disabled ? " disabled" : "") + ">" : "") + '<i class="ss-navc"></i>'; // 去第二级的一行：现在的样子（淡的）、开关（有的话）、›
    else if (f.kind === "swatch") ctl = '<div class="ss-swatches" role="radiogroup">' + os0.map(function (o, j) { return '<button type="button" class="ss-sw' + (o[0] === f.value ? " on" : "") + '" data-i="' + i + '" data-j="' + j + '" role="radio" aria-checked="' + (o[0] === f.value) + '" title="' + esc(o[1]) + '"><i style="background:' + esc(o[2] || "#333") + '"></i><span>' + esc(o[1]) + "</span></button>"; }).join("") + "</div>"; // 墙纸：一排缩略图
    else if (f.kind === "slider") {
      var at = Math.max(0, os0.findIndex(function (o) { return o[0] === f.value; })), pc = os0.length > 1 ? at / (os0.length - 1) * 100 : 0;
      ctl = '<div class="ss-slider"><input type="range" class="ss-range"' + di + ' min="0" max="' + Math.max(0, os0.length - 1) + '" step="1" value="' + at + '" style="--p:' + pc + '%"><div class="ss-stops">' +
        os0.map(function (o, j) { return '<span' + (j === at ? ' class="on"' : "") + ' data-j="' + j + '">' + esc(o[1]) + "</span>"; }).join("") + "</div></div>";
    } else if (isCards) {
      // 视图预设：一排卡片（名字 + 一句话说是什么样子），点一张就整套换上；「自定义」只在现在和哪一套都不一样时出现（点它不变）
      ctl = '<div class="ss-pcards" role="radiogroup">' + os0.map(function (o, j) { var on = o[0] === f.value; return '<button type="button" class="ss-opt ss-pcard' + (on ? " on" : "") + (o[0] === "custom" ? " ss-pcust" : "") + '" data-i="' + i + '" data-j="' + j + '" role="radio" aria-checked="' + on + '"><b>' + esc(o[1]) + "</b>" + (o[2] ? "<span>" + esc(o[2]) + "</span>" : "") + "</button>"; }).join("") + "</div>";
    } else if (segOK) {
      // 几个短选项：VS Code 一排分段按钮（选中的强调色底）；Claude App 画成分段控件（滑动的那块由 seg.js 画）、macOS 画成单选按钮
      // 有图标的（主题：显示器 / 太阳 / 月亮）：按钮上只画图标，名字放在提示里
      ctl = '<div class="ss-opts' + (sty === "claude" ? " st-seg" : "") + (f.icons ? " ss-icons" : "") + '" role="radiogroup" data-seg-key="set:' + esc(key) + '">' + os0.map(function (o, j) { var off = na[o[0]], ic = f.icons && f.icons[o[0]]; return '<button type="button" class="ss-opt' + (o[0] === f.value ? " on" : "") + (off ? " na" : "") + '" data-i="' + i + '" data-j="' + j + '" role="radio" aria-checked="' + (o[0] === f.value) + '"' + (off ? ' disabled title="' + esc(off) + '"' : ic ? ' title="' + esc(o[1]) + '" aria-label="' + esc(o[1]) + '"' : "") + optFont(f, o) + ">" + (ic || esc(o[1])) + "</button>"; }).join("") + "</div>";
    } else ctl = '<button class="ss-dd"' + di + ' type="button"><span class="ss-ddv"' + optFont(f, [f.value]) + ">" + esc(ddLabel(f)) + '</span><i class="ss-ddc"></i></button>'; // 几选一：下拉框
    if (f.valueDetail) ctl = '<div class="ss-value-stack">' + ctl + '<span class="ss-value-detail">' + esc(f.valueDetail) + '</span></div>';
    // 改没改过（和默认不一样）不在界面上标出来
    return '<div class="ss-row' + (setState.sel === key ? " on" : "") + (f.kind === "button" || f.kind === "info" || f.kind === "avatar" || f.kind === "nav" || f.kind === "stat" || f.kind === "keys" ? " ss-plain" : "") + (f.half ? " ss-half" : "") + " ss-k-" + (isCards ? "cards" : f.kind || "seg") + (f.rowCls ? " " + f.rowCls : "") + (f.kind === "stat" && f.cls ? " " + f.cls : "") + '" data-row="' + i + '" data-k="' + esc(key) + '"' + (f.to ? ' data-to="' + esc(f.to) + '"' : "") + ' tabindex="-1"><div class="ss-title">' +
      (newSet(key) ? '<i class="ss-newdot" title="这一版新加的设置"></i>' : "") + '<span class="ss-name">' + esc(f.label) + "</span></div>" + desc + '<div class="ss-ctl">' + ctl + "</div>" + (f.after ? f.after() : "") + "</div>";
  }
  // 新加的设置：名字前面一个蓝点（同 App 里「有新东西」的那种），看过（打开过那一页几秒、改过它）就不再标。
  //   只给测试账号（管理员）和开了「开发者功能」的——正式用户不打扰。新加一项设置就在 NEW_SETS 里写上它的键
  var NEW_SETS = { layButtons: "0.2.397" };
  var seenSets = store("st-seen-sets", {});
  var newSet = function (k) {
    if (!NEW_SETS[k] || seenSets[k]) return false;
    var me = window.TSU_AGENTS && TSU_AGENTS.me ? TSU_AGENTS.me() : null;
    return !!((me && me.admin) || getv("devFeatures"));
  };
  var seenSoon = function (keys) { setTimeout(function () { var ch = false; keys.forEach(function (k) { if (NEW_SETS[k] && !seenSets[k]) { seenSets[k] = 1; ch = true; } }); if (ch) keep("st-seen-sets", seenSets); }, 4000); };
  // 左边目录里分区的图标（Claude App 画；macOS 用自己的彩色方块；VS Code 不画）
  var SV16 = function (b) { return '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">' + b + "</svg>"; };
  // 设置左边一列的图标：同一套干净的线条图标（24 格、圆头圆角，同 Lucide 的画法；以前手画的齿轮歪、粗细不一）
  var SV24 = function (b) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + b + "</svg>"; };
  var SEC_ICO = {
    general: SV24('<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>'),
    account: SV24('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3"/><path d="M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662"/>'),
    usage: SV24('<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>'), // 仪表
    appearance: SV24('<circle cx="12" cy="12" r="10"/><path d="M12 18a6 6 0 0 0 0-12v12z"/>'), // 对比（外观）
    keys: SV24('<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>'), // 键盘
    advanced: SV24('<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>'), // 滑块（高级）
    developer: SV24('<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1"/><path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1"/>'), // { }
    layout: SV24('<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="M9 15h12"/>'),
    desktop: SV24('<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>'),
    sidebar: SV24('<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>'),
    tabs: SV24('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M10 4v4M2 8h20M6 4v4"/>'),
    terminal: SV24('<path d="m7 11 2-2-2-2"/><path d="M11 13h4"/><rect width="18" height="18" x="3" y="3" rx="2"/>'),
    get paimon() { return (window.TSU_LOGOS && TSU_LOGOS.paimon) || '<img class="pm-av" src="img/paimon.png" alt="" draggable="false">'; }, // Paimon：派蒙的头像（不是四角星）；读进内存的那一份（ext.js）
    view: SV24('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'), // 对话：一个气泡
    claude: window.TSU_LOGOS && TSU_LOGOS.claudePath ? '<svg viewBox="-13 -13 126 127"><path fill="currentColor" d="' + TSU_LOGOS.claudePath + '"/></svg>' : SV24('<circle cx="12" cy="12" r="9"/>'), // Claude Code：Claude 自己的标志（不是画的星号）
    extensions: SV24('<rect width="7" height="7" x="14" y="3" rx="1"/><path d="M10 21V8a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5a1 1 0 0 0-1-1H3"/>'),
    about: SV24('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>'), // 关于：圆里一个 i
    connectors: SV24('<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>'), // 插头：会话在哪里跑（Claude Code、Codex、派蒙）
  };

  // Claude App 的主题（同 Claude App：显示器 = 跟随系统、太阳 = 浅色、月亮 = 深色）
  var THEME_ICO = {
    system: SV16('<rect x="1.8" y="2.6" width="12.4" height="8.6" rx="1.4"/><path d="M5.6 13.6h4.8M8 11.2v2.4"/>'),
    light: SV16('<circle cx="8" cy="8" r="2.8"/><path d="M8 1.6v1.6M8 12.8v1.6M1.6 8h1.6M12.8 8h1.6M3.5 3.5l1.1 1.1M11.4 11.4l1.1 1.1M3.5 12.5l1.1-1.1M11.4 4.6l1.1-1.1"/>'),
    dark: SV16('<path d="M13.3 9.6A5.6 5.6 0 0 1 6.4 2.7a5.6 5.6 0 1 0 6.9 6.9z"/>'),
  };
  // 右边一块一块的（一行一项、标题、说明……）：重画时只换变了的那几块
  var SS_BLOCK = ".ss-row, .ss-note, .ss-hero, .ss-h2, .ss-h3, .ss-none, .ss-pagehead, .ss-pageh";
  var ssSig = function (e) { return e.className.split(" ")[0] + "|" + (e.dataset.k || "") + "|" + (e.classList.contains("ss-row") ? "" : e.textContent); };
  function ssBody(host, B, html) {
    var tmp = document.createElement("div");
    tmp.innerHTML = html;
    var nb = Array.prototype.slice.call(tmp.querySelectorAll(SS_BLOCK)), sig = nb.map(ssSig).join("\n"), nh = nb.map(function (e) { return e.outerHTML; });
    var ob = Array.prototype.slice.call(B.querySelectorAll(SS_BLOCK));
    if (host.bodySig === sig && ob.length === nb.length && host.blockH) {
      for (var i = 0; i < nb.length; i++) if (nh[i] !== host.blockH[i]) ob[i].replaceWith(nb[i]);
    } else {
      B.replaceChildren.apply(B, Array.prototype.slice.call(tmp.childNodes)); // 一下子换好（中间不排版，不闪）
    }
    host.bodySig = sig; host.blockH = nh;
  }
  function preloadSettings(host, tw, ids) {
    var pending = ids.filter(id => !host.settingsFields.has(id));
    function next() {
      if (!host.isConnected || !pending.length) return;
      var id = pending.shift();
      try {
        if (!host.settingsFields.has(id)) {
          var fields = secFields(id, tw);
          host.settingsFields.set(id, fields);
          fields.forEach(f => { if (f.kind === "embed") EMBEDS[f.embed]?.preload?.(); });
        }
      } finally { if (pending.length) schedule(); }
    }
    function schedule() {
      if (window.requestIdleCallback) window.requestIdleCallback(next, {timeout: 100});
      else setTimeout(next, 16);
    }
    schedule();
  }
  PAGES.settings = {
    title: function () { return "设置"; },
    address: function () { return "settings"; },
    render: function (host, P, arg, cause) {
      // Claude App：设置从来不是标签页——放在编辑区里的那一页（VS Code 风格里放进去的、agent 打开的、历史里的）换成盖在窗口上的表单
      if (root.classList.contains("st-os-claude") && host.isConnected && !host.closest(".st-float") && P.win && P.win.ws && P.win.ws.all && P.win.ws.all().indexOf(P) >= 0) {
        if (!host.toFloat) { host.toFloat = true; setTimeout(function () { var w = P.win; if (w.ws.all().indexOf(P) >= 0 && w.ws.closePane) w.ws.closePane(P); floatPage(w, "settings", null); }, 0); }
        return;
      }
      var tw = P.win, ids = secIds(tw), sty = ssStyle(), curOS = getv("os") || "vscode";
      if (host.dataset.want !== String(arg)) { host.dataset.want = String(arg); if (ids.indexOf(arg) >= 0) { setState.sec = arg; setState.page = ""; } }
      if (!setState.sec || ids.indexOf(setState.sec) < 0) { setState.sec = ids[0]; setState.page = ""; }
      if (setHist.i < 0) histPush();
      var q = setState.q.trim().toLowerCase(), rows = [], body = "", toc = "", tree = [], paged = !q, headTitle = "", headCrumb = "";
      var firstRender = !host.settingsFields;
      if (firstRender) host.settingsFields = new Map();
      cancelAnimationFrame(host.fieldsFrame);
      clearTimeout(host.fieldsTimer);
      var filterOnly = cause === "filter" && q && host.bodyKey?.startsWith("q:");
      var fieldsOf = function (k) {
        if (filterOnly && host.settingsFields.has(k)) return host.settingsFields.get(k);
        if (paged && host.bodyKey !== "p:" + k + "/" + (setState.page || "") && host.settingsFields.has(k)) {
          var destination = setState.sec, page = setState.page;
          host.fieldsFrame = requestAnimationFrame(() => { host.fieldsTimer = setTimeout(() => {
            if (!P.closed && !P.off && host.isConnected && setState.sec === destination && setState.page === page && !setState.q)
              PAGES.settings.render(host, P, arg);
          }, 0); });
          return host.settingsFields.get(k);
        }
        var fields = secFields(k, tw);
        host.settingsFields.set(k, fields);
        return fields;
      }; // 别的应用风格的项不列；挂在第二级下面的分区的项在那一页里
      if (paged) {
        // 一页：这一区的第一级（它自己的项 + 去第二级的那几行），或者它的某个第二级
        var k = setState.sec, S = SECTIONS[k], pg = secPages(S, fieldsOf(k));
        if (setState.page && !pg.pages[setState.page]) setState.page = "";
        var P2 = setState.page ? pg.pages[setState.page] : null, list = P2 ? P2.fields : pg.top;
        // 自己写了去第二级那一行的（用量的卡片顶上）：不再在最后补；那一页没有东西的：不带 ›，只是名字
        if (!P2) list = list.map(function (f) { return f.kind === "nav" && f.to && !pg.pages[f.to] && S.levels !== 2 ? Object.assign({}, f, { kind: "line", value: "" }) : f; });
        if (!P2 && pg.order.length) { var nv = navRows(S, pg).filter(function (r) { return !list.some(function (f) { return f.kind === "nav" && f.to === r.to; }); }); if (nv.length) list = S.levels === 2 ? nv.concat(list.length ? [{ head: "" }] : [], list) : list.concat([{ head: "" }], nv); }
        var hero = sty === "macos" && !P2 ? '<div class="ss-hero"><div class="ss-hero-ic" data-sec-ic="' + k + '">' + esc(S.icon || S.title.slice(0, 1)) + '</div><div class="ss-hero-t">' + esc(S.title) + "</div>" + (S.desc ? '<div class="ss-hero-d">' + esc(S.desc) + "</div>" : "") + "</div>" : "";
        body = hero + '<section class="ss-sec ss-paged" data-sec="' + k + '" data-page="' + esc(setState.page || "") + '">' + (!P2 && S.note ? '<div class="ss-note">' + S.note(tw) + "</div>" : "") + cardsHtml(S, k, list, rows, "", setState.page || "") + "</section>";
        if (!rows.length) body = '<div class="ss-none">没有设置</div>';
        headTitle = S.title; headCrumb = P2 ? P2.title : "";
        ids.forEach(function (k2) { tree.push({ k: k2, title: SECTIONS[k2].title, group: SECTIONS[k2].group }); });
      } else {
        // 搜索：所有分区、所有页里找到的项，按页分开（「分区」或「分区 › 第二级」）；点一项的名字：去它那一页、它闪一下
        ids.forEach(function (k) {
          var S = SECTIONS[k], pg = secPages(S, fieldsOf(k)), any = false;
          [{ id: "", title: S.title, fields: pg.top }].concat(pg.order.map(function (id) { return { id: id, title: S.title + " › " + pg.pages[id].title, fields: pg.pages[id].fields }; })).forEach(function (g) {
            var head = "", keep = [];
            g.fields.forEach(function (f) { if ("head" in f) { head = f.head; keep.push(f); return; } if ([S.title, g.title, head, f.label, f.desc, trL(S.title), trL(head), trL(f.label), trL(f.desc)].join(" ").toLowerCase().indexOf(q) >= 0) keep.push(f); });
            var n0 = rows.length, html = cardsHtml(S, k, keep, rows, q, g.id);
            if (rows.length > n0) { any = true; body += '<section class="ss-sec ss-found" data-sec="' + k + '" data-page="' + esc(g.id) + '"><h2 class="ss-h2">' + esc(g.title) + "</h2>" + html + "</section>"; }
          });
          if (any) tree.push({ k: k, title: S.title, group: S.group });
        });
        if (!rows.length) body = '<div class="ss-none">未找到设置</div>';
        headTitle = "搜索结果";
      }
      // 左边：只有顶级分区（小节不列——右边自己滚着看）；Claude App 按组列、前面一个图标，macOS 是彩色小方块
      var lastG = null;
      tree = tree.filter(function (section) { return section.k !== "paimon"; });
      toc = tree.map(function (t) {
        var g = t.group || "agents", gh = "";
        if (g !== lastG) { lastG = g; gh = '<div class="ss-grp">' + esc(GROUPS[g] || "") + "</div>"; }
        return gh + '<div class="ss-ti ss-t1" data-go="' + t.k + '"><i class="ss-sic">' + (SEC_ICO[t.k] || SEC_ICO.general) + "</i><span>" + esc(t.title) + "</span></div>";
      }).join("");
      host.tree = tree;
      host.rows = rows;
      // 右边顶上一条（不跟着滚）：这一页的名字；第二级是「分区 › 这一页」——点分区回第一级（没有返回按钮）
      var hnav = ""; // 设置里不放 ‹ ›（用户：看着难受）；第二级的标题「分区 › 这一页」点分区、Esc 回第一级
      var headH = hnav + '<span class="ss-ht' + (headCrumb ? " ss-up" : "") + '"' + (headCrumb ? ' data-up="1" role="link" title="' + esc(headTitle) + '"' : "") + ">" + esc(headTitle) + "</span>" + (headCrumb ? '<span class="ss-hc">' + esc(headCrumb) + "</span>" : "");
      // 焦点在哪个控件（光标位置）：换掉那一行以后放回去
      var ae = document.activeElement, focus = null;
      if (ae && host.contains(ae) && !ae.classList.contains("ss-q")) { var rw0 = ae.closest(".ss-row"); focus = { k: rw0 && rw0.dataset.k, ctl: !!rw0 && ae !== rw0, j: ae.dataset && ae.dataset.j, s: ae.tagName === "INPUT" && ae.type === "text" ? [ae.selectionStart, ae.selectionEnd] : null }; }
      // 框架（左边：搜索框、分区；右边：顶上一条、内容）只在第一次、换了样子时搭；之后只换里面
      var ss = host.querySelector(":scope > .ss");
      if (!ss || ss.dataset.sty !== sty) {
        host.innerHTML = '<div class="ss" data-sty="' + sty + '" tabindex="-1"><div class="ss-top"><input class="ss-q" type="text" placeholder="搜索设置" spellcheck="false" autocomplete="off"></div><div class="ss-cols"><nav class="ss-toc"></nav><div class="ss-main"><div class="ss-head"></div><div class="ss-body"></div></div></div></div>';
        ss = host.firstChild;
        ss.querySelector(".ss-q").value = setState.q;
        var B0 = ss.querySelector(".ss-body");
        B0.addEventListener("scroll", function () { closeDD(); settingsSpy(host); }, { passive: true });
        host.tocH = host.headH = host.bodyKey = host.bodySig = host.blockH = null;
      }
      ss.classList.toggle("ss-pagedmode", paged);
      var qi = ss.querySelector(".ss-q"); if (qi.value !== setState.q && document.activeElement !== qi) qi.value = setState.q; // 别处清了搜索（跳到某一项）：框里也清掉
      var B = ss.querySelector(".ss-body"), TOC = ss.querySelector(".ss-toc"), HEAD = ss.querySelector(".ss-head");
      if (host.tocH !== toc) { var tt = TOC.scrollTop; TOC.innerHTML = toc; TOC.scrollTop = tt; host.tocH = toc; }
      if (host.headH !== headH) { HEAD.innerHTML = headH; host.headH = headH; }
      // 换了页：从最上面看；同一页重画（改了一项）：滚动一点不动——点的那一行留在原来的位置（上面的行高变了也一样）
      var key = paged ? "p:" + setState.sec + "/" + (setState.page || "") : "q:" + q, same = host.bodyKey === key, changed = !same || host.bodyHtml !== body;
      var st0 = 0, anchor = null, ay = 0;
      if (changed) {
        if (same) {
          st0 = B.scrollTop;
          if (setState.sel) anchor = B.querySelector('.ss-row[data-k="' + CSS.escape(setState.sel) + '"]');
          if (anchor) ay = anchor.getBoundingClientRect().top;
        } else host.bodySig = null;
        ssBody(host, B, body);
        host.bodyHtml = body;
      }
      B.querySelectorAll(".ss-embed[data-embed]").forEach(function (el) { var fn = EMBEDS[el.dataset.embed]; if (fn && el.dataset.on !== "1") { el.dataset.on = "1"; try { fn(el, el.dataset.arg || "", tw); } catch (e) { console.error(e); } } });
      if (!same) { host.bodyKey = key; B.scrollTop = 0; }
      else if (changed) {
        B.scrollTop = st0;
        var a2 = anchor && B.querySelector('.ss-row[data-k="' + CSS.escape(setState.sel) + '"]');
        if (a2) { var dy = a2.getBoundingClientRect().top - ay; if (dy) B.scrollTop = st0 + dy; }
      }
      if (DD && !DD.btn.isConnected) closeDD();
      if (focus && focus.k && !host.contains(document.activeElement)) {
        var fe = host.querySelector('.ss-row[data-k="' + CSS.escape(focus.k) + '"]');
        if (fe && focus.ctl) fe = (focus.j != null && fe.querySelector('[data-j="' + focus.j + '"]')) || fe.querySelector("input, button") || fe;
        if (fe) { fe.focus({ preventScroll: true }); if (focus.s && fe.setSelectionRange) try { fe.setSelectionRange(focus.s[0], focus.s[1]); } catch (e) { /* 不是文字框 */ } }
      }
      if (setState.jump) { settingsGo(host, setState.jump); setState.jump = ""; }
      settingsSpy(host);
      if (firstRender) preloadSettings(host, tw, ids);
      if (!host.bound) { host.bound = true; bindSettings(host, P, arg); }
    },
    // 面板要焦点（点了面板任何地方都会来这里）：焦点已经在设置页里（点的控件、开着的下拉框）就不动；不然给整页（不是搜索框——只有 ⌘F、直接打字才去搜索框）
    focus: function (host) { var ae = document.activeElement; if (ae && host.contains(ae)) return; var ss = host.querySelector(".ss"); if (ss) ss.focus({ preventScroll: true }); },
    detach: function (host) {
      cancelAnimationFrame(host.fieldsFrame);
      clearTimeout(host.fieldsTimer);
      cancelAnimationFrame(host.navFrame);
      if (DD && host.contains(DD.btn)) closeDD();
    },
    tabActions: function (host, P) { return LOC() && !HYB() ? [{ icon: ICO.json, title: "打开设置 (JSON)", run: function () { openFile(P.win, setState.sec === "claude" ? ccFile() : setFile()); } }] : []; },
  };
  // ---- 两级：一个分区是一页（第一级）；有的项分到它的第二级（S.pages：{ id: { title, nav?, desc? } }，项上标 page: id——比如「通用 › 高级」）。
  //      levels: 2 的分区（连接器）：每个 { head } 一组是一页，第一级是它们的目录（一行一个：名字、现在的样子、›）；标了 top 的项留在第一级 ----
  // 一个分区现在有哪些项：别的应用风格的项不列；挂在它第二级下面的分区（SEC_META 的 under：Paimon Code、Claude Code → 连接器 › 它们那一页）
  //   的项接在那一页后面（不带标题的先起一张新卡片），改的时候还是交给它们自己（_sec）
  // 常用的几项搬到「通用」（用户：通用里没几样有用的，常用的都在后面）：从原来那一页拿走、只在通用里（不重复）；改的时候还是交给原来的分区
  var GENERAL_PULL = { appearance: ["claudeTheme", "colorScheme", "ui"], view: ["translateTasks", "translateReplies", "translateShow"] };
  // 搬到「通用」的几项在那里的说明：一句、两行以内（同 Claude Desktop 的设置：每项下面一句淡的）
  var PULL_DESC = { ui: "以终端界面（TUI）或图形界面（GUI）显示对话", colorScheme: "应用于整个窗口的配色" };
  var pulledTo = function (k, key) { return !!(GENERAL_PULL[k] && GENERAL_PULL[k].indexOf(key) >= 0); };
  function secFields(k, tw, raw) {
    var S = SECTIONS[k], os = getv("os") || "vscode", ok = function (f) { return f && (!f.os || f.os.indexOf(os) >= 0) && (typeof f.show !== "function" || f.show(tw)); }; // show：只在有意义时列（回复翻译关着时「译文出现方式」不列）
    var list = (S.fields ? S.fields(tw) : []).filter(ok);
    if (!raw && GENERAL_PULL[k]) list = list.filter(function (f) { return !pulledTo(k, f.key); });
    Object.keys(SECTIONS).forEach(function (c) {
      var C = SECTIONS[c], u = String(C.under || "").split("/"), cf = [];
      if (raw || u[0] !== k || !u[1] || (C.show && !C.show(tw))) return;
      try { cf = (C.fields ? C.fields(tw) : []).filter(ok); } catch (e) { cf = []; }
      if (!cf.length) return;
      cf = cf.map(function (f) { return "head" in f ? { head: f.head } : Object.assign({}, f, { _sec: c }); });
      if (!("head" in cf[0])) cf.unshift({ head: "" });
      var at = -1, end = list.length;
      list.forEach(function (f, i) { if ("head" in f && f.id != null && String(f.id) === u[1]) at = i; });
      if (at < 0) return;
      for (var i = at + 1; i < list.length; i++) if ("head" in list[i] && list[i].id != null) { end = i; break; }
      list.splice.apply(list, [end, 0].concat(cf));
    });
    return list;
  }
  function secPages(S, list) {
    var pages = {}, order = [], top = [], cur = null, P0 = S.pages || {};
    list.forEach(function (f) {
      if (f.page === "advanced") return; // 标了 advanced 的项只在左边的「高级」里（不再在各区最后一行「高级… ›」）
      if (S.levels === 2) {
        // 带 id 的 { head } 开一页（连接器 › Claude Code）；不带 id 的是这一页里的小节标题
        if ("head" in f && f.id) { cur = { id: String(f.id), title: f.head, fields: [] }; pages[cur.id] = cur; order.push(cur.id); return; }
        if (f.top || !cur) top.push(f); else cur.fields.push(f);
      } else if (f.page && P0[f.page]) {
        var p = pages[f.page] || (pages[f.page] = { id: f.page, title: P0[f.page].title, nav: P0[f.page].nav, desc: P0[f.page].desc, fields: [] });
        if (order.indexOf(f.page) < 0) order.push(f.page);
        p.fields.push(f);
      } else top.push(f);
    });
    return { top: top, pages: pages, order: order };
  }
  // 去第二级的那几行：名字、现在的样子（开着没有、状态），最后一个 ›
  function navRows(S, pg) {
    return pg.order.map(function (id) {
      var p = pg.pages[id], tg = p.fields.filter(function (f) { return f.kind === "toggle"; })[0], inf = p.fields.filter(function (f) { return f.kind === "info"; })[0];
      var v = S.summary ? S.summary(p) : S.levels === 2 ? [tg ? (tg.value ? "已开启" : "已关闭") : "", inf && inf !== tg ? inf.value : ""].filter(Boolean).join(" · ") : "";
      // 连接器那种（levels: 2）：这一行右边还有它那一页的开关（开关在这里就能拨，点别处进去看）
      var sw = null; // 这一行不放开关（用户：连接器在自己的页面上开关；这里只写它在哪）
      // 点进去没有能改的（Codex：那一页只有「安装位置」，这一行右边已经写了）：不做成链接、没有 ›
      var real = p.fields.filter(function (f) { return !("head" in f) && !(f.kind === "info" && /\.st$/.test(f.key || "")); });
      if (S.levels === 2 && !real.length) return { key: "nav:" + id, kind: "info", label: p.nav || p.title, value: v, desc: p.desc };
      return { key: "nav:" + id, kind: "nav", label: p.nav || p.title, value: v, to: id, desc: p.desc, sw: sw };
    });
  }
  // 一串项 → 一张张卡片（{ head } 开一张新的，卡片上面是小节标题；head 是 "" 就是不带标题的一张）
  function cardsHtml(S, k, list, rows, q, pgId) {
    var subs = [{ title: "", html: "", n: 0, half: false }], cur = subs[0];
    list.forEach(function (f) {
      if ("head" in f) { cur = { title: f.head, html: "", n: 0, half: false, card: f.card }; subs.push(cur); return; } // card: "usage"——用量的卡片（留白大、行和行之间不画线）
      var fk = f._sec || k; // 挂进来的分区的项：它自己的名字、改的时候交给它
      cur.html += setRow(SECTIONS[fk] || S, fk, f, rows.length, q);
      if (f.key && NEW_SETS[f.key]) seenSoon([f.key]); // 新设置的蓝点：在这一页上看到过几秒就算看过
      if (f.half) cur.half = true;
      rows.push({ sec: fk, f: f, page: pgId || "" });
      cur.n++;
    });
    return subs.filter(function (u) { return u.n; }).map(function (u, i) { return '<div class="ss-sub' + (u.half ? " ss-halves" : "") + (u.card === "usage" ? " ss-ucard" : "") + '" data-sub="' + esc(k + "/" + (pgId || "") + "/" + i) + '">' + (u.title ? '<h3 class="ss-h3">' + esc(u.title) + "</h3>" : "") + '<div class="ss-card">' + u.html + "</div></div>"; }).join("");
  }
  // 跳到这一页上的一项（"appearance:fontSize"）：滚到它、它闪一下
  function settingsGo(host, to) {
    var B = host.querySelector(".ss-body"), el = /:/.test(to) && B.querySelector('.ss-row[data-k="' + CSS.escape(to) + '"]');
    if (!el) return;
    var y = el.getBoundingClientRect().top - B.getBoundingClientRect().top + B.scrollTop;
    B.scrollTop = Math.max(0, y - 12);
    el.classList.add("flash"); setTimeout(function () { el.classList.remove("flash"); }, 900);
  }
  // 左边亮现在这一区（搜索时：滚到的那一区）
  function settingsSpy(host) {
    var B = host.querySelector(".ss-body"), TOC = host.querySelector(".ss-toc");
    if (!B || !TOC) return;
    var sec = setState.sec;
    if (setState.q) {
      var bt = B.getBoundingClientRect().top; sec = "";
      B.querySelectorAll(".ss-sec").forEach(function (x) { if (x.getBoundingClientRect().top - bt <= 30) sec = x.dataset.sec; });
      if (!sec) { var f0 = B.querySelector(".ss-sec"); sec = f0 ? f0.dataset.sec : ""; }
    }
    TOC.querySelectorAll(".ss-ti").forEach(function (t) { t.classList.toggle("on", t.dataset.go === sec); });
  }
  // 去一页（分区 + 第二级，可以顺带跳到一项）；已经在这一页：回到最上面（或者跳到那一项）
  function navTo(host, P, arg, sec, page, jump) {
    if (setState.sec === sec && (setState.page || "") === (page || "") && !setState.q) { var B = host.querySelector(".ss-body"); if (jump) settingsGo(host, jump); else if (B) B.scrollTop = 0; return; }
    setState.sec = sec; setState.page = page || ""; setState.q = ""; setState.jump = jump || "";
    if (!navTo.hist) histPush();
    var qi = host.querySelector(".ss-q"); if (qi) qi.value = ""; // 从搜索结果去了一页：框里也清掉（焦点还在框里也一样）
    PAGES.settings.render(host, P, arg);
  }

  // ---- 下拉框：VS Code——点一下在它正下方展开一列（同宽），框本身不动不盖；默认那项右边写「默认」；指着的那项有说明就写在最下面。
  //      Claude App——框下面弹出一张圆角的小卡片（右边对齐），选中的那项右边一个 ✓，字体的选项用它自己的字；
  //      macOS——系统的弹出菜单（App 里是原生的 NSMenu，选中的那项打勾）。选不了的项灰着、写原因 ----
  var DD = null, menuRevision = 0;
  function closeDD(back) { menuRevision++; if (!DD) return; var d = DD; DD = null; d.el.remove(); d.btn.removeAttribute("aria-controls"); d.btn.removeAttribute("aria-activedescendant"); d.btn.setAttribute("aria-expanded", "false"); d.btn.classList.remove("open", "up"); document.removeEventListener("pointerdown", d.out, true); if (back) d.btn.focus({ preventScroll: true }); }
  function openDD(btn, f, pick, trigger) {
    closeDD();
    btn.focus({ preventScroll: true }); // 焦点留在这个下拉框上（↑↓ 回车在列表里走；关了回到它）——不去搜索框
    var os = f.options || [], na = f.na || {}, sty = f.popover ? "popover" : ssStyle();
    if (sty === "macos") {
      return menu(os.map(function (o) { return { label: o[1] + (na[o[0]] ? "（" + na[o[0]] + "）" : ""), checked: o[0] === f.value, radio: true, disabled: !!na[o[0]], run: function () { pick(o[0]); } }; }), { el: btn, side: "below" });
    }
    var ok = function (j) { return os[j] && !na[os[j][0]]; };
    var sel = Math.max(0, os.findIndex(function (o) { return o[0] === f.value; })), el = document.createElement("div"), pop = f.popover || sty === "claude" || sty === "vscode";
    el.className = "ss-ddlist" + (pop ? " ss-pop" : "") + (f.popover ? " st-scope-menu" : "");
    el.setAttribute("role", "listbox");
    el.id = "st-open-dropdown";
    btn.setAttribute("aria-controls", el.id);
    btn.setAttribute("aria-expanded", "true");
    var paint = function () {
      btn.setAttribute("aria-activedescendant", "st-dropdown-option-" + sel);
      var o = os[sel], dsc = !pop && o && o[2] ? o[2] : "";
      el.innerHTML = '<div class="ss-ddrows">' + os.map(function (o2, j) {
        var off = na[o2[0]];
        return '<div role="option" id="st-dropdown-option-' + j + '" aria-selected="' + (o2[0] === f.value) + '" aria-disabled="' + !!off + '" class="ss-ddi' + (j === sel && !off ? " on" : "") + (o2[0] === f.value ? " cur" : "") + (off ? " na" : "") + '" data-j="' + j + '"><span' + optFont(f, o2) + ">" + esc(o2[1]) + "</span>" +
          (off ? "<em>" + esc(off) + "</em>" : "<em>" + [!pop && o2[0] === f.value ? "当前" : "", !pop && f.def !== undefined && o2[0] === f.def ? "默认" : ""].filter(Boolean).join(" · ") + "</em>") + (pop ? '<i class="ss-ddk"></i>' : "") + "</div>"; // 右边淡淡写着「当前」（和「默认」）
      }).join("") + "</div>" + (dsc ? '<div class="ss-dddesc">' + esc(dsc) + "</div>" : "");
    };
    paint();
    document.body.appendChild(el);
    var r = btn.getBoundingClientRect();
    if (pop) {
      // 弹出的卡片：框下面 6px、右边和框对齐；下面放不下就放上面
      el.style.minWidth = Math.max(r.width, 180) + "px";
      var w = el.offsetWidth, below = innerHeight - r.bottom - 12, above = r.top - 12, h = el.offsetHeight;
      el.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + "px";
      if (h > below && above > below) { el.style.maxHeight = above + "px"; el.style.top = Math.max(8, r.top - 6 - Math.min(h, above)) + "px"; }
      else { el.style.maxHeight = Math.max(120, below) + "px"; el.style.top = Math.min(Math.max(8, r.bottom + 6), innerHeight - Math.min(h, Math.max(120, below)) - 8) + "px"; } // 框在窗口外（滚走了）也不跑出窗口
    } else {
      // 接在框正下方（同宽）；下面放不下、上面地方更大：接在框正上方；右边出了窗口：往左挪
      el.style.minWidth = r.width + "px";
      var w1 = el.offsetWidth, h1 = el.offsetHeight, bl = innerHeight - r.bottom - 8, ab = r.top - 8;
      el.style.left = Math.max(4, Math.min(r.left, innerWidth - w1 - 4)) + "px";
      if (h1 > bl && ab > bl) { el.classList.add("up"); btn.classList.add("up"); el.style.maxHeight = ab + "px"; el.style.top = (r.top + 1 - Math.min(h1, ab)) + "px"; }
      else { el.style.maxHeight = Math.max(60, bl) + "px"; el.style.top = (r.bottom - 1) + "px"; }
    }
    btn.classList.add("open");
    var on = el.querySelector(".ss-ddi.on"); if (on) on.scrollIntoView({ block: "nearest" });
    var out = function (e) { if (!el.contains(e.target) && !btn.contains(e.target) && !trigger?.contains(e.target)) closeDD(); };
    var step = function (d) { for (var j = sel + d; j >= 0 && j < os.length; j += d) if (ok(j)) { sel = j; return; } };
    DD = { el: el, btn: btn, out: out, key: function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); step(e.key === "ArrowDown" ? 1 : -1); paint(); var o1 = el.querySelector(".ss-ddi.on"); if (o1) o1.scrollIntoView({ block: "nearest" }); }
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); var o3 = ok(sel) ? os[sel] : null; closeDD(true); if (o3) pick(o3[0]); }
      else if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); closeDD(true); }
      else if (e.key.length === 1) { var c = e.key.toLowerCase(), n0 = os.length; for (var i = 1; i <= n0; i++) { var j = (sel + i) % n0; if (ok(j) && String(os[j][1]).toLowerCase().indexOf(c) === 0) { sel = j; paint(); break; } } }
      return true;
    } };
    document.addEventListener("pointerdown", out, true);
    el.addEventListener("mousemove", function (e) { var it = e.target.closest(".ss-ddi"); if (it && +it.dataset.j !== sel && ok(+it.dataset.j)) { sel = +it.dataset.j; paint(); } });
    el.addEventListener("mousedown", function (e) { e.preventDefault(); var it = e.target.closest(".ss-ddi"); if (!it || !ok(+it.dataset.j)) return; var o4 = os[+it.dataset.j]; closeDD(true); if (o4) pick(o4[0]); });
  }
  function bindSettings(host, P, arg) {
    // Keep a click on settings chrome from installing a document caret across the transcript.
    host.addEventListener("mousedown", function (e) {
      if (e.button || e.target.closest("input, textarea, select, label, [contenteditable=true], .ss-info, .ss-mt, .ss-code, .ss-pr b")) return;
      e.preventDefault();
      var focusTarget = e.target.closest("button, [tabindex]") || host.querySelector(".ss");
      if (focusTarget) focusTarget.focus({ preventScroll: true });
      var selection = document.getSelection();
      if (selection && selection.isCollapsed && selection.rangeCount) selection.removeAllRanges();
    });
    var rowOf = function (el) { var r = el && el.closest(".ss-row"); return r ? host.rows[+r.dataset.row] : null; };
    var pick = function (rw) { if (!rw) return; setState.sel = rw.dataset.k; host.querySelectorAll(".ss-row.on").forEach(function (x) { if (x !== rw) x.classList.remove("on"); }); rw.classList.add("on"); };
    var change = function (r, v, key) { Promise.resolve(SECTIONS[r.sec].change(key || r.f.key, v, P.win)).then(function () { if (P.program?.host === host) P.program.redraw(); allWins().forEach(renderSoon); }); };
    // 视图预设的卡片上右键：自己存的——重命名、删除；「自定义」——删除（下次改了设置又会自动存一份）；内置的没有菜单
    host.addEventListener("contextmenu", function (e) {
      var card = e.target.closest(".ss-pcard");
      if (!card) return;
      var r = rowOf(card), o = r && (r.f.options || [])[+card.dataset.j], TT = window.TSU_TERM && TSU_TERM.presets;
      if (!o || !TT || (o[3] !== "user" && o[3] !== "custom")) return;
      e.preventDefault();
      var refresh = function () { document.dispatchEvent(new Event("st-settings-changed")); };
      var del = function () { TT.save(TT.user().filter(function (x) { return x.id !== o[0]; })); refresh(); };
      menu(o[3] === "custom" ? [{ label: "删除「自定义」", icon: MI.close, run: del }] : [
        { label: "重命名…", icon: MI.rename || MI.edit, run: function () { ask({ title: "重命名预设", value: o[1] }).then(function (nm) { nm = String(nm || "").trim(); if (!nm) return; TT.save(TT.user().map(function (x) { return x.id === o[0] ? Object.assign({}, x, { name: nm }) : x; })); refresh(); }); } },
        { label: "删除", icon: MI.close, run: del },
      ], { x: e.clientX, y: e.clientY });
    });
    // 左边那一列：按下就选中、下一帧换页（同访达、系统设置的侧栏）——不等松开（click）才动，点了马上有反应
    host.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      var g0 = e.target.closest(".ss-toc [data-go]");
      if (!g0) return;
      host.querySelectorAll(".ss-toc [data-go].on, .ss-toc .ss-ti.on").forEach(function (x) { x.classList.remove("on"); });
      g0.classList.add("on");
      host._navDown = g0.dataset.go;
      cancelAnimationFrame(host.navFrame);
      host.navFrame = requestAnimationFrame(function () { if (host.isConnected) navTo(host, P, arg, g0.dataset.go, ""); });
    });
    host.addEventListener("click", function (e) {
      var hb = e.target.closest("[data-hnav]");
      if (hb) { // ‹ ›：历史里退一页 / 进一页
        var ni = setHist.i + (+hb.dataset.hnav);
        if (hb.disabled || ni < 0 || ni >= setHist.list.length) return;
        setHist.i = ni;
        var hk = setHist.list[ni].split("/");
        navTo.hist = true; try { navTo(host, P, arg, hk[0], hk[1] || ""); } finally { navTo.hist = false; }
        return;
      }
      if (e.target.closest("[data-up]")) return navTo(host, P, arg, setState.sec, ""); // 第二级顶上「分区 › 这一页」的分区：回第一级
      var go = e.target.closest(".ss-toc [data-go]");
      if (go && host._navDown === go.dataset.go) { host._navDown = null; return; } // 按下时已经换过了
      if (go) return navTo(host, P, arg, go.dataset.go, ""); // 左边的分区：去那一区的第一级（搜索时也是：清掉搜索）；已经在那儿：回到最上面
      var nr = e.target.closest(".ss-row.ss-k-nav");
      if (nr && !e.target.closest(".ss-check")) { var rn = rowOf(nr); if (rn) navTo(host, P, arg, rn.sec, nr.dataset.to); return; } // 去第二级（点这一行上的开关只是拨开关）
      // 搜索结果：点一项的名字（不是它的控件）——去它那一页，它闪一下
      var fr = setState.q && !e.target.closest(".ss-ctl, input, button, label, .ss-code") && e.target.closest(".ss-row");
      if (fr) { var rr = rowOf(fr); if (rr) navTo(host, P, arg, rr.sec, rr.page, fr.dataset.k); return; }
      var link = e.target.closest("[data-sact]");
      if (link) { var sc = link.closest(".ss-sec"), r6 = rowOf(link), S2 = SECTIONS[(r6 && r6.sec) || (sc && sc.dataset.sec)]; if (S2 && S2.action) S2.action(link.dataset.sact, P.win, P); return; } // 按钮交给这一行所属的分区（挂进来的分区是它自己）
      var opt = e.target.closest(".ss-opt, .ss-sw");
      if (opt) { var r9 = rowOf(opt), o9 = r9 && (r9.f.options || [])[+opt.dataset.j]; if (o9 && o9[0] !== r9.f.value && !(r9.f.na || {})[o9[0]]) change(r9, o9[0]); return; }
      var stop = e.target.closest(".ss-stops [data-j]");
      if (stop) { var r0 = rowOf(stop), o0 = r0 && (r0.f.options || [])[+stop.dataset.j]; if (o0) change(r0, o0[0]); return; }
      var avb = e.target.closest(".ss-avbtn");
      if (avb) { var ra = rowOf(avb); if (ra) change(ra, avatarNext()); return; }
      var dd = e.target.closest(".ss-dd");
      if (dd) { var r1 = rowOf(dd); pick(dd.closest(".ss-row")); if (DD && DD.btn === dd) return closeDD(true); if (r1) openDD(dd, r1.f, function (v) { if (v !== r1.f.value) change(r1, v); }); return; }
      var sb = e.target.closest(".ss-sugbtn");
      if (sb) {
        var r2 = rowOf(sb), anchor = sb.previousElementSibling || sb;
        if (DD?.btn === anchor) return closeDD(true);
        if (r2?.f.suggest) {
          closeDD();
          var revision = menuRevision;
          var showSuggestions = function (list) {
            if (menuRevision !== revision || !P.program?.shown?.() || P.program.host !== host || !host.contains(sb)) return;
            openDD(anchor, {...r2.f, options: (list || []).map(x => [x, x])}, v => change(r2, v), sb);
          };
          var choices = r2.f.suggest();
          if (Array.isArray(choices)) showSuggestions(choices);
          else Promise.resolve(choices).then(showSuggestions);
        }
        return;
      }
      var rw = e.target.closest(".ss-row");
      if (rw) { pick(rw); if (!e.target.closest("input, button, label")) rw.focus({ preventScroll: true }); }
    });
    host.addEventListener("change", function (e) {
      var el = e.target, r = rowOf(el), os = r && (r.f.options || []);
      if (!r) return;
      if (el.classList.contains("ss-check")) { var v0 = el.checked, tk = el.dataset.tk; return setTimeout(function () { change(r, v0, tk); }, 180); } // 开关：先让钮滑过去，再用上、重画（去第二级那行上的开关：data-tk 是它那一页的开关）
      if (el.classList.contains("ss-range")) { var o = os[+el.value]; if (o) change(r, o[0]); return; }
      if (el.classList.contains("ss-num")) { var n = parseFloat(el.value); if (!isFinite(n)) { el.value = r.f.value; return; } if (r.f.min != null) n = Math.max(r.f.min, n); if (r.f.max != null) n = Math.min(r.f.max, n); return change(r, n); }
      if (el.classList.contains("ss-input")) return change(r, el.value);
    });
    host.addEventListener("input", function (e) {
      var el = e.target;
      if (el.classList.contains("ss-q")) { searchSet(el.value); return; }
      // 全名、称呼：边打边换头像的首字母（设置页里的、左下角 / 活动栏的账户按钮）；离开输入框或回车才存
      var rI = el.classList.contains("ss-input") && rowOf(el);
      if (rI && rI.sec === "account" && (rI.f.key === "fullName" || rI.f.key === "callMe")) {
        AV_LIVE[rI.f.key] = el.value;
        host.querySelectorAll(".ss-avbtn > .st-av").forEach(function (a) { a.outerHTML = avatarHtml(40); });
        allWins().forEach(function (w) { if (w.stGlob) syncAct(w); });
        document.dispatchEvent(new Event("st-avatar")); // 别处画了头像的（Claude App 左下角）：听这个重画
        return;
      }
      if (el.classList.contains("ss-range")) { // 拖着：刻度跟着亮，放手才定
        var os = ((rowOf(el) || {}).f || {}).options || [], j = +el.value;
        el.style.setProperty("--p", (os.length > 1 ? j / (os.length - 1) * 100 : 0) + "%");
        el.parentNode.querySelectorAll(".ss-stops span").forEach(function (sp, k) { sp.classList.toggle("on", k === j); });
      }
    });
    // 搜索：结果换掉右边；清掉以后回到原来那一页
    var searchSet = function (v) {
      setState.q = v;
      PAGES.settings.render(host, P, arg, "filter");
    };
    host.addEventListener("focusin", function (e) { var rw = e.target.closest && e.target.closest(".ss-row"); if (rw) pick(rw); });
    // 键盘：搜索框里 ↓ 到第一项；一项上 ↑↓ 换、空格 / 回车用它的控件（勾选框直接勾、下拉框展开）；控件里 Esc 回到这一项。
    // 焦点只有两种办法进搜索框：点它、⌘F（打字、↑ 到头、重画都不会把焦点送过去）
    host.addEventListener("keydown", function (e) {
      if (DD && DD.key(e)) { e.stopPropagation(); return; }
      if (e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && (e.key === "f" || e.key === "F")) { e.preventDefault(); e.stopPropagation(); var qf = host.querySelector(".ss-q"); if (qf) { qf.focus(); qf.select(); } return; } // ⌘F：搜索设置
      if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      var el = e.target, inQ = el.classList.contains("ss-q"), rw = el.classList.contains("ss-row") ? el : null;
      var all = (rw || (inQ && e.key === "ArrowDown")) ? Array.from(host.querySelectorAll(".ss-row")) : [], at = rw ? all.indexOf(rw) : -1;
      var go = function (i) { var t = all[Math.max(0, Math.min(all.length - 1, i))]; if (t) { t.focus({ preventScroll: true }); t.scrollIntoView({ block: "nearest" }); pick(t); } };
      // Esc：搜索框里有字——清掉；输入框里——回到这一行；第二级——回第一级；第一级不管（浮着的表单、Claude App 的设置：关掉）
      var up = function () { if (!setState.page || setState.q) return false; e.preventDefault(); e.stopPropagation(); navTo(host, P, arg, setState.sec, ""); return true; };
      if (inQ) {
        if (e.key === "ArrowDown") { e.preventDefault(); go(0); }
        else if (e.key === "Escape" && el.value) { e.preventDefault(); el.value = ""; searchSet(""); }
        else if (e.key === "Escape") up();
        return;
      }
      if (e.key === "Escape") {
        if (el.matches && el.matches("input:not(.ss-check), textarea") && el.closest(".ss-row")) { e.preventDefault(); el.closest(".ss-row").focus(); return; }
        up(); return;
      }
      if (el.classList.contains("ss-dd") && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) { e.preventDefault(); el.click(); return; }
      if (el.classList.contains("ss-check") && e.key === "Enter") { e.preventDefault(); if (!el.disabled) { el.checked = !el.checked; el.dispatchEvent(new Event("change", { bubbles: true })); } return; } // 开关：空格（系统的）、回车都拨
      if (rw) {
        if (e.key === "ArrowDown") { e.preventDefault(); go(at + 1); }
        else if (e.key === "ArrowUp") { e.preventDefault(); go(at - 1); }
        else if (rw.classList.contains("ss-k-nav") && (e.key === "Enter" || !rw.querySelector(".ss-check"))) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); var rn2 = rowOf(rw); if (rn2) navTo(host, P, arg, rn2.sec, rw.dataset.to); } } // 去第二级的一行：回车进去（空格拨它的开关）
        else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          var c = rw.querySelector("input, button");
          if (c && c.type === "checkbox") { if (!c.disabled) { c.checked = !c.checked; c.dispatchEvent(new Event("change", { bubbles: true })); } } else if (c && c.classList.contains("ss-dd")) c.click(); else if (c) c.focus();
        }
        return;
      }
    });
  }
  window.addEventListener("resize", function () { closeDD(); });
  document.addEventListener("st-settings-changed", function () { redrawSettings(); });
  function settings(tw, sec) {
    tw = tw || (T() && T().front());
    if (!tw) return;
    sec = sec || "general"; // 没说去哪：通用（不接着上次的）
    if (sec) {
      var sk = String(sec).split(/[:/]/)[0], fk = /:/.test(sec) ? String(sec).slice(String(sec).indexOf(":") + 1) : "", page = !fk && /\//.test(sec) ? String(sec).split("/")[1] || "" : "";
      // 跳到一项（"appearance:tabBar"）：那一项搬到别的分区了也找得到
      var owns = function (k) { try { return (SECTIONS[k].fields ? SECTIONS[k].fields(tw) : []).some(function (f) { return f && f.key === fk; }); } catch (e) { return false; } };
      if (fk && (!SECTIONS[sk] || !owns(sk))) { var hit = Object.keys(SECTIONS).filter(owns)[0]; if (hit) sk = hit; }
      var pullSec = fk && pulledTo(sk, fk) ? sk : fk && sk === "general" ? Object.keys(GENERAL_PULL).filter(function (k) { return pulledTo(k, fk); })[0] || null : null; // 搬到「通用」的那几项
      var jump = fk ? sk + ":" + fk : "", U = String((SECTIONS[sk] && SECTIONS[sk].under) || "").split("/");
      if (pullSec) { jump = pullSec + ":" + fk; sk = "general"; page = ""; U = [""]; } // 在「通用」里，那一行的 data-k 还是「原来的分区:项」
      var adv = fk && SECTIONS[sk] && (function () { try { return secFields(sk, tw).some(function (f) { return f && f.key === fk && f.page === "advanced"; }); } catch (e) { return false; } })();
      if (adv) { sk = "advanced"; page = ""; } // 那一项在「高级」里（jump 还是「原来的分区:项」——那一行的 data-k 是它）
      else if (U[1]) { sk = U[0]; page = U[1]; } // Paimon Code、Claude Code：在「连接器」下面它那一页
      else if (fk && SECTIONS[sk]) { var pg = secPages(SECTIONS[sk], secFields(sk, tw)); pg.order.forEach(function (id) { if (pg.pages[id].fields.some(function (f) { return f.key === fk && !f._sec; })) page = id; }); } // 那一项在第二级：直接进那一页
      setState.sec = sk; setState.page = page; setState.q = ""; setState.jump = jump;
    }
    var p = showPage(tw, "settings", null);
    if (p && !p.el.closest(".st-float") && p.program?.redraw) p.program.redraw();
  }
  // 已经放进编辑区的那一页：切过去；不然浮在编辑区正中
  function showPage(tw, kind, arg) {
    var hit = null;
    if (root.classList.contains("st-os-claude") && kind === "keys") return null; // Claude App：沉浸式的图形界面，不讲快捷键（键照样能用，只是不给这一页）
    if (kind === "keys") { var kq = keysQ; keysQ = ""; settings(tw, "keys" + (kq ? ":" + kq : "")); return null; } // 快捷键在设置里（左边一项），不再单开一页
    if (root.classList.contains("st-os-claude") && kind === "settings") return floatPage(tw, kind, arg); // Claude App：设置是盖在整个窗口上的表单（同 Claude App）
    if (root.classList.contains("st-macos")) { tw.ws.all().forEach(function (p) { var pr = p.program; if (!hit && pr && pr.page === kind && (pr.arg || null) === (arg || null)) hit = p; }); if (hit) { tw.ws.show(hit); return hit; } return openPage(tw, kind, arg); } // macOS：每一页是一个窗口（不浮在编辑区里）
    tw.ws.all().forEach(function (p) { var pr = p.program; if (!hit && pr && pr.page === kind && (pr.arg || null) === (arg || null)) hit = p; });
    if (hit) { if (tw.ws.show) tw.ws.show(hit); else openPage(tw, kind, arg); return hit; }
    return floatPage(tw, kind, arg);
  }
  // ======== 浮动窗口（同 VS Code）：浮在编辑区正中；右上角：这一页自己的图标（JSON 等）· 放进编辑区 · 放大 · 关闭；Esc 关 ========
  // ======== 模态层：一层盖住整个窗口的底（接住所有的指针事件），窗口放在它里面；底下的整个 App（body 下面别的孩子）标成 inert——
  //   点不到、指不到、滚不动、Tab 也到不了，焦点只在窗口里转；关掉时把标过的 inert 原样拿掉、焦点还回去。
  //   从窗口里弹出来的菜单、下拉列表、命令面板、对话框加在 body 最后，在这一层上面（z-index 更高），不是 inert。
  //   页面上的原生网页（内嵌浏览器）被它盖住就藏起来（webview.js 的 OVER 里有 .st-modal）----
  var MODALS = [], MODAL_TOP = ".st-menu, .ss-ddlist, .st-palette, .st-pop, .ca-dlgdim, .st-modal";
  var modalBackground = new WeakMap();
  function recordModal(action, layer) {
    // Keep the last panel transitions across reloads without recording user content.
    try {
      const key = "st-modal-history";
      const history = JSON.parse(localStorage.getItem(key) || "[]").slice(-15);
      history.push({at:Date.now(), window:performance.timeOrigin, action, layer:layer.className,
        depth:MODALS.length, blocked:!!document.getElementById("win")?.closest("[inert]")});
      localStorage.setItem(key, JSON.stringify(history));
    } catch (_) { /* Storage may be unavailable. */ }
  }
  var focusables = function (el) { return Array.prototype.slice.call(el.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')).filter(function (x) { return !x.disabled && x.offsetParent; }); };
  function modalOpen(win, o) {
    o = o || {};
    var layer = document.createElement("div");
    layer.className = "st-modal" + (o.cls ? " " + o.cls : "");
    document.body.appendChild(layer);
    layer.appendChild(win);
    if (!win.getAttribute("role")) win.setAttribute("role", "dialog");
    win.setAttribute("aria-modal", "true");
    var M = { layer: layer, win: win, o: o, marked: [], hidden: [], back: document.activeElement };
    // 底下别的模态层（设置上面又开了对话框）也标 inert：只有最上面这一层能用；菜单、下拉列表这些弹出来的不标
    if (!o.noInert) Array.prototype.forEach.call(document.body.children, function (el) {
      if (el === layer || el.inert || (el.matches(MODAL_TOP) && !el.classList.contains("st-modal")) || el.tagName === "SCRIPT" || el.tagName === "STYLE") return;
      // The backdrop and focus trap isolate settings. Inheriting inert through
      // every terminal cell also forces WebKit to restyle the entire transcript.
      if ((o.settings || settingsModalOpen()) && !el.classList.contains("st-modal")) {
        var mark = modalBackground.get(el);
        if (!mark) {
          mark = { depth: 0, previous: el.getAttribute("aria-hidden") };
          modalBackground.set(el, mark);
          if (mark.previous !== "true") el.setAttribute("aria-hidden", "true");
        }
        mark.depth++;
        M.hidden.push(el);
      } else { el.inert = true; M.marked.push(el); }
    });
    layer.addEventListener("pointerdown", function (e) { if (e.target === layer) { e.preventDefault(); if (o.onBackdrop) o.onBackdrop(e); } }); // 点在底上（窗口外面）：只到这一层
    layer.addEventListener("keydown", function (e) { // Tab 只在窗口里转
      if (e.key !== "Tab" || MODALS[MODALS.length - 1] !== M) return;
      var fs = focusables(win); if (!fs.length) { e.preventDefault(); return; }
      var i = fs.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); fs[fs.length - 1].focus(); } else if (!e.shiftKey && i === fs.length - 1) { e.preventDefault(); fs[0].focus(); }
    });
    MODALS.push(M);
    recordModal("open", layer);
    return M;
  }
  function settingsModalOpen() { return MODALS.some(m => m.o.settings); }
  function modalClose(M) {
    var i = MODALS.indexOf(M);
    if (i < 0) return;
    MODALS.splice(i, 1);
    M.marked.forEach(function (el) { el.inert = false; });
    M.hidden.forEach(function (el) {
      var mark = modalBackground.get(el);
      if (--mark.depth) return;
      modalBackground.delete(el);
      if (mark.previous === null) el.removeAttribute("aria-hidden");
      else if (mark.previous !== "true") el.setAttribute("aria-hidden", mark.previous);
    });
    M.layer.remove();
    recordModal("close", M.layer);
    if (M.back && M.back.isConnected && !M.back.closest("[inert]")) try { M.back.focus({ preventScroll: true }); } catch (e) { /* 焦点回不去就算了 */ }
    if (M.o.onClose) M.o.onClose();
    if (M.o.settings) document.dispatchEvent(new Event("st-settings-closed"));
  }
  // 自愈守卫：若任何 .st-modal 意外从 body 移除而未走 modalClose，立刻清理残留 MODALS 与 #desktop.inert，杜绝窗口“僵死”
  if (typeof MutationObserver === "function" && document.body) {
    new MutationObserver(function () {
      if (!MODALS.length) return;
      var detached = MODALS.filter(function (m) { return !m.layer.isConnected; });
      if (detached.length) detached.forEach(function (m) { try { modalClose(m); } catch (_) {} });
      if (!MODALS.length) {
        Array.prototype.forEach.call(document.body.children, function (el) {
          if (el.inert) el.inert = false;
        });
      }
    }).observe(document.body, { childList: true });
  }
  // 焦点跑到了模态层外面（也不在它上面弹出来的东西里）：拉回窗口里
  document.addEventListener("focusin", function (e) {
    var M = MODALS[MODALS.length - 1];
    if (!M || M.layer.contains(e.target) || (e.target.closest && e.target.closest(MODAL_TOP))) return;
    var f0 = focusables(M.win)[0] || M.win; if (f0 === M.win && !M.win.hasAttribute("tabindex")) M.win.setAttribute("tabindex", "-1");
    f0.focus({ preventScroll: true });
  }, true);
  function floatPage(tw, kind, arg) {
    parts(tw);
    var f = MODALS.find(m => m.win.classList.contains("st-float"))?.win;
    if (f && f.pane && f.pane.program && f.pane.program.page === kind) { f.pane.program.redraw(); f.pane.focus(); return f.pane; }
    if (f) closeFloat(f);
    var p = tw.ws.newPane({ page: kind, arg: arg });
    f = document.createElement("div");
    f.className = "st-float";
    f.dataset.page = kind; // 设置：窄一点（floatLayout）
    f.innerHTML = '<div class="st-fbar"><span class="st-ftitle"></span><span class="st-fill"></span><span class="st-facts"></span></div><div class="st-fbox"></div>';
    var macControls = /^Mac/.test(navigator.platform) && navigator.maxTouchPoints < 2;
    if (macControls) {
      var actions = f.querySelector(".st-facts");
      actions.parentNode.prepend(actions);
      actions.style.marginRight = "8px";
      actions.style.flexDirection = "row-reverse";
    }
    // 放进模态层（盖住整个窗口；Claude App 的那一层是毛玻璃：变暗、变模糊）；点底（窗口外面）关掉
    if (kind === "settings") {
      var caret = document.getSelection();
      if (caret && caret.isCollapsed && caret.rangeCount) caret.removeAllRanges();
    }
    f.modal = modalOpen(f, { cls: "st-modal-float", settings: kind === "settings", onBackdrop: function () { closeFloat(f); } });
    f.pane = p;
    f.off = { x: 0, y: 0 };
    floatLayout(f);
    floatDrag(f);
    f.querySelector(".st-fbox").appendChild(p.el);
    var bar = function () {
      if (!f.pane) return;
      var pr = f.pane.program, extra = pr && pr.tabActions ? pr.tabActions() : [];
      var title = f.querySelector(".st-ftitle"), name = f.pane.title();
      if (title.textContent !== name) title.textContent = name;
      var h = extra.map(function (x, i) { return '<button data-x="' + i + '" title="' + esc(x.title) + '">' + x.icon + "</button>"; }).join("") + (extra.length ? '<i class="st-fsep"></i>' : "") +
        '<button data-f="dock" title="移到编辑区">' + ICO.dock + '</button><button data-f="max" title="' + (f.classList.contains("max") ? "还原" : "放大") + '">' + (f.classList.contains("max") ? ICO.restore : ICO.max) + '</button><button data-f="close" title="关闭 (Esc)">' + ICO.close + "</button>";
      var box = f.querySelector(".st-facts");
      if (box.dataset.h !== h) { box.dataset.h = h; box.innerHTML = h; }
      f.extra = extra;
    };
    f.querySelector(".st-facts").addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.x) { var x = f.extra[+b.dataset.x]; if (x) x.run(); return bar(); }
      if (b.dataset.f === "dock") return dockFloat(tw, f);
      if (b.dataset.f === "max") { f.classList.toggle("max"); floatLayout(f); return bar(); }
      if (b.dataset.f === "close") return closeFloat(f);
    });
    f.addEventListener("keydown", function (e) { if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); closeFloat(f); } });
    f.timer = setInterval(bar, 500);
    bar();
    p.program.render();
    p.focus();
    return p;
  }
  // 浮动窗口的大小、位置：VS Code 是窗口的 88%，Claude App 的表单宽 78%、高 94%（同 Claude App）；最大 1200×860，最小 520×420，窗口更小就四边各留 8px。
  //   设置最宽 960（Claude App 1000）：左边分区 + 680 的一栏内容正好，再宽只是名字和控件之间空一大截（同系统设置、Claude 的设置那样紧凑）
  // 开在窗口正中；拖过的话照拖过的地方，但不出窗口。放大：四边各留 6px
  function floatLayout(f) {
    var vw = innerWidth, vh = innerHeight, st = f.style, ca = root.classList.contains("st-os-claude"), capW = f.dataset.page === "settings" ? (ca ? 1000 : 960) : 1200;
    if (f.classList.contains("max")) { st.left = st.top = "6px"; st.width = (vw - 12) + "px"; st.height = (vh - 12) + "px"; return; }
    var w = Math.min(vw - 16, Math.max(520, Math.min(capW, Math.round(vw * (ca ? 0.78 : 0.88))))), h = Math.min(vh - 16, Math.max(420, Math.min(860, Math.round(vh * (ca ? 0.94 : 0.88)))));
    var x = Math.round(Math.max(8, Math.min(vw - w - 8, (vw - w) / 2 + f.off.x))), y = Math.round(Math.max(8, Math.min(vh - h - 8, (vh - h) / 2 + f.off.y)));
    f.off = { x: x - (vw - w) / 2, y: y - (vh - h) / 2 };
    st.left = x + "px"; st.top = y + "px"; st.width = w + "px"; st.height = h + "px";
  }
  // 拖顶上那一条挪它（标题栏；设置页的搜索框那一格、页名那一排）：按钮、输入框、‹ ›、能点的页名不算；动了 4px 才算拖（没动就是普通的点）；双击回到正中
  var FLOAT_GRIP = ".st-fbar, .ss-top, .ss-head", FLOAT_NOGRIP = "button, input, select, textarea, a, [data-up], .st-facts";
  function floatDrag(f) {
    f.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || f.classList.contains("max") || !e.target.closest || !e.target.closest(FLOAT_GRIP) || e.target.closest(FLOAT_NOGRIP)) return;
      var x0 = e.clientX, y0 = e.clientY, o0 = f.off, moved = false;
      var mv = function (ev) {
        var dx = ev.clientX - x0, dy = ev.clientY - y0;
        if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return;
        if (!moved) { moved = true; f.classList.add("st-fdrag"); closeDD(); }
        f.off = { x: o0.x + dx, y: o0.y + dy }; floatLayout(f);
      };
      var up = function () {
        document.removeEventListener("pointermove", mv, true); document.removeEventListener("pointerup", up, true); document.removeEventListener("pointercancel", up, true);
        if (!moved) return;
        f.classList.remove("st-fdrag");
        var kill = function (ev) { ev.stopPropagation(); ev.preventDefault(); }; // 拖完松手不算点了一下（不去点到页名、分区）
        f.addEventListener("click", kill, true); setTimeout(function () { f.removeEventListener("click", kill, true); }, 0);
      };
      document.addEventListener("pointermove", mv, true); document.addEventListener("pointerup", up, true); document.addEventListener("pointercancel", up, true);
    });
    f.addEventListener("dblclick", function (e) {
      if (f.classList.contains("max") || !e.target.closest(FLOAT_GRIP) || e.target.closest(FLOAT_NOGRIP)) return;
      f.off = { x: 0, y: 0 }; floatLayout(f);
    });
  }
  window.addEventListener("resize", function () { document.querySelectorAll(".st-float").forEach(function (f) { if (f.off) floatLayout(f); }); });
  function closeFloat(f) { clearInterval(f.timer); if (f.pane) f.pane.close(); f.pane = null; f.remove(); if (f.modal) modalClose(f.modal); }
  function dockFloat(tw, f) {
    var p = f.pane;
    clearInterval(f.timer);
    f.pane = null;
    f.remove();
    if (f.modal) modalClose(f.modal);
    if (tw.ws.adopt) tw.ws.adopt(p); else p.close();
  }

  // ---- 文件：默认只看（Markdown 排好、代码高亮、图片、PDF；别处改了跟着刷新），「编辑」才改，⌘S 存 ----
  var FILES = {}; // 路径 → { text, saved, kind, url, mtime, size, mode, dirty }
  var IMG = { png: 1, jpg: 1, jpeg: 1, gif: 1, webp: 1, bmp: 1, ico: 1, svg: 1, heic: 1, tiff: 1, tif: 1 }, MIME = { svg: "image/svg+xml", pdf: "application/pdf", jpg: "image/jpeg" };
  const VIDEO_MIME = {mp4:"video/mp4", m4v:"video/mp4", mov:"video/quicktime", webm:"video/webm", ogv:"video/ogg", mkv:"video/x-matroska", avi:"video/x-msvideo", mpg:"video/mpeg", mpeg:"video/mpeg"};
  const AUDIO_MIME = {wav:"audio/wav", wave:"audio/wav", mp3:"audio/mpeg", m4a:"audio/mp4", m4b:"audio/mp4", aac:"audio/aac", flac:"audio/flac", ogg:"audio/ogg", oga:"audio/ogg", opus:"audio/ogg", aif:"audio/aiff", aiff:"audio/aiff", aifc:"audio/aiff", caf:"audio/x-caf"};
  function mediaKind(ext) {
    if (Object.hasOwn(AUDIO_MIME, ext)) return "audio";
    if (Object.hasOwn(VIDEO_MIME, ext)) return "video";
    return "";
  }
  // Office 这些：用 macOS 的「快速查看」生成预览（同访达里按空格看到的），放进原生的网页视图里看；要改就用默认 App 打开
  var OFFICE = { docx: 1, doc: 1, dotx: 1, xlsx: 1, xlsm: 1, xls: 1, pptx: 1, ppt: 1, pages: 1, numbers: 1, key: 1, rtf: 1, rtfd: 1, odt: 1, ods: 1, odp: 1 };
  var extOf = function (p) { var n = String(p).split("/").pop(), i = n.lastIndexOf("."); return i > 0 ? n.slice(i + 1).toLowerCase() : ""; };
  function notebookLab(body, f, P, path, V) {
    if (body.labBox) return;
    notebookView(body, f, P);
    var box = document.createElement("div");
    box.className = "st-nv";
    body.labBox = box;
    var helper = window.TSU_UI_LOCAL.dir + "/studio/notebook_lab.py";
    LOC().exec({cmd: "python3 " + shq(helper) + " " + shq(path)}).then(function (res) {
      if (!body.isConnected) return;
      var url = String(res.out || "").trim();
      if (res.code || !/^http:\/\/127\.0\.0\.1:\d+\/lab\/tree\//.test(url)) throw new Error(res.err || "无法打开 JupyterLab");
      body.replaceChildren(box);
      TSU_WEB.overlay(box, url, function () { return box.isConnected && V.shown(); });
    }).catch(function (e) {
      if (!body.isConnected) return;
      var warning = document.createElement("div");
      warning.className = "st-pad";
      warning.textContent = "当前为只读预览 · " + e.message;
      body.prepend(warning);
    });
  }
  function notebookView(body, f, P) {
    var width = Math.max(24, Math.floor((body.clientWidth - 40) / cellW(body)));
    var light = P.win.el.classList.contains("tl");
    if (body.notebookText === f.text && body.notebookWidth === width && body.notebookLight === light) return;
    body.notebookText = f.text;
    body.notebookWidth = width;
    body.notebookLight = light;
    function multiline(value) { return Array.isArray(value) ? value.join("") : String(value ?? ""); }
    function pre(value) { return "<pre>" + esc(multiline(value)) + "</pre>"; }
    function codePreview(cell, src) {
      var hl = window.TSU_HL, ext = nb.metadata?.language_info?.file_extension || (nb.metadata?.kernelspec?.name === "python3" ? ".py" : "");
      var lang = hl && hl.LANG[hl.langOf("cell" + ext)];
      if (cell.cell_type !== "code" || !lang) return pre(src);
      var state = "";
      return "<pre>" + src.split("\n").map(function (line) {
        var result = hl.line(line, state, lang);
        state = result[1];
        return result[0];
      }).join("\n") + "</pre>";
    }
    function output(o) {
      var data = o.data || {};
      for (var mime of ["image/png", "image/jpeg"]) {
        if (data[mime]) return '<img loading="lazy" alt="单元输出" src="data:' + mime + ';base64,' + esc(multiline(data[mime]).replace(/[^A-Za-z0-9+/=]/g, "")) + '">';
      }
      if (o.traceback) return pre(o.traceback.join("\n").replace(/\x1b\[[0-9;]*m/g, ""));
      return pre(o.text ?? data["text/plain"] ?? o.evalue ?? ("输出格式：" + Object.keys(data).join(", ")));
    }
    try {
      var nb = JSON.parse(f.text);
      if (!Array.isArray(nb.cells)) throw new Error("缺少 cells");
      body.innerHTML = '<article class="st-notebook">' + nb.cells.map(function (cell) {
        var src = multiline(cell.source);
        if (cell.cell_type === "markdown" && window.TTU) return '<section><pre class="terminal-style-ui st-doc' + (light ? ' ttu-light' : '') + '">' + hlHtml(TTU.renderFile("cell.md", src, {width:width, theme:light ? "light" : "dark"}).html) + '</pre></section>';
        return '<section><small>' + (cell.cell_type === "code" ? 'In [' + esc(String(cell.execution_count ?? " ")) + ']' : esc(cell.cell_type)) + '</small>' + codePreview(cell, src) + (cell.outputs || []).map(output).join("") + '</section>';
      }).join("") + '</article>';
    } catch (e) { body.innerHTML = '<div class="st-pad">无法预览笔记本：' + esc(e.message) + '。可点击编辑查看源文件。</div>'; }
  }
  function isHtmlFile(path) { return /^(html|htm)$/.test(extOf(path)); }
  PAGES.file = {
    tabActions: function (host, P, path, V) {
      var f = FILES[path] || {}, name = String(path).split("/").pop(), out = [], again = function () { V.redraw(); P.win.syncTitles(); };
      const html = isHtmlFile(path) && (f.kind === "html" || f.kind === "text" || (f.kind === "big" && f.htmlSource));
      if (html && f.mode !== "edit") {
        out.push({ icon: f.htmlSource ? ICO.preview : ICO.viewSource, title: f.htmlSource ? "预览网页" : "查看源码",
          run: function () { f.htmlSource = !f.htmlSource; if (f.kind === "big") { f.loaded = false; f.kind = ""; } again(); } });
      }
      if ((f.kind === "text" || f.kind === "html" && f.size <= 30 * 1024 * 1024) && !(extOf(path) === "ipynb" && window.TSU_WEB?.native() && window.TSU_UI_LOCAL?.dir && !window.nadosNative?.remote)) {
        if (f.mode === "edit") {
          if (f.dirty) out.push({ icon: ICO.save, title: "保存 (⌘S)", run: function () { saveFile(path, again); } }); // 改了才有「保存」（没改动时不出来）
          out.push({ icon: ICO.done, title: "完成", run: function () { leaveEdit(path, again); } }); // 改了没存：问保存 / 不保存 / 取消
        } else out.push({ icon: ICO.edit, title: "编辑", run: function () { f.mode = "edit"; again(); } });
      }
      if (LOC() && extOf(path) === "ipynb" && !f.dirty) out.push({ icon: ICO.open, title: "在 JupyterLab 中打开", run: function () { T().run("jupyter lab " + shq(path), path.slice(0, path.lastIndexOf("/"))); } });
      if (LOC()) {
        out.push({icon:ICO.open, title:winText("打开", "Open"), run:() =>
          window.nadosNative.call("fs.openWith", {path}).catch(err => toast(err.message))});
        out.push({icon:ICO.reveal, title:revealLabel(), run:() => revealFile(path)});
      }
      return out;
    },
    title: function (path) { var f = FILES[path]; return (f && f.dirty ? "● " : "") + String(path).split("/").pop(); },
    address: function (path) { return tilde(path); },
    render: function (host, P, path, V) {
      var f = FILES[path] || (FILES[path] = { kind: "", mode: "view", dirty: false });
      if (f.kind === "html" && (f.htmlSource || f.mode === "edit")) { f.kind = ""; f.loaded = false; }
      if (!f.loaded) { f.loaded = true; loadFile(path, function () { V.redraw(); P.win.syncTitles(); }); }
      var name = String(path).split("/").pop();
      // 文本：只看、编辑是同一个编辑器（只看 = 只读），切换不重建；只有不太大的 Markdown 只看时排好版（TTU）
      var rich = f.kind === "text" && f.mode !== "edit" && /^(md|markdown|mdx)$/.test(extOf(path)) && (f.text || "").length < 150000;
      var notebook = f.kind === "text" && f.mode !== "edit" && extOf(path) === "ipynb";
      var htmlPreview = f.kind === "html" || (f.kind === "text" && isHtmlFile(path) && f.mode !== "edit" && !f.htmlSource);
      var mk = htmlPreview ? "html-preview" : notebook ? "notebook" : f.kind + (f.kind === "text" ? (rich ? ":rich" : ":code") : "");
      if (host.dataset.mode !== mk || !host.querySelector(".st-fbody")) {
        releaseFileBody(host.querySelector(".st-fbody"));
        const header = f.kind === "jsonl-pages" ? '<div class="st-file-header"><nav class="st-jsonl-pager"></nav></div>'
          : f.kind === "legacy-text" ? '<div class="st-dim st-pad">' +
            winText("只读预览 · 文件不是有效的 UTF-8，暂按 GB18030 显示。", "Read-only preview · Invalid UTF-8. Displaying as GB18030.") + '</div>' : "";
        host.innerHTML = header + '<div class="st-fbody"></div>';
        host.dataset.mode = mk;
        paneCrumbs(P);
        if (!host.bound) {
          host.bound = true;
          host.addEventListener("contextmenu", e => {
            if (e.target.closest(".st-doc")) TSU_MD.linkContextMenu(e, P);
          });
          var body0 = function () { return host.querySelector(".st-fbody") || {}; };
          host.addEventListener("click", function (e) {
            if (e.target.closest(".st-doc") && TSU_MD.openFileReference(e, P.win)) return;
            var a = e.target.closest("[data-fa]");
            if (!a) return;
            var path = V.arg, ff = FILES[path];
            if (a.dataset.fa === "edit") { ff.mode = "edit"; V.redraw(); }
            if (a.dataset.fa === "view") leaveEdit(path, function () { V.redraw(); P.win.syncTitles(); });
            if (a.dataset.fa === "save") saveFile(path, function () { V.redraw(); P.win.syncTitles(); });
            if (a.dataset.fa === "reveal" && LOC()) revealFile(path);
            if (a.dataset.fa === "retry") { ff.kind = ""; ff.loaded = false; ff.native = false; if (body0().nv) body0().nv.key = ""; V.redraw(); }
            if (a.dataset.fa === "open" && LOC()) LOC().exec({ cmd: "open " + T().shellEscape(path) }).catch(function () {});
          });
        }
      }
      var body = host.querySelector(".st-fbody");
      if (f.kind === "") { body.innerHTML = '<div class="st-dim st-pad st-fload">读取中…</div>'; return; } // 读得快的根本看不到这一行（CSS 里过 0.35 秒才淡出来）
      if (f.kind === "missing") { body.innerHTML = '<div class="st-dim st-pad">文件不存在：' + esc(tilde(path)) + "</div>"; return; }
      if (f.kind === "error") { body.innerHTML = '<div class="st-red st-pad">无法读取：' + esc(f.error) + '　<span class="st-k" data-fa="retry">重试</span></div>'; return; }
      if (f.kind === "jsonl-pages") return jsonlPages(body, host.querySelector(".st-jsonl-pager"), path, f.size);
      if (f.kind === "legacy-text") return editor(body, path, function () {}, true);
      if (f.kind === "unknown-encoding") {
        body.textContent = winText("无法识别文件编码。请使用原应用打开，或将副本转换为 UTF-8。", "Unknown text encoding. Open in the original app or convert a copy to UTF-8.");
        return;
      }
      if (f.kind === "big" || f.kind === "binary") { body.innerHTML = '<div class="st-dim st-pad">' + (f.kind === "big" ? "文件太大（" + kfmt(f.size) + "B），无法预览" : "二进制文件，无法预览") + '　<span class="st-k" data-fa="reveal">' + revealLabel() + '</span></div>'; return; }
      if (htmlPreview) {
        if (window.TSU_WEB?.native() && !window.nadosNative?.remote) return nativeFile(body, path, f, V);
        // The connected browser has no local WebKit pane. Keep the document in an opaque origin.
        if (body.htmlText !== f.text) {
          const frame = document.createElement("iframe");
          frame.className = "st-html-frame";
          frame.title = name;
          frame.sandbox = "allow-scripts";
          frame.referrerPolicy = "no-referrer";
          frame.src = URL.createObjectURL(new Blob([f.text], {type: "text/html;charset=utf-8"}));
          if (body.htmlURL) URL.revokeObjectURL(body.htmlURL);
          body.htmlURL = frame.src;
          body.htmlText = f.text;
          body.replaceChildren(frame);
        }
        return;
      }
      if (f.native) return nativeFile(body, path, f, V);
      if (f.kind === "audio") return showFileMedia(body, path, f);
      if (f.kind === "video") {
        body.classList.add("st-video-stage");
        if (!body.videoNativeFailed && window.TSU_WEB?.localVideo?.() && /^(mp4|m4v|mov)$/i.test(extOf(path))) {
          if (!body.nv) {
            const box = document.createElement("div");
            box.className = "st-nv st-video-frame";
            body.replaceChildren(box);
            const h = TSU_WEB.overlay(box, fileUrl(path), V.shown, path);
            const off = window.nadosNative.on("video.error", event => {
              if (event.id !== h.id || !box.isConnected) return;
              body.nv?.stop();
              h.close();
              body.nv = null;
              body.videoNativeFailed = true;
              showFileMedia(body, path, f);
            });
            const offSize = window.nadosNative.on("video.size", event => {
              if (event.id === h.id) sizeVideo(box, event.width, event.height);
            });
            body.nv = {box, h, stop() { offSize(); off(); }};
            box.tabIndex = 0;
            box.onkeydown = async e => {
              if (![" ", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
              e.preventDefault();
              const transport = (action, seconds) => window.nadosNative.call("video.transport", {id:h.id, action, seconds});
              if (e.key === " ") { if (!e.repeat) await transport("toggle"); return; }
              const state = await transport("state");
              if (state) await transport("seek", Math.min(state.duration, Math.max(0, state.time + (e.key === "ArrowLeft" ? -5 : 5))));
            };
          }
          return;
        }
        return showFileMedia(body, path, f);
      }
      if (f.kind === "image") return showFileImage(body, f.url);
      if (f.kind === "pdf") { body.innerHTML = '<iframe class="st-pdf" src="' + f.url + '"></iframe>'; return; }
      if (notebook) {
        if (window.TSU_WEB?.native() && window.TSU_UI_LOCAL?.dir && !window.nadosNative?.remote) return notebookLab(body, f, P, path, V);
        return notebookView(body, f, P);
      }
      if (!rich) return editor(body, path, function () { P.win.syncTitles(); }, f.mode !== "edit"); // 改没改变了：标签上的 ●、「保存」按钮跟着（不重画编辑器）
      var cw = cellW(body), cols = Math.max(24, Math.floor((body.clientWidth - 34) / cw)), light = P.win.el.classList.contains("tl"), wrapCode = getv("codeWrap") === true, top = body.scrollTop, html;
      if (body.dataset.sig === f.mtime + ":" + cols + ":" + light + ":" + (wrapCode ? 1 : 0)) return;
      body.dataset.sig = f.mtime + ":" + cols + ":" + light + ":" + (wrapCode ? 1 : 0);
      var images = [];
      try { html = window.TTU ? markdownFileHtml(f.text, path, cols, light, images, wrapCode) : esc(f.text); } catch (e) { html = esc(f.text); }
      body.innerHTML = '<pre class="terminal-style-ui st-doc' + (light ? " ttu-light" : "") + '">' + (html || '<span class="st-dim">（空文件）</span>') + "</pre>";
      if (images.length) mountMarkdownReferences(body, images, path);
      lineWheel(body, function () { var pre = body.querySelector(".st-doc"); return pre ? parseFloat(getComputedStyle(pre).lineHeight) || 0 : 0; }, function () { var pre = body.querySelector(".st-doc"); return pre ? pre.offsetTop + (parseFloat(getComputedStyle(pre).paddingTop) || 0) : 0; });
      body.scrollTop = top;
      if (f.line && !f.scrolled) { f.scrolled = true; body.scrollTop = Math.max(0, (f.line - 4) * 17); }
      if (!body.ro) { body.ro = new ResizeObserver(function () { if (FILES[path] && FILES[path].mode === "view") V.redraw(); }); body.ro.observe(body); }
    },
    detach: function (host) {
      releaseFileBody(host.querySelector(".st-fbody"));
      host.replaceChildren();
      scheduleFileTrim();
    },
    focus: function (host) { var b = host.querySelector(".st-fbody"), ed = b && b.ed; if (ed && ed.api) ed.api.focus(); else host.focus(); },
  };
  function releaseFileBody(body) {
    if (!body) return;
    const image = body.querySelector(".st-img");
    if (image) { image.disposeImage?.(); window.TSU_FILE_ZOOM?.(image, false); }
    body.disposeMedia?.();
    if (body.ro) body.ro.disconnect();
    if (body.htmlURL) URL.revokeObjectURL(body.htmlURL);
    if (body.nv?.stop) body.nv.stop();
    if (body.nv?.h) body.nv.h.close();
    var ed = body.ed;
    if (!ed) return;
    if (ed.cmpT) ed.flush();
    body.ed = null;
    ed.gutterObserver?.disconnect();
    if (ed.unassignedFont) document.fonts.delete(ed.unassignedFont);
    if (ed.api) ed.api.destroy();
    EDS[ed.path] = (EDS[ed.path] || []).filter(other => other !== ed);
    if (!EDS[ed.path].length) delete EDS[ed.path];
  }
  var trimFilesTimer = 0;
  function scheduleFileTrim() {
    if (trimFilesTimer) return;
    trimFilesTimer = setTimeout(function () {
      trimFilesTimer = 0;
      var opened = new Set(allPanes().map(p => p.program?.page === "file" && p.program.arg));
      var bytes = 0, count = 0;
      Object.keys(FILES).reverse().forEach(function (path) {
        var f = FILES[path];
        if (opened.has(path) || f.dirty || !f.kind) return;
        var size = Math.max(f.size || 0, (f.text || "").length * 2);
        if (count < 16 && bytes + size <= 16 * 1024 * 1024) { count++; bytes += size; return; }
        if (f.url) URL.revokeObjectURL(f.url);
        delete FILES[path];
      });
    }, 0);
  }
  function cellW(el) {
    var pr = document.createElement("pre");
    pr.className = "terminal-style-ui st-doc";
    pr.textContent = "0".repeat(100);
    pr.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;white-space:pre;margin:0;padding:0;border:0;left:0;top:0";
    el.appendChild(pr);
    var w = pr.getBoundingClientRect().width / 100 || 7.2;
    pr.remove();
    return w;
  }
  // 读进来：20 秒还没读完就说一声（不一直「读取中…」），能点「重试」；读完了又来的结果不要（已经超时了）
  async function readImageUrl(path, size, cancelled) {
    var parts = [];
    for (var offset = 0; offset < size;) {
      if (cancelled()) return null;
      var part = await LOC().read(path, {offset, max: Math.min(4 * 1024 * 1024, size - offset)});
      if (!part.byteLength) throw new Error("图片读取不完整");
      parts.push(part);
      offset += part.byteLength;
    }
    var ext = extOf(path);
    return cancelled() ? null : URL.createObjectURL(new Blob(parts, {type: MIME[ext] || "image/" + ext}));
  }
  function isImagePath(path) { return Object.hasOwn(IMG, extOf(path)); }
  async function referencedImageUrl(path, cancelled, onMissing) {
    if (!LOC() || !isImagePath(path)) return null;
    var stat = await LOC().stat(path);
    if (!stat && !cancelled() && SLOC()?.exec) {
      // Resolve only a known file identity, never a different image with the same name.
      const next = await renamedPath(path, FILES[path] || {});
      if (next && next !== path && isImagePath(next) && !cancelled()) {
        stat = await LOC().stat(next);
        path = next;
      }
    }
    if (cancelled()) return null;
    if (!stat) { onMissing?.(); return null; }
    if (stat.type === "dir") return null;
    return readImageUrl(path, stat.size, cancelled);
  }
  function markdownDocumentHref(href, base) {
    if (!href || (href.startsWith("#") && !/^#L\d+(?:-L?\d+)?$/i.test(href))) return href;
    try {
      if (/^[a-z]:[\\/]/i.test(href)) return TSU_MD.fileReferenceHref(decodeURI(href));
      const url = href.startsWith("~/") ? new URL(href.slice(2), fileUrl(home() + "/")) :
        new URL(href.startsWith("//") ? "https:" + href : href, base);
      if (url.protocol !== "file:") return url.href;
      if (url.host) return "";
      const line = /^#L\d+(?:-L?\d+)?$/i.test(url.hash) ? url.hash.toUpperCase() : "";
      const path = decodeURIComponent(url.pathname.replace(/%(?![\da-f]{2})/gi, "%25"));
      return TSU_MD.fileReferenceHref(path + line);
    } catch (_) { return ""; }
  }
  function replyImageHref(href, cwd) {
    const base = fileUrl(cwd.replace(/[\\/]$/, "") + "/");
    const target = markdownDocumentHref(href, base);
    return target && /^https?:\/\//i.test(target) ? target : "";
  }
  function markdownFileHtml(source, path, width, light, images, wrapCode) {
    const theme = light ? "light" : "dark";
    const base = fileUrl(path);
    const numberLink = TSU_MD.fileLinkNumberer();
    let next = 0xe000;
    const slots = new Map();
    function placeholder(slides) {
      while (source.includes(String.fromCodePoint(next))) next++;
      const mark = String.fromCodePoint(next++);
      slots.set(mark, images.length);
      images.push(slides.map(slide => ({text:slide.text, href:markdownDocumentHref(slide.href, base)})));
      return {type:"text", raw:mark, text:mark};
    }
    function prepare(tokens, lex) {
      for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];
        if (token.type === "code" && token.lang === "carousel") {
          const parts = token.text.split(/^\s*<!--\s*slide\s*-->\s*$/gm);
          const slides = parts.map(part => {
            const blocks = lex(part.trim()).filter(t => t.type !== "space");
            const inline = blocks[0]?.tokens;
            return blocks.length === 1 && inline?.length === 1 && inline[0].type === "image" ? inline[0] : null;
          });
          if (slides.every(Boolean)) {
            const slot = placeholder(slides);
            tokens[i] = {type:"paragraph", raw:slot.raw, text:slot.text, tokens:[slot]};
          } else {
            const blocks = lex(parts.join("\n\n"));
            prepare(blocks, lex);
            tokens.splice(i, 1, ...blocks);
            i += blocks.length - 1;
          }
        } else if (token.type === "image") {
          tokens[i] = placeholder([token]);
        } else {
          if (token.type === "link") token.href = numberLink(markdownDocumentHref(token.href, base));
          if (token.tokens) prepare(token.tokens, lex);
          if (token.items) prepare(token.items, lex);
          if (token.type === "table") {
            for (const cell of token.header.concat(...token.rows)) prepare(cell.tokens, lex);
          }
        }
      }
    }
    const mdSource = window.TSU_MD?.fixTableCodePipes ? TSU_MD.fixTableCodePipes(source) : source;
    const lines = TTU.markdownLines(mdSource, {width, theme, paddingX:0, lineNumbers:false, wrapCode:wrapCode !== false, blockCache:false, prepareTokens:prepare});
    const html = TSU_MD.scopeFileLinks(hlHtml(TTU.ansiToHtml(lines.join("\n"), theme, {widthOf:TTU.visibleWidth, links:true})), path);
    return slots.size ? html.replace(/<span style="display:inline-block;width:[^"]+">([^<])<\/span>/gu,
      (span, char) => slots.has(char) ? '<span class="st-doc-slot" data-slot="' + slots.get(char) + '"></span>' : span) : html;
  }

  function mountMarkdownReferences(body, groups, path) {
    for (const slot of body.querySelectorAll(".st-doc-slot")) {
      const slides = groups[Number(slot.dataset.slot)];
      if (slot.closest("a[href]")) {
        slot.replaceWith(slides.map(slide => slide.text || "图片").join(" "));
        continue;
      }
      const row = document.createElement("span");
      row.className = "st-doc-refs";
      for (const [i, slide] of slides.entries()) {
        if (!/^https?:\/\//i.test(slide.href)) {
          row.append(slide.text || "图片");
          continue;
        }
        const link = document.createElement("a");
        link.href = slide.href;
        link.textContent = slide.text || "图片";
        if (link.hash.startsWith("#vs-file:")) Object.assign(link.dataset, TSU_MD.fileLinkData(link.hash, path, "image-" + slot.dataset.slot, i));
        else { link.target = "_blank"; link.rel = "noopener noreferrer"; }
        row.append(link);
      }
      slot.replaceWith(row);
    }
  }
  function jsonlPages(body, pager, path, size) {
    if (body.jsonlPath === path && body.firstChild) return;
    body.jsonlPath = path;
    const pageBytes = 65536, margin = 4096, pages = Math.ceil(size / pageBytes);
    pager.innerHTML = '<button type="button">‹</button><input type="number" min="1"><span></span><button type="button">›</button>';
    body.innerHTML = '<div class="st-jsonl"><pre tabindex="0"></pre></div>';
    const [prev, next] = pager.querySelectorAll("button"), input = pager.querySelector("input"), text = body.querySelector("pre");
    input.max = pages;
    input.setAttribute("aria-label", "页码");
    prev.title = "上一页"; next.title = "下一页";
    pager.querySelector("span").textContent = "/ " + pages;
    let page = 0, generation = 0;
    function boundary(bytes, start) {
      const until = Math.min(bytes.length, start + margin);
      for (let i = start; i < until; i++) if (bytes[i] === 10) return i + 1;
      while (start < bytes.length && (bytes[start] & 192) === 128) start++;
      return start;
    }
    async function show(n) {
      page = Math.max(0, Math.min(pages - 1, Math.trunc(n) || 0));
      const id = ++generation, offset = page * pageBytes;
      input.value = page + 1; prev.disabled = !page; next.disabled = page === pages - 1;
      try {
        const bytes = new Uint8Array(await LOC().read(path, {offset, max: Math.min(size - offset, pageBytes + margin + 4)}));
        if (id !== generation || !text.isConnected) return;
        const start = offset ? boundary(bytes, 0) : 0;
        const end = page === pages - 1 ? bytes.length : boundary(bytes, pageBytes);
        text.textContent = new TextDecoder("utf-8", {ignoreBOM:offset !== 0}).decode(bytes.subarray(start, end));
        text.scrollTop = 0;
      } catch (e) { if (id === generation) text.textContent = String(e.message || e); }
    }
    input.onchange = () => show(input.valueAsNumber - 1);
    prev.onclick = () => show(page - 1); next.onclick = () => show(page + 1);
    show(0);
  }
  // Retain the filesystem identity across reloads so an externally renamed tab can be recovered.
  const fileRefsKey = "st-local-file-refs";
  function fileRefs() {
    try { return JSON.parse(localStorage.getItem(fileRefsKey)) || {}; } catch (_) { return {}; }
  }
  function rememberImage(path, source) {
    if (!SLOC()?.exec || (!source && fileRefs()[path])) return;
    return rememberFile(path, FILES[path], source);
  }
  function rememberFile(path, f, source = path) {
    if (!LOC()?.exec) return;
    const capture = LOC().exec({cmd: "if [ \"$(uname -s)\" = Darwin ]; then stat -f '%d:%i:%B' " + shq(source) + "; else stat -c '%d:%i:%W' -- " + shq(source) + "; fi"}).then(result => {
      const id = result.out?.trim();
      if ((f && FILES[path] !== f) || !/^\d+:\d+:\d+$/.test(id)) return;
      if (f) f.ref = id;
      const refs = fileRefs();
      if (refs[path] === id) return;
      delete refs[path];
      refs[path] = id;
      try { localStorage.setItem(fileRefsKey, JSON.stringify(Object.fromEntries(Object.entries(refs).slice(-256)))); } catch (_) {}
    }).catch(() => {});
    if (f) f.capture = capture;
    return capture;
  }
  async function renamedPath(path, f) {
    await f.capture;
    const ref = f.ref || fileRefs()[path];
    if (!ref || !/^\d+:\d+:\d+$/.test(ref)) return null;
    // macOS resolves the original vnode even when a parent directory was renamed.
    const script = `import os, sys, json
path, ref = sys.argv[1:]
dev, ino, birth = map(int, ref.split(':'))
if sys.platform == 'darwin':
 import fcntl
 fd = os.open('/.vol/%d/%d' % (dev, ino), os.O_EVTONLY)
 name = os.fsdecode(fcntl.fcntl(fd, 50, bytes(1024)).split(bytes(1))[0])
 st = os.fstat(fd)
 if int(st.st_birthtime) == birth and st.st_nlink == 1 and '.Trash' not in name.split('/') and '.Trashes' not in name.split('/'):
  print(json.dumps(name))
else:
 with os.scandir(os.path.dirname(path)) as entries:
  for entry in entries:
   if entry.inode() == ino:
    st = entry.stat(follow_symlinks=False)
    if st.st_dev == dev and st.st_nlink == 1: print(json.dumps(entry.path))
    break`;
    try {
      const result = await LOC().exec({cmd: "python3 -c " + shq(script) + " " + shq(path) + " " + shq(ref)});
      return result.code ? null : JSON.parse(result.out || "null");
    } catch (_) { return null; }
  }
  function fileRenamed(from, to) {
    if (!from || !to || from === to) return;
    const panes = allPanes().filter(p => p.program?.page === "file" &&
      (p.program.arg === from || p.program.arg.startsWith(from + "/")));
    const paths = new Set(panes.map(p => p.program.arg));
    for (const old of paths) {
      const next = to + old.slice(from.length), cached = FILES[old];
      flushEd(old);
      const group = panes.filter(p => p.program.arg === old);
      for (const p of group) {
        const host = p.program.host;
        releaseFileBody(host.querySelector(".st-fbody"));
        host.replaceChildren();
        delete host.dataset.mode;
      }
      delete FILES[old];
      if (cached?.dirty) FILES[next] = {...cached, checkPending: false, retryRenameAt: 0};
      else if (!FILES[next]?.dirty) delete FILES[next];
      for (const p of group) p.program.go(next);
      if (cached?.dirty) rememberFile(next, FILES[next]);
    }
  }
  function loadFile(path, done) {
    var f = FILES[path], over = false, t0 = Date.now();
    var fin = function () { if (over) return; over = true; clearTimeout(tm); f.loadMs = Date.now() - t0; done(); scheduleFileTrim(); };
    var tm = setTimeout(function () { if (over) return; f.kind = "error"; f.error = "读取超时（20 秒没有读完）"; f.loaded = false; fin(); }, 20000);
    LOC().stat(path).then(function (st) {
      if (over) return;
      if (!st) {
        return renamedPath(path, f).then(next => {
          if (over || FILES[path] !== f) return fin();
          if (next && next !== path) fileRenamed(path, next);
          else f.kind = "missing";
          fin();
        });
      }
      if (st.type === "dir") { f.kind = "missing"; return fin(); }
      rememberFile(path, f);
      f.mtime = st.mtime; f.size = st.size;
      var ext = extOf(path), nat = !!(window.TSU_WEB && TSU_WEB.native && TSU_WEB.native());
      // App 里：PDF（多大都行）、Office 文稿不读进页面——原生的网页视图直接读文件（见 nativeFile）
      if (nat && !window.nadosNative?.remote && isHtmlFile(path) && !f.htmlSource && f.mode !== "edit") {
        f.kind = "html";
        return fin();
      }
      if (nat && ext === "pdf") { f.kind = "pdf"; f.native = true; return fin(); }
      if (nat && OFFICE[ext]) { f.kind = "office"; f.native = true; return fin(); }
      if (mediaKind(ext)) {
        f.kind = mediaKind(ext);
        f.native = false;
        return fin();
      }
      if (IMG[ext]) {
        return (async () => {
          var url = await readImageUrl(path, st.size, () => over);
          if (!url) return;
          if (f.url) URL.revokeObjectURL(f.url);
          f.url = url;
          f.kind = "image";
          fin();
        })();
      }
      if (/^(jsonl|ndjson)$/i.test(ext) && st.size > BIG_TEXT) { f.kind = "jsonl-pages"; return fin(); }
      if (st.size > 30 * 1024 * 1024 && !IMG[ext] && ext !== "pdf") { f.kind = "big"; return fin(); }
      return LOC().read(path, ext === "pdf" ? undefined : {max: Math.max(1, st.size)}).then(function (buf) {
        if (over) return;
        var u8 = new Uint8Array(buf);
        if (ext === "pdf") { if (f.url) URL.revokeObjectURL(f.url); f.url = URL.createObjectURL(new Blob([u8], { type: "application/pdf" })); f.kind = "pdf"; return fin(); }
        for (var i = 0; i < Math.min(8000, u8.length); i++) if (u8[i] === 0) { f.kind = "binary"; return fin(); }
        // Lossy decoding followed by a normal save silently destroys the original bytes.
        // A successful fallback decode is only a guess and never grants write access.
        f.bom = u8[0] === 0xef && u8[1] === 0xbb && u8[2] === 0xbf;
        try {
          f.text = new TextDecoder("utf-8", {fatal:true}).decode(u8);
        } catch (error) {
          if (!(error instanceof TypeError)) throw error;
          f.mode = "view";
          f.text = f.saved = "";
          try {
            f.text = new TextDecoder("gb18030", {fatal:true}).decode(u8);
            f.kind = "legacy-text";
          } catch (_) { f.kind = "unknown-encoding"; }
          return fin();
        }
        if (!f.dirty) f.saved = f.text;
        f.kind = "text";
        fin();
      });
    }).catch(function (e) { if (over) return; f.kind = "error"; f.error = e.message; f.loaded = false; fin(); });
  }
  // PDF、Office：原生的网页视图直接读文件（file://；WebKit 自己的 PDF 显示，几百 MB 也只画看得见的那几页），叠在这一块上；
  //   Office 先用「快速查看」（qlmanage）生成一份预览（HTML + 附件）放在缓存里，同一个文件没改过就不再生成。标签页关了原生那块跟着关（webview.js）
  function fileUrl(p) {
    const path = String(p);
    if (/^[a-z]:[\\/]/i.test(path)) return "file:///" + path.slice(0, 2) + path.slice(2).replace(/\\/g, "/").split("/").map(encodeURIComponent).join("/");
    return "file://" + path.split("/").map(encodeURIComponent).join("/");
  }
  // Browser-connected files arrive through the file bridge in bounded reads.
  function sizeVideo(frame, w, h) {
    if (!(w > 0 && h > 0)) return;
    frame.style.aspectRatio = w + " / " + h;
    frame.style.width = "min(100cqw, " + (100 * w / h) + "cqh)";
    frame.style.height = "auto";
  }
  async function showFileMedia(body, path, file) {
    if (body.mediaFile === file && body.mediaTime === file.mtime) return;
    body.disposeMedia?.();
    const audio = file.kind === "audio", label = audio ? "音频" : "视频";
    const mime = (audio ? AUDIO_MIME : VIDEO_MIME)[extOf(path)];
    const media = document.createElement(file.kind), message = document.createElement("div");
    media.controls = true;
    if (!audio) media.playsInline = true;
    media.preload = audio ? "metadata" : "auto";
    media.className = audio ? "st-audio-player" : "st-video-frame";
    if (!audio) media.onloadedmetadata = () => sizeVideo(media, media.videoWidth, media.videoHeight);
    message.className = "st-dim st-pad";
    message.textContent = "正在读取" + label + "…";
    media.hidden = true;
    body.replaceChildren(message, media);
    let url, stream, disposed = false;
    body.mediaFile = file;
    body.mediaTime = file.mtime;
    const dispose = body.disposeMedia = () => {
      if (disposed) return;
      disposed = true;
      window.removeEventListener("pagehide", dispose);
      media.pause();
      media.removeAttribute("src");
      media.load();
      stream?.close();
      if (url) URL.revokeObjectURL(url);
    };
    window.addEventListener("pagehide", dispose);
    media.onerror = () => {
      if (disposed) return;
      media.hidden = true;
      message.hidden = false;
      message.textContent = media.error?.code === 2 ? label + "读取中断" : "当前播放器无法解码此" + label;
    };
    const localDir = !window.nadosNative?.remote && window.TSU_UI_LOCAL?.dir;
    if (localDir && LOC().proc) {
      let output = "";
      function failed() {
        if (disposed) return;
        media.hidden = true;
        message.hidden = false;
        message.textContent = "无法读取本地" + label;
      }
      stream = LOC().proc({argv: ["python3", "-I", "-S", localDir + "/studio/video_stream.py", path, mime]}, (chunk, stderr) => {
        if (disposed || stderr || media.src) return;
        output += chunk;
        if (!output.includes("\n")) return;
        const src = output.trim();
        if (!/^http:\/\/127\.0\.0\.1:\d+\/[A-Za-z0-9_-]+$/.test(src)) return failed();
        media.src = src;
        media.hidden = false;
        message.hidden = true;
      }, failed);
      stream.started.catch(failed);
      return;
    }
    try {
      const parts = [];
      for (let offset = 0; offset < file.size;) {
        const chunk = await LOC().read(path, {offset, max: Math.min(4 * 1024 * 1024, file.size - offset)});
        if (disposed || !body.isConnected) return;
        if (!chunk.byteLength) throw new Error(label + "读取不完整");
        parts.push(chunk);
        offset += chunk.byteLength;
      }
      url = URL.createObjectURL(new Blob(parts, {type: mime}));
      media.src = url;
      media.hidden = false;
      message.hidden = true;
    } catch (err) { if (!disposed) message.textContent = "无法读取" + label + "：" + err.message; }
  }
  function nativeFile(body, path, f, V) {
    var key = f.kind + ":" + f.mtime + ":" + f.size, nv = body.nv;
    if (nv && nv.key === key && nv.box.parentNode === body) { if (nv.h) nv.h.place(); return; }
    if (nv) { if (nv.h) nv.h.close(); if (nv.stop) nv.stop(); }
    body.innerHTML = '<div class="st-nv"><div class="st-nvmsg st-dim st-pad"></div></div>';
    var box = body.firstChild, msg = box.firstChild, NV = { key: key, box: box, h: null, stop: null };
    body.nv = NV;
    var shown = function () { return body.nv === NV && box.isConnected && V.shown(); };
    var show = function (url) {
      if (body.nv !== NV || !box.isConnected) return;
      NV.h = window.TSU_WEB && TSU_WEB.overlay ? TSU_WEB.overlay(box, url, shown) : null;
      if (NV.h) msg.hidden = true; else msg.textContent = "这里没法预览这种文件";
    };
    if (f.kind !== "office") return show(fileUrl(path));
    var t0 = Date.now(), tick = setInterval(function () { if (body.nv !== NV || !box.isConnected) return clearInterval(tick); msg.textContent = "正在生成预览（快速查看）… " + Math.round((Date.now() - t0) / 1000) + " 秒"; }, 1000);
    msg.textContent = "正在生成预览（快速查看）…";
    quickLook(path, f, NV).then(function (url) { clearInterval(tick); show(url); }, function (e) {
      clearInterval(tick);
      if (body.nv === NV) msg.innerHTML = '<span class="st-red">无法预览：' + esc(e.message) + '</span>　<span class="st-k" data-fa="open">用默认 App 打开</span>　<span class="st-k" data-fa="retry">重试</span>';
    });
  }
  function quickLook(path, f, NV) {
    var info = LOC().info ? LOC().info() : null, home = (info && info.home) || "", h = 0, id = path + "|" + f.mtime + "|" + f.size, q = T().shellEscape;
    for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
    var dir = home + "/Library/Caches/Vibing Studio/quicklook/" + (h >>> 0).toString(36), pv = dir + "/" + String(path).split("/").pop() + ".qlpreview";
    async function fittedSlide(url) {
      if (!/\.(pptx?|ppsx?|odp|key)$/i.test(path) || !url.endsWith("/Preview.html")) return url;
      const dst = pv + "/Preview-fit.html";
      if (!(await LOC().stat(dst))) {
        // Quick Look exports fixed-size slides. Give each page the same scale as its text and images.
        const fit = `<script>(()=>{const page=document.querySelector(".slide");if(!page)return;const width=page.offsetWidth;if(!width)return;function fit(){const scale=Math.min(1,Math.max(0.01,(document.documentElement.clientWidth-16)/width));document.body.style.zoom=scale;document.body.style.margin="0";for(const s of document.querySelectorAll(".slide")){s.style.marginLeft="auto";s.style.marginRight="auto";}}fit();window.addEventListener("resize",fit);})();</script>`;
        const result = await LOC().exec({cmd:"tmp=$(mktemp " + q(dst + ".XXXXXX") + ") && { cat " + q(pv + "/Preview.html") + " && printf '%s' " + q(fit) + "; } > \"$tmp\" && mv -f \"$tmp\" " + q(dst)});
        if (result.code) throw new Error(result.err || "无法调整幻灯片预览尺寸");
      }
      return fileUrl(dst);
    }
    // 生成好的预览：Preview.html（文稿、表格、讲演）或 Preview.pdf 等（直接看文件在不在，不起 shell）
    var pick = function () {
      var names = ["Preview.html", "Preview.pdf", "Preview.png", "Preview.jpeg", "Preview.tiff", "Preview.rtf", "Preview.txt"], i = 0;
      var next = function () { if (i >= names.length) return ""; var n = names[i++]; return LOC().stat(pv + "/" + n).then(function (st) { return st ? fileUrl(pv + "/" + n) : next(); }, next); };
      return Promise.resolve(next());
    };
    return pick().then(function (u) {
      if (u) return fittedSlide(u);
      var ac = new AbortController(), timer = setTimeout(function () { ac.abort(); }, 180000); // 三分钟还没好：不等了
      NV.stop = function () { clearTimeout(timer); ac.abort(); };
      // 标签页关了：还在生成的停掉
      var watch = setInterval(function () { if (!NV.box.isConnected) { clearInterval(watch); NV.stop(); } }, 1500);
      return LOC().exec({ cmd: "mkdir -p " + q(dir) + " && qlmanage -p -o " + q(dir) + " " + q(path) + " >/dev/null 2>&1" }, ac.signal).then(function () {
        clearInterval(watch); clearTimeout(timer);
        if (ac.signal.aborted) throw new Error("生成预览超时");
        return pick();
      }).then(function (u2) { if (!u2) throw new Error("快速查看没有生成预览"); return fittedSlide(u2); });
    });
  }
  // 代码编辑器（只看也用它，只读）：CodeMirror 6（vendor/codemirror/cm6.js，第一次打开文件时才载入）——
  //   只画看得见的行、语法树在后台分片算：几千行、几 MB 的文件打开、滚动、打字都不卡；中文输入法、撤销、⌘F 查找、括号、缩进都是它自己的。
  //   颜色、字体走页面的 CSS 变量（代码字 --st-mono、--hl-*），深浅主题跟着变。建好一次就留着：只看 ⇄ 编辑只换只读，换标签页、重画都不重建
  var BIG_TEXT = 2 * 1024 * 1024, EDS = {};
  var preT = 0;
  function prefetch(path) {
    if (!path || !LOC() || FILES[path]) return;
    var f = FILES[path] = { kind: "", mode: "view", dirty: false, loaded: true };
    loadFile(path, function () { f.pre = true; allPanes().forEach(function (p) { var pr = p.program; if (pr && pr.page === "file" && pr.arg === path && pr.redraw) { pr.redraw(); p.win.syncTitles(); } }); }); // 读到一半就点开了：读完把开着的那一页画出来
  }
  document.addEventListener("mouseover", function (e) {
    var r = e.target.closest && e.target.closest(".st-ft-row[data-i], [data-fpath]");
    clearTimeout(preT);
    if (!r) return;
    preT = setTimeout(function () { var p = r.dataset.fpath || (window.TSU_FILES && TSU_FILES.pathAt ? TSU_FILES.pathAt(r) : ""); if (p && !/\/$/.test(p)) prefetch(p); }, 150);
  }, true);
  function loadCM() {
    if (window.CM6) return Promise.resolve(window.CM6);
    return window.loadStudioLibrary("editor").then(() => window.CM6);
  }
  // 缩进跟着文件自己的：tab 缩进的用 tab；空格的看最小那一级是 2 还是 4 个
  function indentOf(text) {
    var t = 0, sp = 0, min = 0;
    String(text || "").slice(0, 400000).split("\n", 4000).forEach(function (l) { var m = /^( +|\t+)\S/.exec(l); if (!m) return; if (m[1][0] === "\t") t++; else { sp++; if (!min || m[1].length < min) min = m[1].length; } });
    return t > sp ? "\t" : min === 2 ? "  " : "    ";
  }
  // 按行滚（阻尼，同终端里的对话 live.js）：滚轮、触控板攒够一行走一行，停在整行上（上面不露半行）；设置 › 外观 › 代码滚动选「平滑」就交给原生。
  //   sc：滚动的那一块；rowH()：一行多高；pad()：第一行上面空出来的那一截（滚到最上面时留着）；axisLock：代码编辑器锁定单轴，阻止斜向误滑
  function lineWheel(sc, rowH, pad, axisLock) {
    if (!sc || sc.stLineWheel) return;
    sc.stLineWheel = true;
    var acc = 0, lockAxis = "", lockAt = 0;
    sc.addEventListener("wheel", function (e) {
      if (e.ctrlKey || e.metaKey) return;
      var dx = e.deltaX || 0, dy = e.deltaY || 0;
      if (axisLock && (dx || dy)) {
        var canX = sc.scrollWidth > sc.clientWidth + 1;
        if (!canX) {
          if (dx) { e.preventDefault(); dx = 0; if (!dy) return; }
          lockAxis = "y";
        } else {
          var now = performance.now();
          if (now - lockAt > 140) lockAxis = "";
          lockAt = now;
          if (!lockAxis) {
            var ax = Math.abs(dx), ay = Math.abs(dy);
            lockAxis = ax > 0 && (ay === 0 || ax > ay * 1.35) ? "x" : "y";
          }
          if (lockAxis === "y") dx = 0;
          else dy = 0;
        }
      }
      if (!dy) {
        if (axisLock && dx) {
          var h0 = rowH() || 18;
          var unitX0 = e.deltaMode === 1 ? h0 : e.deltaMode === 2 ? sc.clientWidth : 1;
          e.preventDefault();
          sc.scrollLeft += dx * unitX0;
        }
        return;
      }
      if (getv("codeScroll") === "smooth") {
        if (axisLock ? (e.deltaX !== 0) : (dx && e.deltaMode === 0)) {
          e.preventDefault();
          var h1 = rowH() || 18;
          var unitY1 = e.deltaMode === 1 ? h1 : e.deltaMode === 2 ? sc.clientHeight : 1;
          var unitX1 = e.deltaMode === 1 ? h1 : e.deltaMode === 2 ? sc.clientWidth : 1;
          sc.scrollBy(dx * unitX1, dy * unitY1);
        }
        return;
      }
      var h = rowH(), p0 = pad ? pad() : 0;
      if (!(h > 0)) return;
      e.preventDefault();
      if (dx) {
        const unitX = e.deltaMode === 1 ? h : e.deltaMode === 2 ? sc.clientWidth : 1;
        sc.scrollLeft += dx * unitX;
      }
      var px = e.deltaMode === 1 ? dy * h : e.deltaMode === 2 ? dy * sc.clientHeight : dy;
      if (Math.sign(px) !== Math.sign(acc)) acc = 0;
      acc += px;
      var rows = Math.trunc(acc / h);
      if (!rows) return;
      acc -= rows * h;
      // 现在停在第几行（最上面那一截空白算第 0 格），走 rows 行；到头了让浏览器自己夹住
      var k = sc.scrollTop <= p0 / 2 ? 0 : Math.round((sc.scrollTop - p0) / h);
      k = Math.max(0, k + rows);
      sc.scrollTop = k ? p0 + k * h : 0;
    }, { passive: false });
  }
  function editor(body, path, onDirty, ro) {
    var f = FILES[path], old = body.ed;
    if (old && old.path === path && old.root.parentNode === body) { old.sync(ro); return old; }
    body.innerHTML = '<div class="st-ed st-cm"></div>';
    var root = body.firstChild, ED = { path: path, root: root, api: null, seen: null, quiet: false, cmpT: 0 };
    body.ed = ED;
    (EDS[path] = (EDS[path] || []).filter(function (x) { return x.root.isConnected; })).push(ED);
    // 改了：马上标 ●、出「保存」；停手 250ms 再整篇比一次（改回原样了 ● 就去掉）
    var flush = function () {
      clearTimeout(ED.cmpT); ED.cmpT = 0;
      if (!ED.api) return;
      f.text = ED.seen = ED.api.text();
      var d = f.text !== f.saved;
      if (d !== f.dirty) { f.dirty = d; onDirty(); }
      (EDS[path] || []).forEach(function (x) { if (x !== ED && x.root.isConnected) x.sync(); }); // 同一个文件还开在别的格子里：跟着换
    };
    ED.flush = flush;
    ED.sync = function (r) {
      if (r !== undefined && r !== ro) { ro = r; if (ED.api) { ED.api.setReadOnly(ro); if (!ro) ED.api.focus(); } }
      if (!ED.api) return;
      if (ED.cmpT) return flush();
      if (f.text !== ED.seen) { ED.quiet = true; ED.seen = f.text; ED.api.setText(f.text || ""); ED.quiet = false; }
      if (f.line && !f.scrolled) { f.scrolled = true; ED.api.gotoLine(f.line); }
    };
    var t0 = Date.now();
    // 编辑器已经载入了：当场建（不等下一轮——那一帧是空白的，点一下就闪一下）
    var withCM = function (fn, fail) { if (window.CM6) { try { fn(window.CM6); } catch (e) { fail(e); } } else loadCM().then(fn, fail); };
    withCM(function (CM) {
      if (body.ed !== ED || !root.isConnected) return;
      var text = f.text || "";
      var plainText = /\.txt$/i.test(path);
      var shouldWrap = function () { return plainText || getv("codeWrap") === true; };
      var wrapInit = shouldWrap();
      root.classList.toggle("st-wrap-text", wrapInit);
      ED.applyWrap = function () {
        var on = shouldWrap();
        root.classList.toggle("st-wrap-text", on);
        if (ED.api && ED.api.view) {
          ED.api.view.dom.classList.toggle("st-fixed-lines", !on && CSS.supports("block-size", "1lh"));
          if (on) ED.api.view.scrollDOM.scrollLeft = 0;
          ED.api.view.requestMeasure();
        }
      };
      ED.seen = text;
      // 编辑器放进影子 DOM：整页几千条样式规则不再一条条去配 CodeMirror 每次新画出来的几千个元素——快速滚动时每次重算样式从 20ms 左右降到几 ms。
      //   颜色、字体走继承下来的 CSS 变量（--st-* / --hl-*）；行号藏不藏看 --st-cm-gut（html.st-noln 设，studio.css）
      var mount = root;
      if (root.attachShadow) {
        var sh = root.shadowRoot || root.attachShadow({ mode: "open" });
        sh.innerHTML = "<style>" + CM_SHADOW_CSS + '</style><div class="st-cmin"></div>';
        mount = sh.lastChild;
      }
      if (/Mac/.test(navigator.platform)) {
        // WebKit otherwise searches installed fonts synchronously while measuring a new viewport.
        // Restrict the last-resort face to unassigned code points so it cannot replace real glyphs.
        const ranges = new Set();
        for (const match of text.matchAll(/\p{Cn}/gu)) ranges.add("U+" + match[0].codePointAt(0).toString(16));
        if (ranges.size && window.FontFace) {
          ED.unassignedFont = new FontFace("Studio Unassigned", 'local("LastResort")', { unicodeRange: [...ranges].join(",") });
          document.fonts.add(ED.unassignedFont);
          ED.unassignedFont.load().catch(() => {});
        }
        root.style.setProperty("--st-editor-fonts", 'var(--st-mono),"Apple Symbols","Apple Color Emoji","Zapf Dingbats","Studio Unassigned"');
      }
      ED.api = CM.create(mount, {
        text: text, name: path, readOnly: ro, wrap: wrapInit, plain: plainText || text.length > BIG_TEXT, indent: indentOf(text), crlf: /\r\n/.test(text.slice(0, 200000)),
        line: f.line && !f.scrolled ? f.line : 0,
        onChange: function () { if (ED.quiet) return; if (!f.dirty) { f.dirty = true; onDirty(); } clearTimeout(ED.cmpT); ED.cmpT = setTimeout(flush, 250); },
        onSave: function () { saveFile(path, onDirty); },
      });
      if (f.line && !f.scrolled) f.scrolled = true;
      var cmv = ED.api.view;
      const gutter = cmv.scrollDOM.querySelector(".cm-gutters-before");
      if (gutter) {
        ED.gutterObserver = new ResizeObserver(function () {
          const width = gutter.getBoundingClientRect().width + "px";
          if (cmv.scrollDOM.style.getPropertyValue("--st-gutter-width") !== width) cmv.scrollDOM.style.setProperty("--st-gutter-width", width);
        });
        ED.gutterObserver.observe(gutter);
      }
      var cmPad = -1; // 第一行上面那一截（主题里写死的 8px）：量一次就记着——每一下滚轮都去量会逼着重算样式
      lineWheel(cmv.scrollDOM, function () { return cmv.defaultLineHeight; }, function () { if (cmPad < 0) cmPad = parseFloat(getComputedStyle(cmv.contentDOM).paddingTop) || 0; return cmPad; }, true); // 只看、编辑一样；代码编辑器锁定单轴防斜滑
      // 字给编辑器：别的快捷键（⌘ 开头的除外）不往外冒
      root.addEventListener("keydown", function (e) { if (!e.metaKey) e.stopPropagation(); });
      if (!ro && document.activeElement && root.closest(".tpane") && root.closest(".tpane").contains(document.activeElement)) ED.api.focus();
      ED.openMs = Date.now() - t0;
    }, function (e) { if (body.ed === ED) (root.shadowRoot || root).innerHTML = '<div class="st-red st-pad">' + esc(e.message) + "</div>"; });
    return ED;
  }
  // 影子 DOM 里编辑器用的那几条（外面 studio.css 的规则进不来）
  var CM_SHADOW_CSS = ":host{display:block}.st-cmin,.cm-editor{height:100%}.cm-scroller{overscroll-behavior-x:none;-webkit-user-select:text;user-select:text}" +
    ".cm-editor{contain:layout style}" +
    ".cm-editor.st-fixed-lines .cm-line{block-size:1lh}" +
    ".cm-editor .cm-scroller{font-family:var(--st-editor-fonts,var(--st-mono))!important}" +
    ".cm-editor .cm-content{padding-top:0!important}.cm-gutters{display:var(--st-cm-gut,flex)!important}.cm-editor .cm-content .cm-line{padding-left:var(--st-cm-pl,4px)}" +
    ".cm-editor .cm-gutters{background-color:var(--st-bg)!important}" +
    ".cm-editor .cm-lineNumbers .cm-gutterElement{font-family:var(--st-path-font);font-size:var(--st-path-size);font-weight:400;font-variant-numeric:tabular-nums;color:var(--st-dim)}" +
    ".cm-editor .cm-lineNumbers .cm-gutterElement:is(.cm-activeLineGutter,.cm-selLineGutter){color:var(--st-fg)}" +
    "@media (hover:hover){.cm-scroller::-webkit-scrollbar{display:block;width:10px;height:10px}" +
    ".cm-scroller::-webkit-scrollbar-track,.cm-scroller::-webkit-scrollbar-corner{background:var(--st-bg)}" +
    ".cm-scroller::-webkit-scrollbar-track:horizontal{margin-left:var(--st-gutter-width,0px)}" +
    ".cm-scroller:hover{--st-editor-thumb:var(--st-dim)}" +
    ".cm-scroller::-webkit-scrollbar-thumb{background:var(--st-editor-thumb,transparent);border:2px solid transparent;background-clip:padding-box;border-radius:5px}}" +
    ":host(.st-wrap-text) .cm-editor .cm-content{min-width:0;flex-shrink:1;white-space:break-spaces;overflow-wrap:anywhere;word-break:break-word}" +
    ".st-red{color:var(--st-red)}.st-pad{padding:12px 14px}";
  // 存：then() 存好了；fail() 没存成（写不进去、外面改过了你又选了不覆盖）
  function saveFile(path, then, fail) {
    var f = FILES[path];
    if (!f || f.kind !== "text") { if (fail) fail(); return; }
    flushEd(path);
    var text = f.text;
    LOC().stat(path).then(async function (st) {
      if (!st) {
        const next = await renamedPath(path, f);
        if (next && next !== path && FILES[path] === f) {
          fileRenamed(path, next);
          return saveFile(next, then, fail);
        }
        if (FILES[path] !== f) { if (fail) fail(); return; }
      }
      var go = function () {
        return LOC().write(path, f.bom ? "\uFEFF" + text : text).then(function () {
          f.saved = text; f.dirty = f.text !== text;
          rememberFile(path, f);
          return LOC().stat(path).then(function (s2) { f.mtime = s2 ? s2.mtime : Date.now(); if (then) then(); });
        }, function (e) { if (window.TSU_DESK && TSU_DESK.alert) TSU_DESK.alert({ title: "无法保存", message: e.message, icon: "caution" }); if (fail) fail(); });
      };
      if (st && f.mtime && st.mtime > f.mtime + 1 && window.TSU_DESK && TSU_DESK.alert) TSU_DESK.alert({ title: "文件已在外部被修改", message: "文件在打开后被其他程序（可能是 Agent）修改。要用当前内容覆盖吗？", icon: "caution", buttons: [{ label: "取消", role: "cancel", run: function () { if (fail) fail(); } }, { label: "覆盖", role: "default", run: go }] });
      else go();
    }, function () { if (fail) fail(); });
  }
  // 编辑器里刚打的字（停手 250ms 才并进 FILES）：存、问之前先并进去
  function flushEd(path) { (EDS[path] || []).forEach(function (x) { if (x.cmpT && x.flush) x.flush(); }); }
  // 改了没存：问一声（同 VS Code 在 Mac 上的那个）——粗体一行标题、一行淡的说明、三个按钮：不保存（左）· 取消 · 保存（蓝，默认）；
  //   不带图标（不要 App 图标、星号）。键：回车 = 保存，Esc = 取消，⌘D = 不保存；点外面不算。→ Promise "save" | "discard" | "cancel"
  function askSave(path) {
    var name = String(path).split("/").pop();
    return new Promise(function (resolve) {
      var box = document.createElement("div");
      box.className = "st-savedlg";
      box.setAttribute("role", "alertdialog");
      // 按钮都靠右：保存（蓝，默认）· 不保存（最危险的放中间）· 取消；右上角还有一个 ×（取消有两个入口）
      box.innerHTML = '<button type="button" class="sd-x" data-r="cancel" title="取消" aria-label="取消"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg></button>' +
        '<div class="sd-title"></div><div class="sd-msg">如果不保存，你的更改将丢失。</div>' +
        '<div class="sd-btns"><span class="sd-fill"></span><button type="button" class="sd-yes" data-r="save">保存</button><button type="button" data-r="discard">不保存</button><button type="button" data-r="cancel">取消</button></div>';
      box.querySelector(".sd-title").textContent = "是否要保存对「" + name + "」的更改？";
      var M = modalOpen(box, { cls: "st-modal-save" });
      var done = function (r) { if (!M) return; var m = M; M = null; window.removeEventListener("keydown", key, true); modalClose(m); resolve(r); };
      var key = function (e) {
        if (!M || MODALS[MODALS.length - 1] !== M) return;
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); done("cancel"); }
        else if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); e.stopPropagation(); done("save"); }
        else if (e.metaKey && e.code === "KeyD") { e.preventDefault(); e.stopPropagation(); done("discard"); }
      };
      window.addEventListener("keydown", key, true);
      box.addEventListener("click", function (e) { var b = e.target.closest("[data-r]"); if (b) done(b.dataset.r); });
      setTimeout(function () { var b = box.querySelector(".sd-yes"); if (b && M) b.focus({ preventScroll: true }); }, 0);
    });
  }
  // 编辑完了切回只看：改了没存的先问（保存了再切 / 不保存就丢掉改动再切 / 取消就还在编辑）
  function leaveEdit(path, then) {
    var f = FILES[path];
    if (!f) return;
    var fin = function () { f.mode = "view"; if (then) then(); };
    flushEd(path);
    if (!f.dirty) return fin();
    askSave(path).then(function (r) {
      if (r === "save") saveFile(path, fin);
      else if (r === "discard") { f.text = f.saved; f.dirty = false; fin(); }
    });
  }
  // 要关的标签页 / 窗格 / 窗口里有改了没存的文件：一个一个问（保存 / 不保存 / 取消）；都答好了才 go()，取消了、没存成就不关
  //   同一个文件还开在别的（这次不关的）标签页里：不问（改动还在那边）。stop()：取消了 / 没存成（可不给）
  function askUnsaved(panes, go, stop) {
    var closing = (panes || []).filter(Boolean), paths = [];
    closing.forEach(function (p) { var pr = p.program; if (pr && pr.page === "file") flushEd(pr.arg); });
    closing.forEach(function (p) { var pr = p.program; if (pr && pr.page === "file" && FILES[pr.arg] && FILES[pr.arg].dirty && paths.indexOf(pr.arg) < 0) paths.push(pr.arg); });
    if (!paths.length) return go();
    var others = allPanes().filter(function (p) { return closing.indexOf(p) < 0 && !p.closed; });
    paths = paths.filter(function (path) { return !others.some(function (p) { return p.program && p.program.page === "file" && p.program.arg === path; }); });
    var next = function (i) {
      if (i >= paths.length) return go();
      var path = paths[i], f = FILES[path];
      if (!f || !f.dirty) return next(i + 1);
      askSave(path).then(function (r) {
        if (r === "save") saveFile(path, function () { next(i + 1); }, function () { if (stop) stop(); });
        else if (r === "discard") { f.text = f.saved; f.dirty = false; next(i + 1); }
        else if (stop) stop();
      });
    };
    next(0);
  }
  // 只看的文件在别处改了（agent 正在写）：跟着重新读
  setInterval(function () {
    if (!LOC() || document.hidden) return;
    allPanes().forEach(function (p) {
      var pr = p.program;
      if (!pr || pr.page !== "file" || p.win.ws.active !== p) return;
      var f = FILES[pr.arg];
      if (!f || !f.kind || f.checkPending) return;
      const path = pr.arg;
      f.checkPending = true;
      LOC().stat(path).then(async st => {
        if (FILES[path] !== f || pr.arg !== path) return;
        if (!st) {
          if (Date.now() < (f.retryRenameAt || 0)) return;
          f.retryRenameAt = Date.now() + 5000;
          const next = await renamedPath(path, f);
          if (FILES[path] !== f || pr.arg !== path) return;
          if (next && next !== path) fileRenamed(path, next);
          else if (f.mode === "view" && !f.dirty && f.kind !== "missing") {
            f.kind = "missing";
            pr.redraw();
          }
        } else if (f.mode === "view" && (st.mtime !== f.mtime || f.kind === "missing")) {
          f.scrolled = true;
          loadFile(path, () => pr.redraw());
        }
      }).catch(() => {}).finally(() => { f.checkPending = false; });
    });
  }, 1500);
  // ---- 在访达里用这个 App 打开的（「打开方式 › Vibing Studio」、拖到 Dock 图标上；原生 AppDelegate 记着）：文件在编辑区打开，文件夹在访达页里打开 ----
  function openPending() {
    if (!window.nadosNative || !LOC()) return;
    nadosNative.call("open.pending").then(function (paths) {
      var tw = T() && T().front ? T().front() : null;
      if (!tw || !Array.isArray(paths) || !paths.length) return;
      openPaths(tw, paths);
    }, function () { /* 老版本的 App 没有这一条 */ });
  }
  // 打开几个路径：文件在编辑区打开，文件夹在访达页里打开（「打开方式」、从访达拖到不是对话、不是终端的地方都走这里）
  function openPaths(tw, paths) {
    if (!tw || !LOC()) return;
    paths.forEach(p => openFile(tw, p));
  }
  window.addEventListener("nados-native", function (e) { var d = e.detail || {}; if (d.type === "open-files") openPending(); });
  setTimeout(openPending, 2500); // 刚启动（从访达里打开文件把 App 叫起来的）：窗口恢复完再来取
  function explorerPath(p) {
    var h = home();
    if (["win32","windows"].includes(LOC()?.info()?.platform)) {
      p = p.replace(/\\/g,"/").replace(/^\/?([a-z]):(?:\/|$)/i, (_, d) => "/" + d.toLowerCase() + "/");
      if (p.startsWith("//")) return p;
    }
    return p === "/" ? "/" : h && p === h ? "~" : h && p.startsWith(h + "/") ? "~" + p.slice(h.length) : p.replace(/^\/+/, "");
  }
  function showFileImage(body, url) {
    if (body.querySelector(".st-img img")?.src === url) return;
    body.querySelector(".st-img")?.disposeImage?.();
    const view = document.createElement("div"), img = new Image();
    view.className = "st-img";
    img.alt = "";
    const surface = document.createElement("div");
    surface.className = "st-img-surface";
    const canvas = document.createElement("div");
    canvas.className = "st-img-canvas";
    surface.append(img);
    canvas.append(surface);
    view.append(canvas);
    body.replaceChildren(view);
    let gestureWidth = 0, targetWidth = 0, renderedWidth = 0;
    let frame = 0, previousTime = 0, anchor;
    function fit() {
      if (targetWidth || !img.naturalWidth || !view.clientWidth || !view.clientHeight) return;
      const scale = Math.min(1, view.clientWidth / img.naturalWidth, view.clientHeight / img.naturalHeight);
      renderedWidth = img.naturalWidth * scale;
      surface.style.width = renderedWidth + "px";
      surface.style.height = img.naturalHeight * scale + "px";
      img.style.transform = "scale(" + scale + ")";
    }
    const resize = new ResizeObserver(fit);
    resize.observe(view);
    img.addEventListener("load", fit, {once:true});
    view.disposeImage = () => { resize.disconnect(); cancelAnimationFrame(frame); };
    function width() { return targetWidth || img.getBoundingClientRect().width; }
    function draw(time) {
      frame = 0;
      if (!view.isConnected) return;
      const elapsed = previousTime ? Math.min(50, time - previousTime) : 16;
      previousTime = time;
      // Smooth sparse wheel ticks while tracking continuous pinch updates.
      const fraction = 1 - Math.exp(-elapsed / 28);
      renderedWidth += (targetWidth - renderedWidth) * fraction;
      if (Math.abs(targetWidth - renderedWidth) < 0.35) renderedWidth = targetWidth;
      const scale = renderedWidth / img.naturalWidth;
      const height = img.naturalHeight * scale;
      surface.style.width = renderedWidth + "px";
      surface.style.height = height + "px";
      img.style.transform = "scale(" + scale + ")";
      // Auto margins center each fitting axis. On an overflowing axis the
      // scroll range is exactly the image extent, so the anchor stops at its edge.
      canvas.style.width = "max(100%, " + renderedWidth + "px)";
      canvas.style.height = "max(100%, " + height + "px)";
      view.scrollTo(anchor.u * renderedWidth - anchor.x, anchor.v * height - anchor.y);
      if (renderedWidth !== targetWidth) frame = requestAnimationFrame(draw);
      else previousTime = 0;
    }
    function zoom(target, x, y) {
      if (!img.naturalWidth || !Number.isFinite(target) || !(target > 0)) return;
      const rect = img.getBoundingClientRect(), box = view.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      edgeX = edgeY = 0;
      const fitScale = view.clientWidth && view.clientHeight
        ? Math.min(1, view.clientWidth / img.naturalWidth, view.clientHeight / img.naturalHeight) : 1;
      const fitW = img.naturalWidth * fitScale;
      const maxNat = Math.max(img.naturalWidth, img.naturalHeight || 1);
      const viewSpan = Math.max(view.clientWidth, view.clientHeight);
      const minLong = viewSpan ? Math.max(96, Math.min(180, viewSpan * 0.18)) : 120;
      const minWidth = Math.max(1, Math.min(fitW, img.naturalWidth * (minLong / maxNat)));
      targetWidth = Math.max(minWidth, Math.min(img.naturalWidth * 16, target));
      anchor = { u: (x - rect.left) / rect.width, v: (y - rect.top) / rect.height,
        x: x - box.left, y: y - box.top };
      if (!frame) frame = requestAnimationFrame(draw);
    }
    let edgeX = 0, edgeY = 0, lastWheel = -Infinity;
    view.pan = (dx, dy, began, momentum) => {
      if (began || (!momentum && (dx * edgeX < 0 || dy * edgeY < 0))) edgeX = edgeY = 0;
      if ((!dx && !dy) || edgeX || edgeY) return;
      if (frame) {
        cancelAnimationFrame(frame);
        frame = previousTime = 0;
        targetWidth = renderedWidth;
      }
      // Clip the whole motion vector at the first boundary it crosses.
      // An axis on which the entire image fits has no travel to constrain.
      const untilEdge = (delta, pos, max) => !delta || max <= 0 ? Infinity :
        Math.max(0, (delta > 0 ? max - pos : -pos) / delta);
      const x = untilEdge(dx, view.scrollLeft, view.scrollWidth - view.clientWidth);
      const y = untilEdge(dy, view.scrollTop, view.scrollHeight - view.clientHeight);
      const fraction = Math.min(1, x, y);
      view.scrollBy(dx * fraction, dy * fraction);
      if (x === fraction) edgeX = Math.sign(dx);
      if (y === fraction) edgeY = Math.sign(dy);
    };
    view.magnify = e => zoom(width() * (1 + e.delta), e.x, e.y);
    view.addEventListener("pointerenter", () => window.TSU_FILE_ZOOM?.(view, true));
    view.addEventListener("pointerleave", () => window.TSU_FILE_ZOOM?.(view, false));
    view.addEventListener("wheel", e => {
      if (!e.ctrlKey && !e.metaKey && e.deltaMode === 0) {
        e.preventDefault();
        view.pan(e.deltaX, e.deltaY, e.timeStamp - lastWheel > 140, false);
        lastWheel = e.timeStamp;
        return;
      }
      e.preventDefault();
      if (gestureWidth) return;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? view.clientHeight : 1;
      zoom(width() * Math.exp(-Math.max(-200, Math.min(200, e.deltaY * unit)) * .006), e.clientX, e.clientY);
    }, {passive:false});
    view.addEventListener("gesturestart", e => { e.preventDefault(); gestureWidth = width(); }, {passive:false});
    view.addEventListener("gesturechange", e => {
      e.preventDefault();
      if (gestureWidth) zoom(gestureWidth * e.scale, e.clientX, e.clientY);
    }, {passive:false});
    view.addEventListener("gestureend", e => { e.preventDefault(); gestureWidth = 0; }, {passive:false});
    img.src = url;
  }
  function openWithItems(apps, open, choose) {
    const t = (zh, en) => enUI() ? en : zh;
    const rows = [];
    for (const app of apps) {
      if (rows.length === 1 && apps[0].default) rows.push({sep:true});
      rows.push({label:app.name.replace(/\.app$/i, "") + (app.default ? t("（默认）", " (default)") : ""),
        file:app.path, run:() => open(app.path)});
    }
    if (!rows.length) rows.push({label:t("默认应用", "Default App"), sym:"macwindow", run:() => open("")});
    rows.push({sep:true}, {label:t("其他…", "Other…"), run:choose});
    return rows;
  }
  function revealFile(path) {
    const N = window.nadosNative;
    const caps = NM.cmds;
    if (N && (caps.includes("fs.reveal") || ["windows","linux"].includes(N.platform))) {
      return N.call("fs.reveal", {path}).catch(e => toast(e.message));
    }
    return LOC().exec({cmd:"open -R " + shq(path)}).then(r => { if (r.code) toast(r.err); });
  }
  function revealLabel() {
    return (window.nadosNative?.platform === "windows" || LOC()?.info()?.platform === "win32") ? winText("在文件资源管理器中显示","Show in File Explorer") : "在访达中显示";
  }
  async function openFile(tw, path, o) {
    if (!path) return;
    if (window.nadosNative?.platform === "macos" && /^\/.*\.app\/?$/i.test(path) && LOC() && window.TSU_LOCAL) {
      return revealFile(path);
    }
    if (/\.rdp$/i.test(path) && window.TSU_RDP && TSU_RDP.native()) return TSU_RDP.openFile(path, tw); // 远程桌面的连接文件（拖进来、用它打开）：直接连
    if (!termapp() || !LOC()) { if (window.TSU_IDE && TSU_IDE.open) TSU_IDE.open(path); return; } // 网页桌面：交给编辑器
    if (path.startsWith("~/")) path = home() + path.slice(1);
    var st = await LOC().stat(path).catch(() => null);
    if (!st) {
      const ref = path.match(/^(.*?)(?::([1-9]\d*)(?::[1-9]\d*)?|#L([1-9]\d*)(?:-L?[1-9]\d*)?)$/);
      if (ref) {
        const target = await LOC().stat(ref[1]).catch(() => null);
        if (target?.type === "file") {
          path = ref[1];
          o = { ...o, line: o?.line || Number(ref[2] || ref[3]) };
          st = target;
        }
      }
    }
    if (st && st.type === "dir") return openPage(tw, "explorer", explorerPath(path));
    var f = FILES[path];
    if (f && isHtmlFile(path) && !o?.line && !f.dirty && !allPanes().some(p => !p.closed && p.program?.page === "file" && p.program.arg === path)) {
      f.mode = "view";
      f.htmlSource = false;
      if (f.kind === "big") { f.loaded = false; f.kind = ""; }
    }
    if (f && o && o.line) { f.line = o.line; f.scrolled = false; }
    if (!f) FILES[path] = { kind: "", mode: "view", dirty: false, line: (o && o.line) || 0 };
    if (o?.line && isHtmlFile(path)) FILES[path].htmlSource = true;
    if (!FILES[path].loaded && st?.type === "file" && mediaKind(extOf(path))) {
      const video = FILES[path];
      video.kind = mediaKind(extOf(path));
      video.loaded = true;
      video.mtime = st.mtime;
      video.size = st.size;
      if (!video.capture) rememberFile(path, video);
    }
    const pane = openPage(tw, "file", path);
    if (pane && st?.type === "file") window.TSU_BROWSER?.recordFile(path, pane.title());
    if (f && o?.line) pane?.program?.redraw?.();
    if (st?.type === "file") return pane;
  }

  // ======== 命令面板（⇧⌘P）、快速打开（⌘P）：同 Claude Code 的斜杠菜单的样子 ========
  var CMDS = [];
  function command(id, o) { CMDS = CMDS.filter(function (c) { return c.id !== id; }); o.id = id; if (o.when0 === undefined && o.scope) o.when0 = o.scope; CMDS.push(o); }
  // 命令面板、快速选择、自定义布局：VS Code、Claude App 风格里放进模态层——底下整个 App 点不到、Tab 出不去，点外面 / Esc 关、焦点还回去；
  //   页面上的原生网页被它盖住就藏起来（webview.js 的 OVER 里有 .st-modal）。macOS、Pure Terminal 照旧放在窗口里
  var PAL = null; // 现在开着的那一个：{ box, close, M }
  function palHost(tw, box, close) {
    if (PAL && PAL.box !== box) PAL.close();
    if (root.classList.contains("st-os-vscode") || root.classList.contains("st-os-claude")) { PAL = { box: box, close: close, M: modalOpen(box, { cls: "st-modal-pal", onBackdrop: function () { close(); } }) }; palPlace(box); Promise.resolve().then(function () { palPlace(box); }); return; } // 调用的那边这一轮里才填列表：填完（画之前）再按真的高度摆一次
    tw.el.appendChild(box);
    PAL = { box: box, close: close, M: null };
  }
  // 快速输入摆在哪（同 VS Code）：「顶部」——上沿和窗口顶上那一条（地址框）的上沿齐，盖住标题栏，不是落在标签行上；
  //   「居中」——按这个框打开时真的高度上下居中（命令面板、配色、高亮配色带代码样例、自定义布局高矮都不一样，不再一律 24%）；开着时打字筛选变矮，位置不跟着跳
  function palPlace(box) {
    if (!box.isConnected) return;
    var bar = document.querySelector("#win .bar"), br = bar && bar.getClientRects().length ? bar.getBoundingClientRect() : null;
    var addr = bar && bar.querySelector(".ts-addr"), ar = addr && addr.getClientRects().length ? addr.getBoundingClientRect() : null;
    var H = window.innerHeight, h = box.offsetHeight, top;
    if (getv("quickInput") === "center") top = Math.max(br ? br.bottom + 6 : 8, Math.round((H - h) / 2));
    else top = ar && ar.height ? ar.top : br ? br.top + 4 : 4;
    if (top + h > H - 6) top = Math.max(4, H - 6 - h); // 放不下：往上挪，底边留一点
    box.style.top = Math.round(top) + "px";
  }
  function palDone(box) { if (!PAL || PAL.box !== box) return; var M = PAL.M; PAL = null; if (M) modalClose(M); }
  function palette(tw, mode) {
    tw = tw || (T() && T().front());
    if (!tw) return;
    var box = document.createElement("div"), q0 = mode === "cmd" ? ">" : "", sel = 0, items = [];
    box.className = "st-palette terminal-style-ui";
    box.innerHTML = '<div class="st-pin"><span class="st-lav">❯</span><input spellcheck="false" autocomplete="off" placeholder="' + (mode === "cmd" ? "输入命令" : "搜索会话、Agent、文件或输入网址（输入 > 以运行命令）") + '"></div><div class="st-plist"></div>';
    palHost(tw, box, function () { close(); });
    var input = box.querySelector("input"), listEl = box.querySelector(".st-plist");
    input.value = q0;
    function compute() {
      var v = input.value, isCmd = v[0] === ">", q = (isCmd ? v.slice(1) : v).trim().toLowerCase();
      if (isCmd) items = CMDS.filter(function (c) { return !c.when || c.when(tw); }).filter(function (c) { return !q || c.title.toLowerCase().indexOf(q) >= 0 || c.id.indexOf(q) >= 0; }).map(function (c) { return { title: c.title, meta: c.keys || "", run: function () { c.run(tw); } }; });
      else items = (window.TSU_BROWSER && TSU_BROWSER.suggest ? TSU_BROWSER.suggest(q || "") : []).map(function (s) { return { title: s.title, meta: s.url || s.go || "", run: function () { TSU_BROWSER.go(s.url || s.go, null); } }; });
      if (!isCmd && !q) items = (window.TSU_BROWSER && TSU_BROWSER.recent ? TSU_BROWSER.recent(12) : []).map(function (h) { return { title: h.title, meta: h.url, run: function () { TSU_BROWSER.go(h.url, null); } }; });
      if (!isCmd && q && !items.length && /^(~|\/|https?:|[\w-]+\.code)/.test(q)) items = [{ title: "打开 " + input.value.trim(), meta: "", run: function () { TSU_BROWSER.go(input.value.trim(), null); } }];
      sel = Math.min(sel, Math.max(0, items.length - 1));
      listEl.innerHTML = items.slice(0, 14).map(function (it, i) { return '<div class="st-prow' + (i === sel ? " on" : "") + '" data-i="' + i + '"><span class="st-ptr">' + (i === sel ? "❯" : " ") + '</span><span class="st-cut st-pt">' + esc(it.title) + '</span><span class="st-pkey">' + esc(it.meta) + "</span></div>"; }).join("") || '<div class="st-dim st-prow">  无匹配结果</div>';
    }
    var close = function () { palDone(box); box.remove(); var P = tw.ws.active; if (P) P.focus(); };
    var run = function (i) { var it = items[i]; close(); if (it) it.run(); };
    input.addEventListener("input", function () { sel = 0; compute(); });
    input.addEventListener("keydown", function (e) {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); compute(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, sel - 1); compute(); }
      else if (e.key === "Enter") { e.preventDefault(); run(sel); }
      else if (e.key === "Escape") { e.preventDefault(); close(); }
      e.stopPropagation();
    });
    listEl.addEventListener("mousedown", function (e) { var r = e.target.closest("[data-i]"); if (r) { e.preventDefault(); run(+r.dataset.i); } });
    input.addEventListener("blur", function () { setTimeout(function () { if (document.contains(box) && document.activeElement !== input && !(document.activeElement && box.contains(document.activeElement))) close(); }, 150); });
    compute();
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }

  // ======== 终端里的路径：⌘ 点一下在编辑区打开 ========
  var PATH_RE = /(?:~|\.{1,2})?\/[^\s'"`<>|()\[\]{}:,;]+(?::\d+(?::\d+)?)?|(?:[\w.@-]+\/)*[\w@-][\w.@-]*\.[A-Za-z][\w]{0,9}(?::\d+(?::\d+)?)?/g;
  function fileLinks(term, P) {
    if (!term.registerLinkProvider || !LOC()) return;
    term.registerLinkProvider({
      provideLinks: function (y, cb) {
        var line = term.buffer.active.getLine(y - 1);
        if (!line) return cb(undefined);
        var s = "", map = [];
        for (var x = 0; x < line.length; x++) {
          var cell = line.getCell(x);
          if (!cell) break;
          if (cell.getWidth() === 0) continue;
          var ch = cell.getChars() || " ";
          for (var k = 0; k < ch.length; k++) map.push(x);
          s += ch;
        }
        var found = [], m;
        PATH_RE.lastIndex = 0;
        while ((m = PATH_RE.exec(s))) {
          var raw = m[0].replace(/[.,;:]+$/, ""), lm = /:(\d+)(?::\d+)?$/.exec(raw), p = lm ? raw.slice(0, lm.index) : raw;
          if (p.length < 3 || /^https?:/.test(s.slice(Math.max(0, m.index - 6), m.index + 1))) continue;
          found.push({ p: p, line: lm ? +lm[1] : 0, a: m.index, b: m.index + raw.length });
        }
        if (!found.length) return cb(undefined);
        var base = (P.shell && P.shell.fg && P.shell.fg.cwd) || (P.shell && P.shell.cwd ? P.shell.cwd() : home());
        var abs = function (p) { return p[0] === "~" ? home() + p.slice(1) : p[0] === "/" ? p : base.replace(/\/$/, "") + "/" + p.replace(/^\.\//, ""); };
        Promise.all(found.map(function (f) { return LOC().stat(abs(f.p)).then(function (st) { return st && st.type === "file" ? f : null; }, function () { return null; }); })).then(function (ok) {
          var links = ok.filter(Boolean).map(function (f) {
            return { range: { start: { x: map[f.a] + 1, y: y }, end: { x: map[f.b - 1] + 1, y: y } }, text: f.p, decorations: { underline: true, pointerCursor: true },
              activate: function (e) { if (e.metaKey || e.ctrlKey) openFile(P.win, abs(f.p), { line: f.line }); } };
          });
          cb(links.length ? links : undefined);
        });
      },
    });
  }

  // ======== OSC 7700：终端程序交的元素 ========
  function osc(o) { return "\x1b]7700;" + btoa(unescape(encodeURIComponent(JSON.stringify(o)))) + "\x07"; }
  function fromOSC(P, payload) {
    var j;
    try { j = JSON.parse(decodeURIComponent(escape(atob(String(payload).trim())))); } catch (e) { return; }
    if (!j || typeof j !== "object") return;
    var owner = P.shell && P.shell.fg && P.shell.fg.pid || 0; // 交元素的程序（shell 自己交的：跟着标签页；程序交的：程序退了就收掉）
    if (j.op === "set" && j.el && typeof j.el === "object" && /^[^\s\x00-\x1f"'<>&]{1,64}$/.test(String(j.el.id || "")) && TYPES[j.el.type]) {
      set(P, { id: String(j.el.id), type: j.el.type, title: j.el.title ? String(j.el.title).slice(0, 80) : "", data: j.el.data || {}, site: String(j.el.site || "osc").replace(/[^\w.-]/g, "").slice(0, 32) || "osc", events: !!j.el.events, osc: true, owner: owner });
    } else if (j.op === "remove" && j.id) remove(P, String(j.id));
    else if (j.op === "clear") Object.keys(P.els || {}).forEach(function (id) { if (P.els[id].osc) remove(P, id); });
  }
  function fgChanged(P, fg) { Object.keys(P.els || {}).forEach(function (id) { var el = P.els[id]; if (el.osc && el.owner && (!fg || fg.pid !== el.owner)) remove(P, id); }); }

  // ======== Claude Code 的适配层：读它写在磁盘上的，变成同样的元素 ========
  var ccSettings = { at: 0, j: null };
  function readCCSettings() {
    if (Date.now() - ccSettings.at < 10000 || !LOC()) return;
    ccSettings.at = Date.now();
    LOC().read(home() + "/.claude/settings.json").then(function (b) { try { ccSettings.j = JSON.parse(new TextDecoder().decode(b)); } catch (e) { /* 写坏了 */ } }, function () {});
  }
  var ccTasks = {}; // 会话 id → { sig, items }
  function ccTasksOf(sid, done) {
    var t = ccTasks[sid] || (ccTasks[sid] = { items: [] }), dir = home() + "/.claude/tasks/" + sid;
    LOC().stat(dir + "/.highwatermark").then(function (st) {
      var sig = st ? st.mtime : 0;
      if (t.sig === sig && t.seen) return done(t.items);
      return LOC().glob(dir + "/*.json").then(function (files) {
        return Promise.all((files || []).map(function (f) { return LOC().read(f).then(function (b) { try { return JSON.parse(new TextDecoder().decode(b)); } catch (e) { return null; } }, function () { return null; }); }));
      }).then(function (items) {
        t.sig = sig; t.seen = true;
        t.items = items.filter(function (i) { return i && i.subject && i.status !== "deleted"; }).sort(function (a, b) { return (+a.id || 0) - (+b.id || 0); });
        done(t.items);
      });
    }).catch(function () { done(t.items); });
  }
  function ccAdapter() {
    if (!LOC()) return;
    if (!ccOn()) { allWins().forEach(function (tw) { tw.ws.all().forEach(function (P) { if (P.els) clear(P, "claude"); }); }); return; }
    readCCSettings();
    allWins().forEach(function (tw) {
      var P = tw.ws.active;
      if (!P || !P.shell || !P.shell.pty) return;
      var cc = tw.side && tw.side.cc ? tw.side.cc() : null, sid = null;
      if (cc) Object.keys(cc.panes).forEach(function (k) { if (cc.panes[k] === P) sid = k; });
      if (!sid || P.program !== P.shell) { clear(P, "claude"); return; }
      var x = cc.list.filter(function (y) { return y.id === sid; })[0];
      if (!x) return;
      var busy = !!(x.live && x.live.status === "busy"), s = ccSettings.j || {}, base = String(x.model || s.model || "").replace(/\[1m\]$/i, "");
      var effort = (s.modelSettings && s.modelSettings[base] && s.modelSettings[base].effortLevel) || s.effortLevel || "";
      var big = /\[1m\]/i.test(String(s.model || "")) || (x.ctx || 0) > 200000;
      var status = function (items) {
        var doing = (items || []).filter(function (i) { return i.status === "in_progress"; })[0];
        set(P, { id: "status", type: "status", site: "claude", title: "Claude Code", data: { busy: busy, label: busy ? (doing && (doing.activeForm || doing.subject)) || "Working" : "空闲", t0: busy ? (x.live && x.live.statusAt) || 0 : 0, detail: busy && effort ? effort + " effort" : "" } });
      };
      status(ccTasks[sid] && ccTasks[sid].items);
      if (x.ctx) set(P, { id: "context", type: "context", site: "claude", data: { tokens: x.ctx, window: big ? 1000000 : 200000, model: x.model || "" } });
      ccTasksOf(sid, function (items) {
        status(items);
        if (items.length && items.some(function (i) { return i.status !== "completed"; })) set(P, { id: "tasks", type: "tasks", site: "claude", data: { items: items.map(function (i) { return { id: i.id, subject: i.subject, status: i.status, activeForm: i.activeForm }; }) } });
        else remove(P, "tasks");
      });
      set(P, { id: "view", type: "form", site: "claude", title: "视图", fields: ccViewFields, change: function (k, v) { place("claude", k, v); } });
    });
  }
  function ccViewFields() {
    var opt = [["status", "状态栏"], ["side", "辅助侧栏"], ["hidden", "隐藏"]];
    return [
      { head: "Claude Code 界面元素的显示位置" },
      { key: "status", label: "状态", desc: "运行状态、持续时间与推理强度", kind: "seg", options: opt, value: slotOf("claude", "status") },
      { key: "tasks", label: "任务清单", desc: "~/.claude/tasks 中的任务", kind: "seg", options: opt, value: slotOf("claude", "tasks") },
      { key: "context", label: "上下文", desc: "上下文用量", kind: "seg", options: opt, value: slotOf("claude", "context") },
    ];
  }
  setInterval(ccAdapter, 2000);
  // ---- 通知（设置 › 通用 › 通知，默认关）：开着的 Agent 从在跑变成停下、App 不在前台时发一条系统通知；点它回到那个 Agent ----
  function notifPlainText(raw, maxLen) {
    if (!raw) return "";
    var s = String(raw).replace(/\x1b\[[0-9;]*m/g, "").replace(/\r\n?/g, "\n");
    var codeFallback = "";
    s = s.replace(/```[^\n]*\n([\s\S]*?)```/g, function (_, inner) {
      if (!codeFallback && inner) {
        var ln = inner.split("\n").map(function (x) { return x.trim(); }).find(Boolean) || "";
        if (ln) codeFallback = ln;
      }
      return "\n";
    });
    s = s.replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
      .replace(/\[([^\]]+)\]\((?:[^()\s]+|\([^)]*\))+\)/g, "$1")
      .replace(/<[^>]+>/g, " ");
    var lines = s.split("\n"), out = [];
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i].trim();
      if (!l) continue;
      if (/^[-*_]{3,}$/.test(l)) continue;
      if (/^\|?[\s:-]+\|[\s|:-]*$/.test(l)) continue;
      l = l.replace(/^#{1,6}\s+/, "")
        .replace(/^>+\s*/, "")
        .replace(/^[-*+]\s+(?:\[[ xX]\]\s+)?/, "")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/__([^_]+)__/g, "$1")
        .replace(/~~([^~]+)~~/g, "$1");
      if (/^\|.*\|$/.test(l)) {
        l = l.replace(/^\||\|$/g, "").split("|").map(function (c) { return c.trim(); }).filter(Boolean).join(" · ");
      }
      l = l.replace(/\/Users\/[^/\s]+\//g, "~/").replace(/\s+/g, " ").trim();
      if (l) out.push(l);
      if (out.join(" ").length > (maxLen || 220) + 80) break;
    }
    var joined = "";
    for (var j = 0; j < out.length; j++) {
      var cur = out[j];
      if (!joined) { joined = cur; continue; }
      var prev = out[j - 1];
      if (/[。！？.!?；;：:，,]$/.test(prev)) joined += (/[a-zA-Z0-9.!?]$/.test(prev) ? " " : "") + cur;
      else if (prev.length <= 28) joined += " · " + cur;
      else joined += " " + cur;
    }
    if (!joined && codeFallback) joined = codeFallback.replace(/\/Users\/[^/\s]+\//g, "~/").replace(/\s+/g, " ").trim();
    var lim = maxLen || 220;
    if (joined.length > lim) joined = joined.slice(0, lim - 1).trimEnd() + "…";
    return joined;
  }
  function notifExtractToolHint(p, en) {
    if (!p || typeof p !== "object") return { tag: "", text: "" };
    var pn = String(p.name || "");
    var inp = p.input && typeof p.input === "object" ? p.input : {};
    if (Array.isArray(inp.questions) && inp.questions.length) {
      var q0 = inp.questions[0];
      var qt = (q0 && (q0.question || q0.header)) ? String(q0.question || q0.header) : "";
      if (qt) return { tag: en ? "Question" : "提问", text: notifPlainText(qt, 180) };
    }
    if (HT_CMD_RE.test(pn)) {
      var cmd = inp.CommandLine || inp.command || inp.cmd || "";
      if (typeof cmd === "string" && cmd.trim()) {
        return { tag: en ? "Command" : "运行命令", text: notifPlainText(cmd, 180) };
      }
    }
    if (HT_EDIT_RE.test(pn)) {
      var bn = htFilePath(p);
      if (bn) return { tag: en ? "Edit" : "修改文件", text: bn };
    }
    return { tag: pn ? pn.slice(0, 28) : "", text: "" };
  }
  function summarizeTurnForNotif(turn, rt, en) {
    var parts = Array.isArray(turn && turn.parts) ? turn.parts : [];
    var files = new Set(), cmdN = 0, subN = 0, errN = 0, lastToolIdx = -1, lastCmd = "";
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (!p) continue;
      if (p.status === "error" || p.isError || p.is_error) errN++;
      if (p.kind !== "tool") continue;
      lastToolIdx = i;
      var pn = String(p.name || "");
      if (HT_EDIT_RE.test(pn)) {
        var bn = htFilePath(p);
        if (!bn && p.input && typeof p.input.patch === "string") {
          var pm = /\*\*\*\s+(?:Update|Add)\s+File:\s*([^\n]+)/.exec(p.input.patch);
          if (pm) bn = pm[1].trim().replace(/\\/g, "/").split("/").pop() || "";
        }
        files.add(bn || ("file-" + files.size));
      } else if (HT_CMD_RE.test(pn)) {
        cmdN++;
        var cRaw = p.input && (p.input.CommandLine || p.input.command || p.input.cmd);
        if (typeof cRaw === "string" && cRaw.trim()) lastCmd = cRaw.trim();
      } else if (HT_SUB_RE.test(pn)) {
        subN++;
      }
    }
    // Prefer final answer text after the last tool call (or phase === "final")
    var afterTexts = [], finalTexts = [], anyLastText = "";
    for (var j = 0; j < parts.length; j++) {
      var tp = parts[j];
      if (!tp || tp.kind !== "text") continue;
      var txt = tp.text != null ? String(tp.text).trim() : "";
      if (!txt) continue;
      anyLastText = txt;
      if (tp.phase === "final") finalTexts.push(txt);
      if (j > lastToolIdx) afterTexts.push(txt);
    }
    var rawBody = finalTexts.length ? finalTexts.join("\n")
      : afterTexts.length ? afterTexts.join("\n")
      : anyLastText || (turn && turn.answer ? String(turn.answer) : "") || (rt && rt.tail ? String(rt.tail() || "") : "");
    var body = notifPlainText(rawBody, 220);

    var namedFiles = Array.from(files).filter(function (f) { return f.indexOf("file-") !== 0; });
    var meta = [];
    if (files.size > 0) {
      if (namedFiles.length === 1 && files.size === 1) meta.push((en ? "edited " : "改 ") + namedFiles[0]);
      else if (namedFiles.length === 2 && files.size === 2) meta.push((en ? "edited " : "改 ") + namedFiles.join(", "));
      else if (namedFiles.length > 0) meta.push(en ? (files.size + " files (" + namedFiles[0] + "…)") : ("改 " + files.size + " 文件（" + namedFiles[0] + " 等）"));
      else meta.push(en ? (files.size + " file" + (files.size > 1 ? "s" : "")) : ("改 " + files.size + " 文件"));
    }
    if (cmdN > 0) meta.push(en ? (cmdN + " cmd" + (cmdN > 1 ? "s" : "")) : (cmdN + " 命令"));
    if (subN > 0) meta.push(en ? (subN + " agent" + (subN > 1 ? "s" : "")) : (subN + " 子任务"));
    if (errN > 0) meta.push(en ? (errN + " failed") : (errN + " 失败"));
    var detail = meta.join(" · ");

    if (!body) {
      if (namedFiles.length) {
        body = (en ? "Updated " : "已修改 ") + namedFiles.slice(0, 4).join(", ") + (namedFiles.length > 4 ? " …" : "");
      } else if (lastCmd) {
        body = (en ? "Ran: " : "已执行：") + notifPlainText(lastCmd, 160);
      } else if (detail) {
        body = detail;
        detail = "";
      } else if (turn && turn.ask) {
        body = (en ? "Replied to: " : "已处理：") + notifPlainText(turn.ask, 140);
      }
    }
    return { body: body, detail: detail };
  }
  function summarizeWaitingForNotif(x, en) {
    var body = notifPlainText(x && x.text ? x.text : "", 200);
    var detail = "";
    var isQuestion = x.kind === "question";
    var rt = x.pane?.program?.rt;
    if (rt && rt.session) {
      var turns = rt.session().turns || [];
      var last = turns.length ? turns[turns.length - 1] : null;
      var parts = Array.isArray(last && last.parts) ? last.parts : [];
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        if (!p) continue;
        if (p.kind === "tool" && (p.status === "running" || p.status === "pending" || p.status === "waiting")) {
          var hint = notifExtractToolHint(p, en);
          if (x.kind !== "approval" && (hint.tag === "提问" || hint.tag === "Question")) isQuestion = true;
          if (!detail && hint.tag) detail = hint.tag;
          if (!body && hint.text) body = hint.text;
          break;
        }
      }
    }
    var title = isQuestion
      ? (en ? "Waiting for your answer" : "等待你的回答")
      : x.kind === "approval" ? (en ? "Approval requested" : "等待你的批准") : (en ? "Awaiting confirmation" : "等待你的确认");
    if (!body) body = en ? "Open session to confirm or reply" : "点此进入会话查看并回复";
    return { title: title, detail: detail, body: body };
  }
  var notePrev = {};
  function noteTick() {
    var mode = getv("agentNotify") || "off", T = window.TSU_TERM, A2 = window.TSU_AGENTS, N = window.nadosNative;
    if (!T || !T.panes || !A2 || !A2.runtime) return;
    var dirtyWindows = new Set(), completions = new Map(), pinChanged;
    var seen = new Set(), focused = !document.hidden && document.hasFocus(), front = T.front();
    var notifApi = window.TSU_NOTIF;
    var studioFocused = notifApi && notifApi.isStudioFocused ? notifApi.isStudioFocused() : focused;
    var canNotify = function (aid, pane) {
      if (notifApi && notifApi.shouldNotify) return notifApi.shouldNotify(aid);
      return !(focused && front === pane.win && front.ws.active === pane);
    };
    T.panes().forEach(function (p) {
      var id = p.program && p.program.agentId;
      if (id && !p.side) {
        var light = window.TSU_BROWSER?.tabLight(p);
        var working = !!light?.working;
        var waiting = light?.wait || "";
        if (p._tabError !== light?.error || p._tabWorking !== working || p._tabWaiting !== waiting || !!p._tabCompact !== !!light?.compact) { p._tabError = light?.error; p._tabCompact = !!light?.compact; p._tabWorking = working; p._tabWaiting = waiting; dirtyWindows.add(p.win); }
      }
      if (!id || p.side) return;
      var first = !seen.has(id);
      seen.add(id);
      var rt = A2.runtime(id);
      if (!rt || !rt.session) return;
      if (first) {
        var turns = rt.session().turns || [];
        if (turns.length) {
          var completed = 0, doneTurn = null;
          for (var i = turns.length - 1; i >= 0; i--) {
            var turn = turns[i];
            if (turn.stats && !turn.error) { completed = turn.stats.at || turn.at || 0; doneTurn = turn; break; }
          }
          var prior = notePrev[id];
          const failure = p.program.errorLabel?.();
          const errorKey = failure ? String(turns.at(-1).at || turns.length) + "|" + failure : "";
          if (prior && errorKey && prior.errorKey !== errorKey && !p.program.loadingSession) {
            const key = window.TSU_LOCAL?.hostKey?.("tsu-error-notified:" + id) || "tsu-error-notified:" + id;
            if (localStorage.getItem(key) !== errorKey) {
              localStorage.setItem(key, errorKey);
              var errCodeM = /\b(4\d\d|5\d\d)\b/.exec(String(failure || ""));
              var cleanErr = String(failure || "").replace(/\/Users\/[^/\s]+\//g, "~/").replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]").replace(/\s+/g, " ").trim().slice(0, 200);
              if (canNotify(id, p)) {
                if (!studioFocused && N?.call && notifApi?.shouldPop?.({ kind: "api_error", level: "error" }) !== false) N.call("attention").catch(function () {});
                notifApi?.push?.(id, {
                  id: "api-err:" + id + ":" + errorKey,
                  kind: "api_error",
                  level: "error",
                  title: enUI() ? "Request error" : "请求异常",
                  detail: errCodeM ? ("HTTP " + errCodeM[1]) : "",
                  body: cleanErr,
                  at: Date.now(),
                });
              }
              window.TSU_LEDGER?.recordError?.({
                connector: id.includes(":") ? id.split(":")[0] : "paimon",
                session_id: agentSessionId(id) || id,
                model: (rt.model && rt.model()) || "",
                status_code: errCodeM ? +errCodeM[1] : 0,
                message: cleanErr.slice(0, 220),
                ts_ms: Date.now(),
              });
            }
          }
          notePrev[id] = {completed: Math.max(completed, prior?.completed || 0), errorKey};
          if (prior && !p.program.loadingSession && completed > prior.completed && completed >= Date.now() - 60000) {
            completions.set(id, { at: completed, turn: doneTurn });
          }
        }
      }
      var visible = focused && front === p.win && front.ws.active === p;
      if (visible && p.finishedAgent) {
        if (p.tabPinned) p.readPinnedReply();
        else { p.finishedAgent = ""; dirtyWindows.add(p.win); }
      }
      var comp = completions.get(id);
      if (!comp) return;
      var alreadyRead = p.pinRead?.id === id && comp.at <= p.pinRead.at;
      if (!alreadyRead && !visible) {
        if (p.tabPinned && p.finishedAgent !== id) pinChanged = p.win;
        p.finishedAgent = id;
        dirtyWindows.add(p.win);
      }
      if (!first || !canNotify(id, p)) return;
      var sum = summarizeTurnForNotif(comp.turn, rt, enUI());
      notifApi?.push?.(id, {
        id: "done:" + id + ":" + comp.at,
        kind: "done",
        level: "success",
        title: (rt.agent && rt.agent.name) || (p.program.title && p.program.title()) || (enUI() ? "Turn completed" : "回复已完成"),
        detail: sum.detail,
        body: sum.body,
        at: comp.at,
      });
      if (studioFocused || !N || !N.call) return;
      if (notifApi?.shouldPop?.({ kind: "done", level: "success" }) === false) return;
      N.call("attention").catch(function () {});
      if (mode === "off") return;
      var name = (rt.agent && rt.agent.name) || (p.program.title && p.program.title()) || "Agent";
      var osBody = [sum && sum.detail, sum && sum.body].filter(Boolean).join(" — ").slice(0, 180);
      N.call("notify", { id: "agent:" + id + ":" + comp.at, title: name, body: osBody || (enUI() ? "Turn completed" : "回复已完成") }).catch(function () {});
    });
    dirtyWindows.forEach(function (win) { win.syncTitles(); });
    pinChanged?.persist(); // persist 保存所有窗口，同一次采集只写一次。
    Object.keys(notePrev).forEach(function (id) { if (!seen.has(id)) delete notePrev[id]; });
  }
  setInterval(noteTick, 2000);
  // Sample the existing connector catalogs once per tick, not on each composer repaint.
  // A live pane takes precedence over a possibly older catalog entry.
  let waitingSessions = [], needsSig = "", badgeSig = null;
  function needsList() { return waitingSessions; }
  function collectWaiting() {
    const out = [], seen = new Set();
    for (const pane of window.TSU_TERM?.panes() || []) {
      const view = pane.program, aid = view?.agentId;
      if (!aid || !view.needsYou || pane.preview) continue;
      const key = aid.startsWith("cx:") && window.TSU_CODEX ? "cx:" + TSU_CODEX.real(aid.slice(3)) : aid;
      if (seen.has(key)) continue;
      const nd = view.needsYou();
      seen.add(key);
      if (nd) out.push({...nd, aid, name:view.title?.() || aid, pane});
    }
    for (const x of window.TSU_CODEX?.waitingSessions?.() || []) {
      const aid = "cx:" + x.id;
      if (!seen.has(aid)) out.push({aid, name:x.title, kind:x.live.inputWait === "Waiting for approval" ? "approval" : "question"});
    }
    for (const w of allWins()) {
      for (const x of w.side?.waitingSessions?.() || []) {
        const aid = "cc:" + x.id;
        if (seen.has(aid)) continue;
        seen.add(aid);
        out.push({aid, name:x.title || x.id.slice(0, 8), kind:"waiting", request:x.live.statusAt});
      }
    }
    return out;
  }
  function syncDockBadge(needs, native) {
    if (!native?.call) return;
    const sessions = new Set(needs.map(item => item.aid));
    const seen = new Set();
    for (const pane of window.TSU_TERM?.panes() || []) {
      const id = pane.program?.agentId;
      if (!id || seen.has(id) || pane.side) continue;
      seen.add(id);
      const rt = window.TSU_AGENTS?.runtime(id), turn = rt?.session?.()?.turns?.at(-1);
      if (turn && TSU_TERM.turnHasError(turn) && TSU_TERM.errorKind(id,turn) === "errorUnread") sessions.add(id);
    }
    const ids = [...sessions].sort(), sig = JSON.stringify(ids);
    if (sig === badgeSig) return;
    badgeSig = sig;
    native.call("badge", {sessions:ids, text:ids.length ? String(ids.length) : ""}).catch(() => {
      if (badgeSig === sig) badgeSig = null;
    });
  }
  // Receipts go to the session, never the waiting list or the approval UI.
  function notifySessionEvent(x, kind, level, message) {
    const api = window.TSU_NOTIF, native = window.nadosNative;
    const focused = api?.isStudioFocused?.() ?? (!document.hidden && document.hasFocus());
    const visible = x.pane && !x.pane.off && document.hasFocus() && !document.hidden && x.pane.el?.offsetParent;
    if (!(api?.shouldNotify?.(x.aid, kind) ?? !visible)) return;
    const at = Date.now(), id = (kind === "waiting" ? "wait:" : "agent:") + x.aid + ":" + at;
    api?.push?.(x.aid, {id, kind, level, sourceName:x.name, ...message, at, banner:focused});
    if (focused || !native?.call || (getv("agentNotify") || "off") === "off" || api?.shouldPop?.({kind,level}) === false) return;
    const body = [message.title, message.detail, message.body].filter(Boolean).join(" · ").slice(0, 180);
    native.call("notify", {id, title:x.name, body}).catch(function () {});
  }
  document.addEventListener("tsu-cx-app-approved", function ({detail}) {
    const en = enUI();
    notifySessionEvent(detail, "app_access", "success", {
      title:en ? "Access approved automatically" : "已自动授权",
      body:en ? "Computer Use can access " + detail.app + "." : "Computer Use 已获准访问 " + detail.app + "。"
    });
  });
  setInterval(function () {
    const previous = new Map(waitingSessions.map(x => [x.aid, x]));
    const L0 = waitingSessions = collectWaiting(), N = window.nadosNative;
    const sig = JSON.stringify(L0.map(x => [x.aid, x.kind, x.request, x.name, x.text]));
    syncDockBadge(L0,N);
    if (sig === needsSig) return;
    needsSig = sig;
    document.dispatchEvent(new Event("vs-needs"));
    allWins().forEach(function (w) { if (w.syncTitlesSoon) w.syncTitlesSoon(); else if (w.syncTitles) w.syncTitles(); });
    L0.forEach(function (x) {
      const prev = previous.get(x.aid);
      // Codex may first publish the waiting flag, then supply the question ID.
      if (prev?.kind === x.kind && (!prev.request || !x.request || prev.request === x.request)) return;
      notifySessionEvent(x, "waiting", "warn", summarizeWaitingForNotif(x, enUI()));
    });
  }, 1500);
  window.nadosNative?.on?.("notification-click", function (d) {
    const m = /^(agent|wait):(.+):\d+$/.exec(d?.id || "");
    if (!m || !window.TSU_TERM) return;
    if (m[1] === "wait") {
      window.TSU_NOTIF?.archive([d.id]);
      TSU_TERM.openWaiting(m[2]);
    } else TSU_TERM.agent(m[2]);
  });
  // 转圈、「几秒」在走：只重画状态栏那一行（状态栏关着就什么都不做）
  setInterval(function () { if (document.hidden || !getv("statusBar")) return; allWins().forEach(function (tw) { if (!tw.open || !termapp()) return; var els = list(tw.ws.active); if (els.some(function (el) { return el.type === "status" && el.data && el.data.busy; })) { try { statusBar(tw, null, null, els); } catch (e) { /* 这一格还没搭好 */ } } }); }, 240);

  // ---- Claude Code 的设置：~/.claude/settings.json 里它 /config 写的那些（Claude Code 会自己重新读）；第一次改之前留一份 settings.json.paimon-bak ----
  var ccFile = function () { return home() + "/.claude/settings.json"; };
  var ccBacked = false, ccCache = null;
  function ccRead() { return LOC().read(ccFile()).then(function (b) { return JSON.parse(new TextDecoder().decode(b) || "{}"); }, function () { return {}; }); }
  function ccWrite(fn) {
    return LOC().read(ccFile()).then(function (b) { return new TextDecoder().decode(b); }, function () { return "{}"; }).then(function (raw) {
      var j = JSON.parse(raw || "{}");
      fn(j);
      var w = ccBacked ? Promise.resolve() : LOC().write(ccFile() + ".paimon-bak", raw).then(function () { ccBacked = true; });
      return w.then(function () { return LOC().write(ccFile(), JSON.stringify(j, null, 2) + "\n"); }).then(function () { ccSettings.j = j; ccSettings.at = Date.now(); });
    });
  }
  // Claude Code 的权限模式（2.1.281 自己的叫法）：指着看说明
  var CC_PERM = { "default": ["Manual", "每次修改文件或运行命令前都请求确认"], acceptEdits: ["Accept edits", "自动修改文件，运行命令前请求确认"], plan: ["Plan", "仅分析和规划，不修改文件、不运行命令"],
    auto: ["Auto", "按规则自动判断：Soft allow（允许）、Soft deny（询问）、Hard deny（拒绝）；规则可在 /permissions 中配置"], bypassPermissions: ["Bypass Permissions", "不请求确认，直接执行所有操作"], dontAsk: ["Don't Ask", "不请求确认，拒绝所有未授权的操作"] };
  var ccAt = 0;
  addSettings("claude", {
    title: "Claude Code", order: 30, desc: "本机 Claude Code 的设置（~/.claude/settings.json），此处仅供查看；如需修改，请直接编辑该文件",
    show: function () { return !!LOC() && ccOn(); },
    fields: function () {
      var j = ccCache || {}, perm = (j.permissions && j.permissions.defaultMode) || "default", pm = CC_PERM[perm] || [perm, ""];
      // 一直跟着文件：隔几秒再打开就重新读一次（你在它的终端里 /config、/permissions 改了，这里也对得上）
      if (!ccCache || Date.now() - ccAt > 3000) { ccAt = Date.now(); ccRead().then(function (x) { var same = JSON.stringify(x) === JSON.stringify(ccCache); ccCache = x; if (!same) document.dispatchEvent(new Event("st-settings-changed")); }); }
      var base = String(j.model || "").replace(/\[1m\]$/i, ""), own = j.modelSettings && j.modelSettings[base] && j.modelSettings[base].effortLevel, eff = own || j.effortLevel || "";
      var EFF = { low: "低", medium: "中", high: "高", xhigh: "很高", max: "最高" };
      return [
        { head: "检测到的" },
        { key: "cc.model", label: "模型", kind: "info", value: j.model || "默认" },
        { key: "cc.effort", label: "默认推理强度", desc: own ? "这个模型（" + base + "）单独设的；新会话用它" : "新会话用它", kind: "info", value: eff ? (EFF[eff] || eff) : "默认" },
        { key: "cc.perm", label: "默认权限模式", desc: pm[1], kind: "info", value: pm[0] + (j.permissions && j.permissions.defaultMode ? "" : "（默认）") },
        { key: "cc.mem", label: "自动记忆", kind: "info", value: j.autoMemoryEnabled === false ? "关" : "开" },
        { head: "设置文件" },
        { key: "cc.edit", label: "~/.claude/settings.json", desc: "在编辑器中打开并修改；Claude Code 会自动重新载入，此处同步更新", kind: "button", text: "编辑…", act: "json" },
      ];
    },
    change: function (k, v) {
      return ccWrite(function (j) {
        if (k === "defaultMode") { j.permissions = j.permissions || {}; j.permissions.defaultMode = v; }
        else if (k === "effort") { var base = String(j.model || "").replace(/\[1m\]$/i, ""); if (base && j.modelSettings && j.modelSettings[base]) j.modelSettings[base].effortLevel = v; else j.effortLevel = v; }
        else if (k === "tui" && v === "default") delete j.tui;
        else j[k] = v;
      }).then(function () { return ccRead(); }).then(function (x) { ccCache = x; });
    },
    action: function (what, tw) {
      if (what === "json") return openFile(tw, ccFile());
      if (what !== "native") return;
      var P = null;
      tw.ws.all().forEach(function (p) { if (!P && p.shell && p.shell.fg && /claude/i.test(p.shell.fg.name || "")) P = p; });
      if (P && P.shell.type) { tw.ws.tabs.forEach(function (t, i) { if (tw.ws.leaves(t.root).some(function (l) { return l.pane === P; })) tw.ws.select(i); }); tw.ws.activate(P); P.shell.type("/config\r"); }
      else if (window.TSU_DESK && TSU_DESK.alert) TSU_DESK.alert({ title: "没有运行 Claude Code 的标签页", message: "请先在标签页中打开 Claude Code。" });
    },
  });

  // ======== 设置：一份 JSON（这台 Mac 上是 ~/.paimon/studio.json，别处存在浏览器里）；设置页是它的界面，也能直接改文件（改了马上用上）========
  // 缩略图的几种样子：始终显示、仅手动滚动时浮现（默认）、透明、隐藏
  var MINI_MODES = [["show", "始终显示"], ["scroll", "仅滚动时显示"], ["hide", "隐藏"]]; // 以前还有「透明」：和始终显示几乎看不出差别（底色本来就同对话），去掉了——存着的当「始终显示」
  // 两种风格各管各的：Agent 显示风格（对话怎么画：TUI 同 Claude Code 的终端界面 / GUI 同 Claude App）、应用风格（整个外壳：VS Code / Claude App / macOS）
  var UI_MODES = [["tui", "TUI"], ["gui", "GUI"]];
  var OS_MODES = [["vscode", "Visual Studio Code"], ["claude", "Claude Desktop"], ["macos", "macOS"], ["terminal", "Pure Terminal"]]; // Pure Terminal：同 iTerm，只有标签页和终端 / 对话
  // Claude App 风格的对话字体（设置 › 通用 › 外观 › 对话字体）：衬线（同 Claude 的 Anthropic Serif 那种）、无衬线、系统、给读写障碍的
  var CHAT_FONTS = { system: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", system-ui, sans-serif', serif: '"Tiempos Text", "Iowan Old Style", "Palatino", Georgia, "Songti SC", "STSong", serif',
    sans: '"Styrene B", "Avenir Next", "Helvetica Neue", "PingFang SC", sans-serif', dyslexic: '"OpenDyslexic", "Comic Sans MS", "Chalkboard SE", "PingFang SC", sans-serif' };
  // 能选的应用风格：macOS、Pure Terminal 暂停开发了（不再修问题、不跟新功能），打开「开发者功能」才列出来（现在正用着的那个照样列出、打勾，不会被收走）；
  // 列出来时名字后面标「（暂停开发）」，换过去之前先提醒一句（setv 里拦）。每一项 [id, 名字, 第几个]——第几个是它的快捷键 ⌃⌘n（不随列出来的多少变）
  var OS_FROZEN = { macos: true, terminal: true };
  var devOn = function () { return !!getv("devFeatures"); };
  var osOk = function (id) { return devOn() || id === "vscode" || id === "claude"; };
  function osModesNow() { var cur = getv("os", true) || "vscode", shown = getv("os") || "vscode"; return OS_MODES.map(function (x, i) { return [x[0], x[1] + (OS_FROZEN[x[0]] ? "（暂停开发）" : ""), i + 1]; }).filter(function (x) { return osOk(x[0]) || x[0] === cur || x[0] === shown; }); }
  function frozenAsk(v) {
    var name = (OS_MODES.filter(function (x) { return x[0] === v; })[0] || [0, v])[1];
    ask({ title: "切换到 " + name + " 风格？", text: "此风格已暂停开发，不再修复问题或添加新功能，部分内容可能无法正常显示或使用。建议使用 Visual Studio Code 或 Claude Desktop 风格。", ok: "仍然切换" })
      .then(function (ok) { if (ok) setv("os", v, true); else applySettings(); }); // 不换：设置页里那一格回到原来的
  }
  // 发布的默认值 = 作者自己用着的那一套（2026-09-29 照 ~/.paimon/studio.json 抄的）：做完通知、界面用系统字、活动栏精致、布局紧凑、标题栏不放地址放总览、
  //   不要状态栏 / 缩略图 / 路径导航。名字、头像、语言这些个人的不抄
  var SET_DEF = { blankPage: "new", guiDetail: "standard", codexStream: "line", mdLineNumbers: false, sessionRankColor: true, quotaPopoverCharts: true, afterUpdateChangelog: "background", linkOpen: "builtin", chatWidth: "efficient", agentNotify: "done", notifDetail: "recommended", lang: "auto", ui: "tui", os: "vscode", devFeatures: false, claudeTheme: "system", claudeChatFont: "system", claudeMotion: "system", settingsDesc: "key", callMe: "", fullName: "", avatar: "github", statusLine: "global", defaultShell: "zsh", macDock: "bottom", macDockSize: 52, macMagnify: true, macAutoHide: false, macWidgets: true, macWall: "pub-sunset", claudeGroupByDate: true, claudeGroupBy: "connector", claudeStatus: "active", claudeEnv: [], claudeSort: "activity", claudeDots: true, claudeTime: false, claudeGroupOf: {}, claudeGroupOrder: [], claudeCards: "auto", ptTabBar: "auto", ptTitle: true, uiFont: "system", agentFont: "auto", codeFont: "", transcriptSize: "medium", tabBar: "multiple", tabBarPos: "top", tabRunningAnimation: true, editorActions: "tabbar", toolbarHidden: {}, toolbarShown: {}, codeLineNumbers: true, codeWrap: false, codeScroll: "line", activityPos: "side", activitySize: "compact", sideBarPos: "left", panelAlign: "center", quickInput: "top", density: "compact", activityItems: { tabs: true, agents: true, search: true, extensions: true, manage: true }, appLauncher: "menu", extensions: {}, connectors: {}, uiTui: "claude-code", uiGui: "claude-app", titleBar: { address: false, layout: true, newTab: false, overview: true, control: true, notifications: true }, colorScheme: "auto", highlightScheme: "auto", highlightLight: "auto", highlightDark: "auto", fontSize: 12, statusBar: true, minimap: "hide", activityBar: true, breadcrumbs: false, fullAddress: false };
  var SET_ABOUT = {
    tabRunningAnimation: "会话运行时，在标签标题前显示点阵动画（默认开）",
    colorScheme: "配色方案：auto（跟随系统）或方案 ID（paimon-dark、paimon-light、dark-gray、solarized-dark、solarized-light），也可以自定义：{ \"type\": \"dark\", \"colors\": {…}, \"terminal\": {…} }",
    highlightScheme: "（旧的，只认自定义颜色 { \"k\": \"#…\" }）代码高亮现在分浅色、深色两套：见 highlightLight、highlightDark",
    highlightLight: "浅色模式下代码语法高亮的配色（文件与对话中的代码块）：auto（跟随配色方案）或 vscode-light、github-light、paimon-light、solarized-light（深色的几种也行）",
    highlightDark: "深色模式下代码语法高亮的配色：auto（跟随配色方案）或 vscode-dark、monokai、one-dark、dracula、github-dark、solarized-dark（浅色的几种也行）",
    fullAddress: "地址栏平时是否显示完整地址（关：只显示站点，如 local.claude；点进地址栏总是完整地址）",
    ui: "界面：tui（终端界面，同 Claude Code 的 TUI）、gui（图形界面，同 Claude Desktop）；Agent 的运行时不变",
    extensions: "已安装的扩展（在「扩展」视图中勾选安装）：{ \"claude-code\": true }",
    titleBar: "顶栏上显示哪些（顶栏右键可改）：address 地址栏、layout 布局控件、newTab 新建标签页、overview 标签页概览、notifications 通知",
    activityItems: "活动栏上显示哪些图标（活动栏右键可改）：tabs、agents、search、extensions、manage",
    codeLineNumbers: "代码文件左侧的行号", codeWrap: "代码文件长行自动换行（默认关）", sessionRankColor: "未展开宽列表时按 Token 履历评级为侧栏会话名称染色（默认开）", quotaPopoverCharts: "点击底栏额度时显示过去 1 小时与 24 小时剩余额度趋势图（默认开）", afterUpdateChangelog: "更新后打开更新内容：background（后台打开，不切走当前会话，默认）、foreground（前台打开并切过去）、off（不自动打开）", notifDetail: "通知详细度：recommended（推荐，仅推送后台会话，当前可见的前台会话不发通知）、verbose（最详细，前台与后台全部推送）", blankPage: "新开的窗口、标签页什么都没指定时打开什么：new（新会话）、history（历史记录）", codexStream: "Codex 回复显示方式，line 逐行显示，message 整条显示", guiDetail: "图形界面对话的详细程度：brief（简洁，只看最后的回答）、standard（标准）、full（最详细，全部展开）", mdLineNumbers: "对话里代码块左侧的行号（默认不显示，同 Claude Code）", codeScroll: "代码文件的滚动：line（按行，同终端里的对话）、smooth（平滑）",
    fontSize: "终端与对话的字号（px）", statusBar: "窗口底部的状态栏", minimap: "对话、终端与文件右侧的缩略图：show（始终显示）、scroll（仅手动滚动时浮现）、transparent（透明：无背景与边框，悬停时显示滑块）、hide（隐藏）", activityBar: "窗口最左侧的活动栏（左下角 ⚙ 为管理菜单）", breadcrumbs: "标签栏下方的路径导航（现在在哪：Agent › 会话、文件夹 › 文件）",
  };
  var SET = Object.assign({}, SET_DEF, store("st-settings", {}));
  var fontAt = 0; // 这个窗口记着的字号是什么时候定的（setv、读设置文件）：和 localStorage 的 tsu-font-at 比谁新（见 applySettings）
  // 字号：这台设备上次用的（⌘+ / ⌘- 调过、设置里改过的都记在 tsu-font）比默认值可信——开页面时就用它，不先按 13 画一遍再缩放
  (function () { var f0 = +localStorage.getItem("tsu-font"), st0 = store("st-settings", {}); if (f0 && st0.fontSize === undefined) SET.fontSize = f0; })();
  if (SET.ui === "macos") { SET.ui = "gui"; SET.os = "macos"; } // 以前「界面风格」里的 macOS：现在是应用风格
  // 缩略图的默认改成了「仅滚动时显示」：以前存下的是旧默认（show）就换成新的——只换一次（设置文件读到时算数）
  var MIG_MINI = "st-mig-mini";
  var migrateMini = function (o) {
    if (!o || localStorage.getItem(MIG_MINI + "2")) return false;
    var ch = false;
    if (!localStorage.getItem(MIG_MINI) && (o.minimap === "show" || o.minimap === true)) { o.minimap = "scroll"; ch = true; }
    if (o.panelAlign === "left") { o.panelAlign = "center"; ch = true; } // 面板的默认改成「居中」（只在编辑区下面、不伸到主侧栏下）：存下的旧默认换掉，只换一次
    return ch;
  };
  if (migrateMini(SET)) keep("st-settings", SET);
  if (!FLOC()) { localStorage.setItem(MIG_MINI, "1"); localStorage.setItem(MIG_MINI + "2", "1"); }
  // 设置文件：测试用的（本地开发服务器 :8787 上的页面）用另一份——以前测试和你的 App 共用这一份，测试一跑就可能把你调好的字号这些冲掉
  var setFile = function () { var F = FLOC(), i = F && F.info ? F.info() : null; return ((i && i.home) || home()) + "/.paimon/studio" + (location.port === "8787" ? "-dev" : "") + ".json"; };
  var setMtime = 0;
  var SETP = {}; // 预览：菜单里指着的那一种（缩略图的样子）临时用上
  var OS_UI = { claude: "gui", terminal: "tui" }; // 应用风格定了 Agent 显示风格的：Claude App 只有 GUI，Pure Terminal 只有 TUI
  // 应用风格、Agent 显示风格：每个窗口各管各的（用户 2026-10-28：换一个窗口的风格，别的开着的窗口不跟着变）——这个窗口换过就记在它自己这里（按窗口号），
  //   设置里的那一份是「新开的窗口用哪种」（换的时候也一起改）。别的窗口改了设置文件里的这一项，这个窗口换过的照旧
  var WIN_KEYS = { os: 1, ui: 1 }, winK = function (k) { return "st-win" + ((window.TSU_WIN && TSU_WIN.id) || 1) + "-" + k; };
  var winOwn = function (k) { if (!WIN_KEYS[k]) return undefined; try { var v = sessionStorage.getItem(winK(k)); return v === null ? undefined : v; } catch (e) { return undefined; } };
  function getv(k, real) {
    if (k === "ui") { var os0 = getv("os", real); if (OS_UI[os0]) return OS_UI[os0]; }
    var wo = winOwn(k);
    var v = !real && k in SETP ? SETP[k] : wo !== undefined ? wo : SET[k] === undefined ? SET_DEF[k] : SET[k];
    if (k === "minimap" && typeof v === "boolean") v = v ? "show" : "hide"; // 以前是开 / 关
    if (k === "minimap" && v === "transparent") v = "show"; // 以前的「透明」
    if (k === "settingsDesc" && v !== "all") v = "key"; // 以前还有「跟随应用风格」：现在默认只显示必要的
    // 以前只有一个「高亮配色」：按它是浅色的还是深色的，算作那一边的（另一边跟随配色方案）
    // Claude App 的主题：第一次用的时候照配色方案来（自动 → 跟随系统，浅色的 → 浅色，深色的 → 深色）；之后各管各的
    if (k === "claudeTheme" && SET[k] === undefined && !(!real && k in SETP)) { var cs0 = SET.colorScheme; v = !cs0 || cs0 === "auto" ? "system" : typeof cs0 === "object" ? (cs0.type === "light" ? "light" : "dark") : SCHEMES && SCHEMES[cs0] ? SCHEMES[cs0].type : "system"; }
    if ((k === "highlightLight" || k === "highlightDark") && SET[k] === undefined && !(!real && k in SETP)) { var hs = SET.highlightScheme; if (typeof hs === "string" && HLS && HLS[hs] && (HLS[hs].type === "light") === (k === "highlightLight")) v = hs; }
    return v;
  }
  function setv(k, v, sure) {
    if (k === "os" && OS_FROZEN[v] && !sure && (getv("os", true) || "vscode") !== v) return frozenAsk(v); // 暂停开发的风格：先问一句
    if (k === "fontSize") fontAt = Date.now();
    if (WIN_KEYS[k]) { try { sessionStorage.setItem(winK(k), String(v)); } catch (e) { /* 存不了：照全局的 */ } }
    SET[k] = v;
    keep("st-settings", SET);
    if (k === "statusBar" || k === "statusStats" || k === "statusRates") {
      allWins().forEach(function (w) { if (w.st && w.open) { statusBar(w); layBar(w); } });
    } else applySettings();
    if (k === "notifDetail" && window.TSU_NOTIF && TSU_NOTIF.setDetail) TSU_NOTIF.setDetail(v, true);
    if (k === "appLauncher") { allWins().forEach(function (w) { syncAct(w); }); if (STUDIO.apps && STUDIO.apps.dock) STUDIO.apps.dock(); }
    if (k === "claudeTheme" || k === "colorScheme" || k === "os") document.dispatchEvent(new Event("st-theme-mode")); // 深浅色跟不跟系统变了：窗口那边（native.js）跟上
    if (FLOC()) writeKey(k);
  }
  // 写设置文件：只改这一项——先读文件里现在的，把这一项改上再写回去。以前整份写这个页面记着的那一套：另一个窗口（藏着的不读文件）、
  //   测试用的 App（同一个文件，它自己记着旧的）随便改一项，就把别处刚改的冲掉了（⌘+ 调大的字号，重启后又回去了）。
  //   文件里别的项和这里记着的不一样（别处改过）：顺手跟上
  var wq = Promise.resolve();
  function writeKey(k) {
    if (window.TSU_VERIFICATION_RUN) return;
    wq = wq.then(function () {
      return FLOC().read(setFile()).then(function (b) { try { var j = JSON.parse(new TextDecoder().decode(b)); return j && typeof j === "object" && !Array.isArray(j) ? j : null; } catch (e) { return null; } }, function () { return null; }).then(function (cur) {
        if (!cur) return FLOC().write(setFile(), settingsText());
        var v = k === "ui" ? (SET.ui !== undefined ? SET.ui : SET_DEF.ui) : getv(k, true), moved = false;
        Object.keys(cur).forEach(function (x) { if (x !== k && JSON.stringify(cur[x]) !== JSON.stringify(SET[x])) { SET[x] = cur[x]; moved = true; } });
        if (v === undefined) delete cur[k]; else cur[k] = v;
        if (moved) { keep("st-settings", SET); applySettings(); }
        return FLOC().write(setFile(), JSON.stringify(cur, null, 2) + "\n");
      }).then(function () { return FLOC().stat(setFile()); }).then(function (st) { if (st) setMtime = st.mtime; }).catch(function () {});
    });
  }
  function settingsText() {
    var o = {};
    // 写进文件的是用户自己选的：不带预览着的（previewSet），也不带应用风格定死的（Claude App 里 ui 读出来总是 gui——
    // 以前把它写进了文件，回到 VS Code 就变成了 GUI）
    Object.keys(SET_DEF).forEach(function (k) { o[k] = k === "ui" ? (SET.ui !== undefined ? SET.ui : SET_DEF.ui) : getv(k, true); });
    Object.keys(SET).forEach(function (k) { if (!(k in o)) o[k] = SET[k]; });
    return JSON.stringify(o, null, 2) + "\n";
  }
  // 文件在别处改了（在编辑器里改、agent 改）：读回来，马上用上
  // 第一次读设置文件：页面一起来就读（以前等 2 秒一次的定时器——界面已经露出来了才换成你的字号，看得见跳一下）；读完了界面才露出来（live.js 等 settingsReady）
  var setReadyRes = null, setReady = new Promise(function (r) { setReadyRes = r; });
  // 设置读到以后：这个窗口的风格定下来（之后别的窗口换风格，这个窗口不跟着变；它自己换过的照它自己的）
  var winPin = function () { Object.keys(WIN_KEYS).forEach(function (k) { if (winOwn(k) === undefined && SET[k] !== undefined) { try { sessionStorage.setItem(winK(k), String(SET[k])); } catch (e) { /* 存不了就算了 */ } } }); };
  var markReady = function () { if (setReadyRes) { var r = setReadyRes; setReadyRes = null; r(); winPin(); } };
  setTimeout(function () { loadSettingsFile(); }, 0); // local.js 在前面，TSU_LOCAL 这时已经有了
  // 新设备借 Mac 用（iPhone、iPad）：第一次照那台 Mac 的设置整份抄一份（全名、头像、风格、布局……同 clone），之后各管各的（这边改的不回写 Mac，Mac 改的也不再抄过来）。
  //   抄过的记在 vs-cloned-mac（哪台 Mac）；最多等 4 秒（Mac 一时连不上就先用自己的，下次打开再抄）
  //   名字、称呼、头像（同一个人）每次打开都照 Mac 的
  function cloneFromMac() {
    var N = window.nadosNative, L = LOC(), key = "vs-cloned-mac", mac = (N && N.mac) || "1";
    if (!N || !N.remote || !L) return Promise.resolve();
    var all = localStorage.getItem(key) !== mac;
    var job = (L.ready || Promise.resolve()).then(function () { var h = home(); if (!h) throw new Error("no home"); return L.read(h + "/.paimon/studio.json"); }).then(function (b) {
      var j = JSON.parse(new TextDecoder().decode(b));
      if (!j || typeof j !== "object" || Array.isArray(j)) return;
      var ch = false;
      Object.keys(j).forEach(function (k) { if ((all || PERSONAL.indexOf(k) >= 0) && JSON.stringify(SET[k]) !== JSON.stringify(j[k])) { SET[k] = j[k]; ch = true; } });
      if (ch) { keep("st-settings", SET); applySettings(); }
      if (all) localStorage.setItem(key, mac);
    }).catch(function () { /* 读不到：先用当前设备自己的，下次打开再抄 */ });
    return Promise.race([job, new Promise(function (r) { setTimeout(r, 4000); })]);
  }
  function loadSettingsFile() {
    var F = FLOC();
    if (!F) { if (!setReadyRes) return; return cloneFromMac().then(markReady, markReady); }
    (F.ready || Promise.resolve()).then(function () { return F.stat(setFile()); }).then(function (st) {
      if (!st && window.TSU_VERIFICATION_RUN) return;
      if (!st) return F.write(setFile(), settingsText()).then(function () { return F.stat(setFile()); }).then(function (s2) { if (s2) setMtime = s2.mtime; });
      if (st.mtime === setMtime) return;
      setMtime = st.mtime;
      return F.read(setFile()).then(function (b) {
        try { var j = JSON.parse(new TextDecoder().decode(b)); if (j && typeof j === "object" && !Array.isArray(j)) { var mig = migrateMini(j); localStorage.setItem(MIG_MINI, "1"); localStorage.setItem(MIG_MINI + "2", "1"); var fzAt = +localStorage.getItem("tsu-font-at") || 0, fzNow = +localStorage.getItem("tsu-font"); if ((fzAt > st.mtime || j.fontSize == null) && fzNow && j.fontSize !== fzNow) { j.fontSize = fzNow; setTimeout(function () { writeKey("fontSize"); }, 0); } /* ⌘+ ⌘- 刚调过、文件比它旧：用调的那个（localStorage，几个窗口共用；不是这个窗口记着的，它可能是旧的），写回文件 */ SET = Object.assign({}, SET_DEF, j); fontAt = Math.max(fzAt, st.mtime); var fz = fzNow; if (fz && !localStorage.getItem("tsu-font-mig1")) { localStorage.setItem("tsu-font-mig1", "1"); if (+(j.fontSize || SET_DEF.fontSize) === SET_DEF.fontSize && fz !== SET_DEF.fontSize) { SET.fontSize = fz; setTimeout(function () { setv("fontSize", fz); }, 0); } } /* 以前 ⌘+ / ⌘- 只记在当前设备上、没写进设置：文件里还是默认的 13 时，一次性补进去 */ keep("st-settings", SET); applySettings(); if (mig) { setv("minimap", j.minimap); setv("panelAlign", j.panelAlign); } if (window.TSU_EXT) TSU_EXT.refresh(); if ((j.notifDetail === "verbose" || j.notifDetail === "recommended") && window.TSU_NOTIF && TSU_NOTIF.setDetail) TSU_NOTIF.setDetail(j.notifDetail, true); document.dispatchEvent(new Event("st-settings-changed")); } } catch (e) { /* 写坏了：保留上一次好的 */ }
      });
    }).catch(function () {}).then(markReady); // 文件没变 / 读不到：也算读过了
  }
  setInterval(function () { if (!document.hidden) loadSettingsFile(); }, 2000);

  // ======== 第一次打开（新装的 App）：先选样子——两种推荐的（Visual Studio Code + 终端界面、Claude Desktop）大大地摆着，
  //   「Visual Studio Code + 图形界面」一行小字放在下面（不推荐）；以后在 设置 › 通用 里随时换。设置文件读到了、里面没选过应用风格才问 ========
  var ART_VS = '<svg viewBox="0 0 120 72" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="1" y="1" width="118" height="70" rx="6"/><path d="M12 1v70M40 1v70M40 12h79M40 50h79"/><rect x="45" y="17" width="40" height="3" rx="1.5" fill="currentColor" stroke="none" opacity=".5"/><rect x="45" y="24" width="60" height="3" rx="1.5" fill="currentColor" stroke="none" opacity=".35"/><rect x="45" y="31" width="50" height="3" rx="1.5" fill="currentColor" stroke="none" opacity=".35"/><rect x="45" y="56" width="30" height="3" rx="1.5" fill="currentColor" stroke="none" opacity=".35"/><rect x="16" y="8" width="18" height="2.5" rx="1.2" fill="currentColor" stroke="none" opacity=".4"/><rect x="16" y="14" width="14" height="2.5" rx="1.2" fill="currentColor" stroke="none" opacity=".3"/><rect x="16" y="20" width="16" height="2.5" rx="1.2" fill="currentColor" stroke="none" opacity=".3"/></svg>';
  var ART_CA = '<svg viewBox="0 0 120 72" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="1" y="1" width="118" height="70" rx="6"/><path d="M30 1v70M88 1v70"/><rect x="6" y="9" width="18" height="2.5" rx="1.2" fill="currentColor" stroke="none" opacity=".4"/><rect x="6" y="15" width="14" height="2.5" rx="1.2" fill="currentColor" stroke="none" opacity=".3"/><rect x="6" y="21" width="16" height="2.5" rx="1.2" fill="currentColor" stroke="none" opacity=".3"/><rect x="52" y="10" width="30" height="8" rx="4" fill="currentColor" stroke="none" opacity=".25"/><rect x="36" y="24" width="44" height="3" rx="1.5" fill="currentColor" stroke="none" opacity=".4"/><rect x="36" y="31" width="38" height="3" rx="1.5" fill="currentColor" stroke="none" opacity=".35"/><rect x="36" y="56" width="46" height="9" rx="4.5"/><rect x="92" y="6" width="23" height="28" rx="3"/><rect x="92" y="38" width="23" height="28" rx="3"/></svg>';
  function firstRun(force) {
    if (!force && (!termapp() || SET.os !== undefined || localStorage.getItem("st-first-style"))) return;
    if (document.querySelector(".st-first")) return;
    var box = document.createElement("div");
    box.className = "st-firstwin";
    var card = function (id, title, desc, art, rec) { return '<button type="button" class="st-fcard" data-fs="' + id + '"><span class="st-fart">' + art + "</span><b>" + esc(title) + (rec ? '<i class="st-frec">' + esc("推荐") + "</i>" : "") + "</b><span>" + esc(desc) + "</span></button>"; };
    box.innerHTML = '<div class="st-fh">' + esc("选择 Vibing Studio 的样子") + '</div><div class="st-fsub">' + esc("以后随时能在 设置 › 通用 里换") + '</div><div class="st-fcards">' +
      card("vscode-tui", "Visual Studio Code", "工作台：侧栏、标签页、面板；对话同 Claude Code 的终端界面", ART_VS, true) +
      card("claude", "Claude Desktop", "同 Claude 桌面 App：会话列表、图形界面的对话、右边的卡片", ART_CA, true) + "</div>" +
      '<button type="button" class="st-fother" data-fs="vscode-gui">' + esc("Visual Studio Code + 图形界面（不推荐）") + "</button>";
    var M = modalOpen(box, { cls: "st-first" });
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-fs]");
      if (!b) return;
      var v = b.dataset.fs;
      localStorage.setItem("st-first-style", v);
      if (v === "claude") setv("os", "claude"); else { setv("os", "vscode"); setv("ui", v === "vscode-gui" ? "gui" : "tui"); }
      modalClose(M);
      setTimeout(function () { if (window.TSU_WELCOME) TSU_WELCOME.open(); }, 400); // 选完外观：开一次欢迎页（能做什么、连上没有、快捷键）
    });
    var f0 = box.querySelector(".st-fcard"); if (f0) f0.focus();
  }
  var frT = setInterval(function () { if (!LOC()) { clearInterval(frT); return; } if (!setMtime) return; clearInterval(frT); firstRun(); }, 1000); // 设置文件读到（或刚建好）以后看一眼

  // ======== 配色方案：一套颜色管整个窗口（工具栏、标签、侧栏、终端、页面）========
  var SCHEMES = {
    // 名字说人话：深色 / 浅色（默认那一对，深灰 / 纯白底）、深灰 / 浅灰（同 VS Code）、柔和深色 / 柔和浅色（低对比的青蓝 / 米黄，就是 Solarized）；id 不变，选过的照旧
    "paimon-dark": { name: "深色", desc: "默认深色", type: "dark", colors: { bg: "#1e1e1e", bg2: "#1e1e1e", bg3: "#1c1c1c", line: "#242424", fg: "#d6d6d6", hi: "#ffffff", dim: "#808080", faint: "#4a4a4a", accent: "#b1b9f9", onAccent: "#000000", orange: "#d77757", green: "#4eba65", red: "#ff6b80", blue: "#6eaaff", yellow: "#e5c07b" } },
    "paimon-light": { name: "浅色", desc: "默认浅色（纯白）", type: "light", colors: { bg: "#ffffff", bg2: "#f2f2f2", bg3: "#e9e9e9", line: "#dddddd", fg: "#1a1a1a", hi: "#000000", dim: "#8a8a8a", faint: "#c8c8c8", accent: "#5a67d8", onAccent: "#ffffff", orange: "#c4613d", green: "#2e8b57", red: "#d20f39", blue: "#286ec8", yellow: "#a07800" } },
    "dark-gray": { name: "深灰", desc: "Visual Studio Code 深色（Dark Modern）", type: "dark", colors: { bg: "#1f1f1f", bg2: "#181818", bg3: "#313131", line: "#2b2b2b", fg: "#cccccc", hi: "#ffffff", dim: "#9d9d9d", faint: "#555555", accent: "#0078d4", onAccent: "#ffffff", focus: "#0078d4", orange: "#d77757", green: "#4eba65", red: "#f48771", blue: "#4daafc", yellow: "#e5c07b" },
      terminal: { background: "#1f1f1f" } },
    "light-gray": { name: "浅灰", desc: "Visual Studio Code 浅色（Light Modern）", type: "light", colors: { bg: "#ffffff", bg2: "#f8f8f8", bg3: "#ffffff", line: "#e5e5e5", fg: "#3b3b3b", hi: "#1f1f1f", dim: "#6e6e6e", faint: "#b5b5b5", accent: "#005fb8", onAccent: "#ffffff", focus: "#005fb8", orange: "#b35900", green: "#2ea043", red: "#c72e0f", blue: "#005fb8", yellow: "#895503" },
      terminal: { background: "#ffffff" } },
    "solarized-dark": { name: "柔和深色", desc: "Solarized 深色", type: "dark", hl: "solarized-dark", colors: { bg: "#002b36", bg2: "#073642", bg3: "#0a3c48", line: "#0e4a57", fg: "#93a1a1", hi: "#fdf6e3", dim: "#657b83", faint: "#586e75", accent: "#268bd2", onAccent: "#fdf6e3", orange: "#cb4b16", green: "#859900", red: "#dc322f", blue: "#268bd2", yellow: "#b58900" },
      terminal: { background: "#002b36", foreground: "#93a1a1", cursor: "#93a1a1", black: "#073642", red: "#dc322f", green: "#859900", yellow: "#b58900", blue: "#268bd2", magenta: "#d33682", cyan: "#2aa198", white: "#eee8d5",
        brightBlack: "#586e75", brightRed: "#cb4b16", brightGreen: "#859900", brightYellow: "#b58900", brightBlue: "#839496", brightMagenta: "#6c71c4", brightCyan: "#93a1a1", brightWhite: "#fdf6e3" } },
    "solarized-light": { name: "柔和浅色", desc: "Solarized 浅色", type: "light", hl: "solarized-light", colors: { bg: "#fdf6e3", bg2: "#eee8d5", bg3: "#e6dfc8", line: "#dcd4bc", fg: "#586e75", hi: "#002b36", dim: "#93a1a1", faint: "#c9c2ab", accent: "#268bd2", onAccent: "#fdf6e3", orange: "#cb4b16", green: "#859900", red: "#dc322f", blue: "#268bd2", yellow: "#b58900" },
      terminal: { background: "#fdf6e3", foreground: "#586e75", cursor: "#586e75", black: "#073642", red: "#dc322f", green: "#859900", yellow: "#b58900", blue: "#268bd2", magenta: "#d33682", cyan: "#2aa198", white: "#eee8d5",
        brightBlack: "#002b36", brightRed: "#cb4b16", brightGreen: "#586e75", brightYellow: "#657b83", brightBlue: "#839496", brightMagenta: "#6c71c4", brightCyan: "#93a1a1", brightWhite: "#fdf6e3" } },
  };
  // ======== 高亮配色：代码里的颜色（关键字 k、类型 / 声明 d、函数 f、字符串 s、注释 c、数字 n、属性 / 参数 p、变量 v、标题 h、链接 / 属性名 a）========
  // 文件页（查看、编辑）和对话里的代码块都用它；auto = 跟着配色方案（方案自己配了就用它的，不然深色 Monokai、浅色 Paimon 浅色）
  var HLS = {
    "vscode-dark": { name: "Dark+", desc: "Visual Studio Code 默认深色", type: "dark", c: { k: "#c586c0", d: "#569cd6", f: "#dcdcaa", s: "#ce9178", c: "#6a9955", n: "#b5cea8", p: "#9cdcfe", v: "#9cdcfe", h: "#569cd6", a: "#9cdcfe" } },
    "monokai": { name: "Monokai", type: "dark", c: { k: "#f92672", d: "#66d9ef", f: "#a6e22e", s: "#e6db74", c: "#75715e", n: "#ae81ff", p: "#fd971f", v: "#f8f8f2", h: "#66d9ef", a: "#a6e22e" } },
    "one-dark": { name: "One Dark", type: "dark", c: { k: "#c678dd", d: "#c678dd", f: "#61afef", s: "#98c379", c: "#7f848e", n: "#d19a66", p: "#e06c75", v: "#e06c75", h: "#e06c75", a: "#d19a66" } },
    "dracula": { name: "Dracula", type: "dark", c: { k: "#ff79c6", d: "#ff79c6", f: "#50fa7b", s: "#f1fa8c", c: "#6272a4", n: "#bd93f9", p: "#ffb86c", v: "#f8f8f2", h: "#bd93f9", a: "#50fa7b" } },
    "github-dark": { name: "GitHub 深色", type: "dark", c: { k: "#ff7b72", d: "#ff7b72", f: "#d2a8ff", s: "#a5d6ff", c: "#8b949e", n: "#79c0ff", p: "#ffa657", v: "#ffa657", h: "#79c0ff", a: "#7ee787" } },
    "solarized-dark": { name: "柔和深色", type: "dark", c: { k: "#859900", d: "#859900", f: "#268bd2", s: "#2aa198", c: "#586e75", n: "#d33682", p: "#cb4b16", v: "#268bd2", h: "#cb4b16", a: "#6c71c4" } },
    "vscode-light": { name: "Light+", desc: "Visual Studio Code 默认浅色", type: "light", c: { k: "#af00db", d: "#0000ff", f: "#795e26", s: "#a31515", c: "#008000", n: "#098658", p: "#001080", v: "#001080", h: "#0000ff", a: "#001080" } },
    "github-light": { name: "GitHub 浅色", type: "light", c: { k: "#cf222e", d: "#cf222e", f: "#8250df", s: "#0a3069", c: "#6e7781", n: "#0550ae", p: "#953800", v: "#953800", h: "#0550ae", a: "#116329" } },
    "paimon-light": { name: "浅色", type: "light", c: { k: "#d7005f", d: "#0086b3", f: "#508200", s: "#a07800", c: "#8c8773", n: "#7d3cc8", p: "#c86400", v: "#1a1a1a", h: "#5a67d8", a: "#5a67d8" } },
    "solarized-light": { name: "柔和浅色", type: "light", c: { k: "#859900", d: "#859900", f: "#268bd2", s: "#2aa198", c: "#93a1a1", n: "#d33682", p: "#cb4b16", v: "#268bd2", h: "#cb4b16", a: "#6c71c4" } },
  };
  // 现在用哪一套：浅色时用「浅色模式」那一套、深色时用「深色模式」那一套（以前写在文件里的自定义颜色 {k: …} 照旧优先）
  function hlOf(id, sc) {
    sc = sc || schemeOf();
    if (id === undefined) { var old = getv("highlightScheme"); id = old && typeof old === "object" ? old : getv(sc.type === "light" ? "highlightLight" : "highlightDark"); }
    if (id && typeof id === "object") return { name: "自定义", c: Object.assign({}, HLS["vscode-dark"].c, id) };
    if (!HLS[id]) id = sc.hl || (sc.type === "light" ? "paimon-light" : "monokai");
    return HLS[id];
  }
  function applyHL(h) {
    var c = (h || hlOf()).c;
    Object.keys(c).forEach(function (k) { root.style.setProperty("--hl-" + k, c[k]); });
  }
  // TTU 画的代码（对话里的代码块、文件预览）颜色是写死的 Dark+ / Light+：认出这几种颜色，换成变量，跟着高亮配色走
  var TTU_HL = { "249,38,114": "k", "102,217,239": "d", "166,226,46": "f", "230,219,116": "s", "117,113,94": "c", "190,132,255": "n", "253,151,31": "p",
    "215,0,95": "k", "0,134,179": "d", "80,130,0": "f", "160,120,0": "s", "140,135,115": "c", "125,60,200": "n", "200,100,0": "p" };
  function hlHtml(h) { return String(h).replace(/color:rgb\((\d+),(\d+),(\d+)\)/g, function (m, r, g, b) { var k = TTU_HL[r + "," + g + "," + b]; return k ? "color:var(--hl-" + k + ")" : m; }); }
  var darkMQ = matchMedia("(prefers-color-scheme: dark)");
  var SCHEME_PAIR = { "dark-gray": "light-gray", "light-gray": "dark-gray", "paimon-dark": "paimon-light", "paimon-light": "paimon-dark", "solarized-dark": "solarized-light", "solarized-light": "solarized-dark" };
  // 某个模式下用的配色方案：现在的方案就是这个模式的就用它，不然用它的另一半（深灰 ↔ 浅灰），都没有就 Paimon 的
  function schemeForMode(mode) {
    var cs = getv("colorScheme");
    if (typeof cs === "string" && SCHEMES[cs]) { if (SCHEMES[cs].type === mode) return SCHEMES[cs]; if (SCHEME_PAIR[cs] && SCHEMES[SCHEME_PAIR[cs]]) return SCHEMES[SCHEME_PAIR[cs]]; }
    else if (cs && typeof cs === "object" && (cs.type === "light" ? "light" : "dark") === mode) return schemeOf(cs);
    return SCHEMES[mode === "light" ? "paimon-light" : "paimon-dark"];
  }
  function schemeOf(id) {
    // Claude App 风格有它自己的「主题」（跟随系统 / 浅色 / 深色）：只管 Claude App，不动 VS Code 的配色方案
    if (id === undefined && (getv("os") || "vscode") === "claude") { var ct = getv("claudeTheme"); return schemeForMode(ct === "light" || ct === "dark" ? ct : darkMQ.matches ? "dark" : "light"); }
    id = id === undefined ? getv("colorScheme") : id;
    if (id && typeof id === "object") return { name: "自定义", type: id.type === "light" ? "light" : "dark", colors: Object.assign({}, SCHEMES[id.type === "light" ? "paimon-light" : "paimon-dark"].colors, id.colors || {}), terminal: id.terminal };
    if (!SCHEMES[id]) id = darkMQ.matches ? "paimon-dark" : "paimon-light";
    return SCHEMES[id];
  }
  var hexA = function (c, a) { var m = /^#([0-9a-f]{6})$/i.exec(c); if (!m) return c; var n = parseInt(m[1], 16); return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")"; };
  // 两个颜色按比例混（t = 0 是 a，1 是 b）：悬停、你说的话的底色这些从方案的底色和字色里调出来，换哪个方案都看得清
  var mix = function (a, b, t) {
    var p = /^#([0-9a-f]{6})$/i.exec(a), q = /^#([0-9a-f]{6})$/i.exec(b);
    if (!p || !q) return a;
    var x = parseInt(p[1], 16), y = parseInt(q[1], 16), ch = function (sh) { var u = (x >> sh) & 255, v = (y >> sh) & 255; return Math.round(u + (v - u) * t); };
    return "#" + [16, 8, 0].map(function (sh) { return ("0" + ch(sh).toString(16)).slice(-2); }).join("");
  };
  function applySettings(preview, hlPreview) {
    var sc = preview || schemeOf(), c = sc.colors, r = root.style;
    // 换配色：这一下里所有东西一起换——先关掉所有过渡（不然有的立刻变、有的 .12s .25s 慢慢淡过去，看着东一块西一块不同步），换完、样式算好了再开
    var scSig = sc.type + JSON.stringify(c) + JSON.stringify(sc.terminal || {}), theming = lastScSig !== null && scSig !== lastScSig;
    lastScSig = scSig;
    if (theming) root.classList.add("st-theming");
    applyHL(hlPreview || hlOf(undefined, sc));
    ["bg", "bg2", "bg3", "line", "fg", "hi", "dim", "faint", "orange", "green", "red", "blue", "yellow"].forEach(function (k) { r.setProperty("--st-" + k, c[k]); });
    r.setProperty("--st-lav", c.accent);
    r.setProperty("--st-focus", c.focus || c.blue); // 输入框的焦点框、滑块、已修改的竖线（VS Code 的两套用 VS Code 的蓝）
    r.setProperty("--st-onacc", c.onAccent);
    r.setProperty("--st-sel", hexA(c.accent, sc.type === "light" ? 0.12 : 0.16));
    var lt = sc.type === "light";
    root.classList.add("st-nosel"); // 界面本身的字（标签、按钮、菜单、目录……）一律选不中；对话、终端、文件内容、设置里的值（路径、版本、账号、用量）照常能选
    root.classList.toggle("st-gui", getv("ui") === "gui"); // Agent 显示风格 GUI：对话、快速查看、仪表盘也是图形的样子
    OS_MODES.forEach(function (x) { root.classList.toggle("st-os-" + x[0], (getv("os") || "vscode") === x[0]); }); // 应用风格
    // 底部面板开没开：每种风格各记各的（Claude App 的卡片也放在面板里——在那边开了卡片，回到 VS Code 不会跟着冒出终端、Agent 活动那一块）
    var osNow = getv("os") || "vscode";
    if (L.panelOs !== osNow) {
      L.panelBy = L.panelBy || {};
      if (L.panelOs) L.panelBy[L.panelOs] = !!L.panel;
      var pWant = !!L.panelBy[osNow], pCh = !!L.panel !== pWant;
      L.panel = pWant; L.panelOs = osNow; saveL();
      if (pCh) setTimeout(function () { allWins().forEach(function (w) { try { renderPanel(w); layBar(w); } catch (e) { /* 这一格还没搭好 */ } }); }, 0);
    }
    root.classList.toggle("st-macos", getv("os") === "macos"); // macOS：桌面、窗口、程序坞（macos.js）
    root.classList.toggle("st-tabs-single", getv("tabBar") === "single"); // 标签栏外观：单个标签页（只显示当前的）
    root.classList.toggle("st-tabs-hidden", getv("tabBar") === "hidden"); // 标签栏外观：隐藏
    for (const w of allWins()) w.ws?.placeEditorActions?.();
    root.classList.toggle("st-tabs-bottom", getv("tabBarPos") === "bottom"); // 标签栏位置：底部
    root.classList.toggle("st-tab-running-animation", getv("tabRunningAnimation") !== false);
    root.classList.toggle("st-pt-tabs", getv("ptTabBar") === "always"); // Pure Terminal：标签栏始终显示
    root.classList.toggle("st-pt-notitle", !getv("ptTitle")); // Pure Terminal：标题栏不显示标题
    ["left", "right", "center", "justify"].forEach(function (a) { root.classList.toggle("st-pa-" + a, getv("panelAlign") === a); }); // 面板对齐
    root.classList.toggle("st-act-compact", getv("activitySize") === "compact"); // 活动栏大小：精致（窄一点、图标小一点）；宽裕是默认
    root.classList.toggle("st-qcenter", getv("quickInput") === "center"); // 快速输入（命令面板）在中间
    root.classList.toggle("st-compact", getv("density") === "compact"); // 布局密度：紧凑
    var noLn = getv("codeLineNumbers") === false; // 代码文件的行号（设置 › 外观、标签栏 ··· 菜单）：关了就藏起行号那一栏，编辑器重新量宽度
    if (root.classList.contains("st-noln") !== noLn) { root.classList.toggle("st-noln", noLn); Object.keys(EDS || {}).forEach(function (p) { EDS[p].forEach(function (x) { if (x.api && x.api.view) x.api.view.requestMeasure(); }); }); }
    var codeWrapOn = getv("codeWrap") === true;
    if (root.classList.contains("st-codewrap") !== codeWrapOn) {
      root.classList.toggle("st-codewrap", codeWrapOn);
      Object.keys(EDS || {}).forEach(function (p) { EDS[p].forEach(function (x) { if (x.applyWrap) x.applyWrap(); }); });
      allPanes().forEach(function (p) { if (p.program && p.program.page === "file" && p.program.redraw) p.program.redraw(); });
    }
    var rankColOn = getv("sessionRankColor") !== false;
    if (root.dataset.rankCol !== (rankColOn ? "1" : "0")) {
      root.dataset.rankCol = rankColOn ? "1" : "0";
      if (rankColOn) window.TSU_LEDGER?.seed?.();
      allWins().forEach(function (w) { if (w.side && w.side.render) w.side.render(true); });
    }
    // Claude App 自己的：动画（减少：流式输出和界面上的动画都不播）、对话字体（GUI 对话的字）——只在 Claude App 风格下起作用
    root.classList.toggle("st-reduced", getv("os") === "claude" && getv("claudeMotion") === "reduced");
    r.setProperty("--ca-chat-font", CHAT_FONTS[getv("claudeChatFont")] || CHAT_FONTS.system);
    applyTitle();
    r.setProperty("--st-hover", c.hover || mix(c.bg, c.fg, lt ? 0.07 : 0.12)); // 列表里悬停的那行（同 VS Code 的 list.hoverBackground，要看得出来）
    r.setProperty("--st-hover2", mix(c.bg, c.fg, lt ? 0.13 : 0.2)); // 按钮按下 / 更重一点的悬停
    r.setProperty("--st-active", c.active || mix(c.bg, c.fg, lt ? 0.11 : 0.19)); // 选中的那行：一块实的底色（同 VS Code 资源管理器里选中的文件），字不变色
    // 你说的话、工具详情的底色：深色的原来是 24%（#333 压在纯黑上，一条条很重，整页看着脏——用户：白天的很美、夜间的脏）；
    //   按看上去的深浅对齐浅色的那一档（浅色 8% ≈ 亮度差 7，深色 13% ≈ 亮度差 11：暗处要稍多一点才看得出）
    r.setProperty("--st-ask", c.ask || mix(c.bg, c.fg, lt ? 0.08 : 0.13));
    r.setProperty("--st-prompt", c.prompt || mix(c.bg, lt ? "#000000" : "#ffffff", lt ? 0.06 : 0.216)); // 你说的话的底：同 Claude Code（黑底上是 55 灰，白底上是 240 灰）
    r.setProperty("--st-pill", mix(c.bg, c.fg, lt ? 0.08 : 0.22)); // 浮在对话上的小块（「跳到底部」）：还是要看得出来
    r.setProperty("--st-tab-selected", sc === SCHEMES["paimon-dark"] ? mix(c.bg, c.fg, 0.055) : c.bg);
    r.setProperty("--st-canvas", c.canvas || c.bg2); // 窗口的底：和边栏一样的灰（边栏、编辑区是放在它上面的圆角卡片，靠边线分开）
    r.setProperty("--st-shadow", lt ? "0 8px 24px rgba(0, 0, 0, 0.16)" : "0 10px 32px rgba(0, 0, 0, 0.5)"); // 弹出来的（菜单、选择器、浮动窗口）的投影：浅色方案淡一些
    r.setProperty("--st-fs", Math.max(10, Math.min(18, (+getv("fontSize") || 12) - 1)) + "px");
    // 字体：代码字体（终端、编辑器、TUI）；界面字体（跟随应用风格：VS Code、Pure Terminal 用等宽，Claude App、macOS 用系统字体）；GUI 对话的字号
    var mono = monoStack(), uf = getv("uiFont"), osf = getv("os") || "vscode";
    var sys = /Windows/.test(navigator.userAgent) ? '"Segoe UI Variable Text", "Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif' : '-apple-system, BlinkMacSystemFont, "PingFang SC", system-ui, sans-serif';
    r.setProperty("--st-mono", mono);
    var uiProp = uf === "system" || (uf !== "mono" && (osf === "claude" || osf === "macos"));
    r.setProperty("--st-font", uiProp ? sys : mono);
    root.classList.toggle("st-uiprop", uiProp); // 界面字是比例字：Agents 树不用等宽格子画（live.js renderTree），见 fonts.css
    var af = getv("agentFont"), agentProp = af === "system" || (af !== "mono" && getv("ui") === "gui"); // Agent 界面字：跟随显示方式 = TUI 等宽、GUI 系统字体
    r.setProperty("--st-agent-font", agentProp ? sys : mono); // Agent 自己的界面（任务一家子、子 Agent、分屏的标题、上下文卡片、GUI 整个对话）；见 fonts.css
    r.setProperty("--st-guifont", uf === "mono" ? mono : sys); // 图形界面（GUI、Agent Finder 的 GUI 样子）的界面字：系统字体，界面字体选了等宽就等宽
    r.setProperty("--st-fk", String((+getv("fontSize") || 12) / 12)); // 字号设置的比例（默认 13 = 1）：写死像素的界面（Agent Finder 等）乘它，跟着设置变大变小
    r.setProperty("--gv-fs", { small: "13px", medium: "14px", large: "15.5px" }[getv("transcriptSize")] || "14px");
    r.setProperty("--gv-colw", { classic: "680px", efficient: "880px", max: "1400px" }[getv("chatWidth")] || "880px"); // 对话那一栏的宽度（字的宽度，不算两边的边距）：经典 = Claude Desktop 的
    if (mono !== lastMono) { lastMono = mono; setTimeout(function () { allWins().forEach(function (w) { if (w.st) w.st.terms.forEach(function (t) { t.term.options.fontFamily = mono; }); }); allPanes().forEach(function (p) { if (p.setFont) p.setFont(+getv("fontSize") || 13); }); fitAll(); }, 0); }
    var light = sc.type === "light";
    // 终端、网页桌面原来那两个外观开关都跟着配色方案走（不再各管各的）
    if (localStorage.getItem("tsu-term") !== (light ? "light" : "dark")) localStorage.setItem("tsu-term", light ? "light" : "dark");
    if (root.classList.contains("light") !== light) { root.classList.toggle("light", light); localStorage.setItem("tsu-theme", light ? "light" : "dark"); }
    allWins().forEach(function (w) { w.el.classList.toggle("tl", light); });
    // 字号（⌘+ / ⌘- / ⌘0 和设置里的「字号」同一个值）：localStorage 的 tsu-font 是几个窗口共用的、最新调的那个（tsu-font-at 是什么时候调的）。
    //   这个窗口记着的比它旧（别的窗口刚调过、这个窗口藏着没读设置文件）：跟上它，不能反过来拿旧的盖回去（以前这样把调大的字号改回 12）；
    //   这个窗口的更新（设置里刚改了字号）：照这个窗口的
    var lsFont = +localStorage.getItem("tsu-font"), lsFontAt = +localStorage.getItem("tsu-font-at") || 0;
    if (lsFont && lsFont !== +getv("fontSize")) {
      if (lsFontAt > fontAt) { SET.fontSize = lsFont; fontAt = lsFontAt; keep("st-settings", SET); }
      else if (window.TSU_APP && TSU_APP.setFont) TSU_APP.setFont(+getv("fontSize"), true);
    } else if (!lsFont && window.TSU_APP && TSU_APP.setFont) TSU_APP.setFont(+getv("fontSize"), true);
    // 对话（TUI 画出来的字、左边的会话树）只在真的影响它们的设置变了时整段重画：深浅、字体、字号、应用风格、显示方式、语言。
    //   以前任何一项设置一动（包括同是深色的两套配色之间换、开关路径导航）都把开着的每个对话整段重画——几千行的对话一个就要一两百毫秒，换个颜色卡半秒。
    //   同深浅的配色之间换：颜色都是 CSS 变量，不用重画
    var rSig = [light, mono, uf, af, osf, getv("ui"), getv("codexStream"), getv("fontSize"), getv("transcriptSize"), getv("lang")].join("|");
    if (rSig !== lastRSig) { lastRSig = rSig; allPanes().forEach(function (p) { if (p.renderNow) p.renderNow(); }); allWins().forEach(function (w) { if (w.side) w.side.render(true); }); }
    allWins().forEach(function (w) { if (w.st) { w.st.terms.forEach(function (t) { t.term.options.theme = xtermTheme(); }); } renderSoon(w); });
    if (T() && T().applyUI) T().applyUI(); // 界面换了：开着的 agent 换外壳
    if (theming) { void getComputedStyle(root).color; setTimeout(function () { root.classList.remove("st-theming"); }, 40); } // 样式按新颜色算好（这时没有过渡），再把过渡打开
    syncGuiMapMode();
    if (theming) document.dispatchEvent(new Event("st-theme")); // 画在 canvas 上的（缩略图）照新颜色重画
  }
  var lastMono = null, lastScSig = null, lastRSig = "";
  function fitAll() { allWins().forEach(function (w) { if (w.st) fitTerms(w); }); }
  // 代码字体：设置里写了就用它（前面加上），后面跟着 Monaco、中文用苹方
  function monoStack() { var f = String(getv("codeFont") || "").trim().replace(/["\\;{}]/g, ""); return (f ? '"' + f + '", ' : "") + (/Windows/.test(navigator.userAgent) ? '"Cascadia Mono", Consolas, "Microsoft YaHei UI", "Microsoft YaHei", monospace' : 'Monaco, Menlo, Consolas, "DejaVu Sans Mono", "Ubuntu Mono", "Noto Sans Mono", "PingFang SC", "Noto Sans Mono CJK SC", "Noto Sans CJK SC", monospace'); } // 后面几个是 Linux 上常见的（Linux 版 App）
  // 这台 Mac 上装了的等宽字体（设置里「代码字体」的候选）：量一下宽度，和回退字体不一样就是有
  function monoFonts() {
    var c = document.createElement("canvas").getContext("2d"), probe = "mmmmmmmmmmlli10OoWw", base = {};
    ["monospace", "serif"].forEach(function (b) { c.font = "16px " + b; base[b] = c.measureText(probe).width; });
    return ["Monaco", "Menlo", "SF Mono", "JetBrains Mono", "Fira Code", "Source Code Pro", "Cascadia Code", "IBM Plex Mono", "Hack", "Iosevka", "Roboto Mono", "Ubuntu Mono", "Courier New", "PT Mono", "Andale Mono"]
      .filter(function (f) { return ["monospace", "serif"].some(function (b) { c.font = '16px "' + f + '", ' + b; return c.measureText(probe).width !== base[b]; }); });
  }
  // 终端的颜色：方案里写了就用它的，没写的用 Paimon 深 / 浅的那套
  function xtermTheme(sc, where) {
    sc = sc || schemeOf();
    var base = T() && T().baseXterm ? T().baseXterm(sc.type === "light") : {};
    // 底下面板里的终端：底色同面板、侧栏（bg2，同 VS Code 的 terminal.background 默认跟 panel.background）；
    //   编辑区的终端标签页（where = "editor"）：同 TUI 的会话，编辑区的底（深色黑、浅色白）——同一块地方不两种底色
    var bg = where === "editor" ? sc.colors.bg : sc.colors.bg2;
    return Object.assign({}, base, { foreground: sc.colors.fg }, sc.terminal || {}, { background: bg, cursorAccent: bg });
  }
  // 别的窗口 ⌘+ / ⌘- 调了字号（localStorage 的 tsu-font 变了）：这个窗口马上跟上，只改这边记着的和画面，不再写文件（调的那个窗口写过了）
  window.addEventListener("storage", function (e) {
    if (e.key !== "tsu-font" || !e.newValue || +e.newValue === +getv("fontSize")) return;
    var px = +e.newValue;
    SET.fontSize = px; fontAt = +localStorage.getItem("tsu-font-at") || Date.now();
    keep("st-settings", SET);
    applySettings();
    allPanes().forEach(function (p) { if (p.setFont) p.setFont(px); });
    document.dispatchEvent(new CustomEvent("tsu-font", { detail: px }));
  });
  darkMQ.addEventListener("change", function () { if (getv("os") === "claude" ? getv("claudeTheme") === "system" : getv("colorScheme") === "auto") applySettings(); });
  // 选配色方案（同 VS Code 的 Color Theme ⌘K ⌘T）：上下移动就先换上看看，回车定下，Esc 换回原来的
  function byType(table, cur, auto) {
    var items = [auto];
    ["light", "dark"].forEach(function (type) {
      Object.keys(table).filter(function (id) { return table[id].type === type; }).forEach(function (id) { items.push({ id: id, title: table[id].name, desc: table[id].desc || "", group: type === "light" ? "浅色" : "深色", on: id === cur }); });
    });
    return items;
  }
  function pickScheme(tw) {
    tw = tw || (T() && T().front());
    var cur = getv("colorScheme");
    quickPick(tw, {
      placeholder: "选择配色方案",
      items: byType(SCHEMES, cur, { id: "auto", title: "跟随系统", desc: "当前：" + SCHEMES[darkMQ.matches ? "paimon-dark" : "paimon-light"].name, group: "系统", on: cur === "auto" }),
      preview: function (it) { applySettings(schemeOf(it.id)); },
      pick: function (it) { setv("colorScheme", it.id); },
      cancel: function () { applySettings(); },
    });
  }
  function pickHighlight(tw) { // 选的是现在这个模式（浅色 / 深色）用的那一套
    tw = tw || (T() && T().front());
    var sc = schemeOf(), key = sc.type === "light" ? "highlightLight" : "highlightDark", cur = getv(key);
    quickPick(tw, {
      placeholder: sc.type === "light" ? "选择高亮配色（浅色模式）" : "选择高亮配色（深色模式）", sample: true,
      items: byType(HLS, cur, { id: "auto", title: "跟随配色方案", desc: "当前：" + hlOf("auto", sc).name, group: "自动", on: cur === "auto" }),
      preview: function (it) { applyHL(hlOf(it.id)); },
      pick: function (it) { setv(key, it.id); },
      cancel: function () { applyHL(); },
    });
  }
  // 选高亮配色时框底下那段代码（按 JS 高亮）
  function sampleCode() {
    var src = ["// 读取配置并返回默认值", "import { readFile } from \"fs/promises\";", "export async function load(path = \"./studio.json\") {", "  const text = await readFile(path, \"utf8\");", "  return { ...JSON.parse(text), fontSize: 13 };", "}"];
    if (!window.TSU_HL) return esc(src.join("\n"));
    var st = "", L = TSU_HL.LANG && (TSU_HL.LANG.js || TSU_HL.LANG.javascript);
    return src.map(function (l) { var r = TSU_HL.line(l, st, L); st = r[1]; return r[0]; }).join("\n");
  }
  // 通用的快速选择（同 VS Code 的 Quick Pick：命令面板、配色方案、高亮配色同一个框）：上面输入框（打字筛），下面一列；
  // 分组（item.group）：组和组之间一条线，组名在这组第一行的最右边；每项 title + 淡色的 desc，现在用的那个打 ✔。
  // 键盘 ↑↓ 移动（有 preview 就先换上看看）、回车定下、Esc 不换；鼠标只高亮（悬停不移动、不预览），点一下才选
  function quickPick(tw, o) {
    var box = document.createElement("div"), sel = Math.max(0, o.items.findIndex(function (x) { return x.on; })), shown = o.items;
    box.className = "st-palette";
    box.innerHTML = '<div class="st-pin"><span class="st-lav">❯</span><input spellcheck="false" autocomplete="off" placeholder="' + esc(o.placeholder || "") + '"></div><div class="st-plist"></div>' + (o.sample ? '<pre class="st-psample">' + sampleCode() + "</pre>" : "");
    palHost(tw, box, function () { close(false); });
    var input = box.querySelector("input"), listEl = box.querySelector(".st-plist"), done = false;
    var paint = function (preview) {
      var last = null;
      listEl.innerHTML = shown.map(function (it, i) {
        var g = it.group || "", first = g !== last;
        last = g;
        return (first && i ? '<div class="st-psep"></div>' : "") + '<div class="st-prow' + (i === sel ? " on" : "") + '" data-i="' + i + '"><span class="st-ptr">' + (i === sel ? "❯" : " ") + '</span><span class="st-cut st-pt">' + esc(it.title) + (it.desc ? '<span class="st-pdesc">' + esc(it.desc) + "</span>" : "") + "</span>" + (it.on ? '<span class="st-pchk">✔</span>' : "") + '<span class="st-pgrp">' + (first ? esc(g) : "") + "</span></div>";
      }).join("") || '<div class="st-dim st-prow">  无匹配结果</div>';
      var on = listEl.querySelector(".on"); if (on) on.scrollIntoView({ block: "nearest" });
      if (preview && o.preview && shown[sel]) o.preview(shown[sel]);
    };
    var close = function (ok) { if (done) return; done = true; palDone(box); box.remove(); if (!ok && o.cancel) o.cancel(); var P = tw.ws.active; if (P) P.focus(); };
    input.addEventListener("input", function () { var q = input.value.trim().toLowerCase(); shown = o.items.filter(function (it) { return !q || (it.title + " " + (it.desc || "") + " " + (it.group || "") + " " + (it.id || "")).toLowerCase().indexOf(q) >= 0; }); sel = 0; paint(true); });
    input.addEventListener("keydown", function (e) {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(shown.length - 1, sel + 1); paint(true); }
      else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, sel - 1); paint(true); }
      else if (e.key === "Enter") { e.preventDefault(); var it = shown[sel]; close(true); if (it) o.pick(it); }
      else if (e.key === "Escape") { e.preventDefault(); close(false); }
      e.stopPropagation();
    });
    listEl.addEventListener("mousedown", function (e) { var r = e.target.closest("[data-i]"); if (r) { e.preventDefault(); var it = shown[+r.dataset.i]; close(true); if (it) o.pick(it); } });
    input.addEventListener("blur", function () { setTimeout(function () { if (!done && document.activeElement !== input && !(document.activeElement && box.contains(document.activeElement))) close(false); }, 150); });
    paint(false);
    input.focus();
  }
  // 「高亮配色」下面：一段带增删的代码（用现在的高亮颜色画；Claude App、macOS 的设置里有）
  // ---- 代码外观（同 Claude App）：浅色、深色各选一套高亮（现在是浅色还是深色就用哪一套）；各自下面一张预览——用它自己那套颜色和那个模式的底色画，
  //      一段 diff：删掉、加上的行一行淡红 / 淡绿，改了的那几个词再深一点（逐词）----
  var HL_MODE_KEY = { light: "highlightLight", dark: "highlightDark" }; // 两个模式各用哪一套配色方案：schemeForMode（在 schemeOf 旁边）
  // 一段 HTML 里第 a 到 b 个字（不算标签）包一个 <mark>（逐词的增删）
  function markRange(html, a, b) {
    if (!(b > a)) return html;
    var box = document.createElement("div"), pos = 0, nodes = [], n;
    box.innerHTML = html;
    var tw0 = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    while ((n = tw0.nextNode())) nodes.push(n);
    nodes.forEach(function (t) {
      var s = pos, e = pos + t.data.length; pos = e;
      if (e <= a || s >= b) return;
      var mid = t.splitText(Math.max(a, s) - s); mid.splitText(Math.min(b, e) - Math.max(a, s));
      var m = document.createElement("mark"); m.className = "ss-wd"; mid.parentNode.replaceChild(m, mid); m.appendChild(mid);
    });
    return box.innerHTML;
  }
  function hlCard(mode) {
    var sc = schemeForMode(mode), h = hlOf(getv(HL_MODE_KEY[mode]), sc), c = sc.colors || {};
    var vars = Object.keys(h.c).map(function (k) { return "--hl-" + k + ":" + h.c[k]; }).concat(["--cb:" + c.bg, "--cf:" + c.fg, "--cl:" + c.line, "--cd:" + c.dim]).join(";");
    var A = '  return "Hello, " + name;', Bv = "  return `Hello, ${name}!`;", p = 0, s = 0;
    while (p < A.length && p < Bv.length && A[p] === Bv[p]) p++;
    while (s < A.length - p && s < Bv.length - p && A[A.length - 1 - s] === Bv[Bv.length - 1 - s]) s++;
    var L = [["1", " ", "function greet(name: string) {"], ["2", "-", A, p, A.length - s], ["2", "+", Bv, p, Bv.length - s], ["3", " ", "}"]];
    var hl = function (x) { try { return window.TSU_HL && TSU_HL.line ? TSU_HL.line(x, "", TSU_HL.LANG && (TSU_HL.LANG.typescript || TSU_HL.LANG.javascript))[0] : esc(x); } catch (e) { return esc(x); } };
    return '<div class="ss-code ss-code-' + mode + '" style="' + esc(vars) + '" aria-hidden="true">' + L.map(function (l) {
      return '<div class="ss-cl' + (l[1] === "-" ? " del" : l[1] === "+" ? " add" : "") + '"><span class="ss-ln">' + l[0] + '</span><span class="ss-sg">' + (l[1] === " " ? "" : l[1]) + "</span><code>" + (l[3] != null ? markRange(hl(l[2]), l[3], l[4]) : hl(l[2])) + "</code></div>";
    }).join("") + "</div>";
  }
  // 两边的选项：这个模式的配色排前面，另一种的放后面（也能选）
  var hlOpts = function (mode) { var ids = Object.keys(HLS); return [["auto", "跟随配色方案"]].concat(ids.filter(function (id) { return HLS[id].type === mode; }).concat(ids.filter(function (id) { return HLS[id].type !== mode; })).map(function (id) { return [id, HLS[id].name]; })); };
  var SYS_FONT = '-apple-system, BlinkMacSystemFont, "PingFang SC", system-ui, sans-serif';
  var setChange = function (k, v) {
    // 对话宽度选「最大利用」：先问一句（铺满以后一行字很长，不是每个人都想要）
    if (k === "chatWidth" && v === "max" && getv("chatWidth") !== "max") {
      return ask({ title: "使用全部宽度显示对话？", text: "「最大利用」会使对话占满编辑区宽度（最大约 1400 像素，两侧保留边距）。行较长时阅读可能较吃力，可随时切换回「效率」。", ok: "开启" }).then(function (ok) { if (ok) setv(k, v); else redrawSettings(); });
    }
    setv(k, v); if (k === "lang" && window.TSU_I18N) TSU_I18N.set(v);
    if (k === "menuBarIcon") menuBarSync();
  };
  // 菜单栏图标（同 Claude 的 App）：默认显示；关掉窗口不退出（Agent、命令照常跑），从菜单栏或程序坞叫回来，退出在图标的菜单、⌘Q 里
  function menuBarSync() { var N = window.nadosNative; if (N && N.call) N.call("statusItem.set", { on: getv("menuBarIcon") !== false }).catch(function () { /* 老版本的 App 没有：不管 */ }); }
  setTimeout(menuBarSync, 1500);
  if (window.nadosNative && nadosNative.on) nadosNative.on("status.settings", function () { var tw = allWins()[0]; if (tw && STUDIO.settings) STUDIO.settings(tw, "general"); });
  // 通用：每个应用风格都一样的——应用风格本身、显示语言；第二级「通用 › 高级」：设置说明、开发者功能
  addSettings("general", {
    title: "通用", icon: "⚙", desc: "应用风格、显示风格、配色、语言、翻译、通知",
    fields: function (tw) {
      var pull = function (sec) { if (!SECTIONS[sec]) return []; try { return secFields(sec, tw, true).filter(function (f) { return pulledTo(sec, f.key); }).map(function (f) { return Object.assign({}, f, { _sec: sec, must: true }, { desc: PULL_DESC[f.key] || "" }, f.key === "ui" ? { label: "Agent 显示风格" } : {}); }); } catch (e) { return []; } }; // 在通用里：「显示风格」写全是谁的；说明都显示（短的一句）
      var look = pull("appearance"), ui = look.filter(function (f) { return f.key === "ui"; }), theme = look.filter(function (f) { return f.key !== "ui"; }), tr0 = pull("view");
      return [
        { key: "os", label: "应用风格", desc: "Studio 的整体界面风格", must: true, kind: "seg", options: osModesNow().map(function (x) { return [x[0], x[1]]; }), value: getv("os"), def: SET_DEF.os },
      ].concat(ui, theme, [
        { key: "lang", label: "显示语言", desc: "菜单、设置和提示使用的语言", must: true, kind: "seg", options: [["auto", LANG_AUTO()], ["en", "English"], ["zh", "简体中文"]], value: getv("lang"), def: SET_DEF.lang },
      ], tr0.length ? [{ head: "翻译" }].concat(tr0, [{ head: "" }]) : [], [
        { key: "linkOpen", label: "打开链接", kind: "seg", options: [["builtin", "内置浏览器"], ["system", "系统浏览器"]], value: getv("linkOpen"), def: SET_DEF.linkOpen },
        { key: "askPopup", label: "提问卡片", kind: "toggle", value: getv("askPopup") === true, def: false },
        window.nadosNative ? { key: "askFront", label: "提问时切到前台", kind: "toggle", value: getv("askFront") === true, def: false } : null,
        window.nadosNative ? { key: "menuBarIcon", label: "菜单栏图标", kind: "toggle", value: getv("menuBarIcon") !== false, def: true } : null,
        { key: "agentNotify", label: "通知", kind: "seg", options: [["off", "关"], ["done", "完成或需要回应时"]], value: getv("agentNotify") || "off", def: SET_DEF.agentNotify },
        { key: "notifDetail", label: "通知详细度", desc: "推荐：仅推送后台会话，当前可见的前台会话不发通知；最详细：前台与后台全部推送", kind: "seg", options: [["recommended", "推荐"], ["verbose", "最详细"]], value: (window.TSU_NOTIF && TSU_NOTIF.detail ? TSU_NOTIF.detail() : getv("notifDetail")) || "recommended", def: SET_DEF.notifDetail },
        { key: "afterUpdateChangelog", label: "更新后打开更新内容", desc: "后台打开：在后台标签页打开更新内容，不打断当前会话；前台打开：自动切到更新内容；不自动打开：更新后不主动弹出", kind: "seg", options: [["background", "后台打开"], ["foreground", "前台打开"], ["off", "不自动打开"]], value: getv("afterUpdateChangelog") || "background", def: SET_DEF.afterUpdateChangelog },
        { key: "settingsDesc", label: "设置说明", desc: "在每项设置下方显示说明", page: "advanced", kind: "seg", options: [["key", "仅必要项"], ["all", "详细"]], value: getv("settingsDesc"), def: SET_DEF.settingsDesc },
        { key: "devFeatures", label: "开发者功能", desc: "显示已暂停开发的应用风格（macOS、Pure Terminal）" + (ssStyle() === "claude" ? "" : "（⌃⌘3、⌃⌘4）"), must: true, page: "advanced", kind: "toggle", value: !!getv("devFeatures"), def: false }, // Claude App 里不提快捷键
        // 配置文件：现在这一套存一份（~/.paimon/profiles/）、换成存过的一份、回到默认——名字、头像这些个人的不跟着换
        LOC() ? { key: "profSave", label: "设置配置文件", desc: "将当前设置保存为配置文件，以便之后切换", must: true, page: "advanced", kind: "button", text: "保存…", act: "profSave" } : null,
        LOC() ? { key: "profLoad", label: "切换配置文件", desc: "切换前建议先保存当前设置", must: true, page: "advanced", kind: "button", text: "选择…", act: "profLoad" } : null,
        { key: "profReset", label: "恢复默认设置", desc: "名称和头像将保留", must: true, page: "advanced", kind: "button", text: "恢复…", act: "profReset" },
      ].filter(Boolean), remoteFields());
    },
    change: function (k, v, tw) {
      if (k === "remoteOn" && window.TSU_REMOTE_HOST) { TSU_REMOTE_HOST.set(!!v); return redrawSettings(); }
      if (k === "loginOpen" && window.nadosNative) { nadosNative.call("app.autostart", { on: !!v }).then(function (r) { autostartSt = r; redrawSettings(); }, function () {}); return; }
      if (k === "remotePolicy" && window.TSU_REMOTE_HOST && TSU_REMOTE_HOST.setPolicy) { Promise.resolve(TSU_REMOTE_HOST.setPolicy(v)).then(redrawSettings); return; }
      return setChange(k, v, tw);
    },
    action: function (what, tw) {
      if (/^revoke:/.test(what) && window.TSU_REMOTE_HOST) { TSU_REMOTE_HOST.revoke(what.slice(7)); return redrawSettings(); }
      if (what === "openDevices") { var w0 = tw || (window.TSU_TERM && TSU_TERM.front ? TSU_TERM.front() : null); if (w0 && window.STUDIO && STUDIO.openPage) STUDIO.openPage(w0, "devices", ""); return; }
      profileAction(what, tw);
    },
  });
  // 其他设备使用这台 Mac（remote-host.js / RemoteHost.swift）：App 里才有——开关、连入时怎么确认、现在谁连着；
  //   允许过哪些设备、它们和这台互相能不能用、上次连接，在「设备」里画成图看、在那里移除（用户 2026-10-13：列表看不出谁是谁、双方的权限）
  var REMOTE_POLICIES = [["first", "首次连接时确认"], ["every", "每次连接都确认"], ["code", "首次连接时确认并输入验证码"], ["auto", "直接允许"]];
  var autostartSt = null; // Linux 版的「登录时打开」：{ on, supported }（app.autostart）
  function remoteFields() {
    var H = window.TSU_REMOTE_HOST;
    if (autostartSt === null && window.nadosNative && appInfo && (appInfo.commands || []).indexOf("app.autostart") >= 0) { autostartSt = false; nadosNative.call("app.autostart", {}).then(function (r) { autostartSt = r || false; redrawSettings(); }, function () {}); }
    if (!H) return [];
    if (!H.watched) { H.watched = true; H.watch(function () { redrawSettings(); }); }
    var on = H.on(), now = H.clients(), ok = H.approved(), pol = H.policy ? H.policy() : "", pols = H.policies && H.policies();
    var en = !!(window.TSU_I18N && TSU_I18N.lang && TSU_I18N.lang() === "en"), tz = function (c, e) { return en ? e : c; };
    var when = function (ms) { var d = new Date(ms); return isNaN(d.getTime()) ? "" : d.toLocaleDateString(en ? "en-US" : "zh-CN", { year: "numeric", month: "short", day: "numeric" }); };
    return [{ head: "其他设备" },
      { key: "remoteOn", label: appInfo && ["linux", "windows"].includes(appInfo.platform) ? "其他设备使用这台电脑" : "其他设备使用这台 Mac", must: true, kind: "toggle", value: on, def: false },
      // Linux 版：登录时打开（默认开；这台常常是给别的设备用的，重启后没人去点它就连不上）
      autostartSt && autostartSt.supported ? { key: "loginOpen", label: "登录时打开 Vibing Studio", must: true, kind: "toggle", value: !!autostartSt.on, def: true } : null,
      on && pol ? { key: "remotePolicy", label: "其他设备连接时", must: true, kind: "seg", options: pols ? REMOTE_POLICIES.filter(function (o) { return pols.indexOf(o[0]) >= 0; }) : REMOTE_POLICIES, value: pol, def: "auto" } : null,
      on ? { key: "remoteState", label: "状态", kind: "info", value: H.connected() ? (now.length ? tz("已连接 · ", "Connected · ") + now.map(function (c) { return c.name; }).join(tz("、", ", ")) : tz("已连接，等待其他设备", "Connected, waiting for other devices")) : tz("正在连接…", "Connecting…") } : null,
      { key: "remoteDevices", label: "设备与权限", desc: ok.length ? tz("允许过 " + ok.length + " 台设备", ok.length + (ok.length === 1 ? " device allowed" : " devices allowed")) : "", must: true, kind: "button", text: "打开「设备」", act: "openDevices" },
    ].filter(Boolean);
  }
  // ---- 设置的配置文件 ----
  var PROF_DIR = function () { return home() + "/.paimon/profiles"; }, PERSONAL = ["callMe", "fullName", "avatar"];
  function useProfile(j) { // 换成这一套（没写的项用默认）；个人的几项留着现在的
    var mine = {};
    PERSONAL.forEach(function (k) { if (SET[k] !== undefined) mine[k] = SET[k]; });
    SET = Object.assign({}, SET_DEF, j || {}, mine);
    keep("st-settings", SET);
    applySettings();
    document.dispatchEvent(new Event("st-theme-mode"));
    if (!window.TSU_VERIFICATION_RUN && FLOC()) FLOC().write(setFile(), settingsText()).then(function () { return FLOC().stat(setFile()); }).then(function (st) { if (st) setMtime = st.mtime; }).catch(function () {});
    redrawSettings();
  }
  function profileAction(what, tw) {
    var say = function (t, m) { if (window.TSU_DESK && TSU_DESK.alert) TSU_DESK.alert({ title: t, message: m || "", icon: "none", buttons: [{ label: "好", role: "default" }] }); };
    var p2 = function (n) { return (n < 10 ? "0" : "") + n; };
    if (what === "profSave" && LOC()) {
      var d = new Date(), nm = "设置 " + d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()) + " " + p2(d.getHours()) + "." + p2(d.getMinutes()) + ".json", fp = PROF_DIR() + "/" + nm;
      LOC().exec({ cmd: "/bin/mkdir -p " + T().shellEscape(PROF_DIR()) }).then(function () { return LOC().write(fp, settingsText()); }).then(function () { say("已存好这一套设置。", tilde(fp)); }, function (e) { say("没存成。", String((e && e.message) || e)); });
      return;
    }
    if (what === "profLoad" && LOC()) {
      LOC().list(PROF_DIR()).then(function (l) { return l || []; }, function () { return []; }).then(function (l) {
        var fs = l.filter(function (x) { return !x.dir && /\.json$/i.test(x.name); }).sort(function (a, b) { return (b.mtime || 0) - (a.mtime || 0); });
        if (!fs.length) return say("还没有存过配置。", "先点「存一份」把现在这一套存下来。");
        quickPick(tw, { placeholder: "选择要切换的配置文件", items: fs.map(function (x) { return { id: x.name, title: x.name.replace(/\.json$/i, ""), desc: tilde(PROF_DIR()) }; }), pick: function (it) {
          LOC().read(PROF_DIR() + "/" + it.id).then(function (b) {
            var j = null;
            try { j = JSON.parse(new TextDecoder().decode(b)); } catch (e) { j = null; }
            if (!j || typeof j !== "object" || Array.isArray(j)) return say("这份配置读不出来。", it.id);
            ask({ title: "切换到「" + it.title + "」？", text: "当前设置将替换为该配置文件（名称和头像保留）。", ok: "切换" }).then(function (ok) { if (ok) useProfile(j); });
          }, function (e) { say("这份配置读不出来。", String((e && e.message) || e)); });
        } });
      });
      return;
    }
    if (what === "profReset") ask({ title: "恢复默认设置？", text: "所有设置将恢复为默认值（名称和头像保留）。建议先保存当前设置。", ok: "恢复" }).then(function (ok) { if (ok) useProfile({}); });
  }
  // 快捷键（同 VS Code 的 Keyboard Shortcuts，放进设置里）：一行一个命令——名字、在哪儿有用（不是全局的才写）、右边一个个键帽；设置的搜索框直接能搜
  addSettings("keys", {
    title: "快捷键", icon: "⌨", desc: "查看命令及其快捷键",
    show: function () { return !root.classList.contains("st-os-claude"); }, // Claude App：不讲快捷键（同以前）
    fields: function () { return keyRows().map(function (r) { return { key: r.title, label: r.title, desc: r.when && r.when !== "全局" ? r.when : "", must: true, kind: "keys", keys: r.keys }; }); },
  });
  // 高级（左边最下面单独一项）：各区标了 page: "advanced" 的项都在这里，按原来的分区分小节；改的时候还是交给原来的分区（_sec）
  addSettings("advanced", {
    title: "高级", icon: "⋯", desc: "设置说明、开发者功能、长行与时间格式",
    fields: function (tw) {
      var out = [];
      ["general", "view"].forEach(function (k) {
        if (!SECTIONS[k]) return;
        var fs = [];
        try { fs = secFields(k, tw).filter(function (f) { return f && f.page === "advanced"; }); } catch (e) { fs = []; }
        if (!fs.length) return;
        out.push({ head: SECTIONS[k].title });
        fs.forEach(function (f) { out.push(Object.assign({}, f, { page: "", _sec: f._sec || k })); });
      });
      return out;
    },
  });
  // 对话宽度（图形界面的对话那一栏多宽）：最大利用 | 效率（默认）| 经典（Claude Desktop 的经典宽度）；选最大利用要确认一下（setChange）
  var CHAT_W = function () { return { key: "chatWidth", label: "对话宽度", desc: "经典：与 Claude Desktop 一致；效率：每行可显示更多代码", must: true, kind: "seg", options: [["max", "最大利用"], ["efficient", "效率"], ["classic", "经典"]], value: getv("chatWidth") || "efficient", def: SET_DEF.chatWidth }; };
  // 外观：这个应用风格自己的样子（Claude App 是它的主题、对话字体、动画；VS Code 是配色方案、界面字体、字号……），代码外观，Agent 怎么显示（TUI / GUI、外壳）
  addSettings("appearance", {
    title: "外观", icon: "◐", desc: "配色、字体、代码外观与 Agent 显示风格",
    fields: function () {
      var forced = OS_UI[getv("os")], other = forced && UI_MODES.filter(function (x) { return x[0] !== forced; })[0], na = {};
      if (other) na[other[0]] = NA;
      // 外观是这个应用风格自己的：Claude App 是它自己的主题、对话字体、动画（同 Claude App 的 Settings › General）；VS Code 这几种是配色方案、界面字体、字号……——互不影响
      var osName = (OS_MODES.filter(function (x) { return x[0] === (getv("os") || "vscode"); })[0] || [0, ""])[1]; // 小节标题写应用风格的名字：这几项只管这个风格
      var look = (getv("os") || "vscode") === "claude" ? [
        { head: osName },
        { key: "claudeTheme", label: "主题", desc: "浅色、深色或跟随系统", must: true, kind: "seg", options: [["system", "跟随系统"], ["light", "浅色"], ["dark", "深色"]], icons: THEME_ICO, value: getv("claudeTheme"), def: SET_DEF.claudeTheme },
        { key: "claudeChatFont", label: "对话字体", kind: "seg", options: [["system", "系统"], ["serif", "衬线"], ["sans", "无衬线"], ["dyslexic", "OpenDyslexic"]], value: getv("claudeChatFont"), def: SET_DEF.claudeChatFont, fontOf: function (v) { return CHAT_FONTS[v] || ""; } },
        { key: "claudeMotion", label: "动画", desc: "减少流式输出和界面中的动画效果", must: true, kind: "seg", options: [["system", "跟随系统"], ["reduced", "减少"]], value: getv("claudeMotion"), def: SET_DEF.claudeMotion },
        CHAT_W(),
        { key: "guiDetail", label: "详细程度", desc: "简洁：每一问只露出最后的回答，中间的步骤收成一行；标准：话和工具调用交替着；最详细：全部展开", kind: "seg", options: [["brief", "简洁"], ["standard", "标准"], ["full", "最详细"]], value: getv("guiDetail") || "standard", def: "standard" },
      ] : [
        { head: osName },
        { key: "colorScheme", label: "配色方案", desc: "应用于整个窗口", kind: "seg", options: [["auto", "跟随系统"]].concat(Object.keys(SCHEMES).map(function (id) { return [id, SCHEMES[id].name]; })), value: typeof getv("colorScheme") === "object" ? "custom" : getv("colorScheme"), def: SET_DEF.colorScheme },
        { key: "uiFont", label: "应用界面字体", desc: "菜单、侧栏、标签页等界面元素使用的字体", kind: "seg", options: [["auto", "跟随应用风格"], ["system", "系统字体"], ["mono", "等宽字体"]], value: getv("uiFont"), def: SET_DEF.uiFont, fontOf: function (v) { return v === "system" ? SYS_FONT : v === "mono" ? monoStack() : ""; } },
        { key: "agentFont", label: "Agent 界面字体", desc: "Agent 界面使用的字体：任务、子 Agent、底部状态与输入框，以及图形界面（GUI）中的对话", kind: "seg", options: [["auto", "跟随显示方式"], ["system", "系统字体"], ["mono", "等宽字体"]], value: getv("agentFont"), def: SET_DEF.agentFont, os: ["vscode"], fontOf: function (v) { return v === "system" ? SYS_FONT : v === "mono" ? monoStack() : ""; } },
        { key: "fontSize", label: "字号", desc: "界面、对话与终端的字号（像素）", kind: "number", min: 10, max: 20, value: +getv("fontSize"), def: SET_DEF.fontSize },
        { key: "transcriptSize", label: "对话字号", desc: "图形界面（GUI）中对话的字号", kind: "seg", options: [["small", "小"], ["medium", "中"], ["large", "大"]], value: getv("transcriptSize"), def: SET_DEF.transcriptSize, os: ["vscode", "macos"] },
      ];
      return look.concat([
        // 代码外观：浅色、深色各一套高亮，并排两张预览（窄的时候上下放）；下面是代码字体
        { head: "代码外观" },
        { key: "highlightLight", label: "浅色模式", kind: "seg", half: true, options: hlOpts("light"), value: getv("highlightLight"), def: SET_DEF.highlightLight, after: function () { return hlCard("light"); } },
        { key: "highlightDark", label: "深色模式", kind: "seg", half: true, options: hlOpts("dark"), value: getv("highlightDark"), def: SET_DEF.highlightDark, after: function () { return hlCard("dark"); } },
        { key: "codeFont", label: "代码字体", desc: "代码、终端和终端界面（TUI）使用的等宽字体，例如 JetBrains Mono；留空则使用 Monaco", kind: "text", placeholder: "Monaco", value: getv("codeFont"), def: SET_DEF.codeFont, suggest: function () { return monoFonts(); }, fontOf: function (v) { return v ? '"' + String(v).replace(/["\\;{}]/g, "") + '", monospace' : ""; } },
        { key: "codeLineNumbers", label: "行号", desc: "在代码文件左侧显示行号", kind: "toggle", value: getv("codeLineNumbers") !== false, def: true },
        { key: "codeScroll", label: "代码滚动", desc: "按行：滚轮和触控板一次走一整行，手感与终端中的对话一致；平滑：系统的平滑滚动", kind: "seg", options: [["line", "按行"], ["smooth", "平滑"]], value: getv("codeScroll") === "smooth" ? "smooth" : "line", def: SET_DEF.codeScroll },
        // Agent 怎么显示（每个应用风格共用）：终端界面（TUI）还是图形界面（GUI）；应用风格定死了的（Claude App 只有 GUI）另一个灰着，写明「在此应用风格下不可用」。
        // 下面是具体用哪一种外壳（ext.js 的 TSU_WRAPPERS）；任何连接器的会话（Paimon、Claude Code、Codex）都能用它看
        { head: "Agent 显示" },
        { key: "sessionRankColor", label: "会话评级染色", desc: "未展开宽列表时，按 Token 履历评级为侧栏会话名称染色", kind: "toggle", value: getv("sessionRankColor") !== false, def: true },
        { key: "ui", label: "显示风格", desc: forced ? other[1] + " " + NA : "对话怎么显示；Agent 的运行时不变", must: !!forced, kind: "seg", options: UI_MODES, value: getv("ui"), def: forced ? undefined : SET_DEF.ui, na: na },
        { key: "codexStream", label: "Codex 回复显示", desc: "每写完一行就显示，或等整条消息写完再显示。", kind: "seg", options: [["line", "逐行显示"], ["message", "整条显示"]], value: getv("codexStream"), def: SET_DEF.codexStream },
        (getv("os") || "vscode") !== "claude" && getv("ui") === "gui" ? CHAT_W() : null, // 图形界面才有「对话那一栏」
        (function () { var k = getv("ui") === "gui" ? "gui" : "tui", key = k === "gui" ? "uiGui" : "uiTui", W = window.TSU_WRAPPERS, l = W ? W.list(k) : [], cur = W && W.current(k); return { key: key, label: k === "gui" ? "GUI 外壳" : "TUI 外壳", desc: "以不同外观显示同一会话，适用于 Paimon、Claude Code 和 Codex 的会话", kind: "seg", options: l.map(function (w) { return [w.id, w.name]; }), value: cur ? cur.id : SET_DEF[key], def: SET_DEF[key] }; })(),
      ]);
    },
    change: setChange,
  });
  // 开发者（开了「通用 › 高级 › 开发者功能」才有）：设置文件在哪、用编辑器打开它；暂停开发的应用风格
  addSettings("developer", {
    title: "开发者", icon: "{}", desc: "设置文件与已暂停开发的应用风格",
    show: function () { return !!getv("devFeatures"); },
    fields: function () {
      return [
        { key: "file", label: "设置文件", kind: "info", value: LOC() ? setFile() : "只有在 App 里才有" },
        LOC() && !HYB() ? { key: "json", label: "在编辑器中打开设置文件", kind: "button", text: "打开", act: "json" } : null,
        { key: "paused", label: "暂停开发的应用风格", desc: "可在「通用 › 应用风格」中选择 macOS 和 Pure Terminal", must: true, kind: "info", value: "已显示" },
      ].filter(Boolean);
    },
    action: function (what, tw) { if (what === "json" && LOC() && !HYB()) openFile(tw, setFile()); },
  });
  // ---- 各个应用风格自己的：只在那个风格下出现 ----
  var onOS = function (os) { return function () { return (getv("os") || "vscode") === os; }; };
  addSettings("layout", {
    title: "布局", icon: "▥", order: 7, group: "os", show: onOS("vscode"), desc: "活动栏、侧栏、标签栏、状态栏和标题栏",
    fields: function () {
      return [
        { head: "活动栏与侧栏" },
        { key: "activityBar", label: "活动栏", desc: "显示活动栏", kind: "toggle", value: !!getv("activityBar"), def: true },
        { key: "activityPos", label: "活动栏位置", kind: "seg", options: [["side", "默认"], ["top", "顶部"], ["bottom", "底部"]], value: getv("activityPos"), def: SET_DEF.activityPos },
        { key: "activitySize", label: "活动栏大小", kind: "seg", options: [["normal", "宽裕"], ["compact", "精致"]], value: getv("activitySize"), def: SET_DEF.activitySize },
        { key: "appLauncher", label: "App 启动器", desc: "开始菜单：点活动栏上的 App 按钮弹出一块；程序坞：窗口最下面一排 App，鼠标移到窗口底边时出现", kind: "seg", options: [["menu", "开始菜单"], ["dock", "程序坞"]], value: getv("appLauncher"), def: SET_DEF.appLauncher },
        { key: "sideBarPos", label: "主侧栏位置", kind: "seg", options: [["left", "左侧"], ["right", "右侧"]], value: getv("sideBarPos"), def: SET_DEF.sideBarPos },
        { key: "layButtons", label: "布局按钮", desc: "标题栏右边切换侧栏、面板、浏览器的那几个按钮：精简为一个按钮，点开再选（手机上默认）；经典为全部摆出来", kind: "seg", options: [["concise", "精简"], ["classic", "经典"]], value: layConcise() ? "concise" : "classic", def: layDefault() },
        { head: "编辑区" },
        { key: "tabBar", label: "标签栏外观", desc: "编辑区标签页的显示方式", kind: "seg", options: [["multiple", "多个标签页"], ["single", "单个标签页"], ["hidden", "隐藏"]], value: getv("tabBar"), def: SET_DEF.tabBar },
        { key: "tabBarPos", label: "标签栏位置", kind: "seg", options: [["top", "顶部"], ["bottom", "底部"]], value: getv("tabBarPos"), def: SET_DEF.tabBarPos },
        { key: "tabRunningAnimation", label: "标签运行指示动画", desc: "会话运行时，在标题前显示点阵动画。关闭后在标题右侧显示圆点。", kind: "toggle", value: getv("tabRunningAnimation") !== false, def: SET_DEF.tabRunningAnimation },
        { key: "editorActions", label: "编辑器操作位置", desc: "拆分、更多等操作按钮的位置", must: true, kind: "seg", options: [["tabbar", "标签栏"], ["titlebar", "标题栏"], ["hidden", "隐藏"]], value: getv("editorActions"), def: SET_DEF.editorActions },
        { key: "breadcrumbs", label: "路径导航", desc: "在标签页下方显示当前位置（如 Agent › 会话、文件夹 › 文件），点按任一层级可返回", must: true, kind: "toggle", value: !!getv("breadcrumbs"), def: true }, // 以前叫「面包屑」（breadcrumbs 的直译，没几个人认得）
        // 缩略图在「对话 › 显示」里（它是对话的）
        { head: "状态栏与标题栏" },
        { key: "statusBar", label: "状态栏", desc: "窗口底部的状态栏", kind: "toggle", value: !!getv("statusBar"), def: true },
        // 标题栏正中那个地址：以前是个开关（「显示完整地址」+ 一句绕口的说明），看不出开和关各是什么样——换成两个选块，直接写两种样子
        { key: "fullAddress", label: "标题栏的地址", kind: "seg", options: [[false, "只显示站点"], [true, "完整地址"]], value: !!getv("fullAddress"), def: false },
      ];
    },
    change: setChange,
  });
  // 墙纸：缩略图（图片、渐变）
  var WALLS = [["pub-sunset", "太浩湖黄昏", "url(pub-sunset.webp) center / cover"], ["pub-emerald", "翡翠湾", "url(pub-emerald.webp) center / cover"], ["graphite", "石墨", "linear-gradient(160deg, #4a4d52, #1d1f22)"], ["black", "黑色", "#000"]];
  addSettings("desktop", {
    title: "桌面与程序坞", icon: "▭", order: 7, group: "os", show: onOS("macos"), desc: "程序坞的位置与大小、桌面墙纸与小组件",
    fields: function () {
      return [
        { head: "程序坞" },
        { key: "macDockSize", label: "大小", desc: "程序坞图标的大小（像素）", kind: "number", min: 32, max: 96, value: +getv("macDockSize"), def: SET_DEF.macDockSize },
        { key: "macMagnify", label: "放大", desc: "指针悬停在程序坞上时放大图标", kind: "toggle", value: !!getv("macMagnify"), def: SET_DEF.macMagnify },
        { key: "macDock", label: "在屏幕上的位置", kind: "seg", options: [["left", "左侧"], ["bottom", "底部"], ["right", "右侧"]], value: getv("macDock"), def: SET_DEF.macDock },
        { key: "macAutoHide", label: "自动隐藏和显示程序坞", kind: "toggle", value: !!getv("macAutoHide"), def: SET_DEF.macAutoHide },
        { head: "桌面" },
        { key: "macWall", label: "墙纸", kind: "swatch", options: WALLS, value: getv("macWall"), def: SET_DEF.macWall },
        { key: "macWidgets", label: "桌面小组件", desc: "在桌面上显示时钟、Agent、余额小组件", kind: "toggle", value: !!getv("macWidgets"), def: SET_DEF.macWidgets },
      ];
    },
    change: setChange,
  });
  addSettings("sidebar", {
    title: "侧边栏与卡片", icon: "▤", order: 7, group: "os", show: onOS("claude"), desc: "会话列表和右侧的工具卡片",
    fields: function () {
      return [
        { key: "claudeGroupBy", label: "会话分组", desc: "边栏中会话的分组方式（也可在边栏的筛选菜单中更改）", kind: "seg", options: [["connector", "按连接器"], ["date", "按日期"], ["status", "按状态"], ["group", "按文件夹"], ["none", "不分组"]], value: getv("claudeGroupBy"), def: SET_DEF.claudeGroupBy },
        { key: "claudeCards", label: "右侧工具卡片", desc: "终端、更改、浏览器卡片", must: true, kind: "seg", options: [["auto", "需要时显示"], ["always", "始终显示"], ["never", "不显示"]], value: getv("claudeCards"), def: SET_DEF.claudeCards },
      ];
    },
    change: setChange,
  });
  addSettings("tabs", {
    title: "标签页与窗口", icon: "▭", order: 7, group: "os", show: onOS("terminal"), desc: "标签栏与窗口标题（与 iTerm 一致）",
    fields: function () {
      return [
        { key: "ptTabBar", label: "标签栏", desc: "与 iTerm 一致", kind: "seg", options: [["auto", "仅一个标签页时隐藏"], ["always", "始终显示"]], value: getv("ptTabBar"), def: SET_DEF.ptTabBar },
        { key: "ptTitle", label: "窗口标题", desc: "在标题栏中间显示当前标签页的标题", kind: "toggle", value: !!getv("ptTitle"), def: SET_DEF.ptTitle },
      ];
    },
    change: setChange,
  });
  // ---- 账户：GitHub 账户（头像、名字）、Agent 怎么称呼你、额度和用量、登录着的设备、退出登录；没登录就是「登录」 ----
  var ACCT = { usage: null, uAt: 0 };
  var money = function (micro) { var y = (+micro || 0) / 1e6; return (y < 0 ? "-¥" : "¥") + Math.abs(y).toFixed(2); }; // 金额是「微元」：1 000 000 = ¥1
  var ago = function (t) {
    var s = Math.max(0, (Date.now() - (+t || 0)) / 1000);
    return s < 90 ? "刚刚" : s < 3600 ? Math.round(s / 60) + "分钟前" : s < 86400 ? Math.round(s / 3600) + "小时前" : Math.round(s / 86400) + "天前";
  };
  var settingsFrame = 0;
  function redrawSettings() {
    if (settingsFrame) return;
    settingsFrame = requestAnimationFrame(function () {
    settingsFrame = 0; // 编辑区里的、浮着的（Claude App 的表单）设置页都重画
    var ps = allPanes().slice();
    MODALS.forEach(function (m) { if (m.win.pane && !ps.includes(m.win.pane)) ps.push(m.win.pane); });
    ps.forEach(function (p) { if (p.program && p.program.page === "settings" && p.program.redraw) p.program.redraw(); });
    });
  }
  function acctUsage() {
    if (Date.now() - ACCT.uAt < 60000) return;
    ACCT.uAt = Date.now();
    fetch("/api/usage", { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j && !j.error) { ACCT.usage = j; redrawSettings(); } }, function () {});
  }
  // ---- 自己的头像（设置 › 账号 › 头像，同 Claude 的 Profile）：GitHub 的照片，或者名字的首字母放在一个圆里——0 是中性灰（同 Claude 的灰圆），
  //      1–5 是几种低饱和的底色（深色、浅色各一套，在 studio.css）。点头像换下一种。显示自己头像的地方都用 avatarHtml（Claude App 左下角、VS Code 的账户按钮、账号页）----
  var AV_N = 6;
  var meNow = function () { var A = window.TSU_AGENTS; return A && A.me ? A.me() : null; };
  // 首字母：全名（设置 › 账号 › 全名）→ 没有就用「你希望 Agent 怎么称呼你」→ 再没有用 GitHub 账号。
  //   中文取名字的后两个字；英文取第一个词和最后一个词的首字母。
  //   正在输入还没存的（AV_LIVE）也算：头像跟着字变
  var AV_LIVE = {};
  function avatarIni() {
    var me = meNow(), pick = function (k) { return String(k in AV_LIVE ? AV_LIVE[k] : getv(k) || "").trim(); };
    var n = pick("fullName") || pick("callMe") || (me && me.loggedIn !== false && me.login) || "";
    if (!n) return "?";
    var han = n.replace(/[^\u3400-\u9fff\uf900-\ufaff]/g, "");
    if (han) return han.length > 2 ? han.slice(-2) : han;
    var ws = n.split(/[\s_.\-]+/).filter(Boolean);
    return (ws.length > 1 ? ws[0].charAt(0) + ws[ws.length - 1].charAt(0) : n.replace(/[^A-Za-z0-9]/g, "").slice(0, 2)).toUpperCase() || "?";
  }
  function avatarNow() {
    var v = String(getv("avatar") || "github"), me = meNow(), m = /^initials:(\d+)$/.exec(v);
    if (!m && me && me.avatar) return { src: me.avatar };
    return { ini: avatarIni(), tint: m ? Math.min(AV_N - 1, +m[1]) : 0 };
  }
  // 头像的 HTML（size：边长 px，不给就按 CSS）；cls：再加的 class
  function avatarHtml(size, cls) {
    var a = avatarNow(), st = size ? ' style="width:' + size + "px;height:" + size + "px;font-size:" + Math.max(8, Math.round(size * 0.4)) + 'px"' : "";
    return '<span class="st-av' + (a.src ? " st-av-img" : " st-av-t" + a.tint) + (cls ? " " + cls : "") + '"' + st + ">" + (a.src ? '<img src="' + esc(a.src) + '" alt="" draggable="false">' : esc(a.ini)) + "</span>";
  }
  // 点一下换哪一个：GitHub 照片（有的话）→ 灰 → 几种颜色 → 回到照片
  function avatarNext() {
    var me = meNow(), list = (me && me.avatar ? ["github"] : []), cur = String(getv("avatar") || "github");
    for (var i = 0; i < AV_N; i++) list.push("initials:" + i);
    if (cur === "github" && !(me && me.avatar)) cur = "initials:0";
    return list[(list.indexOf(cur) + 1) % list.length];
  }
  var SHUFFLE = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4.5h1.8c1.3 0 2.4.7 3.1 1.8l1.9 3.4c.6 1.1 1.8 1.8 3.1 1.8H14M12 9.6l2 1.9-2 1.9M2 11.5h1.8c1 0 1.9-.4 2.5-1.1M14 4.5h-2.1c-1 0-1.9.4-2.5 1.1M12 2.6l2 1.9-2 1.9"/></svg>';
  addSettings("account", {
    title: "账号", icon: "◉", order: 6, group: "general", desc: "GitHub 账号、额度与用量、登录的设备",
    fields: function () {
      var A = window.TSU_AGENTS, me = A && A.me ? A.me() : null, login = me && me.loggedIn !== false && me.login, SY = window.TSU_SYNC;
      if (!login) return [
        { key: "signin", label: "未登录", desc: "登录后，Agent 和会话将与账户同步，可在其他设备上继续使用", must: true, kind: "button", text: "使用 GitHub 登录", act: "login", primary: true },
      ];
      var out = [
        { head: "个人资料" },
        // 同 Claude 的 Profile：头像（点一下换一种）、全名、你希望 Agent 怎么称呼你
        { key: "avatar", label: "头像", kind: "avatar", value: getv("avatar") },
        { key: "fullName", label: "全名", kind: "text", placeholder: "你的全名", value: getv("fullName") || "", def: "" }, // 头像的首字母从这里来
        { key: "callMe", label: "Agent 对你的称呼", desc: "将写入每个 Agent 的系统提示词", kind: "text", placeholder: login, value: getv("callMe") || "", def: "" },
        { key: "login", label: "GitHub 账号", kind: "info", value: login + (me.admin ? " · 管理员" : "") },
        { key: "usageLink", label: "余额与用量", desc: "在「用量」中查看", must: true, kind: "button", text: "查看用量", act: "usage" },
      ].concat(signinFields());
      if (SY) {
        // 名字、型号都由设备自己认出来（不让改）：这台电脑自己的名字 +「MacBook Air (M2, 2022)」这样的型号，方便分清是哪一台；
        //   同一台机器并成一台、以前版本留下的旧记录不列（TSU_SYNC.deviceList，同「设备」App）
        var dl = SY.deviceList ? SY.deviceList() : [];
        out.push({ head: "登录的设备" });
        dl.slice(0, 9).forEach(function (d) { out.push({ key: d.self ? "devThis" : "dev:" + d.id, label: d.label, desc: d.model && d.model !== d.label ? d.model : "", kind: "info", value: d.self ? "当前设备" : Date.now() - (d.last_seen || 0) < 15 * 60000 ? "在线" : ago(d.last_seen) + "在线" }); });
      } else out.push({ head: "登录的设备" });
      out.push({ key: "logout", label: "在当前设备上退出登录", desc: "Agent 和会话将保留在账户中，重新登录后即可恢复", kind: "button", text: "退出登录", act: "logout" });
      return out;
    },
    change: function (k, v) {
      if (k === "touchid") return v ? tidOn() : tidOff();
      if (k === "callMe") { delete AV_LIVE.callMe; setv("callMe", String(v || "").trim().slice(0, 40)); }
      else if (k === "fullName") { delete AV_LIVE.fullName; setv("fullName", String(v || "").trim().slice(0, 60)); }
      else if (k === "avatar") setv("avatar", /^(github|initials:\d)$/.test(String(v)) ? String(v) : "github");
    },
    action: function (what, tw) {
      if (what === "logout") location.href = "/auth/logout";
      else if (what === "login") location.href = "/auth/login?next=" + encodeURIComponent(location.pathname + location.search);
      else if (what === "usage") settings(tw, "usage");
      else if (what === "passkeys") openPasskeys();
      else if (/^dkrm:/.test(what)) tidRemoveOther(what.slice(5));
    },
  });
  // ---- 登录方式（设置 › 账号）：用 Touch ID 登录这台 Mac（AuthKey.swift：钥匙在 Secure Enclave 里，登录时按一下指纹，不开浏览器）；
  //      通行密钥（浏览器里用：只在这个浏览器、这台设备真能用时才出现）；别的 Mac 上开着的 Touch ID 登录（能移除）。
  //      能力按实际的来：没有 Secure Enclave 的 Mac 不出 Touch ID 那一项，没设指纹的写「按开机密码」 ----
  var TID = { info: null, keys: null, at: 0, busy: "", err: "", pk: undefined };
  var tidNative = function () { var N = window.nadosNative, c = (appInfo && appInfo.commands) || []; return !!(N && N.call && !N.remote && c.indexOf("auth.key.info") >= 0); };
  function tidLoad(force) {
    if (!force && Date.now() - TID.at < 30000) return;
    TID.at = Date.now();
    if (!appInfo && window.nadosNative) nativeInfo().then(function () { if (tidNative()) tidLoad(true); });
    var keys = fetch("/api/devicekeys", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { return j && j.devicekeys || []; }, function () { return []; });
    Promise.all([tidNative() ? window.nadosNative.call("auth.key.info").catch(function () { return null; }) : Promise.resolve(null), keys]).then(function (r) { TID.info = r[0]; TID.keys = r[1]; redrawSettings(); });
    // 通行密钥：这个浏览器、这台设备能不能用（App 里的网页不能；WebKit 给的是 false）
    if (TID.pk === undefined) {
      TID.pk = false;
      var PKC = window.PublicKeyCredential;
      if (PKC && !window.nadosNative) (PKC.getClientCapabilities ? PKC.getClientCapabilities().then(function (c) { return !!(c && (c.passkeyPlatformAuthenticator || c.userVerifyingPlatformAuthenticator || c.hybridTransport)); }) : PKC.isUserVerifyingPlatformAuthenticatorAvailable ? PKC.isUserVerifyingPlatformAuthenticatorAvailable() : Promise.resolve(false)).then(function (ok) { TID.pk = !!ok; redrawSettings(); }, function () {});
    }
  }
  var tidMine = function () { var i = TID.info; return !!(i && i.enrolled && i.origin === location.origin && (!TID.keys || TID.keys.some(function (k) { return k.id === i.id; }))); };
  function signinFields() {
    tidLoad();
    var out = [{ head: "登录方式" }], i = TID.info, en = !!(window.TSU_I18N && TSU_I18N.lang && TSU_I18N.lang() === "en");
    if (tidNative() && i && i.se && (i.owner || /^(touchID|faceID)$/.test(i.biometry))) {
      var finger = i.biometry === "touchID", on = tidMine();
      out.push({ key: "touchid", label: finger ? "用 Touch ID 登录" : "用这台 Mac 的密码登录", must: true, kind: "toggle", value: on, def: false,
        desc: TID.busy ? (TID.busy === "on" ? "请按一下指纹…" : "正在关闭…") : TID.err ? TID.err : "" });
    }
    if (TID.pk === true) out.push({ key: "passkeys", label: "通行密钥", must: true, kind: "button", text: "管理通行密钥…", act: "passkeys" });
    else if (!tidNative()) out.push({ key: "passkeysNo", label: "通行密钥", kind: "info", value: "不可用" });
    var me0 = TID.info && TID.info.id, others = (TID.keys || []).filter(function (k) { return k.id !== me0; });
    others.forEach(function (k) {
      var last = k.last_used ? new Date(k.last_used).toLocaleDateString(en ? "en-US" : "zh-CN", { month: "short", day: "numeric" }) : "";
      out.push({ key: "dk:" + k.id, label: k.name || "Mac", desc: last ? "上次使用 " + last : "还没用过", must: true, kind: "button", text: "移除", act: "dkrm:" + k.id });
    });
    return out;
  }
  var post0 = function (p, b) { return fetch(p, { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(b || {}) }).then(function (r) { return r.json(); }); };
  // 开：Secure Enclave 里生成一把 → 按一下指纹确认 → 公钥登记到账号 → 记下编号；中间哪一步不成：那把挪开（不删）、写明为什么
  function tidOn() {
    var N = window.nadosNative;
    if (!tidNative() || TID.busy) return;
    TID.busy = "on"; TID.err = ""; redrawSettings();
    var SY = window.TSU_SYNC, nm = (SY && SY.name && SY.name()) || "Mac";
    N.call("auth.key.create").then(function (r) {
      return N.call("auth.key.verify", { reason: "开启用 Touch ID 登录 Vibing Studio" }).then(function (v) { if (!v || !v.ok) { var e = new Error("cancel"); e.cancel = true; throw e; } return r.pub; });
    }).then(function (pub) { return post0("/api/devicekey/register", { pub: pub, name: nm }); }).then(function (j) {
      if (!j || !j.ok) throw new Error((j && j.error) || "登记没有成功");
      return N.call("auth.key.setId", { id: j.id, origin: location.origin });
    }).then(function (inf) { TID.info = inf; }, function (e) {
      N.call("auth.key.forget").then(function (inf) { TID.info = inf; }, function () {});
      TID.err = e && e.cancel ? "" : "没能开启：" + String((e && e.message) || e);
    }).then(function () { TID.busy = ""; tidLoad(true); });
  }
  // 关：账号里移除这把、这台 Mac 上的挪开
  function tidOff() {
    var N = window.nadosNative, id = TID.info && TID.info.id;
    if (!tidNative() || TID.busy) return;
    TID.busy = "off"; TID.err = ""; redrawSettings();
    (id ? post0("/api/devicekey/remove", { id: id }).catch(function () {}) : Promise.resolve()).then(function () { return N.call("auth.key.forget"); }).then(function (inf) { TID.info = inf; }, function () {}).then(function () { TID.busy = ""; tidLoad(true); });
  }
  // 别的 Mac 上的（丢了、不用了）：从账号里移除，那台就不能再用 Touch ID 登录
  function tidRemoveOther(id) {
    var k = (TID.keys || []).filter(function (x) { return x.id === id; })[0], go = function () { post0("/api/devicekey/remove", { id: id }).then(function () { tidLoad(true); }, function () {}); };
    if (window.TSU_DESK && TSU_DESK.alert) TSU_DESK.alert({ title: "移除「" + ((k && k.name) || "Mac") + "」的 Touch ID 登录？", message: "该 Mac 之后登录时将改用浏览器（GitHub）。", icon: "caution", buttons: [{ label: "取消", role: "cancel" }, { label: "移除", role: "default", run: go }] });
    else go();
  }

  // ---- 用量（同 Claude 的 Settings › Usage）：一段一段分开——Paimon 自己的额度（服务器上的账，¥）；每个连接器自己的限额只看这台 Mac 上已经有的：
  //      Codex 最近一次会话记下的 rate_limits（~/.codex/sessions/**/rollout-*.jsonl）；Claude Code 的 5 小时 / 每周限额是它状态行拿到的那份
  //      （~/.claude/statusline-last.json，同状态行上的 5h / 7d），最近 7 天各模型的用量直接从它的记录（~/.claude/projects/**/*.jsonl）算（ccusage.py，增量缓存）。
  //      本机没有就写「没有本地数据」——不去问 Claude / OpenAI 的服务器。
  //      上一次读到的记在本机（tsu-use）：再打开时先显示它（带「x 分钟前」），后台再读新的——不会一直「正在读取…」；读太久（桥忙）算超时，过一会儿再试 ----
  var USE = { st: null, stAt: 0, cx: undefined, cxAt: 0, cxErr: "", cc: undefined, ccAt: 0, lim: undefined, limAt: 0, lok: undefined, lokAt: 0, lokErr: "", lokBusy: false };
  (function () { try { var c = JSON.parse(localStorage.getItem("tsu-use") || "null"); if (c) { if (c.lok) USE.lok = c.lok; if (c.lim) USE.lim = c.lim; } } catch (e) { /* 读不懂 */ } })();
  var useKeep = function () { try { localStorage.setItem("tsu-use", JSON.stringify({ lok: USE.lok || null, lim: USE.lim || null })); } catch (e) { /* 满了 */ } };
  var inTime = function (p, ms) { return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { no(new Error("timeout")); }, ms); })]); };
  var shq = function (s) { return "'" + String(s).replace(/'/g, "'\\''") + "'"; };
  var homeDir = function () { var i = LOC() && LOC().info && LOC().info(); return (i && i.home) || ""; };
  var readText = function (p, o) { return LOC().read(p, o).then(function (b) { return new TextDecoder().decode(b); }); };
  var fmtTok = function (n) { return window.TSU_FMT_TOK ? TSU_FMT_TOK(n) : String(+n || 0); };
  var WEEKDAY = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  // 什么时候重置：一天之内写「x 小时 y 分钟后重置」，再远写「周四 20:00 重置」
  function resetsText(sec) {
    var d = sec * 1000 - Date.now();
    if (!(d > 0)) return "已经重置过";
    var m = Math.round(d / 60000);
    if (m < 60) return m + " 分钟后重置";
    if (m < 1440) return Math.floor(m / 60) + " 小时 " + (m % 60) + " 分钟后重置";
    var t = new Date(sec * 1000); return WEEKDAY[t.getDay()] + " " + t.getHours() + ":" + String(t.getMinutes()).padStart(2, "0") + " 重置";
  }
  var winName = function (min) { return min === 10080 ? "每周" : min % 1440 === 0 ? (min / 1440) + " 天" : min % 60 === 0 ? (min / 60) + " 小时" : min + " 分钟"; };
  // Claude Code 的订阅方式（~/.claude.json 的 oauthAccount）。它自己的 /stats 缓存（~/.claude/stats-cache.json）不用：只在跑 /stats 时才更新，常常是几周前的
  function claudeLocal() {
    var out = {};
    return readText(homeDir() + "/.claude.json").then(function (t) { try { var j = JSON.parse(t), a = j.oauthAccount || {}; out.billing = a.billingType || ""; out.org = a.organizationName || ""; out.role = a.organizationRole || ""; } catch (e) { /* 读不懂 */ } }, function () {})
      .then(function () { return out.billing ? out : null; });
  }
  // Claude Code 的 5 小时 / 每周限额：它的状态行命令把拿到的 JSON 存在 ~/.claude/statusline-last.json（rate_limits.five_hour / seven_day 的
  //   used_percentage、resets_at——同它状态行上的 5h / 7d）；没有这个文件就用这边起的 claude -p 报过的（TSU_CLAUDE.limits()）
  function claudeLimits() {
    var f = homeDir() + "/.claude/statusline-last.json", sec = function (v) { v = +v || 0; return v > 1e12 ? v / 1000 : v; };
    return Promise.all([readText(f), LOC().stat(f).then(null, function () { return null; })]).then(function (r) {
      var j = JSON.parse(r[0]), rl = j && j.rate_limits, w = function (x) { return x && typeof x.used_percentage === "number" ? { pct: x.used_percentage, resets: sec(x.resets_at) } : null; };
      if (!rl || !(rl.five_hour || rl.seven_day)) throw new Error("none");
      return { five: w(rl.five_hour), week: w(rl.seven_day), at: (r[1] && r[1].mtime) || Date.now(), src: "statusline" };
    }).then(null, function () {
      var L = window.TSU_CLAUDE && TSU_CLAUDE.limits ? TSU_CLAUDE.limits() : null;
      return L && (L.five != null || L.week != null) ? { five: L.five != null ? { pct: L.five, resets: sec(L.resets5) } : null, week: L.week != null ? { pct: L.week, resets: sec(L.resets7) } : null, at: L.at || 0, src: "cli" } : null;
    });
  }
  // 最近几天各模型用了多少：同目录的 ccusage.py 读 ~/.claude/projects 里的记录（第一次要把最近改过的都读一遍，几百 MB 要十几秒；之后只读新写的）。
  //   本地界面（App 从本机的界面目录读）：直接跑那个文件；从网站 / 开发服务器加载的：取下来经 stdin 交给 python3
  var ccPy = null;
  function claudeUsage() {
    // 连着另一台电脑的窗口：命令在那台上跑，这台界面文件夹的路径那台上没有（用户 2026-10-28：「can't open file …/ccusage.py」）——一律经 stdin 交过去
    var ui = !(window.nadosNative && nadosNative.remote) && window.TSU_UI_LOCAL && TSU_UI_LOCAL.dir, py = "PATH=/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin python3 ";
    if (!ui) ccPy = ccPy || fetch("studio/ccusage.py", { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("ccusage.py " + r.status); return r.text(); }).then(null, function (e) { ccPy = null; throw e; });
    return (ui ? Promise.resolve(py + shq(ui + "/studio/ccusage.py")) : ccPy.then(function (src) { return "printf %s " + btoa(unescape(encodeURIComponent(src))) + " | /usr/bin/base64 -D | " + py + "-"; })).then(function (cmd) {
      return LOC().exec({ cmd: cmd });
    }).then(function (r) {
      var out = String(r && r.out || "").trim();
      if (!out) throw new Error(String(r && r.err || "").trim().split("\n").pop() || "python3 没有输出");
      return Object.assign(JSON.parse(out), { at: Date.now() });
    });
  }
  // 模型的显示名（同 claude.js）：claude-opus-5-5 → Opus 5.5；claude-haiku-4-5-20251001 → Haiku 4.5
  var ccModel = function (m) { var b = String(m || "").replace(/\[1m\]$/i, "").replace(/-\d{8}$/, ""), x = /^(?:claude-)?(opus|sonnet|haiku|fable)(?:-(\d+)(?:-(\d+))?)?$/i.exec(b); return x ? x[1].charAt(0).toUpperCase() + x[1].slice(1).toLowerCase() + (x[2] ? " " + x[2] + (x[3] ? "." + x[3] : "") : "") : b || "Claude"; };
  var ymd = function (d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  // 最近 7 天（今天和前 6 天，本地日期）：合计、每天、各模型（同一个显示名的并在一起）；会话数是这 7 天里有回复的会话
  function ccWeek(lok) {
    var now = new Date(), w = { n: 0, i: 0, o: 0, cr: 0, cw: 0, tok: 0, ses: 0, days: [], models: [] }, by = {}, ses = {};
    for (var k = 0; k < 7; k++) {
      var d = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - k)), day = (lok.days || {})[d] || {}, dn = 0, dt = 0;
      Object.keys(day).forEach(function (m) {
        var a = day[m], t = a[1] + a[2] + a[3] + a[4], nm = ccModel(m), x = by[nm] = by[nm] || { name: nm, n: 0, tok: 0 };
        x.n += a[0]; x.tok += t; dn += a[0]; dt += t; w.n += a[0]; w.i += a[1]; w.o += a[2]; w.cr += a[3]; w.cw += a[4]; w.tok += t;
      });
      ((lok.sess || {})[d] || []).forEach(function (s) { ses[s] = 1; });
      w.days.push({ d: d, k: k, n: dn, tok: dt });
    }
    w.ses = Object.keys(ses).length;
    w.models = Object.keys(by).map(function (x) { return by[x]; }).sort(function (a, b) { return b.tok - a.tok; });
    return w;
  }
  var dayName = function (x) { if (x.k === 0) return "今天"; if (x.k === 1) return "昨天"; var p = x.d.split("-"), t = new Date(+p[0], +p[1] - 1, +p[2]); return (t.getMonth() + 1) + "月" + t.getDate() + "日 星期" + "日一二三四五六".charAt(t.getDay()); };
  // 读不到的原因（超时：桥忙 / 命令卡住）
  var useErr = function (e) { return e === "timeout" ? "读取超时（这台 Mac 上的文件读取在排队），稍后自动重试" : "读取出错：" + e; };
  function useLoad() {
    var t = Date.now();
    acctUsage();
    if (t - USE.stAt > 300000) { USE.stAt = t; fetch("/api/stats?tz=" + (-new Date().getTimezoneOffset()), { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j && !j.error) { USE.st = j; if (LOC()?.recordQuota) { var me = window.TSU_AGENTS?.me?.() || {}; if (me.loggedIn || Number.isFinite(me.balance) || Number.isFinite(j.balance)) LOC().recordQuota({ connector: "paimon", account: { login: me.login || "", id: me.id || "" }, quota: { balance: Number.isFinite(j.balance) ? j.balance : me.balance ?? null, spent: j.total_cost ?? j.cost ?? null } }); } if (setState.sec === "usage" || setState.q) redrawSettings(); } }, function () {}); }
    if (!LOC()) return;
    // 读太久（桥忙、命令卡住）算超时：写原因、留着上次读到的，过一会儿（again 毫秒）再试——不会一直「正在读取…」
    var fail = function (k, again) { return function (e) { USE[k + "Err"] = e && e.message === "timeout" ? "timeout" : String(e && e.message || e || "error"); USE[k + "At"] = Date.now() - 60000 + again; if (setState.sec === "usage" || setState.q) redrawSettings(); }; };
    if (t - USE.cxAt > 60000) { USE.cxAt = t; inTime(window.TSU_CODEX_USAGE ? TSU_CODEX_USAGE() : Promise.resolve(null), 15000).then(function (x) { USE.cx = x; USE.cxErr = ""; useKeep(); if (setState.sec === "usage" || setState.q) redrawSettings(); }, fail("cx", 15000)); }
    if (t - USE.ccAt > 60000) { USE.ccAt = t; inTime(claudeLocal(), 15000).then(function (x) { USE.cc = x; if (setState.sec === "usage" || setState.q) redrawSettings(); }, function () { if (USE.cc === undefined) USE.cc = null; USE.ccAt = Date.now() - 45000; if (setState.sec === "usage" || setState.q) redrawSettings(); }); }
    if (t - USE.limAt > 20000) { USE.limAt = t; inTime(claudeLimits(), 10000).then(function (x) { USE.lim = x; useKeep(); if (setState.sec === "usage" || setState.q) redrawSettings(); }, function () { if (USE.lim === undefined) USE.lim = null; if (setState.sec === "usage" || setState.q) redrawSettings(); }); }
    if (!USE.lokBusy && t - USE.lokAt > 60000) { USE.lokAt = t; USE.lokBusy = true; inTime(claudeUsage(), 180000).then(function (x) { USE.lokBusy = false; USE.lok = x; USE.lokErr = ""; useKeep(); if (setState.sec === "usage" || setState.q) redrawSettings(); }, function (e) { USE.lokBusy = false; fail("lok", 60000)(e); }); }
  }
  // 一条限额（同 Claude 的 Settings › Usage）：名字、什么时候重置（淡的）；右边一条细的长条、「已用 x%」
  var meter = function (key, label, pct, desc, page) { pct = Math.max(0, Math.min(100, +pct || 0)); return { key: key, label: label, desc: desc, must: true, kind: "meter", pct: pct, text: "已用 " + Math.round(pct) + "%", page: page }; };
  // 用量：两级。第一级一张张卡片（Paimon 额度、Claude Code、Codex、任务翻译），卡片顶上一行是它的名字和 ›，点进去是第二级的明细（账、各模型、限额的窗口、重置时间）。
  //   Claude Code、Codex 只看这台 Mac 上已经有的，不去问它们的服务器
  document.addEventListener("tsu-agy-quota", function () {
    if (setState.sec === "usage" || setState.q) redrawSettings();
  });
  addSettings("usage", {
    title: "用量", icon: "▦", desc: "Paimon 的余额和用量，以及本机 Codex 和 Claude Code 的用量限额",
    pages: { paimon: { title: "Paimon 额度" }, claude: { title: "Claude Code" }, codex: { title: "Codex" }, gemini: { title: "Gemini" }, translate: { title: "任务翻译" } },
    change: setChange,
    fields: function () {
      useLoad();
      var A = window.TSU_AGENTS, me = A && A.me ? A.me() : null, login = me && me.loggedIn !== false && me.login, u = ACCT.usage, out = [];
      out.push({ head: "显示" }, {
        key: "quotaPopoverCharts",
        label: "额度弹窗趋势图",
        desc: "点击底栏额度时，在明细下方显示过去 1 小时与 24 小时剩余额度变化图",
        kind: "toggle",
        value: getv("quotaPopoverCharts") !== false,
        def: true,
      });
      var card = function (to, title, value) { out.push({ head: "", card: "usage" }, { key: "nav:" + to, kind: "nav", label: title, value: value || "", to: to, rowCls: "ss-uhead" }); }; // 一张卡片：顶上一行是名字和 ›
      var yuan4 = function (m) { var y = (+m || 0) / 1e6; return "¥" + (y && y < 1 ? y.toFixed(4) : y.toFixed(2)); }; // 任务翻译一次几厘钱：写到小数点后四位
      var fine = function (micro) { var x = Math.abs(+micro || 0) / 1e6; return (micro > 0 ? "+¥" : micro < 0 ? "-¥" : "¥") + (x && x < 1 ? x.toFixed(4) : x.toFixed(2)); };
      var ledger = function (rows, page) { rows.forEach(function (r, i) { var mo = r.model && A && A.modelOf ? A.modelOf(r.model) : null, grant = r.kind === "grant" || r.delta > 0; out.push({ key: page + ":r:" + i, label: grant ? "充值" : r.kind === "translate" ? "任务翻译" : r.kind === "adjust" ? "调整" : (mo && mo.name) || r.model || "扣费", desc: ago(r.at) + (r.input_tokens || r.output_tokens ? " · " + fmtTok(r.input_tokens) + " → " + fmtTok(r.output_tokens) + " tokens" : ""), must: true, kind: "info", value: fine(r.delta), cls: r.delta > 0 ? "pos" : "", page: page }); }); };
      // ---- Paimon 额度（服务器上的账）----
      if (!login) { out.push({ head: "", card: "usage" }, { key: "p:title", kind: "line", label: "Paimon 额度", rowCls: "ss-uhead" }, { key: "p:none", kind: "line", label: "登录后可查看 Paimon 的余额和用量", rowCls: "dim" }); }
      else {
        var bal = u && u.balance != null ? u.balance : me.balance, wk = u ? u.spentWeek : 0, per = wk / 7, low = bal <= 0 || (u && u.granted > 0 && bal / u.granted < 0.1) || (per > 0 && bal / per < 7);
        var used = u && u.granted > 0 ? Math.max(0, Math.min(100, (1 - bal / u.granted) * 100)) : null;
        card("paimon", "Paimon 额度");
        out.push({ key: "p:stat", kind: "stat", label: money(bal), desc: "剩余" + (u && u.granted > 0 ? " · 累计充值 " + money(u.granted) : ""), must: true, pct: used, pctText: used == null ? "" : "已用 " + Math.round(used) + "%", warn: low, cls: bal < 0 ? "neg" : "" });
        out.push({ key: "p:fc", kind: "line", rowCls: low ? "warn" : "dim", label: bal <= 0 ? "余额用完了：请管理员充值后再用 Paimon 的模型" : !u ? "正在读取…" : !wk ? "最近 7 天没有用 Paimon 的模型" : bal / per > 60 ? "照最近 7 天的用量，够用两个月以上" : "照最近 7 天的用量，余额还够用约 " + Math.max(1, Math.round(bal / per)) + " 天" });
        if (u) out.push({ key: "p:pairs", kind: "pairs", pairs: [["最近 24 小时", money(u.spentDay)], ["最近 7 天", money(u.spentWeek)]] });
        // 第二级：余额的明细、最近 7 天各模型、最近的账
        out.push({ head: "", page: "paimon" }, { key: "p:bal", label: "余额", kind: "info", value: money(bal), cls: bal < 0 ? "neg" : "", page: "paimon" });
        if (u && u.granted > 0) out.push({ key: "p:granted", label: "累计充值", kind: "info", value: money(u.granted), page: "paimon" });
        if (u) out.push({ key: "p:day", label: "最近 24 小时", kind: "info", value: money(u.spentDay), page: "paimon" }, { key: "p:week", label: "最近 7 天", kind: "info", value: money(u.spentWeek), page: "paimon" });
        var st = USE.st, by = {};
        if (st && st.days) st.days.forEach(function (r) { if (r.d > st.today - 7) { var x = by[r.m] = by[r.m] || { n: 0, t: 0 }; x.n += r.n; x.t += (r.i || 0) + (r.o || 0) + (r.c || 0); } });
        var ms = Object.keys(by).sort(function (x, y) { return by[y].t - by[x].t; });
        if (ms.length) { out.push({ head: "最近 7 天各模型", page: "paimon" }); ms.slice(0, 8).forEach(function (m) { var mo = A && A.modelOf ? A.modelOf(m) : null; out.push({ key: "p:m:" + m, label: (mo && mo.name) || m, kind: "info", value: by[m].n + " 次 · " + fmtTok(by[m].t) + " tokens", page: "paimon" }); }); }
        var rows = (u && u.rows || []).filter(function (r) { return r.note !== "pending"; }).slice(0, 20);
        if (rows.length) { out.push({ head: "最近的账", page: "paimon" }); ledger(rows, "paimon"); }
      }
      // ---- Claude Code：5 小时 / 每周限额（状态行拿到的那份）；最近 7 天各模型、每天（本机记录算的）----
      var cc = USE.cc || {}, BILL = { none: "无订阅", apple_subscription: "App Store 订阅", stripe_subscription: "订阅", google_play_subscription: "Google Play 订阅" }, lim = USE.lim, k7 = USE.lok && USE.lok.days ? ccWeek(USE.lok) : null;
      card("claude", "Claude Code", cc.billing ? BILL[cc.billing] || cc.billing : "");
      if (!LOC()) out.push({ key: "cc:none", kind: "line", rowCls: "dim", label: "仅在 App 中可读取本机的 Claude Code 数据" });
      else {
        var limRows = function (page) {
          if (cc.billing === "none") return;
          if (!lim) return out.push({ key: "cc:lim" + page, kind: "line", rowCls: "dim", label: lim === undefined ? "正在读取限额…" : "还没有限额数据：Claude Code 的状态行刷新一次以后就有", page: page || undefined });
          [["five", "5 小时限额"], ["week", "每周限额"]].forEach(function (x) { var w = lim[x[0]]; if (!w) return; var gone = w.resets && w.resets * 1000 < Date.now(); out.push(meter("cc:" + x[0] + page, x[1], gone ? 0 : w.pct, w.resets ? resetsText(w.resets) : "", page || undefined)); });
        };
        limRows("");
        if (k7) out.push({ key: "cc:pairs", kind: "pairs", pairs: [["最近 7 天", k7.n + " 次回复"], ["会话", String(k7.ses)], ["tokens", fmtTok(k7.tok)]] });
        else out.push({ key: "cc:stat", kind: "line", rowCls: USE.lokErr ? "warn" : "dim", label: USE.lokErr ? "用量没统计出来：" + (USE.lokErr === "timeout" ? "超时" : USE.lokErr) : "正在统计这台 Mac 上的记录…" });
        // 第二级：限额（和它从哪来）、订阅、最近 7 天的合计、各模型、每天
        out.push({ head: "", page: "claude" });
        limRows("claude");
        if (lim && cc.billing !== "none") out.push({ key: "cc:limsrc", kind: "line", rowCls: "dim", label: (lim.src === "statusline" ? "来自 Claude Code 状态行（" : "来自本应用启动的 Claude Code（") + ago(lim.at) + "）；不向 Claude 服务器查询", page: "claude" });
        if (cc.billing) out.push({ key: "cc:plan", label: "订阅方式", kind: "info", value: BILL[cc.billing] || cc.billing, page: "claude" });
        if (k7) {
          out.push({ head: "最近 7 天", page: "claude" }, { key: "cc:n", label: "回复数", kind: "info", value: String(k7.n), page: "claude" }, { key: "cc:ses", label: "会话", kind: "info", value: String(k7.ses), page: "claude" },
            { key: "cc:tok", label: "tokens", desc: "输入 " + fmtTok(k7.i) + " · 输出 " + fmtTok(k7.o) + " · 缓存读取 " + fmtTok(k7.cr) + " · 缓存写入 " + fmtTok(k7.cw), must: true, kind: "info", value: fmtTok(k7.tok), page: "claude" });
          if (k7.models.length) { out.push({ head: "各模型（最近 7 天）", page: "claude" }); k7.models.forEach(function (m) { out.push({ key: "cc:m:" + m.name, label: m.name, kind: "info", value: m.n + " 次 · " + fmtTok(m.tok) + " tokens", page: "claude" }); }); }
          out.push({ head: "每天", page: "claude" });
          k7.days.forEach(function (x) { out.push({ key: "cc:d:" + x.d, label: dayName(x), kind: "info", value: x.n ? x.n + " 次 · " + fmtTok(x.tok) + " tokens" : "—", page: "claude" }); });
          out.push({ key: "cc:src", kind: "line", rowCls: "dim", label: "根据本机 Claude Code 记录统计（" + ago(USE.lok.at) + "）" + (USE.lokErr ? "；刚才没更新成：" + (USE.lokErr === "timeout" ? "超时" : USE.lokErr) : ""), page: "claude" });
        } else out.push({ key: "cc:stat2", kind: "line", rowCls: USE.lokErr ? "warn" : "dim", label: USE.lokErr ? "用量没统计出来：" + (USE.lokErr === "timeout" ? "超时" : USE.lokErr) : "正在统计这台 Mac 上的记录（第一次要把最近的记录读一遍，可能要十几秒）…", page: "claude" });
      }
      // Codex account limits are shared with every conversation footer.
      var rl = USE.cx && USE.cx.rl, plan = rl && rl.plan_type ? "ChatGPT " + String(rl.plan_type).replace(/^./, function (c) { return c.toUpperCase(); }) : "";
      card("codex", "Codex", plan);
      if (!LOC()) out.push({ key: "cx:none", kind: "line", rowCls: "dim", label: "仅在 App 中可读取本机的 Codex 数据" });
      else if (USE.cx === undefined) out.push({ key: "cx:load", kind: "line", rowCls: USE.cxErr ? "warn" : "dim", label: USE.cxErr ? useErr(USE.cxErr) : "正在读取…" });
      else if (!rl) out.push({ key: "cx:none", kind: "line", rowCls: "dim", label: "暂无 Codex 额度数据" });
      else {
        if (USE.cxErr) out.push({ key: "cx:err", kind: "line", rowCls: "dim", label: "显示的是上次读取的数据；" + useErr(USE.cxErr) });
        var wins = [["primary", rl.primary], ["secondary", rl.secondary]].filter(function (x) { return x[1] && (!x[1].resets_at || x[1].resets_at * 1000 > Date.now()); });
        wins.forEach(function (x) { var w = x[1]; out.push(meter("cx:" + x[0], winName(w.window_minutes || 0) + "限额", w.used_percent, w.resets_at ? resetsText(w.resets_at) : "")); });
        out.push({ head: "", page: "codex" });
        if (plan) out.push({ key: "cx:plan", label: "订阅", kind: "info", value: plan, page: "codex" });
        out.push({ key: "cx:src", kind: "line", rowCls: "dim", label: "Codex 账户额度 · " + ago(USE.cx.at), page: "codex" });
        wins.forEach(function (x) { var w = x[1]; out.push(meter("cx:" + x[0] + "2", winName(w.window_minutes || 0) + "限额", w.used_percent, w.resets_at ? resetsText(w.resets_at) : "", "codex")); });
        if (rl.credits && rl.credits.has_credits) out.push({ key: "cx:credits", label: "Codex 额度", kind: "info", value: rl.credits.unlimited ? "不限" : String(rl.credits.balance), page: "codex" });
      }
      if (window.TSU_AGY && TSU_AGY.enabled()) {
        var quota = TSU_AGY.quota(), gemini = quota.data;
        card("gemini", "Gemini", "Google Antigravity");
        [undefined, "gemini"].forEach(function (page) {
          for (var [id,label] of [["gemini-5h","Gemini · 5 小时"],["gemini-weekly","Gemini · 每周"],["3p-5h","第三方模型 · 5 小时"],["3p-weekly","第三方模型 · 每周"]]) {
            var bucket = gemini?.buckets?.find(b => b.name === id) || (id === "gemini-weekly" && gemini);
            var key = "gemini:" + (page || "overview") + ":" + id;
            if (Number.isFinite(bucket?.remaining)) out.push(meter(key,label,(1-bucket.remaining)*100,bucket.reset ? resetsText(Date.parse(bucket.reset)/1000) : "",page));
            else out.push({key,kind:"info",label,value:quota.loading ? "正在读取…" : "暂无数据",page});
          }
        });
      }
      // ---- 任务翻译（设置 › 对话 › 任务翻译）：用 Paimon 的额度，翻过的缓存着 ----
      if (login) {
        var trU = u && u.translate;
        card("translate", "任务翻译");
        if (trU && trU.calls) {
          out.push({ key: "tr:pairs", kind: "pairs", pairs: [["最近 7 天", yuan4(trU.spentWeek) + " · " + trU.stringsWeek + " 条"], ["累计", yuan4(trU.spent) + " · " + trU.strings + " 条"]] });
          out.push({ key: "tr:note", kind: "line", rowCls: "dim", label: "已翻译的内容会缓存，相同内容不重复计费" });
          out.push({ head: "", page: "translate" }, { key: "tr:week", label: "最近 7 天", kind: "info", value: yuan4(trU.spentWeek) + " · " + trU.stringsWeek + " 条", page: "translate" }, { key: "tr:all", label: "累计", kind: "info", value: yuan4(trU.spent) + " · " + trU.strings + " 条", page: "translate" });
          var trRows = (u.rows || []).filter(function (r) { return r.kind === "translate"; }).slice(0, 20);
          if (trRows.length) { out.push({ head: "最近的账", page: "translate" }); ledger(trRows, "translate"); }
        } else out.push({ key: "tr:none", kind: "line", rowCls: "dim", label: "尚未使用任务翻译" });
      }
      return out;
    },
  });

  // ======== 活动栏（最左一条，同 VS Code）：Agent（目录树）、搜索，左下 ⚙ 管理菜单；图标同 VS Code 的线条图标 ========
  var SVG = function (body, weight = 1.5) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + weight + '" stroke-linecap="round" stroke-linejoin="round">' + body + "</svg>"; };
  var ACT_ICONS = {
    tabs: SVG('<rect x="3.5" y="4.5" width="17" height="15" rx="2.4"/><path d="M3.5 9.5h17M9.6 4.5v5M14.4 4.5v5"/>', 1.85),
    agents: SVG('<path d="m7.7 8-4 4 4 4m8.6-8 4 4-4 4m-3.2-11-2.2 14"/>', 1.9),
    search: SVG('<circle cx="10.6" cy="10.6" r="6.6"/><path d="m15.4 15.4 4.7 4.7"/>', 1.9),
    account: SVG('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3.2"/><path d="M6.3 18.4c1.2-2.3 3.3-3.5 5.7-3.5s4.5 1.2 5.7 3.5"/>'),
    apps: SVG('<rect x="4" y="4" width="6" height="6" rx="1.6"/><rect x="14" y="4" width="6" height="6" rx="1.6"/><rect x="4" y="14" width="6" height="6" rx="1.6"/><rect x="14" y="14" width="6" height="6" rx="1.6"/>', 1.9),
    manage: SVG('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
  };
  // ---- 活动栏：上面各视图的图标（Agent、搜索、扩展……，别的文件用 addView 加），下面「账户」「管理」两个全局的；
  //      位置：默认（左边一条）/ 顶部（主侧栏标题栏里一排）/ 底部（主侧栏最下面一排）/ 隐藏；不在左边一条时「账户」「管理」到标题栏最右边（同 VS Code）----
  var VIEWS = {}; // 别的文件加的视图：id → { title, icon（24 格线条图标）, keys?, sym?, order?, create(tw, side) → 元素（第一个孩子是 .st-shdr 标题栏）, show?(el, tw, fromBar) }
  var GLOBAL_ACTS = { account: 1, manage: 1 };
  function addView(id, v) {
    VIEWS[id] = v;
    ACT_ICONS[id] = v.icon;
    if (v.keys) ACT_KEYS[id] = v.keys;
    if (v.sym) ACT_SYM[id] = v.sym;
    var existing = ACT_ITEMS.find(x => x[0] === id);
    if (existing) existing[1] = v.title;
    else ACT_ITEMS.splice(Math.max(2, Math.min(ACT_ITEMS.length - 3, v.order == null ? 2 : v.order + 1)), 0, [id, v.title]); // 固定「标签」「Agent Sessions」在前两位，其余视图在「App」前面
    command("view." + id, { title: "显示" + v.title, keys: v.keys || "", run: function (tw) { showView(tw, id); } });
    allWins().forEach(function (w) { if (w.stAct) { paintAct(w); syncAct(w); } });
  }
  function actBar(tw) {
    if (tw.stAct) return tw.stAct;
    var body = tw.el.querySelector(".body"), lab = tw.el.querySelector(".tlab"), a = tw.stAct = document.createElement("div"), g = tw.stGlob = document.createElement("div");
    a.className = "st-act";
    a.innerHTML = '<span class="st-grow"></span>';
    g.className = "st-glob";
    g.dataset.nodrag = ""; // 在标题栏里时：这一块能点，不算拖窗口的地方（native.js 按这个算拖动区）
    g.innerHTML = '<button data-a="account" title="账户">' + ACT_ICONS.account + '</button><button data-a="manage" title="管理">' + ACT_ICONS.manage + "</button>";
    a.appendChild(g);
    paintAct(tw);
    var row = document.createElement("div");
    row.className = "st-row0";
    row.style.cssText = "flex:1 1 auto;min-height:0;display:flex";
    body.insertBefore(row, lab);
    row.appendChild(a);
    row.appendChild(lab);
    // 右键：同 VS Code——每个视图勾选显示不显示（带快捷键，指着就预览）、活动栏位置 ›、主侧栏移到右侧 / 左侧、账户、管理
    var ctx = function (e) { e.preventDefault(); e.stopPropagation(); menu(function () { return actMenu(tw); }, { x: e.clientX, y: e.clientY }); };
    a.addEventListener("contextmenu", ctx);
    g.addEventListener("contextmenu", ctx);
    var click = function (e) {
      var b = e.target.closest("[data-a]");
      if (!b) return;
      e.stopPropagation();
      var k = b.dataset.a, inBar = g.parentNode !== a;
      if (k === "manage") manageMenu(tw, b, inBar ? "below-end" : "right-up");
      else if (k === "account") accountMenu(tw, b, inBar ? "below-end" : "right-up");
      else if (k === "apps") { if (STUDIO.apps && STUDIO.apps.popup) STUDIO.apps.popup(tw, b, e.detail === 0); } // 弹出 App（不是一个视图）；用键盘按的焦点进到格子里
      else return showView(tw, k, true);
      syncAct(tw);
    };
    a.addEventListener("click", click);
    g.addEventListener("click", click);
    ["pointerdown", "dblclick"].forEach(function (t) { g.addEventListener(t, function (e) { e.stopPropagation(); }); }); // 在标题栏里时：不拖窗口
    return a;
  }
  // 各视图的图标：按 ACT_ITEMS 的顺序（有视图加进来重画）
  function paintAct(tw) {
    var a = tw.stAct, grow = a.querySelector(":scope > .st-grow");
    a.querySelectorAll(":scope > [data-a]").forEach(function (b) { b.remove(); });
    ACT_ITEMS.forEach(function (x) {
      if (GLOBAL_ACTS[x[0]]) return;
      var b = document.createElement("button");
      b.dataset.a = x[0];
      b.title = x[1] + (ACT_KEYS[x[0]] ? " (" + ACT_KEYS[x[0]] + ")" : "");
      b.innerHTML = ACT_ICONS[x[0]] || "";
      a.insertBefore(b, grow);
    });
  }
  var ACT_ITEMS = [["agents", "Agent Sessions"], ["tabs", "标签"], ["search", "搜索"], ["apps", "Apps"], ["account", "账户"], ["manage", "管理"]];
  var ACT_KEYS = { agents: "⇧⌘E", search: "⇧⌘F" }, ACT_SYM = { tabs: "macwindow.on.rectangle", agents: "chevron.left.forwardslash.chevron.right", search: "magnifyingglass", apps: "square.grid.2x2", account: "person.crop.circle", manage: "gearshape" };
  var ACT_POS = [["side", "默认"], ["top", "顶部"], ["bottom", "底部"], ["hidden", "隐藏"]];
  var actPos = function () { var p = getv("activityPos"); return getv("activityBar") === false ? "hidden" : p === "top" || p === "bottom" ? p : "side"; };
  // 默认不摆出来的按钮（右键勾上才有，记在 toolbarShown）：标题栏右上角的浏览器——浏览器的入口在活动栏的「App」里
  var TB_OFF = { layout: ["web"] };
  var tbOff = function (tb, id) { return (TB_OFF[tb] || []).indexOf(id) >= 0; };
  var tbHidden = function (tb, id) { if (tbOff(tb, id)) return ((getv("toolbarShown") || {})[tb] || []).indexOf(id) < 0; var o = getv("toolbarHidden") || {}; return (o[tb] || []).indexOf(id) >= 0; };
  function setTbHidden(tb, id, hide) { var k = tbOff(tb, id) ? "toolbarShown" : "toolbarHidden", put = k === "toolbarShown" ? !hide : hide, o = Object.assign({}, getv(k) || {}), a = (o[tb] || []).filter(function (x) { return x !== id; }); if (put) a.push(id); o[tb] = a; setv(k, o); }
  function toolbarMenu(e, tb, items, hitId, after) {
    e.preventDefault(); e.stopPropagation();
    var hit = items.filter(function (x) { return x.id === hitId; })[0], tw = T() && T().front();
    menu(function () {
      return [
        root.classList.contains("st-os-claude") ? null : { label: "配置快捷键", icon: MI.keys, sym: "keyboard", disabled: !hit, run: function () { keysQ = hit ? hit.label : ""; if (tw) showPage(tw, "keys"); } }, // Claude App：不讲快捷键
        hit ? { label: "隐藏「" + hit.label + "」", icon: MI.hide, run: function () { setTbHidden(tb, hit.id, true); if (after) after(); allWins().forEach(renderSoon); } } : null,
        { sep: true },
      ].filter(Boolean).concat(items.map(function (x) { var on = !tbHidden(tb, x.id); return { label: x.label, keys: x.keys || "", icon: x.icon && /<svg/.test(x.icon) ? MIc2(x.icon) : x.icon, checked: on, run: function () { setTbHidden(tb, x.id, on); if (after) after(); allWins().forEach(renderSoon); } }; }));
    }, { x: e.clientX, y: e.clientY });
  }
  function actMenu(tw) {
    var item = function (x) {
      var on = actOn(x[0], true);
      return { label: x[1], keys: ACT_KEYS[x[0]] || "", icon: MIc2(ACT_ICONS[x[0]]), sym: ACT_SYM[x[0]], checked: on, run: function () { var o = Object.assign({}, SET_DEF.activityItems, getv("activityItems") || {}); o[x[0]] = !on; setv("activityItems", o); syncAct(tw); },
        preview: function (p) { ACTP = p ? (function () { var o = {}; o[x[0]] = !on; return o; })() : null; syncAct(tw); } };
    };
    var right = getv("sideBarPos") === "right";
    return ACT_ITEMS.filter(function (x) { return !GLOBAL_ACTS[x[0]]; }).map(item).concat([
      { sep: true },
      { label: "活动栏位置", icon: MI.act, sym: "sidebar.left", value: (ACT_POS.filter(function (x) { return x[0] === actPos(); })[0] || ["", ""])[1], items: function () { var cur = actPos(); return ACT_POS.map(function (x) { return { label: x[1], radio: true, checked: cur === x[0], run: function () { setActPos(x[0]); } }; }); } },
      { label: "活动栏大小", icon: MI.act, sym: "arrow.up.left.and.arrow.down.right", value: (getv("activitySize") || "normal") === "compact" ? "精致" : "宽裕", items: function () { return [["normal", "宽裕"], ["compact", "精致"]].map(function (x) { return { label: x[1], radio: true, checked: (getv("activitySize") || "normal") === x[0], run: function () { setv("activitySize", x[0]); }, preview: function (p) { previewSet("activitySize", p ? x[0] : null); applySettings(); } }; }); } },
      { label: right ? "将主侧栏移到左侧" : "将主侧栏移到右侧", icon: right ? MI.sideL : MI.sideR, run: function () { setv("sideBarPos", right ? "left" : "right"); } },
      { sep: true },
    ], ACT_ITEMS.filter(function (x) { return x[0] === "account"; }).map(item)); // ⚙ 管理不给藏（藏了就进不了设置）
  }
  function setActPos(v) { if (v === "hidden") return setv("activityBar", false); setv("activityPos", v); setv("activityBar", true); }
  var ACTP = null; // 预览：右键菜单里指着的那一项临时显示 / 不显示
  // 用程序坞（设置 › 布局 › App 启动器）时活动栏上不放 App 按钮
  var actOn = function (k, real) { if (k === "manage") return true; if (k === "apps" && getv("appLauncher") === "dock") return false; if (!real && ACTP && k in ACTP) return ACTP[k]; var o = getv("activityItems") || {}; return k in o ? !!o[k] : true; };
  var MIc2 = function (svg) { return String(svg || "").replace(/<svg /, '<svg width="16" height="16" '); }; // 活动栏的 24 格图标缩到菜单里
  // 当前视图的标题栏（活动栏在顶部时放进这里）
  var viewHeader = function (side, v) { return VIEWS[v] ? side.querySelector('.st-cview[data-view="' + v + '"] > .st-shdr') : v === "search" ? side.querySelector(".st-sview > .st-shdr") : side.querySelector(".st-vhead"); };
  function syncAct(tw) {
    var a = actBar(tw), g = tw.stGlob, pos = actPos(), shown = !!(tw.side && tw.side.shown()), v = tw.stView || "tabs";
    var btns = Array.prototype.slice.call(a.querySelectorAll(":scope > [data-a]")).concat(Array.prototype.slice.call(g.querySelectorAll("[data-a]")));
    btns.forEach(function (b) { b.hidden = !actOn(b.dataset.a); b.classList.toggle("on", shown && b.dataset.a === v); });
    var gear = g.querySelector('[data-a="manage"]');
    if (gear) { var unseen = hasUnseenUpdate(); gear.classList.toggle("st-badge", unseen); gear.title = unseen ? "管理 · 有新版本" : "管理"; }
    // 账户：GitHub 头像
    var me = window.TSU_AGENTS && TSU_AGENTS.me ? TSU_AGENTS.me() : null, inAcc = me && me.loggedIn !== false && me.login, av = inAcc ? avatarHtml(0, "st-avatar") : "", acc = g.querySelector('[data-a="account"]'); // 登录了：自己的头像（设置 › 账号 › 头像选的那种）
    if (acc && acc.dataset.av !== av) { acc.dataset.av = av; acc.innerHTML = av || ACT_ICONS.account; acc.title = inAcc ? me.login + " (GitHub)" : "账户"; }
    // 主侧栏在右边：活动栏、主侧栏整个换到右边，辅助侧栏到左边（同 VS Code 的「将主侧栏移到右侧」）
    var right = getv("sideBarPos") === "right", row0 = tw.el.querySelector(".st-row0"), lab = tw.el.querySelector(".tlab"), side = tw.el.querySelector(".tside");
    if (row0) { row0.classList.toggle("st-sright", right); row0.classList.toggle("st-noact", pos !== "side"); } // 活动栏不在边上：窗口边上也留一道缝
    if (lab) lab.classList.toggle("st-sright", right);
    // 位置：顶部——当前视图的标题栏里一排；底部——主侧栏最下面一排；隐藏；默认——左边一条
    a.classList.toggle("st-acttop", pos === "top" || pos === "bottom");
    a.style.display = pos === "hidden" ? "none" : "";
    if (side) { side.classList.toggle("st-acttop", pos === "top"); side.classList.toggle("st-actbot", pos === "bottom"); }
    var ft = side && side.querySelector(":scope > .st-actfoot");
    if (pos === "top" && side) { var hdr = viewHeader(side, v); if (hdr && a.parentNode !== hdr) hdr.insertBefore(a, hdr.firstChild); }
    else if (pos === "bottom" && side) {
      if (!ft) { ft = document.createElement("div"); ft.className = "st-actfoot"; }
      if (a.parentNode !== ft) ft.appendChild(a);
      if (side.lastElementChild !== ft) side.appendChild(ft);
    } else if (pos === "side" && lab?.classList.contains("st-grid") && root.classList.contains("st-os-vscode") && !root.classList.contains("st-phone") && !lab.classList.contains("ts-drawer")) {
      if (a.parentNode !== lab) lab.insertBefore(a, side);
    } else if (row0 && a.parentNode !== row0) row0.insertBefore(a, row0.firstChild);
    if (pos !== "bottom" && ft) ft.remove();
    // 账户、管理：左边一条时在它最下面；别的时候到标题栏最右边
    var bar = tw.el.querySelector(".bar");
    if (pos === "side") { if (g.parentNode !== a) a.appendChild(g); }
    else if (bar && bar.lastElementChild !== g) bar.appendChild(g); // 标题栏最右边（布局控件后面）
    g.classList.toggle("st-globbar", pos !== "side");
  }
  // 通行密钥：在浏览器里加、管（App 的网页视图里用不了系统的通行密钥——要在 Safari / Chrome 里，那里有 Touch ID、iCloud 钥匙串）
  function openPasskeys() {
    var u = location.origin + "/account/passkeys", N = window.nadosNative;
    if (N && N.call) N.call("openExternal", { url: u }).catch(function () { window.open(u, "_blank", "noopener"); });
    else window.open(u, "_blank", "noopener");
  }
  // 账户（同 VS Code 左下角的账户）：GitHub 登录的是谁、退出登录
  function accountMenu(tw, anchor, side) {
    var me = window.TSU_AGENTS && TSU_AGENTS.me ? TSU_AGENTS.me() : null, login = me && me.loggedIn !== false && me.login;
    // 同 VS Code 的账号菜单：账号是一项（指着出二级菜单：账号设置、设备、退出登录）——「退出登录」不放在最外面当一个光秃秃的出口；
    //   下面是跟账号相关、常用的几样（连接器、设置）。没登录：一项「登录」
    var syncOn = !!window.TSU_SYNC, devN = syncOn && TSU_SYNC.deviceList ? TSU_SYNC.deviceList().length : 0;
    var signOut = function () {
      var go = function () { location.href = "/auth/logout"; };
      if (!window.TSU_DESK || !TSU_DESK.alert) return go();
      TSU_DESK.alert({ title: "退出登录 " + login + "？", message: "跟着账号走的数据会停止同步；这台 Mac 上的 Claude Code、Codex 会话不受影响。", icon: "caution",
        buttons: [{ label: "取消", role: "cancel" }, { label: "退出登录", role: "default", run: go }] });
    };
    menu(login ? [
      { label: login + " (GitHub)", icon: MI.agent, sym: "person.crop.circle", items: [
        { label: "账号设置…", icon: MI.gear || MI.agent, sym: "person.text.rectangle", run: function () { settings(tw, "account"); } }, // 设置里的「账号」：头像、额度与用量、设备
        { label: "通行密钥…", icon: MI.lock || MI.gear || MI.agent, sym: "key", run: openPasskeys },
        syncOn ? { label: "设备" + (devN ? "（" + devN + "）" : "") + "…", icon: MI.window || MI.gear, sym: "laptopcomputer.and.iphone", run: function () { openPage(tw, "devices", ""); } } : null, // 「设备」App
        { sep: true },
        { label: "退出登录…", icon: MI.open, sym: "rectangle.portrait.and.arrow.right", run: signOut },
      ].filter(Boolean) },
      { sep: true },
      syncOn ? { label: "同步已开启", checked: true, sym: "arrow.triangle.2.circlepath", disabled: true } : null,
      { label: "管理连接器…", icon: MI.plug || MI.gear, sym: "powerplug", run: function () { showView(tw, "extensions"); } },
      { label: "设置…", icon: MI.gear, sym: "gearshape", keys: "⌘,", run: function () { settings(tw); } },
    ].filter(Boolean) : [
      { label: "使用 GitHub 登录…", icon: MI.open, sym: "person.crop.circle.badge.plus", run: function () { location.href = "/auth/login?next=" + encodeURIComponent(location.pathname + location.search); } },
      { sep: true },
      { label: "管理连接器…", icon: MI.plug || MI.gear, sym: "powerplug", run: function () { showView(tw, "extensions"); } },
      { label: "设置…", icon: MI.gear, sym: "gearshape", keys: "⌘,", run: function () { settings(tw); } },
    ], { el: anchor, side: side });
  }
  // ---- 主侧栏里放哪个视图：agent（目录树）/ 搜索 / 扩展 / 别的文件加的；点着的那个再点一下是收起主侧栏（同 VS Code；活动栏在主侧栏里时不收）----
  // quiet：只换成这个视图（重新载入后恢复上次选的那个）——主侧栏关着就不打开、不抢焦点
  function showView(tw, v, fromBar, quiet) {
    var side = tw.el.querySelector(".tside"), list = side && side.querySelector(".ts-list");
    if (!side) return;
    var shown = !!(tw.side && tw.side.shown());
    var prevV = tw.stView || "tabs";
    if (fromBar && shown && prevV === v) { if (actPos() === "top" || actPos() === "bottom") return; tw.side.toggle(false); return; }
    const viewChanged = prevV !== v;
    tw.stView = v;
    if (L.leftView !== v) { L.leftView = v; saveL(); } // 记住主侧栏选的是哪一个视图（标签 / Agent Sessions / 搜索 / 连接器……）：重新载入、更新、重开后还是它
    if (quiet) fromBar = true; // 恢复的那一下：不抢焦点
    var isTree = v === "agents" || v === "tabs";
    var sv = side.querySelector(".st-sview");
    var vh = side.querySelector(".st-vhead");
    if (vh) vh.hidden = !isTree;
    if (sv) sv.hidden = v !== "search";
    if (list) list.hidden = !isTree;
    if (tw.side && tw.side.setView) tw.side.setView(v);
    if (!shown && tw.side && !quiet) tw.side.toggle(true);
    side.querySelectorAll(":scope > .st-cview").forEach(function (el) { el.hidden = el.dataset.view !== v; });
    if (VIEWS[v]) {
      var cv = side.querySelector(':scope > .st-cview[data-view="' + v + '"]');
      if (!cv) { cv = VIEWS[v].create(tw, side); cv.classList.add("st-cview"); cv.dataset.view = v; side.appendChild(cv); }
      cv.hidden = false;
      if (VIEWS[v].show) VIEWS[v].show(cv, tw, fromBar);
    }
    else if (v === "search") { if (!sv) sv = searchView(tw, side); sv.hidden = false; var qi = sv.querySelector("input"); if (qi && !quiet) { qi.focus({preventScroll:true}); qi.select(); } }
    else { if (tw.side && shown) tw.side.revealTree(); if (list && !fromBar) list.focus({ preventScroll: true }); }
    if (viewChanged || shown || quiet || !tw.side) syncAct(tw);
  }
  // ======== 搜索（在所有对话里找，同 VS Code 的搜索）：按 agent / 会话分组，每组几处；每一处一行（找到的字亮起来），点一下跳过去 ========
  function searchView(tw, side) {
    var el = document.createElement("div");
    el.className = "st-sview terminal-style-ui";
    if (window.TSU_I18N && TSU_I18N.add) TSU_I18N.add({ "正在搜索…": "Searching…", "只找了 12 秒（文件太多）：在「文件」里打开小一点的文件夹可以找全": "Stopped after 12 s (too many files). Open a smaller folder in Files to search all of it" });
    el.innerHTML = '<div class="st-shdr"><span class="st-vtitle">搜索</span><span class="st-fill"></span><button type="button" class="st-sscope" role="combobox" aria-label="搜索范围" aria-haspopup="listbox" aria-expanded="false"><span></span></button><button class="st-hbtn" data-s="fold" title="全部折叠">' + ICO.collapse + '</button></div>' +
      '<div class="st-search st-sbox"><input spellcheck="false" autocomplete="off" placeholder="搜索"><span class="st-sopts"><button data-o="cs" title="区分大小写">Aa</button><button data-o="word" title="全字匹配"><u>ab</u></button><button data-o="re" title="使用正则表达式">.*</button></span></div>' +
      '<div class="st-sres"></div>'; // 范围（打开的 / 全部）在搜索框上面：先定在哪找，再打字 // 范围：默认只找开着的（快、准），要翻旧账切到全部
    side.appendChild(el);
    var input = el.querySelector("input"), res = el.querySelector(".st-sres"), timer = 0, seq = 0, folds = {}, last = null, sopt = store("st-search-opts", { cs: false, word: false, re: false });
    // 搜的字记着（同 VS Code）：重启、重新载入以后还在，结果重新找出来
    input.value = store("st-search-q", "") || "";
    if (input.value) setTimeout(function () { run(); }, 0);
    const scopeButton = el.querySelector(".st-sscope");
    const scopes = [["all", "全部 Agent"], ["open", "打开的 Agent"], ["files", "文件"]];
    const scopeValue = () => scopes.some(([id]) => id === sopt.scope) ? sopt.scope : "open";
    var paintOpts = function () { el.querySelectorAll(".st-sopts [data-o]").forEach(function (b) { b.classList.toggle("on", !!sopt[b.dataset.o]); }); scopeButton.firstElementChild.textContent = scopes.find(([id]) => id === scopeValue())[1]; };
    paintOpts();
    el.querySelector(".st-sopts").addEventListener("mousedown", function (e) { e.preventDefault(); }); // 点开关不让搜索框失焦
    el.querySelector(".st-sopts").addEventListener("click", function (e) { var b = e.target.closest("[data-o]"); if (!b) return; sopt[b.dataset.o] = !sopt[b.dataset.o]; keep("st-search-opts", sopt); paintOpts(); run(); });
    function chooseScope() {
      if (DD?.btn === scopeButton) return closeDD(true);
      const options = scopes.map(([id, label]) => [id, window.TSU_I18N?.t(label) || label]);
      openDD(scopeButton, {options, value: scopeValue(), popover: true}, value => {
        if (value === scopeValue()) return;
        sopt.scope = value;
        keep("st-search-opts", sopt);
        paintOpts();
        run();
      });
    }
    scopeButton.addEventListener("click", chooseScope);
    scopeButton.addEventListener("keydown", e => {
      if (DD?.btn === scopeButton) {
        if (e.key === "Tab") closeDD();
        else DD.key(e);
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        chooseScope();
      }
      e.stopPropagation();
    });
    input.addEventListener("input", function () { fctl?.abort(); ++seq; keep("st-search-q", input.value); clearTimeout(timer); if (sopt.scope === "all") run(true); timer = setTimeout(run, sopt.scope === "all" ? 120 : 250); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { clearTimeout(timer); run(); }
      if (e.key === "Escape") { clearTimeout(timer); input.value = ""; keep("st-search-q", ""); run(); }
      if (e.key === "ArrowDown") { e.preventDefault(); var first = res.querySelector(".st-sgh, .st-sh[data-h]"); if (first) { kf = first.dataset.g + ":" + (first.dataset.h || ""); res.focus(); markK(); } }
      e.stopPropagation();
    });
    var kf = null;
    res.tabIndex = -1;
    var kRows = function () { return Array.prototype.slice.call(res.querySelectorAll(".st-sgh, .st-sh[data-h]")); };
    var kOf = function (r) { return r.dataset.g + ":" + (r.dataset.h || ""); };
    function markK() { kRows().forEach(function (r) { r.classList.toggle("kfocus", kOf(r) === kf); }); var on = res.querySelector(".kfocus"); if (on) on.scrollIntoView({ block: "nearest" }); }
    res.addEventListener("keydown", function (e) {
      var rs = kRows(), i = rs.findIndex(function (r) { return kOf(r) === kf; }), cur = rs[i];
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (e.key === "ArrowUp" && i <= 0) { kf = null; markK(); return input.focus(); }
        i = Math.max(0, Math.min(rs.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)));
        kf = kOf(rs[i]);
        markK();
      } else if ((e.key === "Enter" || e.key === " ") && cur) { e.preventDefault(); cur.click(); }
      else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && cur && cur.classList.contains("st-sgh")) { var g0 = grpOf(cur.dataset.g); if (g0 && g0.kind !== "fname" && !!folds[g0.key] === (e.key === "ArrowRight")) { e.preventDefault(); cur.click(); } }
      e.stopPropagation();
    });
    const catalogs = () => ({cx:window.TSU_CODEX, agy:window.TSU_AGY, pi:window.TSU_PI, ty:window.TSU_TEYVAT, dsh:window.TSU_DSH});
    let refreshed = 0, refreshJob = null, ccRows = [];
    function availableSessions() {
      const sessions = [];
      function collect(kind, row, paths) {
        const id = row.sessionId || row.id;
        if (id) sessions.push({kind,id,paths,title:row.title || row.name || id, at:row.mtime || 0});
      }
      for (const [kind, api] of Object.entries(catalogs())) {
        if (!api || api.enabled && !api.enabled()) continue;
        for (const row of api.list()) collect(kind,row,kind === "ty" ? (row.files || []).map(f => api.home() + "/SessionData/" + row.id + "/" + f.name) : [row.path].filter(Boolean));
      }
      if (ccOn()) {
        const cc = new Map(ccRows.map(row => [row.id,row]));
        for (const row of tw.side?.ccSearchList?.() || []) cc.set(row.id,row);
        for (const row of cc.values()) collect("cc",row,[row.path].filter(Boolean));
      }
      return sessions;
    }
    function titleResults(rx) {
      const groups = [];
      for (const s of availableSessions()) {
        rx.lastIndex = 0;
        const hits = [...s.title.matchAll(rx)].filter(m=>m[0]).map(m=>({role:"title",text:s.title,match:m[0]}));
        if (hits.length) groups.push({kind:s.kind === "cc" ? "cc" : "stored", connector:s.kind, key:s.kind+":"+s.id,
          id:s.id, info:{path:s.paths[0],title:s.title}, title:s.title, count:hits.length, hits:hits.slice(0,40)});
      }
      return groups;
    }
    function run(titlesOnly) {
      var q = input.value.trim(), my = ++seq;
      if (fctl) { try { fctl.abort(); } catch (e) { /* 已经完了 */ } fctl = null; } // 上一次还在找的文件：停掉
      if (!q) { res.innerHTML = ""; last = null; return; }
      var rx = searchRx(q, sopt);
      if (!rx) { last = null; res.innerHTML = '<div class="st-dim st-spad">正则表达式无效</div>'; return; }
      // 范围：文件——只找文件；打开的 Agent（标签页里开着的那几个）/ 全部 Agent——只找对话。开着的 Codex 会话在内存里找（它的记录已经读进来了）
      var scope = sopt.scope || "open";
      if (scope === "files") {
        var fr0 = filesRoot();
        if (!fr0) { last = null; res.innerHTML = '<div class="st-dim st-spad">只能在 App 里搜索文件</div>'; return; }
        last = { q: q, rx: rx, groups: [], pending: false, froot: fr0, fgroups: [], fpending: true, files: true };
        paint();
        findFiles(fr0, q, rx, my);
        return;
      }
      var openIds = scope === "open" ? openAgentIds() : null;
      var groups = scope === "all" ? titleResults(rx) : [];
      if (!titlesOnly) {
        for (const g of paimonHits(rx).filter(g => !openIds || openIds[g.id]).concat(liveCxHits(rx, openIds))) {
          const existing = groups.find(row=>row.key === g.key);
          if (!existing) groups.push(g);
          else { existing.count += g.count; existing.hits = existing.hits.concat(g.hits).slice(0,40); }
        }
      }
      last = {q, rx, groups, readFailures:new Map(), searchWarnings:new Set(), pending: scope === "all" && !!LOC(), fgroups:[]};
      paint();
      if (!last.pending || titlesOnly) return;
      const controller = fctl = new AbortController();
      const current = () => my === seq && !controller.signal.aborted && el.isConnected;
      let repaint = 0;
      const receive = row => {
        if (!current()) return;
        if (row.warning) { last.searchWarnings.add(row.warning); return; }
        if (row.unreadable) {
          const key = row.kind + ":" + row.id;
          if (!last.readFailures.has(key)) last.readFailures.set(key, new Set());
          last.readFailures.get(key).add(row.unreadable);
          return;
        }
        const key = row.kind + ":" + row.id;
        const index = groups.findIndex(g => g.key === key);
        const result = {kind:row.kind === "cc" ? "cc" : "stored", connector:row.kind, key, id:row.id,
          info:{path:row.path,title:row.title}, title:row.title, count:row.count, hits:row.hits};
        if (index < 0) groups.push(result);
        else groups[index] = result;
        if (!repaint) repaint = setTimeout(() => { repaint = 0; if (current()) paint(); }, 150);
      };
      searchHistory(q, controller.signal, receive).catch(error => { if (current()) last.searchWarnings.add(error.message); })
        .finally(() => { clearTimeout(repaint); if (current()) { last.pending = false; paint(); } });
    }
    async function searchHistory(q, signal, receive) {
      const loc = LOC();
      if (!refreshJob && Date.now() - refreshed > 10000) {
        const reads = Object.values(catalogs()).filter(api => api && (!api.enabled || api.enabled())).map(api=>api.refresh());
        if (ccOn()) reads.push(loc.ccSessions(2147483647).then(rows=>{ ccRows = rows; }));
        refreshJob = Promise.allSettled(reads).then(results=>{
          const ok = results.every(r=>r.status === "fulfilled");
          if (ok) refreshed = Date.now();
          return ok;
        }).finally(()=>{refreshJob=null;});
      }
      if (refreshJob && !await refreshJob) receive({warning:enUI() ? "Session list refresh failed" : "会话列表未能完整刷新"});
      if (signal.aborted) return;
      const sessions = availableSessions();
      const helper = await loc.studioHelper("conversation_search.py");
      if (signal.aborted) return;
      sessions.sort((a,b)=>b.at-a.at);
      await new Promise((resolve,reject) => {
        let buffer = "";
        const windows = window.nadosNative?.remote ? loc.info()?.platform === "win32" : window.nadosNative?.platform === "windows";
        const proc = loc.proc({argv:[windows ? "python" : "python3", "-u", helper]}, (chunk, stderr) => {
          if (stderr || signal.aborted) return;
          const lines = (buffer + chunk).split("\n"); buffer = lines.pop();
          for (const line of lines) { try { receive(JSON.parse(line)); } catch (_) { receive({warning:enUI() ? "Invalid search response" : "无法解析搜索程序的返回数据"}); } }
        }, code => { signal.removeEventListener("abort", stop); code === 0 ? resolve() : reject(new Error("History search failed")); });
        function stop() { proc.started.then(()=>proc.kill(),()=>{}); }
        signal.addEventListener("abort",stop,{once:true});
        proc.write(JSON.stringify({options:{...sopt,q},sessions,claude:!!ccOn()})+"\n").catch(error=>{ stop(); reject(error); });
      });
    }
    // ---- 文件：「文件」视图打开的文件夹（st-files 的 root，没开过就是主目录）里找——名字里有的排前面（最多 30 个），再是内容里有的（rg，按文件分组，每个文件最多 5 处）。
    //   主目录、根这种大的：不进 Library、Applications；node_modules、.git 不找；内容边找边出、最多 12 秒；新的一次搜索把上一次停掉
    var fctl = null, FIDX = { key: "", at: 0, p: null };
    var RG0 = 'RG=$(command -v rg || ls /opt/homebrew/bin/rg /usr/local/bin/rg 2>/dev/null | head -n 1); ';
    function filesRoot() { if (!LOC() || !LOC().exec) return ""; var r = "", NN = window.nadosNative; try { r = (JSON.parse(localStorage.getItem("st-files" + (NN && NN.remote && NN.mac ? "@" + NN.mac : "")) || "{}") || {}).root || ""; } catch (e) { /* 没记过 */ } return r || home() || ""; }
    var bigRoot = function (r) { return r === "/" || r === home(); };
    var fglob = function (r) { return (bigRoot(r) ? "--max-depth 16 -g '!Library' -g '!Applications' -g '!System' " : "") + "-g '!node_modules' -g '!.git' "; };
    var fjoin = function (r, f) { return r === "/" ? "/" + f : r + "/" + f; };
    function fileNames(r) { // 文件名：列一次，30 秒里同一个文件夹不再列
      if (FIDX.key === r && Date.now() - FIDX.at < 30000 && FIDX.p) return FIDX.p;
      var cmd = "cd " + shq(r) + " && { " + RG0 + 'if [ -n "$RG" ]; then "$RG" --files --no-messages ' + fglob(r) + "2>/dev/null; else find . " + (bigRoot(r) ? "-maxdepth 16 " : "") + "-type f -not -path '*/.*' -not -path '*/node_modules/*' -not -path './Library/*' 2>/dev/null | sed 's|^\\./||'; fi; } | head -n 60000";
      FIDX = { key: r, at: Date.now(), p: LOC().exec({ cmd: cmd }).then(function (x) { return String((x && x.out) || "").split("\n").filter(Boolean); }, function () { return []; }) };
      return FIDX.p;
    }
    function findFiles(r, q, rx, my) {
      if (fctl) { try { fctl.abort(); } catch (e) { /* 已经完了 */ } }
      var ctl = fctl = window.AbortController ? new AbortController() : null, timedOut = false; // 找到一处就先画出来（边找边出，同 VS Code），12 秒还没找完就停（文件太多：主目录这种）
      var stop = setTimeout(function () { timedOut = true; if (ctl) try { ctl.abort(); } catch (e) { /* 已经完了 */ } }, 12000);
      var flags = "--line-number --no-heading --color never --max-count 5 --max-columns 300 --max-columns-preview --max-filesize 1M " + (sopt.cs ? "-s " : "-i ") + (sopt.re ? "" : "-F ") + (sopt.word ? "-w " : "") + fglob(r);
      var cmd = "cd " + shq(r) + " && { " + RG0 + 'if [ -n "$RG" ]; then "$RG" ' + flags + "-- " + shq(q) + " . 2>/dev/null; else grep -rnI" + (sopt.cs ? "" : "i") + (sopt.re ? "E" : "F") + (sopt.word ? "w" : "") + " --exclude-dir=.git --exclude-dir=node_modules -m 5 -- " + shq(q) + " . 2>/dev/null; fi; } | head -n 400";
      var by = {}, order = [], buf = "", nameHits = null, pT = 0;
      var add = function (l) { var m = /^(?:\.\/)?(.*?):(\d+):(.*)$/.exec(l); if (!m) return; if (!by[m[1]]) { by[m[1]] = []; order.push(m[1]); } if (by[m[1]].length < 5) by[m[1]].push({ line: +m[2], text: m[3].replace(/\t/g, "  ").trim() }); };
      var build = function (done) {
        if (my !== seq || !last) return;
        var seen = {}, fg = [];
        (nameHits || []).slice(0, 30).forEach(function (f) { seen[f] = 1; fg.push({ kind: by[f] ? "file" : "fname", key: "f:" + f, rel: f, path: fjoin(r, f), count: by[f] ? by[f].length : 0, hits: by[f] || [] }); });
        order.forEach(function (f) { if (!seen[f]) fg.push({ kind: "file", key: "f:" + f, rel: f, path: fjoin(r, f), count: by[f].length, hits: by[f] }); });
        last.fgroups = fg; last.fpending = !done; last.fstopped = !!(done && timedOut);
        paint();
      };
      var soon = function () { if (!pT) pT = setTimeout(function () { pT = 0; build(false); }, 250); };
      var names = fileNames(r).then(function (l) { // 名字里有的：文件名（不算所在的文件夹）对上的，一样的、开头就是的、层数少的排前面
        var hits = [], ql = q.toLowerCase();
        for (var i = 0; i < l.length && hits.length < 400; i++) { var f = l[i], bn = f.slice(f.lastIndexOf("/") + 1); rx.lastIndex = 0; if (rx.test(bn)) hits.push(f); }
        var rank = function (f) { var bn = f.slice(f.lastIndexOf("/") + 1).toLowerCase(); return (bn === ql ? 0 : bn.indexOf(ql) === 0 ? 1 : 2) * 1000 + f.split("/").length * 10 + Math.min(9, f.length / 20); };
        nameHits = hits.sort(function (x, y) { return rank(x) - rank(y); });
        soon();
      });
      LOC().exec({ cmd: cmd }, ctl && ctl.signal, function (chunk, fd) { if (fd !== 1) return; buf += chunk; var ls = buf.split("\n"); buf = ls.pop(); ls.forEach(add); soon(); })
        .catch(function () { return null; })
        .then(function () { clearTimeout(stop); if (buf) { add(buf); buf = ""; } var fin = function () { clearTimeout(pT); pT = 0; build(true); }; names.then(fin, fin); });
    }
    var grpOf = function (id) { id = String(id || ""); return !last ? null : id.charAt(0) === "f" ? (last.fgroups || [])[+id.slice(1)] : last.groups[+id]; };
    // 一处一行：找到的字要落在看得见的宽度里——前面的字太长就从前面截掉（… 开头），找到的字放在这行前三成以内，后面交给省略号
    function hitIn(s0, q, rx, m) { if (m) { var k = s0.indexOf(m); if (k >= 0) return [k, m.length]; } rx.lastIndex = 0; var r = rx.exec(s0); return r ? [r.index, r[0].length] : [-1, 0]; }
    function paint() {
      if (!last) return;
      var q = last.q, total = last.groups.reduce(function (n, g) { return n + g.count; }, 0);
      var rx = last.rx;
      function hl(text, match) {
        const [at, length] = hitIn(text, q, rx, match);
        if (at < 0) return esc(text);
        const prefix = at ? '<span class="st-hit-prefix"><bdi>' + esc(text.slice(0, at)) + '</bdi></span>' : "";
        return prefix + '<b class="st-hit">' + esc(text.slice(at, at + length)) + '</b>' + esc(text.slice(at + length));
      }
      // 对话和文件分开找（上面的范围三选一）：对话只列对话；文件只列「文件」那一节（标题写在哪个文件夹里找的）
      var secs = false, sum = total ? last.groups.length + " 个对话中有 " + total + " 个结果" : last.pending ? "" : "未找到结果";
      var secHead = function (k, name, path, right) { var f0 = !!folds["sec:" + k]; return '<div class="st-ssec" data-sec="' + k + '"><span class="ts-chev ' + (f0 ? "r" : "d") + '"></span><span class="st-ssec-t">' + name + "</span>" + (path ? '<span class="st-ssec-p st-dim">' + esc(path) + "</span>" : "") + '<span class="st-fill"></span><span class="st-dim">' + right + "</span></div>"; };
      var hlName = function (b) { var hm = hitIn(b, q, rx), i = hm[0], n = hm[1]; return i < 0 ? esc(b) : esc(b.slice(0, i)) + '<b class="st-hit">' + esc(b.slice(i, i + n)) + "</b>" + esc(b.slice(i + n)); };
      var fileSec = function () {
        var fg = last.fgroups || [];
        var h0 = secHead("file", "文件", tilde(last.froot), last.fpending ? (fg.length ? fg.length + '</span><span class="st-dim"> · </span><span class="st-dim">' : "") + "正在搜索…" : fg.length ? String(fg.length) : "未找到结果");
        if (folds["sec:file"]) return h0;
        return h0 + fg.map(function (g, gi) {
          var id = "f" + gi, f = !!folds[g.key], cut = g.rel.lastIndexOf("/"), b = g.rel.slice(cut + 1), d = cut > 0 ? g.rel.slice(0, cut) : "", nm = g.kind === "fname";
          var head = '<div class="st-sgh st-sgf" data-g="' + id + '" title="' + esc(tilde(g.path)) + '"><span class="ts-chev ' + (nm ? "st-chev0" : f ? "r" : "d") + '"></span> ' + (window.TSU_FICON ? TSU_FICON(b) : "") + '<span class="st-sfn">' + hlName(b) + '</span><span class="st-dim st-sfd">' + esc(d) + '</span><span class="st-fill"></span>' + (g.count ? '<span class="st-dim">' + g.count + "</span>" : "") + "</div>";
          if (nm || f) return '<div class="st-sg">' + head + "</div>";
          return '<div class="st-sg">' + head + g.hits.map(function (h, hi) { return '<div class="st-sh" data-g="' + id + '" data-h="' + hi + '"><span class="st-dim st-sln">' + h.line + "</span>" + hl(h.text) + "</div>"; }).join("") + "</div>";
        }).join("") + (last.fstopped ? '<div class="st-dim st-spad">只找了 12 秒（文件太多）：在「文件」里打开小一点的文件夹可以找全</div>' : "");
      };
      if (last.files) { res.innerHTML = fileSec(); if (kf) markK(); return; }
      const failures = last.readFailures || new Map();
      const reasons = {missing:["记录文件不存在","file missing"], permission:["没有读取权限","permission denied"],
        decoder:["缺少 zstd 解压工具","zstd unavailable"], component:["缺少读取组件","reader unavailable"],
        format:["记录格式或压缩数据无效","invalid format or compressed data"], io:["文件读取出错","file read error"]};
      const totals = new Map();
      for (const codes of failures.values()) for (const code of codes) totals.set(code, (totals.get(code) || 0) + 1);
      const details = Array.from(totals, ([code,count]) => (reasons[code] || reasons.io)[enUI() ? 1 : 0] + " × " + count);
      const warnings = Array.from(last.searchWarnings || []);
      if (failures.size) warnings.unshift((enUI() ? failures.size + " unreadable histories" : failures.size + " 个会话记录未能完整读取") + "（" + details.join("、") + "）");
      res.innerHTML = (secs ? secHead("conv", "对话", "", sum || (last.pending ? "正在搜索…" : "")) : '<div class="st-dim st-spad">' + sum + (warnings.length ? " · " + esc(warnings.join(" · ")) : "") + (last.pending ? '<span class="st-dim"> · 正在搜索会话记录…</span>' : "") + "</div>") + (secs && folds["sec:conv"] ? "" : last.groups.map(function (g, gi) {
        var f = !!folds[g.key];
        return '<div class="st-sg"><div class="st-sgh" data-g="' + gi + '">' + '<span class="ts-chev ' + (f ? "r" : "d") + '"></span> ' + (g.kind === "cc" || g.kind === "ccm" ? '<span class="st-orange st-cclogo">' + ((window.TSU_LOGOS && TSU_LOGOS.claude) || "") + '</span> ' : g.connector ? '<span class="st-cclogo">' + (window.TSU_LOGOS?.[({cx:"codex",ty:"teyvat"})[g.connector] || g.connector] || "") + '</span> ' : "") + esc(g.title) + '<span class="st-fill"></span><span class="st-dim">' + g.count + "</span></div>" +
          (f ? "" : g.hits.map(function (h, hi) { return '<div class="st-sh" data-g="' + gi + '" data-h="' + hi + '"><span class="st-dim">' + (h.role === "user" ? "❯ " : "⏺ ") + "</span>" + hl(h.text, h.match) + "</div>"; }).join("") + (g.count > g.hits.length ? '<div class="st-dim st-sh">另外 ' + (g.count - g.hits.length) + " 个结果</div>" : "")) + "</div>";
      }).join("")) + (secs ? fileSec() : "");
      if (kf) markK();
    }
    res.addEventListener("click", function (e) {
      var gh = e.target.closest(".st-sgh"), hh = e.target.closest("[data-h]");
      var sec = e.target.closest(".st-ssec");
      if (sec) { folds["sec:" + sec.dataset.sec] = !folds["sec:" + sec.dataset.sec]; return paint(); }
      if (gh && !hh) { var g = grpOf(gh.dataset.g); if (!g) return; if (g.kind === "fname") return openFile(tw, g.path); folds[g.key] = !folds[g.key]; return paint(); } // 只是名字对上的文件：点了打开
      if (hh) { var g2 = grpOf(hh.dataset.g), h = g2 && g2.hits[+hh.dataset.h]; if (!h) return; if (g2.kind === "file") return openFile(tw, g2.path, { line: h.line }); jump(tw, g2, h, last && last.q); } // 文件里的一处：打开、跳到那一行
    });
    res.addEventListener("dblclick", function (e) { var gh = e.target.closest(".st-sgf"); var g = gh && grpOf(gh.dataset.g); if (g && g.path) { e.preventDefault(); openFile(tw, g.path); } }); // 文件那一组：双击打开（单击收起、展开，同 VS Code）
    el.addEventListener("click", function (e) { if (e.target.closest('[data-s="fold"]') && last) { last.groups.concat(last.fgroups || []).forEach(function (g) { folds[g.key] = true; }); paint(); } });
    return el;
  }
  // Paimon 的对话：每个 agent 的每个会话里，你说的、它说的
  // 搜索框的三个开关 → 一个正则（区分大小写、全字匹配、正则）；正则写错了返回 null
  function searchRx(q, o) {
    var src = o.re ? q : q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (o.word) src = "(?<![\\p{L}\\p{N}_])(?:" + src + ")(?![\\p{L}\\p{N}_])";
    try { return new RegExp(src, "g" + (o.cs ? "" : "i") + "u"); } catch (e) { return null; }
  }
  // 开着的标签页里的 Agent：{ agentId: 1 }
  function openAgentIds() { var o = {}; try { (window.TSU_TERM && TSU_TERM.panes ? TSU_TERM.panes() : []).forEach(function (p) { var id = p.program && p.program.agentId; if (id) o[id] = 1; }); } catch (e) { /* 还没好 */ } return o; }
  // Codex 的会话：读进来了的（开着的，或者全部范围时列表里已经载入过的）在内存里找——你说的话、它的回答
  // 开着的 Codex、Claude Code 会话：读进来了的那段在内存里找（不用再去翻这台 Mac 上所有的会话记录——以前「打开的 Agent」也去全部记录里找一遍再筛，两个对话要找几十秒）
  function liveCxHits(rx, openIds) {
    var A2 = window.TSU_AGENTS, out = [];
    if (!A2 || !A2.runtime) return out;
    var snip = function (t, i, n) { var a = Math.max(0, i - 40), b = Math.min(t.length, i + n + 60); return (a ? "…" : "") + t.slice(a, b).replace(/\s+/g, " ") + (b < t.length ? "…" : ""); };
    Object.keys(openIds || openAgentIds()).filter(function (id) { return /^(cx|cc|agy|pi|ty|dsh):/.test(id); }).forEach(function (id) {
      var rt = null; try { rt = A2.runtime(id); } catch (e) { rt = null; }
      if (!rt || !rt.session) return;
      var sess = rt.session(), g = { kind: /^cc:/.test(id) ? "ccm" : "live", connector:id.split(":")[0], key: id, id: id, title: (rt.agent && rt.agent.name) || sess.title || id, count: 0, hits: [] };
      (sess.turns || []).forEach(function (t, ti) {
        var texts = [];
        if (typeof t.ask === "string" && t.ask) texts.push(["user", t.ask]);
        (t.parts || []).forEach(function (p) {
          if (p.kind === "text" && p.text) texts.push(["assistant", p.text]);
          else if (p.kind === "agyError" && p.text) texts.push(["error", p.text]);
        });
        if (typeof t.error === "string" && t.error) texts.push(["error", t.error]);
        if (typeof t.err === "string" && t.err) texts.push(["error", t.err]);
        var nth = 0; // 这一问里的第几处
        texts.forEach(function (x) { rx.lastIndex = 0; var m; while ((m = rx.exec(x[1]))) { if (!m[0].length) { rx.lastIndex++; continue; } g.count++; nth++; if (g.hits.length < 40) g.hits.push({ role: x[0], text: snip(x[1], m.index, m[0].length), match: m[0].replace(/\s+/g, " "), turn: ti, t: t, nth: nth }); } });
      });
      if (g.count) out.push(g);
    });
    return out;
  }
  function paimonHits(rx) {
    var A2 = window.TSU_AGENTS, out = [];
    if (!A2) return out;
    var snip = function (t, i, n) { var a = Math.max(0, i - 40), b = Math.min(t.length, i + n + 60); return (a ? "…" : "") + t.slice(a, b).replace(/\s+/g, " ") + (b < t.length ? "…" : ""); };
    A2.list().forEach(function (a) {
      var g = { kind: "pm", key: "pm:" + a.id, id: a.id, title: a.name, count: 0, hits: [] };
      A2.allSessions().filter(function (x) { return x.agentId === a.id; }).forEach(function (sess) {
        sess.turns.forEach(function (t, ti) {
          var texts = [];
          if (typeof t.ask === "string" && t.ask && !t.system) texts.push(["user", t.ask]);
          (t.parts || []).forEach(function (p) {
            if (p.kind === "text" && p.text) texts.push(["assistant", p.text]);
            else if (p.kind === "agyError" && p.text) texts.push(["error", p.text]);
          });
          if (typeof t.error === "string" && t.error) texts.push(["error", t.error]);
          if (typeof t.err === "string" && t.err) texts.push(["error", t.err]);
          texts.forEach(function (x) {
            rx.lastIndex = 0;
            var m;
            while ((m = rx.exec(x[1]))) {
              if (!m[0].length) { rx.lastIndex++; continue; }
              g.count++;
              if (g.hits.length < 40) g.hits.push({ role: x[0], text: snip(x[1], m.index, m[0].length), match: m[0].replace(/\s+/g, " "), session: sess.id, turn: ti });
            }
          });
        });
      });
      if (g.count) out.push(g);
    });
    return out;
  }
  // 跳过去：打开那个对话（已经开着就切过去），滚到那一问
  function jump(tw, g, h, q) {
    var find = function (aid) { var hit = null; tw.ws.all().forEach(function (p) { if (!hit && p.program && p.program.agentId === aid) hit = p; }); return hit; };
    // 跳到找到的那一处（不是那一问的开头）：把找到的字交给对话那边，它在那一问里找到这几个字、滚到眼前、亮一下
    var needle = h.match || q || "";
    var reveal = function (p, getTurn) {
      var n = 0, go = function () { var t = getTurn(); if (t && p.program && p.program.reveal && p.program.reveal(t, needle, h.nth, h.text)) return; if (++n < 30) setTimeout(go, 120); };
      go();
    };
    if (g.kind === "pm") {
      var A2 = window.TSU_AGENTS, rt = A2.runtime(g.id);
      if (rt.session().id !== h.session) rt.resume(h.session);
      if (tw.side) tw.side.open(g.id);
      var p = find(g.id);
      if (p) reveal(p, function () { return rt.session().turns[h.turn]; });
      return;
    }
    if (g.kind === "stored") {
      const pane = TSU_TERM.agent(g.key);
      if (h.role === "title") return;
      const runtime = TSU_AGENTS.runtime(g.key), prog = pane.program;
      (async () => {
        await (runtime.historyReady?.() || runtime.ready?.());
        const match = text => typeof text === "string" && text.includes(needle);
        do {
          if (pane.closed || prog !== pane.program) return;
          const turn = runtime.session().turns.find(t => h.role === "user" ? match(t.ask) : match(t.answer) || match(t.error) || match(t.err) || t.parts?.some(p => (p.kind === "text" || p.kind === "agyError") && match(p.text)));
          if (turn) { reveal(pane, () => turn); return; }
        } while (runtime.more?.() && await runtime.earlier?.());
      })().catch(()=>{});
      return;
    }
    if (g.kind === "live" || g.kind === "ccm") { // 开着的 Codex、Claude Code 会话：切到它的标签页，滚到那一处
      if (window.TSU_TERM && TSU_TERM.agent) TSU_TERM.agent(g.id);
      var rt2 = window.TSU_AGENTS && TSU_AGENTS.runtime ? TSU_AGENTS.runtime(g.id) : null;
      setTimeout(function () { var p3 = find(g.id); if (p3 && rt2) reveal(p3, function () { return h.t && rt2.session().turns.indexOf(h.t) >= 0 ? h.t : rt2.session().turns[h.turn]; }); }, 60);
      return;
    }
    if (!window.TSU_CLAUDE || !tw.side || !tw.side.viewCC) return;
    var p2 = tw.side.viewCC(g.id, g.info), crt = TSU_CLAUDE.ensure(g.id, g.info);
    if (h.role === "title") return;
    crt.reveal(h.uuid, h.offset).then(function (t) { var pp = find(TSU_CLAUDE.id(g.id)) || p2; if (t && pp) reveal(pp, function () { return t; }); });
  }

  // 顶栏下方极简毛玻璃浮动提示（符合 macOS / Claude 视觉风格）
  var toastEl = null, toastT = 0;
  function toast(msg) {
    if (!toastEl || !toastEl.isConnected) { toastEl = document.createElement("div"); toastEl.className = "st-toast"; document.body.appendChild(toastEl); }
    var text = window.TSU_I18N && TSU_I18N.t ? TSU_I18N.t(msg) : String(msg || "");
    var isOk = /^(已复制|Copied|已收藏|已保存|Saved|Done)/i.test(text.trim());
    toastEl.classList.toggle("ok", isOk);
    toastEl.innerHTML = (isOk ? '<span class="st-toast-ico">' + CHECK_ICO + "</span>" : "") + '<span class="st-toast-txt">' + esc(text) + "</span>";
    toastEl.classList.add("on");
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove("on"); }, 1650);
  }
  // ⚙ 管理菜单（同 VS Code 左下那个）
  var MIc = function (b) { return '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">' + b + "</svg>"; };
  var MI = {
    pin: MIc('<path d="M6 2.5h4l-.6 4 2.1 2H4.5l2.1-2zM8 8.5v5"/>'),
    unpin: MIc('<path d="M6 2.5h4l-.6 4 2.1 2H10M7 8.5H4.5l1.6-1.6M8 10v3.5M2 2l12 12"/>'),
    contextWindow: MIc('<rect x="2" y="2.5" width="12" height="11" rx="1.5"/><path d="M4.5 6h7M4.5 9h4"/>'),
    quotaGauge: MIc('<path d="M2.5 12a6 6 0 1 1 11 0zM8 9l3-3"/>'),
    wallet: MIc('<rect x="2" y="3.5" width="12" height="9" rx="1.5"/><path d="M14 7h-4v3h4"/>'),
    flag: MIc('<path d="M3.5 14V2.5"/><path d="M3.5 3h8.2l-1.8 3 1.8 3H3.5"/>'), // 标记这里（摘录本）
    bookmark: MIc('<path d="M4.5 2.5h7v11l-3.5-2.6-3.5 2.6z"/>'), // 收藏到摘录本
    palette: MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/><path d="M4.6 6.4l2 1.6-2 1.6M8 9.8h3.4"/>'),
    gear: MIc('<circle cx="8" cy="8" r="2"/><path d="M8 1.8v1.6M8 12.6v1.6M1.8 8h1.6M12.6 8h1.6M3.6 3.6l1.1 1.1M11.3 11.3l1.1 1.1M3.6 12.4l1.1-1.1M11.3 4.7l1.1-1.1"/>'),
    json: MIc('<path d="M6 2.5C4.8 2.5 4.3 3 4.3 4.2v1.6c0 .8-.5 1.4-1.3 1.7.8.3 1.3.9 1.3 1.7v1.6c0 1.2.5 1.7 1.7 1.7M10 2.5c1.2 0 1.7.5 1.7 1.7v1.6c0 .8.5 1.4 1.3 1.7-.8.3-1.3.9-1.3 1.7v1.6c0 1.2-.5 1.7-1.7 1.7"/>'),
    keys: MIc('<rect x="1.5" y="4" width="13" height="8.4" rx="1.6"/><path d="M4 6.7h.3M6.3 6.7h.3M8.6 6.7h.3M10.9 6.7h.3M4.8 9.6h6.4"/>'),
    ui: MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/><path d="M1.8 5.6h12.4M4.6 8.4h3.6M4.6 10.6h6"/>'),
    tui: MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/><path d="M4.6 6.4l2 1.6-2 1.6M8 9.8h3.4"/>'),
    gui: MIc('<rect x="3.5" y="1.8" width="9" height="10.4" rx="1.4"/><rect x="5" y="3.3" width="6" height="4.7" rx=".6"/><path d="M8.9 10.2h1.9M4.7 12.2v1.9h6.6v-1.9"/>'), // 图形界面（GUI）：一台经典的 Macintosh（屏幕、软盘口、底座），同 TUI 那个终端一样的线条
    os_vscode: MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/><path d="M4.4 3v10M1.8 11h12.4"/>'),
    os_claude: window.TSU_LOGOS && TSU_LOGOS.claudePath ? '<svg viewBox="-13 -13 126 127"><path fill="currentColor" d="' + TSU_LOGOS.claudePath + '"/></svg>' : MIc('<circle cx="8" cy="8" r="5.6"/>'), // Claude App 风格：Claude 自己的标志（ext.js），不是画出来的星号；四周留一圈同别的图标的边距。颜色同别的图标（菜单里黑的，不是灰的）
    os_terminal: MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/><path d="M4.6 6.4l2 1.6-2 1.6M8 9.8h3.4"/>'),
    os_macos: MIc('<rect x="1.8" y="2.4" width="12.4" height="9.2" rx="1.6"/><path d="M1.8 4.6h12.4M5 13.6h6M4.4 11.6l-.6 2M11.6 11.6l.6 2"/>'),
    macos: MIc('<rect x="1.8" y="2.4" width="12.4" height="9.2" rx="1.6"/><path d="M1.8 4.6h12.4M5 13.6h6M4.4 11.6l-.6 2M11.6 11.6l.6 2"/><circle cx="3.4" cy="3.5" r=".35" fill="currentColor"/>'),
    scheme: MIc('<path d="M8 1.8a6.2 6.2 0 1 0 0 12.4c1 0 1.3-.7 1-1.4-.3-.9.2-1.7 1.2-1.7h1.6a2.4 2.4 0 0 0 2.4-2.4A6.2 6.2 0 0 0 8 1.8z"/><circle cx="4.9" cy="7.4" r=".7"/><circle cx="7.3" cy="4.9" r=".7"/><circle cx="10.4" cy="5.6" r=".7"/>'),
    highlight: MIc('<path d="M5 4.2L1.8 8 5 11.8M11 4.2L14.2 8 11 11.8M9.4 3l-2.8 10"/>'),
    layout: MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/><path d="M6.2 2.8v10.4M6.2 8.6h8"/>'),
    act: MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/><path d="M4.4 3v10"/>'),
    sideL: MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/><path d="M6.4 3v10"/><path d="M2.4 3.4h3.8v9.2H2.4z" fill="currentColor" stroke="none" opacity=".35"/>'),
    sideR: MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/><path d="M9.6 3v10"/><path d="M9.8 3.4h3.8v9.2H9.8z" fill="currentColor" stroke="none" opacity=".35"/>'),
    panel: MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/><path d="M2 9.4h12"/><path d="M2.4 9.6h11.2v3H2.4z" fill="currentColor" stroke="none" opacity=".35"/>'),
    status: MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/><path d="M2 11.2h12"/>'),
    crumbs: MIc('<path d="M2 8h3.2M6.2 5.8L8.4 8l-2.2 2.2M10 5.8L12.2 8 10 10.2"/>'),
    minimap: MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/><path d="M10.4 3v10M4 5.6h4M4 7.6h3M4 9.6h4.4M11.6 5.4h1.4M11.6 7h1"/>'),
    lineNo: MIc('<path d="M2.6 4.5h1.2M2.6 8h1.2M2.6 11.5h1.2M5.8 2.5v11M8 4.5h5.4M8 8h4M8 11.5h5"/>'), // 行号：左边一列短横、一条分隔线、右边几行字
    wrap: MIc('<path d="M2.4 4h11.2M2.4 7.8h8.4a2.2 2.2 0 0 1 0 4.4H8.2M10 10.4 8.2 12.2 10 14M2.4 12.2h3.2"/>'), // 自动换行
    full: MIc('<path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/>'),
    zen: MIc('<circle cx="8" cy="8" r="5.6"/><circle cx="8" cy="8" r="2.4"/>'),
    title: MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/><path d="M2 5.4h12M5 4.1h6"/>'),
    splitR: MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/><path d="M8 3v10"/>'),
    splitD: MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/><path d="M2 8h12"/>'),
    close: MIc('<path d="M4 4l8 8M12 4l-8 8"/>'),
    closeOthers: MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/><path d="M6.4 6.4l3.2 3.2M9.6 6.4l-3.2 3.2"/>'),
    msg: MIc('<path d="M2.5 3.5h11v7.2H7.2L4.4 13v-2.3H2.5z"/>'),
    question: MIc('<circle cx="8" cy="8" r="6"/><path d="M6.4 6.2a1.7 1.7 0 0 1 3.3.5c0 1.2-1.7 1.4-1.7 2.6M8 11.3v.2"/>'),
    answer: MIc('<path d="M8 2.2c.5 3.1 2.2 4.8 5.3 5.3-3.1.5-4.8 2.2-5.3 5.3-.5-3.1-2.2-4.8-5.3-5.3 3.1-.5 4.8-2.2 5.3-5.3z"/>'),
    think: MIc('<path d="M5.4 12.2c-2 0-3.4-1.3-3.4-3 0-1.4 1-2.5 2.3-2.8C4.6 4.4 6.1 3 8 3c1.8 0 3.3 1.2 3.7 2.9 1.3.3 2.3 1.5 2.3 2.9 0 1.8-1.4 3.4-3.4 3.4z"/>'),
    tool: MIc('<path d="M10.2 2.4a3 3 0 0 0-3.4 4L2.6 10.6a1.3 1.3 0 0 0 1.8 1.8l4.2-4.2a3 3 0 0 0 4-3.4l-1.8 1.8-1.8-.4-.4-1.8z"/>'),
    diff: MIc('<path d="M5 2.5v6M2 5.5h6M9.5 11.5h4.5M3.5 13.5l9-11"/>'),
    web: MIc('<circle cx="8" cy="8" r="6"/><path d="M2 8h12M8 2c1.8 1.8 2.6 3.8 2.6 6s-.8 4.2-2.6 6M8 2C6.2 3.8 5.4 5.8 5.4 8s.8 4.2 2.6 6"/>'),
    term: MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/><path d="M4.6 6.4l2 1.6-2 1.6M8 9.8h3.4"/>'),
    recap: MIc('<path d="M2.6 8a5.4 5.4 0 1 0 1.6-3.8M2.4 2.8v2.6H5"/><path d="M8 5.2V8l2 1.2"/>'),
    done: MIc('<path d="M3.2 8.4l3 3 6.6-6.6"/>'),
    bell: MIc('<path d="M4.2 11V7.4a3.8 3.8 0 0 1 7.6 0V11l1 1.2H3.2zM6.6 13.4a1.5 1.5 0 0 0 2.8 0"/>'),
    update: MIc('<circle cx="8" cy="8" r="5.8"/><path d="M8 4.9v5.4M5.6 8l2.4 2.4L10.4 8"/>'), // 升级（有新版本、检查更新）：圆里一个向下的箭头
    about: MIc('<circle cx="8" cy="8" r="5.8"/><path d="M8 7.3v3.6M8 5.1v.01"/>'), // 关于：圆里一个 i
    // 后台任务的通知（跑完的命令、子 Agent 回来的结果送进对话）：收件盘——「有东西送到了」，不像铃铛那样吵
    tray: MIc('<path d="M2.2 9.2l1.7-5.4c.1-.4.5-.6.9-.6h6.4c.4 0 .8.2.9.6l1.7 5.4v3a1 1 0 0 1-1 1H3.2a1 1 0 0 1-1-1z"/><path d="M2.4 9.2h3.2l.8 1.6h3.2l.8-1.6h3.2"/>'),
    // 过程说明（一问里夹在工具调用之间的话）：说着话的气泡里三个点——还在做；最终回复是 ✦（answer）
    note: MIc('<path d="M2.5 3.5h11v7.2H7.2L4.4 13v-2.3H2.5z"/><path d="M5.4 7.1h.1M8 7.1h.1M10.6 7.1h.1" stroke-width="1.8"/>'),
    image: MIc('<rect x="2" y="3" width="12" height="10" rx="1.6"/><circle cx="5.6" cy="6.4" r="1.1"/><path d="M2.4 11.4l3.4-3 2.4 2.2 2-1.6 3.4 2.8"/>'),
    composer: MIc('<rect x="1.8" y="4.6" width="12.4" height="6.8" rx="2"/><path d="M4.4 8h4.4"/>'),
    // 哪儿都不用眼睛图标（不好看）：「隐藏 …」用那块东西自己的图标（辅助侧栏、面板……），剩下的用圆里一横；eye 这个名字还留着（旧代码引用），画的是「信息」
    hide: MIc('<circle cx="8" cy="8" r="5.8"/><path d="M5.2 8h5.6"/>'),
    eye: MIc('<circle cx="8" cy="8" r="5.8"/><path d="M8 7.2v3.8M8 4.9v.1"/>'),
    info: MIc('<circle cx="8" cy="8" r="5.8"/><path d="M8 7.2v3.8M8 4.9v.1"/>'), // 状态信息
    sliders: MIc('<path d="M2.5 4.5h1.7M6.8 4.5h6.7M2.5 8h6.7M11.8 8h1.7M2.5 11.5h3M8.1 11.5h5.4"/><circle cx="5.5" cy="4.5" r="1.3"/><circle cx="10.5" cy="8" r="1.3"/><circle cx="6.8" cy="11.5" r="1.3"/>'), // 显示哪几块
    filter: MIc('<path d="M2.4 4h11.2M4.4 8h7.2M6.4 12h3.2"/>'), // 视图预设
    hidden: MIc('<rect x="2.6" y="2.6" width="10.8" height="10.8" rx="1.8" stroke-dasharray="2 1.6"/>'), // 显示隐藏文件
    invert: MIc('<path d="M2.6 5.4h9.6M9.8 3l2.4 2.4-2.4 2.4M13.4 10.6H3.8M6.2 8.2l-2.4 2.4 2.4 2.4"/>'), // 反选
    clock: MIc('<circle cx="8" cy="8" r="5.8"/><path d="M8 4.8V8l2.2 1.4"/>'), // 时间戳
    stop: MIc('<rect x="3.6" y="3.6" width="8.8" height="8.8" rx="1.6"/>'), // 停止
    workline: MIc('<path d="M4.6 2.5h6.8M4.6 13.5h6.8M5.3 2.5c0 2.9 5.4 3.3 5.4 5.5s-5.4 2.6-5.4 5.5M10.7 2.5c0 2.9-5.4 3.3-5.4 5.5s5.4 2.6 5.4 5.5"/>'), // 运行状态行（在跑的那一行：沙漏）
    target: MIc('<circle cx="8" cy="8" r="6.25"/><circle cx="8" cy="8" r="3.5"/><circle cx="8" cy="8" r=".8" fill="currentColor" stroke="none"/>'),
    checklist: MIc('<path d="M2.4 4.2l1.1 1.1 1.9-2M2.4 9.2l1.1 1.1 1.9-2M7.4 4.4h6.2M7.4 9.4h6.2M7.4 13h4"/>'), // 任务清单（勾着的清单）
    fork: MIc('<circle cx="5" cy="3.6" r="1.5"/><circle cx="11" cy="3.6" r="1.5"/><circle cx="8" cy="12.4" r="1.5"/><path d="M5 5.1v1.2c0 .9.7 1.6 1.6 1.6h2.8c.9 0 1.6-.7 1.6-1.6V5.1M8 7.9v3"/>'), // 子 Agent（同对话里子 Agent 那个分叉图标）
    open: MIc('<path d="M9.5 2.5h4v4M13.5 2.5L8 8M12 9.5v3.5H3V4h3.5"/>'),
    tab: MIc('<path d="M1.8 5.2h5l1-1.6h6.4v9.6H1.8z"/>'),
    window: MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/><path d="M1.8 5.6h12.4"/>'),
    rename: MIc('<path d="M10.8 2.7l2.5 2.5-7.6 7.6H3.2v-2.5z"/>'),
    archive: MIc('<rect x="1.8" y="3" width="12.4" height="3" rx=".8"/><path d="M3 6v6.6h10V6M6.4 8.6h3.2"/>'),
    history: MIc('<path d="M2.6 8a5.4 5.4 0 1 0 1.6-3.8M2.4 2.8v2.6H5"/><path d="M8 5.2V8l2 1.2"/>'),
    collapse: MIc('<rect x="2.5" y="2.5" width="11" height="11" rx="1.6"/><path d="M5.4 8h5.2"/>'),
    discard: MIc('<path d="M5.6 3.4L2.8 6.2l2.8 2.8"/><path d="M3 6.2h6.4a3.6 3.6 0 0 1 0 7.2H7"/>'),
    agent: MIc('<path d="M7 2.6c.4 2.9 1.9 4.4 4.8 4.8-2.9.4-4.4 1.9-4.8 4.8-.4-2.9-1.9-4.4-4.8-4.8 2.9-.4 4.4-1.9 4.8-4.8z"/><path d="M12.4 1.6c.1 1 .6 1.5 1.6 1.6-1 .1-1.5.6-1.6 1.6-.1-1-.6-1.5-1.6-1.6 1-.1 1.5-.6 1.6-1.6z"/>'),
  };
  var LIc = function (b) { return MIc('<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6"/>' + b); };
  var FILL = ' fill="currentColor" stroke="none"';
  var LI = {
    // 活动栏位置：左边一条 / 主侧栏上面一排 / 主侧栏下面一排
    actSide: LIc('<path d="M2.4 3.4h2.2v9.2H2.4z"' + FILL + '/><path d="M7.2 3v10"/>'),
    actTop: LIc('<path d="M2.4 3.4h4.6v1.8H2.4z"' + FILL + '/><path d="M7.2 3v10"/>'),
    actBottom: LIc('<path d="M2.4 10.8h4.6v1.8H2.4z"' + FILL + '/><path d="M7.2 3v10"/>'),
    // 面板对齐：面板（下面实的一块）从哪到哪
    paLeft: LIc('<path d="M10.6 3v10M5.4 3v6"/><path d="M2.4 9.2h8.2v3.4H2.4z"' + FILL + '/>'),
    paRight: LIc('<path d="M5.4 3v10M10.6 3v6"/><path d="M5.4 9.2h8.2v3.4H5.4z"' + FILL + '/>'),
    paCenter: LIc('<path d="M5.4 3v10M10.6 3v10"/><path d="M5.4 9.2h5.2v3.4H5.4z"' + FILL + '/>'),
    paJustify: LIc('<path d="M5.4 3v6M10.6 3v6"/><path d="M2.4 9.2h11.2v3.4H2.4z"' + FILL + '/>'),
    // 快速输入（命令面板）：顶上 / 中间
    qiTop: MIc('<path d="M8 13V4M4.6 7.2L8 3.8l3.4 3.4"/>'),
    qiCenter: MIc('<circle cx="8" cy="8" r="2.6"/>'),
    // 布局密度：行距宽 / 窄
    dnDefault: MIc('<path d="M2.5 3.5h11M2.5 8h11M2.5 12.5h11"/>'),
    dnCompact: MIc('<path d="M2.5 5.5h11M2.5 8h11M2.5 10.5h11"/>'),
    // 缩略图：右边那一条——实的 / 带上下箭头（滚动时）/ 虚线（透明）/ 没有
    mm_show: LIc('<path d="M4 5.6h4M4 7.6h3M4 9.6h4.4"/><path d="M10.6 3.4h3v9.2h-3z"' + FILL + ' opacity=".55"/>'),
    mm_scroll: LIc('<path d="M4 5.6h4M4 7.6h3M4 9.6h4.4M10.4 3v10"/><path d="M12.2 5.2v5.6M11.2 6.2l1-1 1 1M11.2 9.8l1 1 1-1"/>'),
    mm_transparent: LIc('<path d="M4 5.6h4M4 7.6h3M4 9.6h4.4"/><path d="M10.6 3.6v8.8" stroke-dasharray="1.2 1.4"/>'),
    mm_hide: LIc('<path d="M4 5.6h4M4 7.6h3M4 9.6h4.4"/>'),
  };
  var KIND_ICONS = { prompts: "msg", answers: "answer", thinking: "think", tools: "tool", diffs: "diff", web: "web", bashOut: "term", recaps: "recap", doneLine: "done", notices: "tray", images: "image", progress: "note" };
  function updateNoticeKeys() {
    var keys = [];
    if (appUpd) keys.push(["vs-seen-app-update", appUpd.build + ":" + appUpd.ver]);
    if (updateReady && !windowsTarget) keys.push(["vs-seen-ui-update", updateRevision || uiVer.next || localVer]);
    return keys;
  }
  function hasUnseenUpdate() {
    return updateNoticeKeys().some(([key, value]) => value && localStorage.getItem(key) !== value);
  }
  function refreshUpdateIndicators() {
    allWins().forEach(function (tw) { syncAct(tw); renderSoon(tw); });
  }
  function acknowledgeUpdates() {
    for (var [key, value] of updateNoticeKeys()) if (value) localStorage.setItem(key, value);
    refreshUpdateIndicators();
  }
  window.addEventListener("storage", function (e) {
    if (e.key?.startsWith("vs-seen-")) refreshUpdateIndicators();
  });
  function manageMenu(tw, anchor, side) {
    acknowledgeUpdates();
    var mi = function (label, keys, run, o) { return Object.assign({ label: label, keys: keys || "", run: run }, o || {}); };
    menu([
      // 设置 › 风格 › 主题……（用户：风格放在设置和主题中间）；命令面板不再放在这里（⇧⌘P 照样能开）
      mi("设置", "⌘,", function () { settings(tw, sectionFor(tw)); }, { icon: MI.gear }),
      // 应用风格、Agent 显示风格合成一项「风格」（用户：两个并排的二级菜单太占地方）：点开是两段，各自一个小标题
      mi("风格", "", null, { icon: MI.os_macos, items: function () {
        var forced = OS_UI[getv("os", true)];
        return [{ header: true, label: "应用风格" }].concat(osModesNow().map(function (x) { return mi(x[1], "⌃⌘" + x[2], function () { setv("os", x[0]); }, { radio: true, checked: (getv("os", true) || "vscode") === x[0], icon: MI["os_" + x[0]] }); }),
          [{ sep: true }, { header: true, label: "Agent 显示风格" }], UI_MODES.map(function (x) { var off = !!forced && forced !== x[0]; return mi(x[1] + (off ? "（" + NA + "）" : ""), "", function () { setv("ui", x[0]); }, { radio: true, checked: getv("ui", true) === x[0], icon: MI[x[0]], disabled: off }); }));
      } }),
      // 连接器（活动栏里就有、⇧⌘X）和快捷键（在设置里）不再单列在这里
      // 两个配色合成一个「主题」（同 VS Code）
      mi("主题", "", null, { icon: MI.scheme, items: [mi("配色方案…", "⌘K ⌘T", function () { pickScheme(tw); }, { icon: MI.scheme }), mi("高亮配色…", "", function () { pickHighlight(tw); }, { icon: MI.highlight })] }),
      mi("自定义布局…", "", function () { layoutPick(tw); }, { icon: MI.layout }),
      mi("显示语言…", "", function () { pickLang(tw); }, { icon: MI.web }),
      // 连接另一台设备（网页版 / iPad 借用 Mac、App 里开一个连着另一台的窗口、远程桌面）不再单列在这里：都从「设备」开始（上面那一项；拓扑里点一台），命令面板里也有
      // iPad App 里（Classic 界面）：换成 iPad 原生的界面（App 自己画的列表、输入框、顶栏）
      window.vsApp && window.webkit && webkit.messageHandlers && webkit.messageHandlers.vsApp && !/iPhone/.test(navigator.userAgent) ? mi("切换到原生界面", "", function () { webkit.messageHandlers.vsApp.postMessage({ type: "setMode", mode: "native" }); }, { icon: MI.term, sym: "ipad" }) : null,
      { sep: true },
      mi("检查更新…", "", function () { checkNow(); }, { icon: MI.update, sym: "arrow.down.circle" }),
      mi("关于 Vibing Studio", "", function () { settings(tw, "about"); }, { icon: MI.about, sym: "info.circle" }),
    ].filter(Boolean).concat(updItem(mi)), { el: anchor, side: side || "right-up" }); // 有新版本：⚙ 上一个点，菜单最后一项（同 VS Code 的「重启以更新」），带新版本号；图标是升级（不是「重新载入」的转圈）
  }
  // 选连哪台 Mac：这个账号现在在线的 Mac（这台自己不算）。网页版 / iPad：这一页换成用它（连着的时候多一项「断开」）；
  //   App 里：开一个窗口连它（已经开着就叫到前面，同 VS Code 的远程窗口）
  var canOpenMac = function () { var N = window.nadosNative; if (!N || !N.call) return false; if (!appInfo) { nativeInfo(); return false; } return (appInfo.commands || []).indexOf("remote.open") >= 0; };
  function openMac(id, name) {
    var R = window.TSU_REMOTE, N = window.nadosNative;
    if (!R && id && id === window.TSU_REMOTE_HOST?.device()) return Promise.resolve();
    if (R) return R.use(id, name);
    if (N && N.call) return N.call("remote.open", { mac: id, name: name || "" }).catch(function (e) {
      if (window.TSU_DESK && TSU_DESK.alert) TSU_DESK.alert({ title: "没能打开这台 Mac。", message: e && e.code === "E_UNKNOWN_CMD" ? "这个版本的 App 还不能连接另一台 Mac：在 ⚙ 菜单里检查更新，重启以更新后再试。" : String((e && e.message) || e), icon: "none", buttons: [{ label: "好", role: "default" }] });
    });
  }
  function pickMac(tw) {
    tw = tw || (T() && T().front ? T().front() : null);
    var R = window.TSU_REMOTE, cur = R ? R.mac() : "", self = window.TSU_REMOTE_HOST && TSU_REMOTE_HOST.device ? TSU_REMOTE_HOST.device() : "";
    var pick = R ? R.pick() : fetch("/api/relay/hosts", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
    pick.then(function (hosts) {
      var items = (hosts || []).filter(function (h) { return h && h.device && h.device !== self; }).map(function (h) { return { id: h.device, title: h.name || h.device, desc: h.device === cur ? "正在用" : "在线", on: h.device === cur }; });
      if (cur && R && !R.hybrid) items.push({ id: "", title: "断开连接（仅使用网页版）", desc: "" });
      if (!items.length) return TSU_DESK && TSU_DESK.alert ? TSU_DESK.alert({ title: "没有可连接的设备。", message: "在另一台 Mac 上的 Vibing Studio 里打开 设置 › 通用 › 「其他设备使用这台 Mac」。", icon: "none", buttons: [{ label: "好", role: "default" }] }) : null;
      quickPick(tw, { placeholder: "选择要连接的设备", items: items, pick: function (it) { openMac(it.id, it.title); } });
    });
  }
  // ⚙ 菜单最后那一项（只有一项）：App 有新版、下好了（重启时界面也一起换上）→「重启以更新（v…）」；正在下载 →「正在下载更新…」；只有界面的新版 →「重新载入以更新（v…）」
  function updItem(mi) {
    var v = function (x) { return x ? "（v" + String(x).replace(/^v/, "") + "）" : ""; };
    if (appUpd) return [{ sep: true }, mi((appUpd.platform === "windows" ? windowsLabel() : appUpd.installer ? winText("下载更新", "Download update") : "重启以更新") + v(appUpd.ver), "", function () { appUpdateNow(); }, { icon: MI.update, sym: "arrow.down.circle.fill" })];
    if (remoteDl) return [{ sep: true }, mi("正在下载更新" + v(remoteDl) + "…", "", null, { icon: MI.update, sym: "arrow.down.circle", disabled: true })];
    if (updateReady) return [{ sep: true }, mi("重新载入以更新" + v(uiVer.next), "", function () { reloadAllForUpdate(); }, { icon: MI.update, sym: "arrow.down.circle.fill" })];
    return [];
  }
  // 检查更新（同 VS Code 的「检查更新…」）：马上看一次本地的界面文件 / 网站；有就问要不要重新载入，没有就说现在是最新的（带版本号）
  function checkNow() {
    if (window.nadosNative?.platform === "windows" && !window.nadosNative.remote) {
      openWindowsUpdate();
      nativeInfo().then(() => checkDesktopUpdate(true));
      checkVersion(true);
      return;
    }
    // App 本身、界面一起查（以前只查界面：App 有新版时也说「没有可用的更新」）；App 有新版就当场下载，下好了问要不要重启
    var A0 = window.TSU_DESK && TSU_DESK.alert ? TSU_DESK.alert : null;
    var verTag = function (x) { return x ? "v" + String(x).replace(/^v/, "").replace(/ /g, "\u00A0") : ""; };
    var v = function (x) { return x ? "（" + verTag(x) + "）" : ""; };
    if (!A0) { checkVersion(true); checkRemoteApp(true); return; }
    checkVersion(true);
    var slow = setTimeout(function () { A0({ title: "正在检查和下载更新…", message: "下载好后 ⚙ 菜单最下面会出现「重启以更新」。", icon: "none", buttons: [{ label: "好", role: "default" }] }); }, 1500);
    Promise.all([nativeInfo().then(()=>checkDesktopUpdate(true) || checkRemoteApp(true)), checkSite()]).then(function (rs) {
      var r = rs[0];
      clearTimeout(slow);
      redrawSettings();
      return readVer().then(function (nv) {
        if (updateReady) uiVer.next = nv || uiVer.next;
        if (r?.state === "error" && appInfo?.platform === "windows") return A0({title:"检查 Windows 更新失败",message:r.error});
        if (appUpd && appUpd.installer) return A0({ title: winText("有新版本", "Update available"), message: verTag(appUpd.ver), buttons: [{ label: winText("稍后", "Later"), role: "cancel" }, { label: winText("下载安装包", "Download installer"), role: "default", run: appUpdateNow }] });
        if (appUpd) return A0({ title: "新版本已下载好", message: (appUpd.ver ? verTag(appUpd.ver) + "\n" : "") + "重启以更新：标签页、会话都会接回去；旧版本留在「Application Support / Vibing Studio / previous」。", icon: "none", buttons: [{ label: "稍后", role: "cancel" }, { label: "重启以更新", role: "default", run: function () { appUpdateNow(); } }] });
        if (r && r.state === "error") return A0({ title: "检查更新失败", message: r.error + "。稍后再试，或者到 GitHub 的发行版页面下载。", icon: "none", buttons: [{ label: "好", role: "default" }] });
        if (updateReady) return A0({ title: "有可用的更新", message: (uiVer.next ? verTag(uiVer.next) + "\n" : "") + "重新载入以更新：终端、会话都会接回去。", icon: "none", buttons: [{ label: "稍后", role: "cancel" }, { label: "重新载入", role: "default", run: function () { reloadAllForUpdate(); } }] });
        // 这台 Mac 从本机文件夹读界面，那一份比网站上的旧（iCloud 没同步过来、以前装的一份）：说清楚，能换就给一个按钮
        if (siteNewer()) return A0({ title: "网站上有更新的界面", message: (uiVer.site ? "最新版本 " + verTag(uiVer.site) + " · " : "") + "这台 Mac 用的是本机文件夹里的一份" + v(uiVer.cur) + "：" + tilde(window.TSU_UI_LOCAL.dir) + "。" + (canSource() ? "改用网站上的界面后，以后都跟着网站更新。" : "这一版 App 不能切换；更新 App 后会自动改用网站上的界面。"), icon: "none",
          buttons: canSource() ? [{ label: "稍后", role: "cancel" }, { label: "改用网站上的界面", role: "default", run: function () { useSite(); } }] : [{ label: "好", role: "default" }] });
        A0({ title: "当前已是最新版本", message: verTag(uiVer.cur), icon: "none", buttons: [{ label: "好", role: "default" }] });
      });
    });
  }
  // 网站上最新的界面版本（本机读界面时拿来比：本机那份旧了就说）
  function checkSite() { return siteVerJ().then(function (j) { if (j) { uiVer.site = versionLabel(j); uiVer.siteBuild = +j.build || 0; } uiVer.siteAt = Date.now(); return j; }); }
  var buildOf = function (v, b) { return +b || +String(v || "").split(".").pop() || 0; }; // 版本号最后一段就是构建号（0.2.1.432、早先的 0.2.426）
  function siteNewer() { return !!(window.TSU_UI_LOCAL && uiVer.site && uiVer.cur && buildOf(uiVer.site, uiVer.siteBuild) > buildOf(uiVer.cur, uiVer.curBuild)); }
  // App 能不能换界面来源（新版原生才有 ui.source）
  var appInfo = null;
  function nativeInfo() { var N = window.nadosNative; if (!N || !N.call) return Promise.resolve(null); if (appInfo) return Promise.resolve(appInfo); return N.call("info").then(function (i) { appInfo = i || {}; return appInfo; }, function () { appInfo = {}; return appInfo; }); }
  function canSource() { return !!(appInfo && (appInfo.commands || []).indexOf("ui.source") >= 0); }
  function useSite() { var N = window.nadosNative; if (!N || !N.call || !canSource()) return; var flush = window.TSU_FLUSH ? Promise.resolve(window.TSU_FLUSH()).catch(function () {}) : Promise.resolve(); Promise.all([N.call("ui.source", { source: "site" }), Promise.race([flush, new Promise(function (r) { setTimeout(r, 450); })])]).then(function () { location.reload(); }, function (e) { if (window.TSU_DESK && TSU_DESK.alert) TSU_DESK.alert({ title: "没有切换成功。", message: String((e && e.message) || e), icon: "none", buttons: [{ label: "好", role: "default" }] }); }); }

  // ======== 关于（设置 › 关于；⚙ 菜单、App 菜单里的「关于 Vibing Studio」）：版本号（界面、App）、界面从哪儿读的、更新的情况和按钮、更新内容、服务状态 ========
  //   更新那一行写清楚现在是什么情况：已是最新（上次检查的时间）/ 界面有新版本 / App 新版本正在下载、已下载 / 本机那份界面比网站上的旧 / 上次检查失败（原因）
  var aboutAt = 0;
  function aboutLoad() {
    if (!appInfo && window.nadosNative) nativeInfo().then(function () { redrawSettings(); });
    if (Date.now() - aboutAt > 10 * 60000) { aboutAt = Date.now(); checkSite().then(function () { redrawSettings(); }); }
  }
  function updState(L2) {
    var vv = function (x) { return x ? " " + String(x).replace(/^v/, "") : ""; }, when = function (t) { return new Date(t).toLocaleTimeString(L2("zh-CN", "en-US"), { hour: "numeric", minute: "2-digit" }); };
    if (appUpd?.platform === "windows") return {text:windowsLabel() + " · " + appUpd.ver,btn:windowsLabel(),act:"appUpdate"};
    if (appUpd && appUpd.installer) return { text: winText("有新版本", "Update available") + vv(appUpd.ver), btn: winText("下载安装包", "Download installer"), act: "appUpdate" };
    if (appUpd && !nagUpd()) return { text: L2("App 新版本" + vv(appUpd.ver) + " 已下载好：只改了随附的" + (appUpd.kind === "ui" ? "界面" : "小工具") + "，下次退出 App 时自动换上，不用专门重启", "App" + vv(appUpd.ver) + " is downloaded. It only changes bundled " + (appUpd.kind === "ui" ? "interface files" : "helpers") + ", so it’s applied the next time you quit — no restart needed"), btn: "现在重启", act: "appUpdate" };
    if (appUpd) return { text: L2("App 新版本" + vv(appUpd.ver) + " 已下载好，重启后换上（标签页、会话都会接回去）", "App" + vv(appUpd.ver) + " is downloaded; restart to update (tabs and sessions come back)"), btn: "重启以更新", act: "appUpdate" };
    if (remoteDl) return { text: L2("正在下载 App" + vv(remoteDl) + "…", "Downloading App" + vv(remoteDl) + "…"), btn: "检查更新", act: "check" };
    if (updateReady) return { text: L2("界面有新版本" + vv(uiVer.next), "A new interface version is available:" + vv(uiVer.next)), btn: "重新载入", act: "reload" };
    if (siteNewer()) return { text: L2("网站上有更新的界面" + vv(uiVer.site) + "；这台 Mac 用的是本机文件夹里的" + vv(uiVer.cur), "The website has a newer interface:" + vv(uiVer.site) + "; this Mac uses a local copy:" + vv(uiVer.cur)) + (canSource() ? "" : L2("。更新 App 后会自动改用网站上的界面", ". Updating the App switches to the website version automatically")), btn: canSource() ? "改用网站上的界面" : "检查更新", act: canSource() ? "useSite" : "check" };
    if (remoteLast && remoteLast.state === "error") return { text: L2("上次检查 App 更新没有成功：", "The last App update check failed: ") + remoteLast.error, btn: "重试", act: "check" };
    return { text: L2("已是最新版本", "Up to date") + (remoteAt ? L2(" · 上次检查 ", " · Last checked ") + when(remoteAt) : uiVer.siteAt ? L2(" · 上次检查 ", " · Last checked ") + when(uiVer.siteAt) : ""), btn: "检查更新", act: "check" };
  }
  // 芯片：macOS 上 arm64 = Apple 芯片、x86_64 = Intel；别的系统写架构（Linux 的 Node 报 x64）
  function chipOf(A, L2) {
    var mac = (A.platform || "") === "macos", a = String(A.arch || "");
    if (/^(x86_64|x64|amd64)$/.test(a)) return mac ? "Intel" : "x86-64";
    if (/^(arm64|aarch64)$/.test(a)) return mac ? L2("Apple 芯片", "Apple silicon") : "ARM64";
    return a;
  }
  function devRow(A, L2) {
    var SY = window.TSU_SYNC, L0 = LOC() && LOC().info ? LOC().info() : null;
    var model = SY && SY.model ? SY.model() : "", osName = SY && SY.os ? SY.os() : "", name = SY && SY.name ? SY.name() : "";
    if (!osName || /^(macOS|Linux)$/.test(osName)) osName = (L0 && L0.os) || (A && (A.platform || "") === "macos" && A.os ? "macOS " + String(A.os).replace(/\.0$/, "") : osName);
    if (!model && !osName) return null;
    return { key: "abDev", label: "当前设备", must: true, kind: "info", value: model || name || (L0 && L0.host) || "—", valueDetail: [model && name ? name : "", osName].filter(Boolean).join(" · ") };
  }
  addSettings("about", {
    title: "关于", icon: "i", desc: "版本与更新",
    fields: function () {
      aboutLoad();
      var en0 = !!(window.TSU_I18N && TSU_I18N.lang() === "en"), L2 = function (zh, e) { return en0 ? e : zh; }, A = appInfo, LU = window.TSU_UI_LOCAL, N = window.nadosNative, st = updState(L2);
      var day = function (s) { var d = new Date(s); return isNaN(d.getTime()) ? "" : d.toLocaleString(L2("zh-CN", "en-US"), { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); };
      return [
        { key: "abVer", label: "版本", must: true, kind: "info", value: uiVer.cur || "—", valueDetail: uiVer.built ? L2("发布于 ", "Released ") + day(uiVer.built) : "" },
        A && A.version ? { key: "abApp", label: "App", must: true, kind: "info", value: versionLabel(A) + (A.build ? L2("（构建 " + A.build + "）", " (build " + A.build + ")") : ""), valueDetail: chipOf(A, L2) } : null,
        // 这台设备：同「设备」页的那一张卡片（型号、系统都是它认出来的那一份，Linux 是发行版的名字，不是内核版本）
        devRow(A, L2),
        { key: "abSrc", label: "界面来源", must: true, kind: "info", value: LU ? L2("本机文件夹", "Local folder") : N ? L2("网站", "Website") : L2("网页版", "Web"), valueDetail: LU ? tilde(LU.dir) : location.host },
        { key: "abUpd", label: "更新", must: true, kind: "button", text: st.btn, act: st.act, valueDetail: st.text },
        { key: "abLog", label: "更新内容", must: true, kind: "button", text: "查看", act: "changelog" },
        { key: "abStatus", label: "服务状态", must: true, kind: "button", text: "查看", act: "status" },
      ].filter(Boolean);
    },
    action: function (what, tw, pane) {
      if (what === "check") return checkNow();
      if (what === "reload") return reloadAllForUpdate();
      if (what === "appUpdate") return appUpdateNow();
      if (what === "useSite") return useSite();
      if (what === "changelog" && window.TSU_CHANGELOG) {
        var floating = pane?.el.closest('.st-float[data-page="settings"]');
        if (floating) closeFloat(floating);
        TSU_CHANGELOG.open(tw);
        if (!floating && pane?.program?.page === "settings" && tw.ws.groupOf(pane)) tw.ws.closePane(pane);
        return;
      }
      if (what === "status") return openPage(tw, "status", "");
    },
  });
  if (window.nadosNative && nadosNative.on) nadosNative.on("app.about", function () { var tw = allWins()[0]; if (tw) settings(tw, "about"); }); // App 菜单「关于 Vibing Studio」
  // 显示语言（同 VS Code 的「配置显示语言」）
  function LANG_AUTO() { return window.TSU_I18N && TSU_I18N.lang && TSU_I18N.lang() === "en" ? "Follow System (跟随系统)" : "跟随系统 (Follow System)"; }
  function pickLang(tw) {
    var cur = getv("lang");
    // 「跟随系统」两种语言都写（认错了语言、界面变成看不懂的那种时，也找得到这一项）；语言的名字本来就是它自己的写法
    quickPick(tw, { placeholder: "选择显示语言", items: [{ id: "auto", title: LANG_AUTO(), on: cur !== "en" && cur !== "zh" }, { id: "en", title: "English", on: cur === "en" }, { id: "zh", title: "简体中文", on: cur === "zh" }],
      pick: function (it) { setv("lang", it.id); if (window.TSU_I18N) TSU_I18N.set(it.id); } });
  }
  function oldLayoutItems(tw, mi) {
    return [mi("布局", "", null, { items: [
        mi("主侧栏", "⌘B", function () { if (tw.side) tw.side.toggle(); }, { checked: !!(tw.side && tw.side.shown()) }),
        mi("辅助侧栏", "⌥⌘I", function () { toggleSide(tw); }, { checked: !!L.side }),
        noPanel() ? mi("状态栏", "⌘J", function () { toggleStatus(); }, { checked: !!getv("statusBar") }) : mi("面板", "⌘J", function () { togglePanel(tw); }, { checked: !!L.panel }),
        { sep: true },
        mi("活动栏", "", function () { setv("activityBar", !getv("activityBar")); }, { checked: !!getv("activityBar") }),
        mi("路径导航", "", function () { setv("breadcrumbs", !getv("breadcrumbs")); }, { checked: !!getv("breadcrumbs") }),
        mi("缩略图", "", null, { value: (MINI_MODES.filter(function (x) { return x[0] === getv("minimap", true); })[0] || ["", ""])[1], items: function () { return MINI_MODES.map(function (x) { return mi(x[1], "", function () { setv("minimap", x[0]); }, { radio: true, checked: getv("minimap", true) === x[0], preview: function (p) { previewSet("minimap", p ? x[0] : null); } }); }); } }),
        noPanel() ? null : mi("状态栏", "", function () { setv("statusBar", !getv("statusBar")); }, { checked: !!getv("statusBar") }), // 没有面板的风格：⌘J 那一项已经是「状态栏」，不再列一遍
      ].filter(Boolean) })];
  }
  // ======== 自定义布局（同 VS Code 的 Customize Layout）：一块浮在上面的选择框——每行一个图标；可见性、界面、缩略图、模式分组，组名在这组第一行右边；
  // 快捷键是一个键一格；勾着的打 ✓；点了（回车、空格）马上换、框不关；右上角 ↺ 恢复默认、× 关 ========
  // 禅模式：收起主侧栏、面板、活动栏、状态栏——都是「暂时收起」（开关画成虚线，点一下就在禅模式里拿回来，不会出不来）；
  //   辅助侧栏（Agent 的目标、在跑的、任务）反而默认打开：和 VS Code 不同，专心看 Agent 干活时它最要紧。退出时全部回到进来前的样子
  var zen = null; // 进来前的样子 + hid：禅模式替你收起的
  function toggleZen(tw) {
    if (zen) {
      var z = zen; zen = null; root.classList.remove("st-zen", "st-zshow-act", "st-zshow-status");
      if (z.side !== !!(tw.side && tw.side.shown()) && tw.side) tw.side.toggle(z.side);
      if (z.aside !== !!L.side) toggleSide(tw, z.aside);
      if (z.panel !== !!L.panel) togglePanel(tw, z.panel);
      layBar(tw); return;
    }
    zen = { side: !!(tw.side && tw.side.shown()), aside: !!L.side, panel: !!L.panel, hid: { act: true, status: true } };
    root.classList.add("st-zen");
    if (tw.side && tw.side.shown()) { tw.side.toggle(false); zen.hid.side = true; }
    if (L.panel) { togglePanel(tw, false); zen.hid.panel = true; }
    if (!L.side) toggleSide(tw, true);
    layBar(tw);
  }
  // 禅模式里把活动栏 / 状态栏拿回来（只在这次禅模式里，不改设置）
  function zenShow(what, on) { root.classList.toggle(what === "act" ? "st-zshow-act" : "st-zshow-status", on); if (zen) zen.hid[what] = !on; }
  function layoutPick(tw) {
    tw = tw || (T() && T().front());
    if (!tw) return;
    var box = document.createElement("div"), sel = 0;
    box.className = "st-palette st-lpick";
    box.tabIndex = -1;
    var N0 = window.nadosNative;
    var items = function () {
      var vis = function (label, icon, on, keys, run) { return { g: "可见性", label: label, icon: icon, on: on, keys: keys, run: run }; };
      var one = function (g, key, opts) { var cur = getv(key, true); return opts.map(function (x) { return { g: g, label: x[1], icon: x[2], on: cur === x[0], radio: true, run: function () { setv(key, x[0]); } }; }); };
      var ap = actPos();
      return [
        zen && ap !== "hidden" ? vis("活动栏", MI.act, !zen.hid.act, "", function () { zenShow("act", !!zen.hid.act); }) : vis("活动栏", MI.act, ap !== "hidden", "", function () { setv("activityBar", ap === "hidden"); }),
        vis("主侧栏", MI.sideL, !!(tw.side && tw.side.shown()), "⌘B", function () { if (tw.side) tw.side.toggle(); }),
        vis("辅助侧栏", MI.sideR, !!L.side, "⌥⌘I", function () { toggleSide(tw); }),
        noPanel() ? vis("状态栏", MI.status, !!getv("statusBar"), "⌘J", function () { toggleStatus(); }) : vis("面板", MI.panel, !!L.panel, "⌘J", function () { togglePanel(tw); }),
        zen && getv("statusBar") ? vis("状态栏", MI.status, !zen.hid.status, "", function () { zenShow("status", !!zen.hid.status); }) : noPanel() ? null : vis("状态栏", MI.status, !!getv("statusBar"), "", function () { setv("statusBar", !getv("statusBar")); }), // 没有面板的风格：上面 ⌘J 那一项就是状态栏
        vis("路径导航", MI.crumbs, !!getv("breadcrumbs"), "", function () { setv("breadcrumbs", !getv("breadcrumbs")); }),
      ].filter(Boolean).concat(one("主侧栏位置", "sideBarPos", [["left", "左侧", MI.sideL], ["right", "右侧", MI.sideR]]))
        .concat([["side", "默认", LI.actSide], ["top", "顶部", LI.actTop], ["bottom", "底部", LI.actBottom]].map(function (x) { return { g: "活动栏位置", label: x[1], icon: x[2], on: ap === x[0], radio: true, run: function () { setActPos(x[0]); } }; }))
        .concat(one("面板对齐", "panelAlign", [["left", "左对齐", LI.paLeft], ["right", "右对齐", LI.paRight], ["center", "居中", LI.paCenter], ["justify", "两端对齐", LI.paJustify]]))
        .concat(one("快速输入位置", "quickInput", [["top", "顶部", LI.qiTop], ["center", "居中", LI.qiCenter]]))
        .concat(one("布局密度", "density", [["default", "默认", LI.dnDefault], ["compact", "紧凑", LI.dnCompact]]))
        .concat(osModesNow().map(function (x) { return { g: "应用风格", label: x[1], icon: MI["os_" + x[0]], on: (getv("os", true) || "vscode") === x[0], radio: true, run: function () { setv("os", x[0]); } }; }))
        .concat(UI_MODES.map(function (x) { var forced = OS_UI[getv("os", true)], off = !!forced && forced !== x[0]; return { g: "Agent 显示风格", label: x[1] + (off ? "（" + NA + "）" : ""), icon: MI[x[0]], on: getv("ui", true) === x[0], radio: true, disabled: off, run: function () { if (!off) setv("ui", x[0]); } }; }))
        .concat(MINI_MODES.map(function (x) { return { g: "缩略图", label: x[1], icon: LI["mm_" + x[0]], on: getv("minimap", true) === x[0], radio: true, run: function () { setv("minimap", x[0]); } }; }))
        .concat([
          { g: "模式", label: "全屏", icon: MI.full, on: !!document.fullscreenElement || root.classList.contains("st-fs"), keys: "⌃⌘F", run: function () { if (N0) N0.call("window.fullscreen", {}).catch(function () {}); } },
          { g: "模式", label: "禅模式", icon: MI.zen, on: !!zen, keys: "⌘K Z", run: function () { toggleZen(tw); } },
        ]);
    };
    var paint = function () {
      var L0 = items(), last = null;
      box.innerHTML = '<div class="st-lph"><span class="st-fill"></span><b>自定义布局</b><span class="st-fill"></span><button class="st-hbtn" data-act="reset" title="恢复默认">' + MI.discard + '</button><button class="st-hbtn" data-act="close" title="关闭 (Esc)">' + ICO.close + "</button></div><div class=\"st-plist\">" +
        L0.map(function (it, i) {
          var first = it.g !== last; last = it.g;
          // 组名写在分隔线右端（不占这一组第一行的位置——以前挤在那一行，快捷键和下面几行对不齐）
          return (first ? '<div class="st-lgh' + (i ? "" : " st-lgh0") + '"><span>' + esc(it.g) + "</span></div>" : "") + '<div class="st-lrow' + (i === sel ? " on" : "") + '" data-i="' + i + '"><span class="st-lico">' + it.icon + '</span><span class="st-llab">' + esc(it.label) + (it.on ? '<span class="st-lchk">✓</span>' : "") + '</span><span class="st-fill"></span>' +
            (it.keys ? keycaps(it.keys) : "") + "</div>";
        }).join("") + "</div>";
      var on = box.querySelector(".st-lrow.on"); if (on) on.scrollIntoView({ block: "nearest" });
    };
    // 改了以后马上按新的设置重画、重新摆位置（比如「快速输入位置」换成顶部 / 居中，这个框自己就挪过去——不用关了再开才看到效果）
    var repaint = function () { paint(); palPlace(box); };
    var run = function (i) { var it = items()[i]; if (!it) return; it.run(); setTimeout(repaint, 30); };
    palHost(tw, box, function () { close(); });
    paint();
    box.addEventListener("mousedown", function (e) {
      var b = e.target.closest("[data-act]"), r = e.target.closest(".st-lrow");
      e.preventDefault();
      if (b && b.dataset.act === "close") return close();
      if (b && b.dataset.act === "reset") {
        ["activityBar", "activityPos", "activitySize", "sideBarPos", "panelAlign", "quickInput", "density", "statusBar", "breadcrumbs", "minimap"].forEach(function (k) { if (getv(k, true) !== SET_DEF[k]) setv(k, SET_DEF[k]); });
        if (tw.side && !tw.side.shown()) tw.side.toggle(true); if (L.side) toggleSide(tw, false); if (L.panel) togglePanel(tw, false); if (zen) toggleZen(tw);
        return setTimeout(repaint, 30);
      }
      if (r) { sel = +r.dataset.i; run(sel); }
    });
    var close = function () { palDone(box); box.remove(); document.removeEventListener("pointerdown", out, true); var P = tw.ws.active; if (P) P.focus(); };
    var out = function (e) { if (!box.contains(e.target) && !(e.target.closest && e.target.closest(".st-menu"))) close(); };
    setTimeout(function () { if (box.isConnected) document.addEventListener("pointerdown", out, true); }, 0);
    box.addEventListener("keydown", function (e) {
      var n = items().length;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + n) % n; paint(); }
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); run(sel); }
      else if (e.key === "Escape") { e.preventDefault(); close(); }
      e.stopPropagation();
    });
    box.focus();
  }

  // ======== 菜单（TUI 画的：等宽字、一圈细线，同命令面板一个样子）：⚙ 管理菜单、右键菜单、标签条的 ··· 都用它 ========
  //   items：[{ label, keys, run, disabled, checked, radio, close, info（只显示）, items（子菜单：数组或返回数组的函数）} | { sep: true }]，也可以是返回这个数组的函数
  //   有 checked 的是勾选（显示哪些、选哪一种）：点了不关菜单，勾换过来，接着能点别的（close: true 的照常关）；radio：同一层里只勾一个
  //   at：{ x, y }（左上角）或 { el: 元素, side: "right-up"（右边、底对齐，⚙ 用）| "right"（子菜单）| "below"（下面左对齐）| "below-end"（下面右对齐）}
  //   键盘 ↑↓ 移、→ 开子菜单、← 回上一层、回车选、Esc 关；鼠标悬停高亮（有子菜单就打开），点了才选
  var menus = [];
  function closeMenus(from) {
    while (menus.length > from) { var m0 = menus.pop(); if (m0.unprev) m0.unprev(); m0.el.remove(); m0.onClose?.(); }
    if (!menus.length) document.removeEventListener("pointerdown", outsideMenu, true);
  }
  // 点菜单外面：只是关菜单——这一下不落到下面的东西上（不然关菜单的同时点中了下面的按钮）；右键例外：在那儿接着开它的菜单
  function outsideMenu(e) {
    if (menus.some(function (m) { return m.el.contains(e.target); })) return;
    closeMenus(0);
    if (e.button === 2) return;
    e.preventDefault(); e.stopPropagation();
    var types = ["mousedown", "pointerup", "mouseup", "click"], tm = 0;
    var done = function () { clearTimeout(tm); types.forEach(function (t) { document.removeEventListener(t, eat, true); }); };
    var eat = function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      if (ev.type === "click") done();
      else if (ev.type === "pointerup") { clearTimeout(tm); tm = setTimeout(done, 80); } // 松开了还没有 click（拖走了）：不再拦
    };
    types.forEach(function (t) { document.addEventListener(t, eat, true); });
    tm = setTimeout(done, 1500);
  }
  // ---- App 里：菜单交给系统的菜单画（menu.popup，同 VS Code 在 macOS 上的右键菜单）；指着哪一项原生告诉这边（menu.highlight）→ 照样预览 ----
  var NM = { ok: false, hl: null, cmds: [] };
  if (window.nadosNative) {
    nadosNative.call("info").then(function (i) { NM.cmds = (i && i.commands) || []; NM.ok = NM.cmds.indexOf("menu.popup") >= 0; }).catch(function () {});
    if (nadosNative.on) nadosNative.on("menu.check", d => {
      const menu = NM.hl;
      if (!menu?.checklist) return;
      menu.byId[d?.id]?.run?.();
      menu.refresh?.();
    });
    if (nadosNative.on) nadosNative.on("menu.highlight", function (d) {
      var st = NM.hl, it = st && d && d.id ? st.byId[d.id] : null;
      if (!st) return;
      clearTimeout(st.t);
      st.t = setTimeout(function () { if (st.pv === it) return; if (st.pv) { var p0 = st.pv; st.pv = null; p0.preview(false); } if (it && it.preview) { st.pv = it; it.preview(true); } }, 300); // 停稳了才预览（划过去的不算）
    });
  }
  // 快捷键写法 → 系统菜单的按键（只显示；和弦 ⌘K ⌘S、方向键这种不给）
  function keyOf(k) {
    k = String(k || "").trim();
    if (!k || /\s|…|↑|↓|←|→|空格/.test(k)) return null;
    var mods = [], i = 0, M0 = { "⌘": "cmd", "⇧": "shift", "⌥": "alt", "⌃": "ctrl" };
    while (i < k.length && M0[k[i]]) { mods.push(M0[k[i]]); i++; }
    var key = k.slice(i);
    if (key.length !== 1) return null;
    return { key: key.toLowerCase(), mods: mods.join(",") || "cmd" };
  }
  // 菜单图标 → SF Symbols 的名字（系统的菜单用系统的图标）
  var MI_SYM = { bookmark: "bookmark", flag: "flag", pin: "pin", unpin: "pin.slash", eye: "info.circle", palette: "command", gear: "gearshape", json: "curlybraces", keys: "keyboard", ui: "macwindow", tui: "terminal", gui: "desktopcomputer", macos: "menubar.dock.rectangle", os_vscode: "sidebar.left", os_claude: "asterisk", os_macos: "menubar.dock.rectangle", os_terminal: "terminal", scheme: "paintpalette", highlight: "chevron.left.forwardslash.chevron.right",
    layout: "rectangle.split.3x1", act: "sidebar.left", sideL: "sidebar.left", sideR: "sidebar.right", panel: "rectangle.bottomthird.inset.filled", status: "rectangle.split.1x2", crumbs: "chevron.right.2",
    minimap: "sidebar.squares.right", lineNo: "list.number", wrap: "arrow.turn.down.left", full: "arrow.up.left.and.arrow.down.right", zen: "scope", title: "menubar.rectangle", splitR: "rectangle.split.2x1", splitD: "rectangle.split.1x2", close: "xmark",
    closeOthers: "xmark.square", msg: "bubble.left", question: "questionmark.circle", answer: "sparkles", think: "brain.head.profile", tool: "wrench.and.screwdriver", diff: "plusminus", web: "globe", term: "terminal", recap: "clock.arrow.circlepath",
    done: "checkmark.circle", bell: "bell", tray: "tray", note: "ellipsis.bubble", image: "photo", composer: "character.cursor.ibeam", hide: "minus.circle", open: "arrow.up.forward.square", tab: "plus.square.on.square", window: "macwindow",
    rename: "pencil", archive: "archivebox", history: "clock.arrow.circlepath", collapse: "minus.square", agent: "sparkles",
    contextWindow: "rectangle.split.3x1", quotaGauge: "gauge", wallet: "creditcard", info: "info.circle", sliders: "slider.horizontal.3", filter: "line.3.horizontal.decrease.circle", hidden: "square.dashed", invert: "arrow.left.arrow.right", clock: "clock", stop: "stop.circle", checklist: "checklist", fork: "arrow.triangle.branch", workline: "hourglass" };
  // 系统图标里没有的：直接把页面画的 SVG 给系统菜单（Claude 自己的标志、经典 Macintosh）；旧版 App 不认 svg，用上面的 SF Symbols 顶着
  var MI_SVG = { os_claude: 1, gui: 1, wrap: 1 }, MI_SVGCOLOR = {}; // Claude Desktop 的标志同别的图标当模板图（浅色菜单里黑、深色里白），以前保留了灰色，看着和别的不一样
  var nsvg = function (s) { return String(s).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" ').replace(/currentColor/g, "#000"); };
  function nativeMenu(items, at) {
    // 上一个系统菜单还没关（连着点了几下 ···，第二下在菜单弹出来之前就到了）：不再叠一个——叠起来的系统菜单会把整个 App 卡住
    if (NM.hl && (NM.hl.checklist || Date.now() - (NM.hl.at || 0) < 30000)) { at.onClose?.(); return { el: null, first: function () {}, unprev: function () {} }; }
    var byId = {}, rev = null;
    var symOf = function (it) {
      if (it.sym) return it.sym;
      if (!it.icon || !window.STUDIO || !STUDIO.menuIcons) return "";
      if (!rev) { rev = {}; var mi0 = STUDIO.menuIcons(); Object.keys(mi0).forEach(function (k) { rev[mi0[k]] = k; }); }
      return MI_SYM[rev[it.icon]] || "";
    };
    var conv = function (list, pre) {
      if (typeof list === "function") list = list();
      return (list || []).filter(Boolean).map(function (it, i) {
        if (it.sep) return { sep: true };
        if (it.header) return { id: pre + i, title: it.label || "", enabled: false }; // 一段的小标题：系统菜单里是一行灰字
        // 一排颜色圆点（访达右键的标签）：每个点自己一个 id，选了哪个就跑它的 run
        if (it.dots) return { dots: it.dots.map(function (d, j) { var did = pre + i + "." + j; byId[did] = d; return { id: did, color: d.color, on: !!d.on, title: d.title || "" }; }) };
        var id = pre + i, o = { id: id, title: it.label || "", enabled: !(it.disabled || it.info), checked: !!it.checked }, k = keyOf(it.keys), sy = symOf(it);
        if (it.dim) o.dim = true;
        if (it.nested) o.nested = true;
        if (it.mixed) o.mixed = true;
        if (it.selectAll) o.all = true;
        if (it.subset) o.subset = true;
        byId[id] = it;
        if (k) { o.key = k.key; o.mods = k.mods; }
        else if (it.acc && /^[a-z0-9]$/i.test(String(it.acc))) { o.key = String(it.acc).toLowerCase(); o.mods = "none"; } // 菜单开着时按这个字母（不带 ⌘），同 Claude App 会话菜单
        if (sy) o.symbol = sy;
        var sk = it.icon && rev ? rev[it.icon] : null;
        if (it.svg) o.svg = nsvg(it.svg); else if (sk && MI_SVG[sk]) { o.svg = nsvg(it.icon); if (MI_SVGCOLOR[sk]) o.svgColor = true; }
        if (it.file) o.file = String(it.file); // 用这个文件 / App 的图标（「打开方式」）
        if (it.dot) o.dot = String(it.dot); // 前面一个颜色圆点
        if (it.value != null && it.value !== "") o.value = String(it.value); // 右边一段灰字（现在选的是什么）
        if (it.items) o.items = conv(it.items, id + ".");
        return o;
      });
    };
    var spec = conv(items, ""), x = at.x || 0, y = at.y || 0, up = false, end = false, x2 = null;
    if (at.el) {
      var r = at.el.getBoundingClientRect();
      if (at.side === "right-up") { x = r.right + 4; y = r.bottom; up = true; } // 左下角的 ⚙：往上开
      else if (at.side === "above-right") { x = r.right; y = r.top - 4; up = end = true; }
      else if (at.side === "above") { x = r.left; y = r.top - 4; up = true; }
      else if (at.side === "below-end") { x = r.left; y = r.bottom + 4; x2 = r.right; } // 优先往右展开；窗口右边放不下时原生那边改成靠右对齐
      else if (at.side === "below-right") { x = r.right; y = r.bottom + 4; end = true; } // 右边和按钮对齐、往左展开（边栏上那种按钮）
      else { x = r.left; y = r.bottom + 4; }
    }
    // 往上开的（左下角 ⚙）：系统菜单实际比原生那边先算的高度高（macOS 27 的菜单行更高，每项约多 4px），底边会压到屏幕下沿，被折成要滚的菜单（最下面一个 ⌄）——先往上多挪这么多，整个菜单都放得下
    //   以前按每项多 4px 往上挪（4 × 项数 + 8）挪过头了：12 项的 ⚙ 菜单底边比按钮高出四十多像素（用户：「每次点开都特别偏上」）。
    //   量下来原生那边算的高度只比实际少十来像素：固定补 12px，菜单底边和按钮的底边对齐
    if (up && at.side !== "above-right") y -= 12;
    var back = document.activeElement;
    NM.hl = { byId: byId, checklist: !!at.stayOpen, pv: null, t: 0, at: Date.now() };
    if (at.stayOpen && typeof items === "function" && NM.cmds.includes("menu.checklist.state")) {
      NM.hl.refresh = (labels = false) => {
        const rows = conv(items, "").filter(row => row.id != null);
        if (labels) nadosNative.call("menu.checklist.content", {rows}).catch(() => {});
        else {
          const states = Object.fromEntries(rows.map(row => [row.id, row.mixed ? -1 : Number(row.checked)]));
          nadosNative.call("menu.checklist.state", {states}).catch(() => {});
        }
      };
    }
    const handle = NM.hl;
    nadosNative.call(at.stayOpen ? "menu.checklist" : "menu.popup", { items: spec, managed: !!NM.hl.refresh, x: x, y: y, up: up, end: end, x2: x2, centerRight: at.side === "right-center", button: at.stayOpen && r ? [r.left, r.top, r.width, r.height] : undefined }).then(function (id) {
      at.onClose?.();
      var st = NM.hl; NM.hl = null;
      if (st) { clearTimeout(st.t); if (st.pv) { var p0 = st.pv; st.pv = null; p0.preview(false); } }
      if (!at.stayOpen && back && back.focus && document.contains(back)) back.focus();
      var it = id && byId[id];
      if (!it || !it.run) return;
      it.run();
      if (it.preview) it.preview(false);
      // 系统的菜单选完就关（同 macOS），不再原地弹出来——关了又开会闪
    }, function () { NM.hl = null; at.onClose?.(); });
    return { el: null, refresh: () => { if (NM.hl === handle) handle.refresh?.(true); }, first: function () {}, unprev: function () {} };
  }
  // 选文件（图片……）→ Promise<File[]>（取消了是空的）。App 里用系统的「打开」面板（fs.chooseFiles）：
  //   页面的 <input type=file> 只在点按的那一下里开得出来，系统菜单选完再开已经不算（用户 2026-10-30：「添加图片…」点了没反应）。
  //   o = { types: ["public.image"]（UTType）, accept: "image/*"（网页里）, multiple }
  var MIME_EXT = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", heic: "image/heic", heif: "image/heif", tif: "image/tiff", tiff: "image/tiff", bmp: "image/bmp", svg: "image/svg+xml", pdf: "application/pdf" };
  var nativePick = function () { var N = window.nadosNative; return !!(N && N.call && !N.remote && NM.cmds.indexOf("fs.chooseFiles") >= 0 && window.TSU_LOCAL && TSU_LOCAL.read); };
  async function saveMarkdown(name, text) {
    if (NM.cmds.includes("fs.saveMarkdown") && !window.nadosNative?.remote) {
      return nadosNative.call("fs.saveMarkdown", {name, text});
    }
    const blob = new Blob([text], {type:"text/markdown;charset=utf-8"});
    if (window.showSaveFilePicker) {
      const handle = await window.showSaveFilePicker({
        suggestedName:name, types:[{description:"Markdown", accept:{"text/markdown":[".md"]}}]
      });
      const file = await handle.createWritable();
      await file.write(blob);
      return file.close();
    }
    const link = document.createElement("a");
    link.download = name;
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  function pickFiles(o) {
    o = o || {};
    if (nativePick()) return nadosNative.call("fs.chooseFiles", { types: o.types || [], multiple: o.multiple !== false, prompt: enUI() ? "Open" : "打开" }).then(function (ps) {
      return Promise.all((ps || []).map(function (p) {
        var name = String(p).split("/").pop(), ext = (name.split(".").pop() || "").toLowerCase();
        return TSU_LOCAL.read(p).then(function (b) { return new File([b], name, { type: MIME_EXT[ext] || "" }); }, function () { return null; });
      }));
    }).then(function (fs) { return (fs || []).filter(Boolean); }, function () { return []; });
    return new Promise(function (res) {
      var inp = document.createElement("input");
      inp.type = "file"; if (o.accept) inp.accept = o.accept; inp.multiple = o.multiple !== false;
      inp.style.cssText = "position:fixed;left:-1000px;top:0;opacity:0";
      var done = function () { res(Array.prototype.slice.call(inp.files || [])); inp.remove(); };
      inp.addEventListener("change", done); inp.addEventListener("cancel", done);
      document.body.appendChild(inp);
      inp.click();
    });
  }
  function menu(items, at, level) {
    level = level || 0;
    // App 里：系统的菜单——Claude App 风格除外（沉浸式的图形界面：菜单都是自己画的 Claude 的样子，见 claudeapp.css）；
    //   有要在点按那一下里开的项（gesture：选文件……）而 App 还不会自己开「打开」面板（旧版）：这一回用页面自己的菜单
    var needG = !level && !nativePick() && (typeof items === "function" ? items() || [] : items || []).some(function (x) { return x && x.gesture; });
    if (!level && (!at?.dynamicLabels || NM.cmds.includes("menu.checklist.content")) && (!at?.stayOpen || NM.cmds.includes("menu.checklist.state")) && !needG && NM.ok && window.nadosNative && getv("nativeMenus") !== false && !root.classList.contains("st-os-claude")) return nativeMenu(items, at);
    closeMenus(level);
    var src0 = typeof items === "function" ? items : null, src = src0 ? function () { return (src0() || []).filter(Boolean); } : null; // 空的项（null）不画
    items = src ? src() : (items || []).filter(Boolean);
    var el = document.createElement("div"), sel = -1, back = level ? null : document.activeElement;
    el.className = at?.stayOpen ? "st-menu st-menu-compact" : "st-menu";
    el.tabIndex = -1;
    var rows = function () {
      var icons = items.some(function (it) { return it && (it.icon || it.dot); });
      return items.map(function (it, i) {
        if (it.sep) return '<div class="st-msep"></div>';
        if (it.header) return '<div class="st-mhead">' + esc(it.label || "") + "</div>"; // 一段的小标题（灰、不能选）
        // 一排颜色圆点（访达右键的标签）：点一个就是选了它
        if (it.dots) return '<div class="st-mdots" data-i="' + i + '">' + it.dots.map(function (d, j) { return '<span class="st-mdot' + (d.on ? " on" : "") + '" data-j="' + j + '" title="' + esc(d.title || "") + '" style="--c:' + esc(d.color || "#8e8e93") + '"></span>'; }).join("") + "</div>";
        var off = it.disabled || it.info, val = it.value != null && it.value !== "" ? '<span class="st-mval">' + esc(it.value) + "</span>" : ""; // value：右边一段灰字（现在选的是什么）；box：画成复选框
        const check = it.mixed ? "−" : it.checked ? "✓" : "";
        var ico = it.dot ? '<i class="st-mdoti" style="--c:' + esc(it.dot) + '"></i>' : it.icon || "";
        // sub：名字下面一行灰字（说明）；acc：菜单开着时按这个键就是选它（右边一列显示，同 Claude App 会话菜单里的 1 2 P R……）；danger：红字（删除）
        var lab = it.sub ? '<span class="st-mlab st-mlab2"><span>' + esc(it.label || "") + '</span><span class="st-msub">' + esc(it.sub) + "</span></span>" : '<span class="st-mlab">' + esc(it.label || "") + "</span>";
        // dim：灰字（账户菜单最上面那一行：账号）；flush：不留图标那一格（字从最左边开始，同 Claude 的账户菜单）
        return '<div class="st-mrow' + (off ? " off" : "") + (it.nested ? " nested" : "") + (it.box ? " box" : "") + (it.checked ? " chk" : "") + (it.sub ? " two" : "") + (it.danger ? " dan" : "") + (it.dim ? " dim" : "") + '" data-i="' + i + '"><span class="st-mchk">' + (it.nested ? "" : check) + "</span>" + (icons && !it.flush ? '<span class="st-mico">' + (it.nested ? check : ico) + "</span>" : "") + lab + val + '<span class="st-mkey">' + esc(it.keys || "") + "</span>" + (it.acc ? '<span class="st-macc">' + esc(it.acc) + "</span>" : "") + (it.items ? '<span class="st-marr">›</span>' : "") + "</div>";
      }).join("");
    };
    el.innerHTML = rows();
    document.body.appendChild(el);
    var w = el.offsetWidth, h = el.offsetHeight, x = at.x || 0, y = at.y || 0;
    if (at.el) {
      var r = at.el.getBoundingClientRect();
      if (at.side === "right-up") { x = r.right + 4; y = r.bottom - h; }
      else if (at.side === "right") { var pr = (at.el.closest(".st-menu") || at.el).getBoundingClientRect(); x = pr.right + 2; y = r.top - 5; if (x + w > innerWidth - 4) x = pr.left - w - 2; } // 子菜单：右边放不下就放左边，不叠在上一层上面
      else if (at.side === "below-end") { x = r.left; y = r.bottom + 4; if (x + w > innerWidth - 4) x = r.right - w; } // 优先往右展开，放不下才靠右对齐
      else if (at.side === "below-right") { x = r.right - w; y = r.bottom + 4; } // 右边和按钮对齐
      else if (at.side === "above-right") { x = r.right - w; y = r.top - h - 4; }
      else if (at.side === "above") { x = r.left; y = r.top - h - 6; } // 输入框下面那排按钮（图形界面）：往上开
      else { x = r.left; y = r.bottom + 4; }
    }
    if (at.side === "right-center") {
      x += x + 6 + w <= innerWidth - 4 ? 6 : -w - 6;
      y -= h / 2;
    }
    el.style.left = Math.max(4, Math.min(x, innerWidth - w - 4)) + "px";
    el.style.top = Math.max(4, Math.min(y, innerHeight - h - 4)) + "px";
    var M = { el: el, t0: Date.now(), onClose: at.onClose };
    menus.push(M);
    if (menus.length === 1) document.addEventListener("pointerdown", outsideMenu, true);
    // 防误触：按下（右键）就弹出来的菜单，松开的那一下不算选中——刚弹出来 250ms 内的点选只有指针动过（≥4px）或是在菜单里按下的才算
    var p0x = null, p0y = null, moved = false, pressIn = false;
    el.addEventListener("mousemove", function (e) { if (p0x === null) { p0x = e.clientX; p0y = e.clientY; } else if (!moved && Math.abs(e.clientX - p0x) + Math.abs(e.clientY - p0y) >= 4) moved = true; });
    el.addEventListener("pointerdown", function () { pressIn = true; });
    var early = function () { return Date.now() - M.t0 < 250 && !moved && !pressIn; };
    var ok = function (i) { var it = items[i]; return it && !it.sep && !it.header && !it.dots && !it.disabled && !it.info; };
    var pv = null, pvT = 0;
    var unprev = M.unprev = function () { clearTimeout(pvT); if (pv) { var p0 = pv; pv = null; p0.preview(false); } };
    var prev = function (i) { // 停稳了（300ms）才预览：划过去的不算，换到别的行重新计时
      clearTimeout(pvT);
      var it = ok(i) ? items[i] : null;
      if (pv === it) return;
      pvT = setTimeout(function () { if (pv) { var p0 = pv; pv = null; p0.preview(false); } if (it && it.preview && el.isConnected) { pv = it; it.preview(true); } }, 300);
    };
    var hi = function (i, quiet) { sel = i; el.querySelectorAll(".st-mrow").forEach(function (rw) { rw.classList.toggle("on", +rw.dataset.i === i); }); if (!quiet) prev(i); };
    var sub = function (i, focus) { var it = items[i]; if (!ok(i) || !it.items) return false; var m2 = menu(it.items, { el: el.querySelector('[data-i="' + i + '"]'), side: "right" }, level + 1); if (focus) m2.first(); return true; };
    function redraw() {
      var tmp = document.createElement("div"), olds = el.children;
      tmp.innerHTML = rows();
      if (tmp.children.length !== olds.length) el.innerHTML = tmp.innerHTML;
      else for (var k = tmp.children.length - 1; k >= 0; k--) { var nw = tmp.children[k], od = olds[k]; od.classList.remove("on"); if (od.outerHTML !== nw.outerHTML) el.replaceChild(nw, od); }
    }
    if (at?.dynamicLabels) M.refresh = () => {
      if (!el.isConnected) return;
      items = src();
      redraw();
      hi(sel, true);
      el.style.left = Math.max(4, Math.min(x, innerWidth - el.offsetWidth - 4)) + "px";
    };
    var choose = function (i) {
      if (!ok(i)) return;
      var it = items[i];
      if (it.items) return sub(i, true);
      if (it.checked !== undefined && !it.close) { // 勾选的：定下来（预览的那个样子就是它），不关，接着能点别的
        clearTimeout(pvT); pv = null;
        if (it.run) it.run();
        if (it.preview) it.preview(false);
        if (src) items = src(); else if (it.radio) items.forEach(function (x) { if (x.radio) x.checked = x === it; }); else it.checked = !it.checked;
        closeMenus(level + 1);
        // 菜单不关、原地更新：只换变了的那几行（整个重画会闪一下）
        redraw();
        hi(i, true);
        return;
      }
      closeMenus(0); if (back && back.focus) back.focus(); if (it.run) it.run();
    };
    var step = function (d) { for (var k = 0, i = sel; k < items.length; k++) { i = (i + d + items.length) % items.length; if (ok(i)) return hi(i); } };
    // 悬停换行：子菜单开着时等一下再换（指针斜着划向子菜单、路过别的行不算；进了子菜单就不换了）
    el.addEventListener("mouseover", function (e) {
      var rw = e.target.closest(".st-mrow");
      clearTimeout(M.hovT); M.hovT = 0;
      if (!rw || +rw.dataset.i === sel) return;
      var i = +rw.dataset.i, go = function () { M.hovT = 0; hi(i); closeMenus(level + 1); sub(i, false); };
      if (menus[level + 1]) M.hovT = setTimeout(go, 220); else go();
    });
    if (level) el.addEventListener("mouseenter", function () { var par = menus[level - 1]; if (par && par.hovT) { clearTimeout(par.hovT); par.hovT = 0; } });
    el.addEventListener("click", function (e) {
      if (early()) return; // 弹出来的那一下的松开，不算
      var dt = e.target.closest(".st-mdot");
      if (dt) { var d = (items[+dt.parentNode.dataset.i].dots || [])[+dt.dataset.j]; closeMenus(0); if (back && back.focus) back.focus(); if (d && d.run) d.run(); return; }
      var rw = e.target.closest(".st-mrow"); if (rw) choose(+rw.dataset.i);
    });
    el.addEventListener("mouseleave", function () { unprev(); sel = -1; el.querySelectorAll(".st-mrow.on").forEach(function (rw) { if (!(rw.querySelector(".st-marr") && menus[level + 1])) rw.classList.remove("on"); }); });
    // 菜单里的快捷字母（acc）：这一层有就选它；没有就看子菜单里的（按 1 直接就是「打开方式 › 拆分视图」）
    var accHit = function (k) {
      k = String(k || "").toLowerCase();
      if (!k || k.length !== 1) return false;
      for (var i = 0; i < items.length; i++) if (ok(i) && items[i].acc && String(items[i].acc).toLowerCase() === k) { choose(i); return true; }
      for (var j = 0; j < items.length; j++) {
        if (!ok(j) || !items[j].items) continue;
        var kids = (typeof items[j].items === "function" ? items[j].items() : items[j].items) || [];
        for (var n = 0; n < kids.length; n++) { var c = kids[n]; if (c && c.acc && !c.disabled && !c.header && String(c.acc).toLowerCase() === k) { closeMenus(0); if (back && back.focus) back.focus(); if (c.run) c.run(); return true; } }
      }
      return false;
    };
    el.addEventListener("keydown", function (e) {
      e.preventDefault(); e.stopPropagation();
      if (!e.metaKey && !e.ctrlKey && !e.altKey && accHit(e.key)) return;
      if (e.key === "ArrowDown") step(1);
      else if (e.key === "ArrowUp") step(-1);
      else if (e.key === "ArrowRight") sub(sel, true);
      else if (e.key === "ArrowLeft" && level) { closeMenus(level); menus[level - 1].el.focus(); }
      else if (e.key === "Enter" || e.key === " ") choose(sel);
      else if (e.key === "Escape") { closeMenus(0); if (back && back.focus) back.focus(); }
    });
    el.focus();
    M.first = function () { step(1); };
    return M;
  }
  // ---- 问一句：{ title, text?, value?（有就带一个输入框）, ok?, danger? } → Promise：确定 → true（有输入框：输入的字）；取消 → null
  //      Claude App 风格里画成它的对话框（claudeapp.js，不用系统的）；别的风格用浏览器的（App 里是系统的对话框）
  function ask(o) {
    if (root.classList.contains("st-os-claude") && window.TSU_CLAUDEAPP && TSU_CLAUDEAPP.dialog) return TSU_CLAUDEAPP.dialog(o);
    var t = o.title + (o.text ? "\n" + o.text : "");
    return Promise.resolve(o.value !== undefined ? window.prompt(t, o.value) : window.confirm(t) ? true : null);
  }
  // Paimon Terminal 里别处的弹出菜单（右键菜单、··· 等，原来是网页桌面那种 macOS 菜单）也换成这个
  // （desk.js 在后面才载入：等页面的脚本都跑完再换）
  function hookPopup() {
    if (!termapp() || !window.TSU_DESK || !TSU_DESK.popup || TSU_DESK.popup.tui) return;
    TSU_DESK.popup = function (items, at) {
      if (at && at.above) return menu(items, { el: at.above, side: "below" });
      return menu(items, { x: (at && at.x || 0) + 1, y: (at && at.y || 0) + 1 });
    };
    TSU_DESK.popup.tui = true;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hookPopup); else setTimeout(hookPopup, 0);

  // ======== 标题栏右上：布局开关（同 VS Code：自定义布局 · 左边栏 · 面板 · 右侧栏）========
  var LAY_ICONS = {
    custom: '<svg viewBox="0 0 16 16"><rect x="2" y="2.5" width="5" height="11" rx="1" fill="none" stroke="currentColor"/><rect x="9" y="2.5" width="5" height="5" rx="1" fill="none" stroke="currentColor"/><rect x="9" y="9.5" width="5" height="4" rx="1" fill="none" stroke="currentColor"/></svg>',
    left: function (on) { return '<svg viewBox="0 0 16 16"><rect x="1.5" y="2.5" width="13" height="11" rx="1.5" fill="none" stroke="currentColor"/><rect x="2" y="3" width="4.5" height="10" fill="' + (on ? "currentColor" : "none") + '"/><path d="M6.5 3v10" stroke="currentColor"/></svg>'; },
    panel: function (on) { return '<svg viewBox="0 0 16 16"><rect x="1.5" y="2.5" width="13" height="11" rx="1.5" fill="none" stroke="currentColor"/><rect x="2" y="9.5" width="12" height="3.5" fill="' + (on ? "currentColor" : "none") + '"/><path d="M2 9.5h12" stroke="currentColor"/></svg>'; },
    // 状态栏：窗口最下面一条窄的（比面板那块薄得多）
    status: function (on) { return '<svg viewBox="0 0 16 16"><rect x="1.5" y="2.5" width="13" height="11" rx="1.5" fill="none" stroke="currentColor"/><path d="M2 11.6h12" stroke="currentColor"/>' + (on ? '<rect x="2" y="11.6" width="12" height="1.4" fill="currentColor"/>' : "") + "</svg>"; },
    right: function (on) { return '<svg viewBox="0 0 16 16"><rect x="1.5" y="2.5" width="13" height="11" rx="1.5" fill="none" stroke="currentColor"/><rect x="9.5" y="3" width="4.5" height="10" fill="' + (on ? "currentColor" : "none") + '"/><path d="M9.5 3v10" stroke="currentColor"/></svg>'; },
    // 暂时收起（系统替你收的，离开这一页自动回来）：侧栏那一块是虚线框、淡淡一层——介于开和关之间
    rightAuto: function () { return '<svg viewBox="0 0 16 16"><rect x="1.5" y="2.5" width="13" height="11" rx="1.5" fill="none" stroke="currentColor"/><rect x="9.9" y="3.9" width="3.3" height="8.2" rx=".6" fill="currentColor" fill-opacity=".28" stroke="currentColor" stroke-width=".9" stroke-dasharray="1.3 1.1"/></svg>'; },
    leftAuto: function () { return '<svg viewBox="0 0 16 16"><rect x="1.5" y="2.5" width="13" height="11" rx="1.5" fill="none" stroke="currentColor"/><rect x="2.8" y="3.9" width="3.3" height="8.2" rx=".6" fill="currentColor" fill-opacity=".28" stroke="currentColor" stroke-width=".9" stroke-dasharray="1.3 1.1"/></svg>'; },
    panelAuto: function () { return '<svg viewBox="0 0 16 16"><rect x="1.5" y="2.5" width="13" height="11" rx="1.5" fill="none" stroke="currentColor"/><rect x="2.9" y="9.6" width="10.2" height="2.6" rx=".6" fill="currentColor" fill-opacity=".28" stroke="currentColor" stroke-width=".9" stroke-dasharray="1.3 1.1"/></svg>'; },
  };
  LAY_ICONS.overview = '<svg viewBox="0 0 16 16"><rect x="2" y="2.5" width="5" height="5" rx="1" fill="none" stroke="currentColor"/><rect x="9" y="2.5" width="5" height="5" rx="1" fill="none" stroke="currentColor"/><rect x="2" y="9.5" width="5" height="4" rx="1" fill="none" stroke="currentColor"/><rect x="9" y="9.5" width="5" height="4" rx="1" fill="none" stroke="currentColor"/></svg>';
  LAY_ICONS.control = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="2" y="2.8" width="12" height="4.4" rx="2.2"/><circle cx="11.8" cy="5" r="1.45" fill="currentColor" stroke="none"/><rect x="2" y="8.8" width="12" height="4.4" rx="2.2"/><circle cx="4.2" cy="11" r="1.45" fill="currentColor" stroke="none"/></svg>';
  LAY_ICONS.notifications = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2.2a3.6 3.6 0 0 0-3.6 3.6v2.1c0 .7-.25 1.38-.7 1.92l-.55.66a.5.5 0 0 0 .38.82h8.94a.5.5 0 0 0 .38-.82l-.55-.66a3 3 0 0 1-.7-1.92V5.8A3.6 3.6 0 0 0 8 2.2Z"/><path d="M6.4 12.6a1.75 1.75 0 0 0 3.2 0"/></svg>';
  MI.groupSwitch = MIc('<path d="M5.25 10.75H3.5A1.5 1.5 0 0 1 2 9.25V3.5A1.5 1.5 0 0 1 3.5 2h5.75a1.5 1.5 0 0 1 1.5 1.5v1.75"/><rect x="5.25" y="5.25" width="8.75" height="8.75" rx="1.5"/>');
  // 浏览器（最右上角那一个，同 Claude App 标题栏里的地球）：打开内嵌的浏览器；已经开着就切过去
  LAY_ICONS.web = function () { return '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor"/><path d="M2.2 8h11.6M8 2c1.8 1.8 2.6 3.8 2.6 6s-.8 4.2-2.6 6M8 2C6.2 3.8 5.4 5.8 5.4 8s.8 4.2 2.6 6" fill="none" stroke="currentColor"/></svg>'; };
  var LAY_ITEMS = [{ id: "custom", label: "自定义布局…" }, { id: "left", label: "切换主侧栏", keys: "⌘B" }, { id: "panel", label: "切换面板", keys: "⌘J" }, { id: "right", label: "切换辅助侧栏", keys: "⌥⌘I" }, { id: "web", label: "浏览器" }];
  LAY_ITEMS.forEach(function (x) { x.icon = x.id === "custom" ? LAY_ICONS.custom : LAY_ICONS[x.id](true); });
  // 没有面板的风格：那一格是状态栏的开关（藏不藏还记在 panel 这个名字下）
  Object.defineProperty(LAY_ITEMS[2], "label", { get: function () { return noPanel() ? "切换状态栏" : "切换面板"; } });
  Object.defineProperty(LAY_ITEMS[2], "icon", { get: function () { return noPanel() ? LAY_ICONS.status(true) : LAY_ICONS.panel(true); }, set: function () {} });
  // 布局按钮精简成一个（点开是一个菜单，再选一项——同手机上的习惯）：iPhone 默认这样，设置 › 布局里能换回经典（全部摆出来）
  // 手机的版面（贴边、无边框、隐藏顶部栏……studio.css 的 html.st-phone）：仅 iPhone / 移动浏览器窄屏启用；macOS 原生桌面窗口顶部有红黄绿灯，窄窗绝不切手机版
  // Cropping a desktop window to one group preserves the toolbar density it had in the workspace.
  const layoutWidth = () => Number(root.dataset.focusWindowWidth) || innerWidth;
  const isDesktopNative = () => !!(window.nadosNative && nadosNative.local) && !root.classList.contains("iphone") && !/iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  var phoneNow = function () { root.classList.toggle("st-phone", !isDesktopNative() && (root.classList.contains("iphone") || layoutWidth() < 600)); };
  phoneNow(); window.addEventListener("resize", phoneNow);
  // 有灵动岛的 iPhone 竖着拿、VS Code 风格、布局按钮精简：标签页那一行顶到最上面绕开灵动岛（studio.css）——告诉 App 把状态栏收起来
  var islandOn = null;
  function islandSync() {
    var on = root.classList.contains("iphone") && root.classList.contains("st-island") && layConcise() && !root.classList.contains("st-os-claude") && matchMedia("(orientation: portrait)").matches;
    if (on === islandOn) return;
    islandOn = on;
    try { webkit.messageHandlers.vsApp.postMessage({ type: "statusBar", hidden: on }); } catch (e) { /* 不在 App 里 */ }
    setTimeout(function () { allWins().forEach(function (w) { if (w.ws && w.ws.syncTitles) w.ws.syncTitles(); }); }, 50); // 标签栏变窄了：当前那一页滑进看得见的地方
  }
  matchMedia("(orientation: portrait)").addEventListener("change", function () { islandSync(); });
  var layDefault = function () { return !isDesktopNative() && (/iPhone/.test(navigator.userAgent) || layoutWidth() < 600) ? "concise" : "classic"; };
  var layConcise = function () { var v = getv("layButtons"); return (v === "concise" || v === "classic" ? v : layDefault()) === "concise"; };
  function layItems(tw) {
    var sideOn = !!(tw.side && tw.side.shown()), MIx = MI;
    return [
      { label: "设置…", icon: MIx.gear, keys: "⌘,", run: function () { settings(tw, sectionFor(tw)); } }, // 手机上标题栏收起来了：设置、账号也从这里进
      { label: "账号…", icon: MIx.account || MIx.user, run: function () { settings(tw, "account"); } },
      { sep: true },
      ...(titleNewTabAvailable ? [
        { label: "新建标签页", icon: ICO.plus, keys: "⌘T", run: function () { (tw.ws.newTabUser || tw.ws.newTab)(); } },
        { sep: true },
      ] : []),
      { label: "主侧栏", icon: LAY_ICONS.left(true), keys: "⌘B", checked: sideOn, run: function () { if (tw.side) tw.side.toggle(); layBar(tw); } },
      noPanel() ? { label: "状态栏", icon: LAY_ICONS.status(true), keys: "⌘J", checked: !!getv("statusBar"), run: function () { toggleStatus(); layBar(tw); } } : { label: "面板", icon: LAY_ICONS.panel(true), keys: "⌘J", checked: !!L.panel, run: function () { togglePanel(tw); layBar(tw); } },
      { label: "辅助侧栏", icon: LAY_ICONS.right(true), keys: "⌥⌘I", checked: !!L.side, run: function () { toggleSide(tw); layBar(tw); } },
      { sep: true },
      { label: "浏览器", icon: LAY_ICONS.web(), run: function () { openBrowser(tw); } },
      { label: "标签页概览", icon: LAY_ICONS.overview, keys: "⇧⌘\\", run: function () { if (window.TSU_BROWSER && TSU_BROWSER.overview) TSU_BROWSER.overview(tw); } },
      { label: "控制中心", icon: LAY_ICONS.control, run: function () { if (window.TSU_NOTIF && TSU_NOTIF.toggleControl) TSU_NOTIF.toggleControl(tw.el.querySelector('.st-lay [data-l="control"]') || tw.el.querySelector('.st-lay [data-l="concise"]'), tw); } },
      { label: "通知", icon: LAY_ICONS.notifications, run: function () { if (window.TSU_NOTIF && TSU_NOTIF.toggle) TSU_NOTIF.toggle(tw.el.querySelector('.st-lay [data-l="notifications"]') || tw.el.querySelector('.st-lay [data-l="concise"]'), tw); } },
      { label: "自定义布局…", icon: LAY_ICONS.custom, run: function () { layoutPick(tw); } },
    ];
  }
  function layMenu(tw, el) { menu(layItems(tw), { el: el, side: "below-end" }); }
  function layBar(tw) {
    var bar = tw.el.querySelector(".bar");
    if (!bar) return;
    var box = bar.querySelector(".st-lay");
    if (!box) {
      box = document.createElement("div");
      box.className = "st-lay";
      bar.appendChild(box);
      bar.addEventListener("contextmenu", function (e) {
        if (e.target.closest("input, .st-tbacts, .st-glob")) return;
        var lb = e.target.closest(".st-lay [data-l]");
        if (lb) return toolbarMenu(e, "layout", LAY_ITEMS, lb.dataset.l, function () { layBar(tw); }); // 布局按钮上右键：同 VS Code 工具栏的右键（配置快捷键、隐藏它、勾选哪些显示）
        e.preventDefault(); menu(titleMenu, { x: e.clientX, y: e.clientY });
      });
      ["pointerdown", "dblclick"].forEach(function (t) { box.addEventListener(t, function (e) { e.stopPropagation(); }); });
      box.addEventListener("click", function (e) {
        var b = e.target.closest("[data-l]");
        if (!b) return;
        if (b.dataset.l === "concise") return layMenu(tw, b);
        if (b.dataset.l === "custom") layoutPick(tw);
        if (b.dataset.l === "newtab") (tw.ws.newTabUser || tw.ws.newTab)();
        if (b.dataset.l === "overview" && window.TSU_BROWSER && TSU_BROWSER.overview) TSU_BROWSER.overview(tw);
        if (b.dataset.l === "control") { if (window.TSU_NOTIF && TSU_NOTIF.toggleControl) TSU_NOTIF.toggleControl(b, tw); return; }
        if (b.dataset.l === "notifications") { if (window.TSU_NOTIF && TSU_NOTIF.toggle) TSU_NOTIF.toggle(b, tw); return; }
        if (b.dataset.l === "left" && tw.side) { tw.side.toggle(); if (zen) zen.hid.side = false; }
        if (b.dataset.l === "panel") { togglePanel(tw); if (zen) zen.hid.panel = false; }
        if (b.dataset.l === "status") toggleStatus();
        if (b.dataset.l === "right") toggleSide(tw);
        if (b.dataset.l === "web") openBrowser(tw);
        layBar(tw);
      });
    }
    var sideOn = !!(tw.side && tw.side.shown()), hb = function (id) { return tbHidden("layout", id) ? " hidden" : ""; };
    // 禅模式替你收起的（左边栏、面板）：同「暂时收起」画成虚线的那一块——点一下就在禅模式里拿回来
    var zl = !!(zen && zen.hid.side && !sideOn), zp = !!(zen && zen.hid.panel && !L.panel);
    var h = '<button tabindex="-1" data-l="newtab" title="新建标签页 (⌘T)">' + ICO.plus + '</button><button tabindex="-1" data-l="custom" title="自定义布局"' + hb("custom") + ">" + LAY_ICONS.custom + '</button><button tabindex="-1" data-l="left" title="' + (zl ? "主侧栏：禅模式里收起（点一下拿回来）" : "切换主侧栏 (⌘B)") + '"' + hb("left") + ">" + (zl ? LAY_ICONS.leftAuto() : LAY_ICONS.left(sideOn)) + '</button>' + (noPanel() ? '<button tabindex="-1" data-l="status" title="切换状态栏 (⌘J)"' + hb("panel") + ">" + LAY_ICONS.status(!!getv("statusBar")) + "</button>" : '<button tabindex="-1" data-l="panel" title="' + (zp ? "面板：禅模式里收起（点一下拿回来）" : "切换面板 (⌘J)") + '"' + hb("panel") + ">" + (zp ? LAY_ICONS.panelAuto() : LAY_ICONS.panel(!!L.panel)) + "</button>") + '<button tabindex="-1" data-l="right" title="' + (sideAuto(tw) ? "辅助侧栏：暂时收起（离开这一页会自动恢复）" : "切换辅助侧栏 (⌥⌘I)") + '"' + hb("right") + ">" + (sideAuto(tw) ? LAY_ICONS.rightAuto() : LAY_ICONS.right(!!L.side)) + '</button><button tabindex="-1" data-l="web" title="浏览器"' + hb("web") + ">" + LAY_ICONS.web() + '</button><button tabindex="-1" data-l="overview" title="标签页概览 (⇧⌘\\)">' + LAY_ICONS.overview + '</button><button tabindex="-1" data-l="control" aria-label="控制中心" title="控制中心">' + LAY_ICONS.control + '</button><button tabindex="-1" data-l="notifications" aria-label="通知" title="通知">' + LAY_ICONS.notifications + "</button>";
    if (layConcise()) h = '<button tabindex="-1" data-l="concise" title="布局：侧栏、面板、浏览器、新建标签页">' + LAY_ICONS.custom + "</button>"; // 精简：一个按钮，点开再选
    root.classList.toggle("st-lay-concise", layConcise()); // 手机上：标题栏整条不要，标签页在最上面（灵动岛正下方），这些收进标签栏的 ···（studio.css）
    islandSync();
    if (box.dataset.h !== h) { box.dataset.h = h; box.innerHTML = h; if (window.TSU_NOTIF && TSU_NOTIF.syncButtons) TSU_NOTIF.syncButtons(); }
  }
  function manageLayout(tw, b) { manageMenu(tw, b, "below-end"); }
  // 标题栏的浏览器按钮：已经开着一个浏览器标签页就切过去，没有就开一个空白的
  function openBrowser(tw) {
    var hit = null;
    (tw.ws.all ? tw.ws.all() : []).forEach(function (p) { if (!hit && p.program && p.program.page === "web") hit = p; });
    if (hit) { if (tw.ws.show) tw.ws.show(hit); else tw.ws.activate(hit); hit.focus(); return hit; }
    return window.TSU_WEB ? TSU_WEB.open(tw, "") : openPage(tw, "web", "");
  }

  // ======== 面包屑：标签条下面一行（在哪：agent、会话、文件）；编辑器组里每组一行 ========
  // 目录只在文件里是路径；Claude Code 只写它是哪个项目（开会话时的目录名，历史原因），Paimon 没有目录
  function fileParents(file) {
    const display = tilde(file), segments = display.split("/").filter(Boolean);
    segments.pop();
    const dirs = display.startsWith("/") ? [{ name: "/", path: "/" }] : [];
    let path = "";
    for (const name of segments) {
      path = name === "~" && !path ? home() : path + "/" + name;
      dirs.push({ name, path });
    }
    return dirs;
  }
  function crumbHtml(P) {
    var prog = P && P.program, parts0 = [], sep = '<span class="st-sepc">›</span>';
    var path = function (p) { var t = tilde(p || ""), segs = t.split("/").filter(Boolean); if (t[0] === "/") segs.unshift("/"); return segs.map(function (x, i) { return i === segs.length - 1 ? "<b>" + esc(x) + "</b>" : esc(x); }); };
    var base = function (p) { var t = String(p || "").replace(/\/+$/, ""); return t ? esc(t.split("/").pop() || t) : ""; };
    if (!prog) parts0 = [];
    else if (prog.page === "file") {
      const dirs = fileParents(prog.arg);
      const buttons = dirs.slice(-2).map(d => '<button type="button" data-dir="' + esc(d.path) + '">' + esc(d.name) + '</button>');
      if (dirs.length > 2) buttons.unshift('<button type="button" data-ancestors aria-label="上级目录" aria-haspopup="menu">…</button>');
      return '<span class="st-file-trail">' + (buttons.length ? '<span class="st-file-dirs">' + buttons.join(sep) + '</span>' + sep : "") + '<b>' + base(prog.arg) + '</b></span>';
    }
    else if (prog.page) parts0 = []; // 设置、主页这些页面：名字就是标签上那个，不再写一遍
    else if (prog.agentId && /^(c[cx]|pi):/.test(prog.agentId)) { var crt = TSU_AGENTS.runtime(prog.agentId); parts0 = [/^cx:/.test(prog.agentId) ? "Codex" : /^pi:/.test(prog.agentId) ? "pi" : "Claude Code", crt && crt.info && crt.info.cwd ? base(crt.info.cwd) : "", "<b>" + esc(crt ? crt.agent.name : "") + "</b>"].filter(Boolean); }
    else if (prog.agentId) { var ag = window.TSU_AGENTS && TSU_AGENTS.get(prog.agentId), rt = ag && TSU_AGENTS.runtime(ag.id); parts0 = ["Paimon Code", ag ? "<b>" + esc(ag.name) + "</b>" : "", rt && rt.session().title && rt.session().title !== ag.name ? esc(rt.session().title) : ""].filter(Boolean); }
    else if (ccOn() && P.shell && P.shell.fg && /claude/i.test(P.shell.fg.name || "")) { var osc0 = P.shell.oscTitle ? P.shell.oscTitle().replace(/^[^\p{L}\p{N}]+/u, "") : ""; parts0 = ["Claude Code", base(P.shell.fg.cwd || P.shell.cwd())].concat(osc0 ? ["<b>" + esc(osc0) + "</b>"] : []); }
    else if (P.shell && P.shell.cwd) parts0 = path(P.shell.cwd());
    return parts0.join(sep);
  }
  function paneCrumbs(P) {
    if (!P) return;
    let el = P.crumbsEl;
    var filePage = P && P.program && P.program.page === "file";
    var h = P && (filePage || getv("breadcrumbs")) ? crumbHtml(P) : "";
    if (!h) { if (el) { el.remove(); P.crumbsEl = null; } return; }
    if (!el) {
      el = P.crumbsEl = document.createElement("div");
      el.className = "st-crumbs";
    }
    const header = filePage ? P.program.host?.firstElementChild : null;
    const parent = header?.classList.contains("st-file-header") ? header : P.el;
    if (el.parentNode !== parent) parent.prepend(el);
    if (el.dataset.h === h && el.dataset.filePathHint === (filePage ? P.program.arg : undefined)) return;
    if (filePage) el.onclick = function (event) {
      const button = event.target.closest("button");
      if (!button) return;
      const open = dir => openPage(P.win, "explorer", explorerPath(dir));
      if (button.hasAttribute("data-dir")) open(button.dataset.dir);
      else if (button.hasAttribute("data-ancestors")) {
        menu(fileParents(P.program.arg).slice(0, -2).map(d => ({label: d.name, run: () => open(d.path)})), {el: button, side: "below"});
      }
    };
    else el.onclick = null;
    if (filePage) el.dataset.filePathHint = P.program.arg; else delete el.dataset.filePathHint;
    if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h || "&nbsp;"; }
  }
  function crumbs(tw) {
    if (tw.ws.groups) tw.ws.groups().forEach(g => paneCrumbs(g.active));
    else paneCrumbs(tw.ws.active);
  }

  // ======== 缩略图（minimap，同 VS Code）：面板右边一条，一行画两像素；内容比这条高时，它自己按比例跟着滚——
  //   无级：对话滚到哪（到顶 / 到底 / 中间任何位置），缩略图同比例滚到哪，每一帧都跟着（不是隔一会儿跳一下）。
  //   灰块是看得见的那段：按住灰块拖 = 连续地滚整段；点灰块外面 = 那一行放到中间（接着还能拖）========
  var MAP_LH = 2;
  var lastGuiMapMode;
  function syncGuiMapMode() {
    var mode = getv("minimap");
    if (!window.TSU_GUIMAP || mode === lastGuiMapMode) return;
    lastGuiMapMode = mode;
    TSU_GUIMAP.sync();
  }
  function previewSet(k, v) { if (v === null) delete SETP[k]; else SETP[k] = v; minis(); if (k === "minimap") syncGuiMapMode(); }
  var minimapHidden = false;
  function minis() { if (getv("minimap") === "hide") { if (!minimapHidden) sweepMini(); minimapHidden = true; return; } minimapHidden = false; allWins().forEach(function (tw) { withSplit((tw.ws.visible ? tw.ws.visible() : [tw.ws.active])).concat(tw.sidePane && tw.sidePane.el.isConnected ? [tw.sidePane] : []).forEach(function (P) { if (P) mini(P); }); }); }
  // 设置里「缩略图：隐藏」：哪里都不画——后台的标签页、右侧栏 / 底部面板里的对话、拆出来的格里留着的也拿掉，让出来的地方收回
  function removeMini(m) { if (m.stopFollowing) m.stopFollowing(); m.remove(); }
  function sweepMini() {
    if (getv("minimap") !== "hide") return;
    document.querySelectorAll(".tpane > .st-map").forEach(removeMini);
    document.querySelectorAll(".tpane.st-hasmini, .tpane.st-mapclear, .tpane.st-mapfloat").forEach(function (el) { el.classList.remove("st-hasmini", "st-mapclear", "st-mapfloat"); });
  }
  var withSplit = function (ps) { var o = []; ps.forEach(function (p) { if (!p) return; o.push(p); if (p.vs && p.vs.panes) o.push.apply(o, p.vs.panes()); }); return o; }; // 标签页里拆出来的几格（vsplit.js）也各有一条
  function mini(P) {
    var g0 = getv("minimap"), mode = g0 === "hide" ? "hide" : P && P.side && !P.mirror ? (P.compact ? "hide" : sideMini(P.view || {})) : g0; // 右侧栏里的那份：看右侧栏自己的 ··· 选的；设置里隐藏了就哪里都不画（自己的只能更少）
    var on = mode !== "hide" && termapp() && P && P.program && !P.program.gui && (P.program.pty || P.program.agentId || P.program.page === "file") && P.el.clientWidth >= (mode === "scroll" ? 360 : 520); // 太窄的面板不放（字更要紧）
    P.el.classList.toggle("st-hasmini", !!on && mode !== "scroll"); // 浮着的不占地方
    P.el.classList.toggle("st-mapclear", !!on && mode === "transparent");
    P.el.classList.toggle("st-mapfloat", !!on && mode === "scroll");
    if (on && mode === "scroll" && !P.mapWheel) {
      P.mapWheel = true;
      var hideT = 0, reveal = function () {
        var m1 = P.el.querySelector(":scope > .st-map");
        if (!m1 || !P.el.classList.contains("st-mapfloat")) return;
        if (!m1.classList.contains("show")) { m1.classList.add("show"); paintMini(P, m1, true); }
        clearTimeout(hideT);
        hideT = setTimeout(function hide() { if (m1.matches(":hover") || m1.dragging) { hideT = setTimeout(hide, 600); return; } m1.classList.remove("show"); }, 1200);
      };
      P.el.addEventListener("wheel", reveal, { passive: true }); // 手动滚的才算（跟着新输出自动滚到底的不算）
    }
    var m = P.el.querySelector(":scope > .st-map");
    if (!on) { if (m) removeMini(m); return; }
    if (!m) {
      m = document.createElement("div");
      m.className = "st-map";
      m.innerHTML = '<canvas></canvas><div class="st-view"></div>';
      P.el.appendChild(m);
      m.addEventListener("pointerdown", function (e) {
        var src = source(P);
        if (!src || e.button !== 0) return;
        e.preventDefault();
        try { m.setPointerCapture(e.pointerId); } catch (x) { /* 不是真的指针（测试）*/ }
        var r = m.getBoundingClientRect(), y = e.clientY - r.top, g = m.geo || { off: 0, total: 1, top: 0, h: 0, H: r.height };
        if (y < g.top || y > g.top + g.h) { src.center((g.off + y) / Math.max(1, g.total)); paintMini(P, m, false); g = m.geo || g; }
        var y0 = e.clientY, f0 = src.frac(), range = Math.max(1, Math.min(g.H, g.total) - g.h);
        var mv = function (ev) { src.setFrac(Math.max(0, Math.min(1, f0 + (ev.clientY - y0) / range))); };
        var up = function () { m.dragging = false; m.removeEventListener("pointermove", mv); m.removeEventListener("pointerup", up); m.removeEventListener("pointercancel", up); };
        m.dragging = true;
        m.addEventListener("pointermove", mv);
        m.addEventListener("pointerup", up);
        m.addEventListener("pointercancel", up);
      });
    }
    follow(P, m);
    paintMini(P, m, true);
  }
  // 滚动的时候每一帧重画（只重画，不重新读内容）
  function follow(P, m) {
    var src = source(P);
    if (!src || m.followKey === src.key) return;
    if (m.stopFollowing) m.stopFollowing();
    m.followKey = src.key;
    m.seekUntil = 0;
    m.lines = null;
    var previousTop = src.rich ? src.key.scrollTop : 0;
    var raf = 0;
    var unsubscribe = src.onScroll(function () {
      if (src.rich) {
        const top = src.key.scrollTop, now = performance.now();
        if (Math.abs(top - previousTop) >= src.key.clientHeight / 2 || now < m.seekUntil) m.seekUntil = now + 120;
        previousTop = top;
      }
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = 0; if (m.isConnected && m.followKey === src.key) paintMini(P, m, false); });
    });
    m.stopFollowing = function () { unsubscribe(); cancelAnimationFrame(raf); };
  }
  // 画什么：一行一小条，颜色按这行是什么（你说的话、agent 的话、工具、改动的 + / -）；frac = 滚到了整段的几成（0 顶、1 底）
  function source(P) {
    var prog = P.program;
    if (prog && prog.pty && prog.xterm && prog.xterm()) {
      var x = prog.xterm(), b = x.buffer.active, span = function () { return Math.max(1, b.length - x.rows); };
      return { key: x, el: P.el.querySelector(":scope > .xt") || x.element,
        lines: function () { var o = []; for (var i = 0; i < b.length; i++) { var l = b.getLine(i); o.push(l ? l.translateToString(true) : ""); } return o; },
        view: function () { return [b.viewportY / Math.max(1, b.length), x.rows / Math.max(1, b.length)]; },
        frac: function () { return Math.min(1, b.viewportY / span()); },
        setFrac: function (f) { x.scrollToLine(Math.round(f * span())); },
        center: function (c) { x.scrollToLine(Math.max(0, Math.round(c * b.length - x.rows / 2))); },
        onScroll: function (cb) { var sub = x.onScroll(cb); return () => sub.dispose(); } };
    }
    // 文件（CodeMirror）：它只画看得见的那几十行、自己的 .cm-scroller 在滚——按整篇的文字、它的语法颜色画，跟着它的滚动（以前读 DOM：只有眼前那几十行、还错位）
    var fb = prog && prog.page === "file" ? P.el.querySelector(".st-fbody") : null, cm = fb && fb.ed && fb.ed.api && fb.ed.api.view;
    if (cm && fb.ed.api.lineRuns) {
      var api = fb.ed.api, scd = cm.scrollDOM, span3 = function () { return Math.max(1, scd.scrollHeight - scd.clientHeight); };
      return { key: scd, el: fb, rich: function () { return api.lineRuns(); },
        lines: function () { return api.text().split("\n"); },
        view: function () { return [scd.scrollTop / Math.max(1, scd.scrollHeight), scd.clientHeight / Math.max(1, scd.scrollHeight)]; },
        frac: function () { return Math.min(1, scd.scrollTop / span3()); },
        setFrac: function (f) { scd.scrollTop = f * span3(); },
        center: function (c) { scd.scrollTop = c * scd.scrollHeight - scd.clientHeight / 2; },
        onScroll: function (cb) { scd.addEventListener("scroll", cb, { passive: true }); return () => scd.removeEventListener("scroll", cb); } };
    }
    var sc = prog && prog.page === "file" ? fb : P.screen;
    if (!sc) return null;
    var moved = function () { if (P.onScroll) P.onScroll(true); }, span2 = function () { return Math.max(1, sc.scrollHeight - sc.clientHeight); }; // 拖缩略图是你自己滚的：往上拖就不再跟着到底
    return { key: sc, el: sc,
      // 内容的「指纹」：块数 + 总高 + 主题——变了才重读整段（以前 700ms 一次把整段对话的字和颜色读一遍，大会话每次几十毫秒，一直在耗电）
      ver: function () { var o = P.out; return (o ? o.childElementCount : 0) + ":" + sc.scrollHeight + ":" + sc.clientWidth + ":" + document.documentElement.className.length; },
      lines: function () { return String((prog && prog.page === "file" ? sc : P.term).innerText || "").split("\n"); },
      view: function () { return [sc.scrollTop / Math.max(1, sc.scrollHeight), sc.clientHeight / Math.max(1, sc.scrollHeight)]; },
      frac: function () { return Math.min(1, sc.scrollTop / span2()); },
      setFrac: function (f) { sc.scrollTop = f * span2(); moved(); },
      center: function (c) { sc.scrollTop = c * sc.scrollHeight - sc.clientHeight / 2; moved(); },
      onScroll: function (cb) { sc.addEventListener("scroll", cb, { passive: true }); return () => sc.removeEventListener("scroll", cb); } };
  }
  // 文件内容的「指纹」：长度 + 语法树算到哪 + 主题（颜色）——变了才重画缩略图的颜色
  function fbSig(P) { var fb = P.el.querySelector(".st-fbody"), api = fb && fb.ed && fb.ed.api; if (!api) return ""; var st = api.view.state; return st.doc.length + ":" + st.doc.lines + ":" + (api.parsedTo ? api.parsedTo() : 0) + ":" + document.documentElement.className; }
  // full：重新量位置、重新读内容（定时的那次）；否则只按现在滚到哪重画（滚动的每一帧）
  // 换了配色：缩略图（canvas，颜色画死在里面）马上照新颜色重画一遍——不等下一次滚动 / 有新内容
  document.addEventListener("st-theme", function () { allPanes().forEach(function (P) { var m = P.el && P.el.querySelector(":scope > .st-map"); if (m) { m.colors = null; paintMini(P, m, true); } }); });
  function paintMini(P, m, full) {
    var src = source(P);
    if (!src) return;
    // 只盖滚动的那块（对话区 / 终端 / 文件正文）：输入栏、文件页的头不让
    if (full && src.el) {
      var pr = P.el.getBoundingClientRect(), er = src.el.getBoundingClientRect(), top0 = Math.round(er.top - pr.top) + "px", ht = Math.round(er.height) + "px";
      if (m.style.top !== top0) m.style.top = top0;
      if (m.style.height !== ht) m.style.height = ht;
    }
    // 内容：照屏幕上真实的样子一格格画（每格就是它在屏幕上的颜色、有底色的行先铺底色；guimap.js 的 richRows）——以前按每行开头的字猜颜色，
    // 「- 列表」「2026-…」都当成 diff 的删除行画成红的；读不到的（别的页面）才照旧按字画
    if (!m.lines || (full && !(src.rich && performance.now() < m.seekUntil))) {
      // 文件：内容没变（同一个编辑器、同样多的字、语法树没长）就不重算整篇的颜色（700ms 一次的那一下不能每次都走一遍几千行）
      var sig = src.rich ? src.key && (fbSig(P)) : src.ver ? src.ver() : "";
      if (sig && m.richSig === sig && m.lines) { /* 照旧 */ }
      else { var rich0 = src.rich ? src.rich() : window.TSU_GUIMAP && TSU_GUIMAP.richRows ? TSU_GUIMAP.richRows(P) : null; m.rich = !!rich0; m.lines = rich0 || src.lines(); m.richSig = sig; }
    }
    var lines = m.lines, rich = m.rich ? lines : null, cv = m.querySelector("canvas"), W = m.clientWidth, H = m.clientHeight, dpr = window.devicePixelRatio || 1;
    var total = lines.length * MAP_LH, off = total > H ? Math.round(src.frac() * (total - H)) : 0;
    if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px"; }
    var g = cv.getContext("2d");
    if (!m.colors) { var cs = getComputedStyle(root), col = function (v) { return cs.getPropertyValue(v).trim() || "#888"; }; m.colors = { hi: col("--st-hi"), fg: col("--st-fg"), dim: col("--st-dim"), orange: col("--st-orange"), green: col("--st-green"), red: col("--st-red") }; } // 配色变了由 st-theme 清掉（见下面）：不每次都读一遍样式
    var C = m.colors;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.globalAlpha = 0.7;
    var cw = Math.min(1.2, (W - 8) / 100);
    for (var i = Math.floor(off / MAP_LH), n = Math.min(lines.length, Math.ceil((off + H) / MAP_LH) + 1); i < n; i++) {
      if (rich) { TSU_GUIMAP.drawRow(g, rich.get ? rich.get(i) : rich[i], i * MAP_LH - off, cw, W, MAP_LH); continue; }
      var t = lines[i].replace(/\s+$/, "");
      if (!t) continue;
      g.fillStyle = /^\s*❯/.test(t) ? C.hi : /^\s*[⏺●]/.test(t) ? C.fg : /^\s*⎿/.test(t) ? C.dim : /^\s*\d*\s*\+/.test(t) ? C.green : /^\s*\d*\s*-/.test(t) ? C.red : /^\s*[✻✳✶✽✢·]/.test(t) ? C.orange : C.dim;
      var re = /\S+/g, mm, y = i * MAP_LH - off;
      while ((mm = re.exec(t)) && mm.index * cw < W - 6) g.fillRect(4 + mm.index * cw, y, Math.max(1, Math.min(mm[0].length * cw, W - 6 - mm.index * cw)), MAP_LH * 0.7);
    }
    var v = src.view(), vw = m.querySelector(".st-view"), top = v[0] * total - off, hh = Math.max(8, v[1] * total);
    vw.style.top = top + "px";
    vw.style.height = hh + "px";
    m.geo = { off: off, total: total, top: top, h: hh, H: H };
  }
  setInterval(function () { if (document.hidden) return; minis(); }, 700); // 每组看得见的那个都有，右侧栏里的对话、标签页里拆出来的格也算（隐藏时顺带把各处留着的拿掉）

  // ======== 命令 ========
  command("view.side", { title: "切换辅助侧栏", keys: "⌥⌘I", run: function (tw) { toggleSide(tw); } });
  command("view.panel", { title: "切换面板", keys: "⌘J", when: function () { return !noPanel(); }, run: function (tw) { togglePanel(tw); } });
  command("view.status", { title: "切换状态栏", keys: "⌘J", when: function () { return noPanel(); }, run: function () { toggleStatus(); } });
  command("view.left", { title: "切换主侧栏", keys: "⌘B", run: function (tw) { if (tw.side) tw.side.toggle(); } });
  command("view.agents", { title: "显示 Agent", keys: "⇧⌘E", run: function (tw) { showView(tw, "agents"); } });
  command("view.search", { title: "在对话中搜索", keys: "⇧⌘F", run: function (tw) { showView(tw, "search"); } });
  command("view.layout", { title: "自定义布局…", run: function (tw) { layoutPick(tw); } });
  command("view.overview", { title: "标签页概览", keys: "⇧⌘\\", run: function (tw) { if (window.TSU_OVERVIEW) TSU_OVERVIEW.toggle(tw, true); } });
  command("view.appExpose", { title: "App Exposé（仅显示同类标签页）", keys: "⌥⌘\\", run: function (tw) { if (window.TSU_OVERVIEW) TSU_OVERVIEW.appExpose(tw); } });
  command("view.zen", { title: "切换禅模式", keys: "⌘K Z", run: function (tw) { toggleZen(tw); } });
  command("view.ui", { title: "切换 Agent 显示风格（TUI / GUI）", run: function (tw) {
    if (OS_UI[getv("os", true)]) return settings(tw, "appearance:ui"); // 应用风格定死了：打开设置里那一项（写着为什么不能换）
    setv("ui", getv("ui") === "gui" ? "tui" : "gui");
  } });
  command("view.os", { title: "选择应用风格…", run: function (tw) { quickPick(tw, { placeholder: "应用风格", items: osModesNow().map(function (x) { return { id: x[0], title: x[1], on: (getv("os") || "vscode") === x[0] }; }), pick: function (it) { setv("os", it.id); } }); } });
  command("view.lang", { title: "配置显示语言", run: function (tw) { pickLang(tw); } });
  command("remote.pick", { title: "连接到另一台设备…", when: function () { return !!(window.TSU_REMOTE && !TSU_REMOTE.hybrid) || canOpenMac(); }, run: function (tw) { pickMac(tw); } });
  command("view.sideBarPos", { title: "切换主侧栏位置", run: function (tw) { setv("sideBarPos", getv("sideBarPos") === "right" ? "left" : "right"); } });
  command("term.new", { title: "新建终端", keys: "⌃`", run: function (tw) { newTerm(tw); } });
  command("settings", { title: "设置", keys: "⌘,", run: function (tw) { settings(tw, sectionFor(tw)); } });
  command("settings.claude", { title: "设置：Claude Code", when: ccOn, run: function (tw) { settings(tw, "claude"); } });
  command("settings.json", { title: "打开 Claude Code 的 settings.json", when: ccOn, run: function (tw) { openFile(tw, ccFile()); } });
  command("studio.json", { title: "打开设置 (JSON)", run: function (tw) { if (LOC() && !HYB()) openFile(tw, setFile()); } });
  command("scheme", { title: "配色方案…", keys: "⌘K ⌘T", run: function (tw) { pickScheme(tw); } });
  command("view.minimap", { title: "切换缩略图", run: function () { setv("minimap", getv("minimap") === "hide" ? SET_DEF.minimap : "hide"); } });
  command("highlight", { title: "高亮配色…", run: function (tw) { pickHighlight(tw); } });
  command("keys", { title: "快捷键", keys: "⌘K ⌘S", when: function () { return !root.classList.contains("st-os-claude"); }, run: function (tw) { showPage(tw, "keys"); } });
  command("palette", { title: "命令面板", keys: "⇧⌘P", run: function (tw) { palette(tw, "cmd"); } });
  command("quickopen", { title: "快速打开", keys: "⌘P", run: function (tw) { palette(tw, "open"); } });
  command("view.crumbs", { title: "切换路径导航", run: function () { setv("breadcrumbs", !getv("breadcrumbs")); } });
  command("view.activity", { title: "切换活动栏", run: function () { setv("activityBar", !getv("activityBar")); } });

  // ======== 快捷键（App 里）：⌥⌘I 右侧栏 · ⌘J 终端面板 · ⌘B 左边栏 · ⌘, 设置 · ⇧⌘P 命令面板 · ⌘P 快速打开 · ⌃` 新终端 ========
  window.addEventListener("keydown", function (e) {
    if (!termapp()) return;
    var tw = T() && T().front();
    if (!tw) return;
    var hit = function (f) { e.preventDefault(); e.stopPropagation(); f(); };
    if (e.ctrlKey && !e.metaKey && e.code === "Backquote") return hit(function () { newTerm(tw); });
    if (chordK && e.metaKey && e.code === "KeyT") { chordK = false; return hit(function () { pickScheme(tw); }); }
    if (chordK && e.metaKey && e.code === "KeyS") { chordK = false; return hit(function () { showPage(tw, "keys"); }); }
    if (chordK && !e.metaKey && e.code === "KeyZ") { chordK = false; return hit(function () { toggleZen(tw); }); } // ⌘K Z：禅模式
    chordK = false;
    if (e.metaKey && !e.shiftKey && !e.altKey && e.code === "KeyK" && document.activeElement && !/xterm-helper/.test(document.activeElement.className || "")) { chordK = true; setTimeout(function () { chordK = false; }, 1500); }
    if (e.metaKey && e.ctrlKey && !e.shiftKey && !e.altKey && /^Digit[1-4]$/.test(e.code)) return hit(function () { var m = OS_MODES[+e.code.slice(5) - 1]; if (m && osOk(m[0])) setv("os", m[0]); }); // ⌃⌘1–4：应用风格（⌃⌘3、4 要打开开发者功能）
    if (!e.metaKey || e.ctrlKey) return;
    if (e.altKey && !e.shiftKey && e.code === "KeyI") return hit(function () { toggleSide(tw); });
    if (e.altKey || !window.nadosNative && !e.shiftKey && e.code !== "KeyJ") { if (e.code !== "Comma") return; }
    if (!e.shiftKey && e.code === "KeyJ") return hit(function () { panelOrStatus(tw); });
    if (!e.shiftKey && e.code === "KeyB") return hit(function () { if (tw.side) tw.side.toggle(); });
    if (!e.shiftKey && e.key === ",") return hit(function () { settings(tw, sectionFor(tw)); });
    if (e.shiftKey && e.code === "KeyP") return hit(function () { palette(tw, "cmd"); });
    if (e.shiftKey && e.code === "KeyF") return hit(function () { showView(tw, "search"); });
    if (e.shiftKey && e.code === "KeyE") return hit(function () { showView(tw, "agents"); });
    if (e.shiftKey && e.code === "KeyX") return hit(function () { showView(tw, "extensions"); });
    if (!e.shiftKey && e.code === "KeyP") return hit(function () { palette(tw, "open"); });
  }, true);
  var chordK = false;
  // 右键：没有自己菜单的地方不弹 WebKit 默认的那个（「重新载入」「后退」……）；输入框、终端、选着字时照常（复制、粘贴、查询）
  document.addEventListener("contextmenu", function (e) {
    if (e.defaultPrevented || !termapp()) return;
    var t = e.target;
    if (t && t.closest && t.closest("input, textarea, [contenteditable=''], [contenteditable='true'], .xterm")) return;
    if (String(window.getSelection() || "").trim()) return;
    e.preventDefault();
  });
  // 当前标签页是哪种页面，设置就从哪一区开始
  // 「设置」（⌘,、⚙ 菜单、命令面板、App 菜单）一律从「通用」进（用户定的：不按当前标签页猜、不记上次看到哪）；
  //   从别处点进来的（账号菜单 → 账号、连接器的齿轮 → 那个连接器、/config → Paimon）照旧去它们自己那一页
  function sectionFor() { return "general"; }
  // 页面起来以后：面板里的终端接回来
  var restoreTimer = setInterval(function () { if (!termapp()) return; var tw = T() && T().front(); if (!tw || !LOC()) return; clearInterval(restoreTimer); LOC().ready.then(function () { parts(tw); restorePanel(tw); render(tw); }); }, 500);

  applySettings();
  window.STUDIO = {
    loadedRelease: loadedRelease,
    goalElapsed: goalElapsed,
    settingsModalOpen: settingsModalOpen,
    layItems: function (tw) { return layItems(tw); }, layConcise: function () { return layConcise(); }, layMenu: function (tw, el) { layMenu(tw, el); }, // 手机上标签栏的那一个按钮：设置、账号、布局（标题栏收起来了）
    islandSync: function () { islandSync(); },
    // Claude Code 的推理强度（~/.claude/settings.json：这个模型单独设的，没有就是总的）；转圈那一行「thinking with max effort」用
    ccEffort: function (model) { readCCSettings(); var s0 = ccSettings.j || {}, base = String(model || s0.model || "").replace(/\[1m\]$/i, ""); return (s0.modelSettings && s0.modelSettings[base] && s0.modelSettings[base].effortLevel) || s0.effortLevel || ""; },
    set: set, remove: remove, clear: clear, list: list, slotOf: function (P, id) { var el = P && P.els && P.els[id]; return slotOf(el ? el.site || "paimon" : "paimon", id); },
    // 辅助侧栏里对话那一块显示哪些（输入框、对话的哪几种）：看现在的；预览一项（不存，v 给 null 回到原来的）
    sideView: function () { return Object.assign({}, sideView()); }, previewSideView: function (tw, k, v) { sidePrev(tw, k, v)(v !== null); },
    // agent 的「任务」一家子（任务清单、后台任务、子 Agent）：在哪（side 辅助侧栏 / card Claude App 的卡片 / drawer 标签页最下面）、画出来、收起、⌃T、对话 ··· 里的「显示」
    familyHost: familyHost, familyHtml: familyHtml, applyFold: applyFold, familyChanged: familyChanged, act: function (tw, what, el) { return action(tw, what, el); }, famPressed: function () { return famPress; },
    agentPaneFor: agentPaneFor, // agent 这一级跟着哪个标签页（编辑区当前的不是 agent 时，是最近用的那个）
    todoShown: todoShown, toggleTodo: toggleTodo, toggleTodoDone: toggleTodoDone, tasksOf: tasksOf, todoHead: todoHead, todoRowsHtml: todoRowsHtml, agentMenuItems: agentMenuItems,
    inline: inlineOn, place: place, render: render, renderSoon: renderSoon, statusSoon: statusSoon, types: TYPES, composerAway: composerAway, focusSide: focusSide,
    primarySidebarChanged: function (tw) { syncAct(tw); layBar(tw); },
    toggle: toggleSide, isOpen: function () { return !!L.side; },
    // 这一页的目标（/goal）现在看得见吗：右侧栏开着（VS Code 风格）、或者在卡片 / 抽屉里（另两种风格）——看不见时 live.js 把它画在输入框上面
    goalShown: function (P) { var h = familyHost(); if (h !== "side") return true; var tw = P && (P.win || (P.side && P.side.win)); return !!(tw ? sideVis(tw) : L.side) && L.sideLevel !== "global"; }, togglePanel: panelOrStatus, panelOpen: function () { return !noPanel() && !!L.panel; }, panelView: panelView, toggleStatus: toggleStatus, newTerm: newTerm,
    subagentIcon: subagentIcon, forkOriginHtml: forkOriginHtml,
    openCodexChild: function (id, label, source) {
      if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) return;
      const side = source?.win?.side || T()?.front()?.side;
      if (!side || !window.TSU_CODEX) return;
      return side.viewCX(id, { title: label || id, ...TSU_CODEX.get(id), subagent: true }, source);
    },
    openWithItems, revealFile, revealLabel, openFile: openFile, fileRenamed: fileRenamed, rememberImage, openPaths: openPaths, fileLinks: fileLinks, fromOSC: fromOSC, fgChanged: fgChanged, osc: osc,
    askUnsaved: askUnsaved, // 关标签页 / 窗格 / 窗口之前：里面有改了没存的文件就问保存 / 不保存 / 取消（live.js 的 askClose 先走这里）
    renderPanelAll: function () { allWins().forEach(function (w) { try { renderPanel(w); } catch (e) { /* 下一次再画 */ } }); },
    page: page, pages: PAGES, openPage: openPage, openBrowser: openBrowser, addSettings: addSettings, layoutPick: function (tw) { layoutPick(tw); }, menuOpen: function () { return menus.length > 0; }, firstRun: function () { firstRun(true); }, moveActivity: function (to) { moveActivity(to); }, settings: function (tw, sec) { settings(tw, sec || (tw ? sectionFor(tw) : "")); }, sectionFor: sectionFor,
    modal: { open: modalOpen, close: modalClose, top: function () { return MODALS[MODALS.length - 1] || null; } }, // 模态层：open(窗口元素, { cls, onBackdrop, onClose }) → M；close(M)
    avatarHtml: avatarHtml, avatarNext: avatarNext, // 自己的头像：avatarHtml(边长 px, 再加的 class)；avatarNext() 是点一下换成的那个值（setv("avatar", …)）
    systemLoad: function () { return LOAD.v; },
    command: command, palette: palette, quickPick: quickPick, menu: menu, pickFiles: pickFiles, ask: ask, pickMac: function (tw) { pickMac(tw); }, openMac: openMac, revealFamily: revealFamily, familyChanged: function () { familyChanged(); }, showPage: showPage, floatPage: floatPage, pickScheme: pickScheme, pickHighlight: pickHighlight, hlHtml: hlHtml, get: getv, setv: setv, settingsReady: function () { return setReady; }, xtermTheme: function (sc, where) { return xtermTheme(sc, where); }, scheme: function () { return schemeOf(); },
    keycaps: function (k) { return keycaps(k); },
    applyOfferedUpdate, developmentUpdateLabel, updateReady: function () { return updateReady; }, checkVersion: function () { checkVersion(true); },
    embed: function (name, fn) { EMBEDS[name] = fn; }, // 设置页里一整块交给别的文件画（kind: "embed"）
    settings: function (tw, sec) { settings(tw, sec); }, // 打开设置的某一页（"connectors/claude-code"、"appearance:tabBar"） // 当主机的页面窗口常被挡住（不看的页面平时不查）：它自己按时来查
    about: function (tw) { tw = tw || allWins()[0]; if (tw) settings(tw, "about"); return !!tw; }, // App 菜单「关于 Vibing Studio」（新版原生先问这个）
    needsList, saveMarkdown,
    crumbs: crumbs, paneCrumbs: paneCrumbs, mini: mini, miniModes: MINI_MODES, uiModes: UI_MODES, get osModes() { return osModesNow(); }, applySettings: function () { applySettings(); }, previewSet: previewSet, previewOf: function (k) { return SETP[k]; }, layoutPick: layoutPick, _activityHtml: function () { return activityHtml(); }, menuIcons: function () { return MI; }, toast: function (msg) { toast(msg); }, showView: showView, addView: addView, viewDef: function (id) { return VIEWS[id] || null; }, toolbarMenu: toolbarMenu, tbHidden: tbHidden, icons: ICO, preview: preview, referencedImageUrl: referencedImageUrl, replyImageHref, isImagePath: isImagePath,
  };
})();
