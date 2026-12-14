// clips.js —— 收藏：对话里右键一条消息「收藏」（整条：你说的那一问，或 agent 的回答），同微信、飞书的收藏；右键「标记这里」在那一问上打一个标记。
//   记下那条消息原样的一份（不改）和它从哪来——哪个连接器、哪段会话（id、名字、目录）、哪一问（记录里的 uuid、第几问、那句话的时间）、谁说的、哪台设备、什么时候收的——
//   跟着账号同步到每台设备（同 agent 的记录，ns = "clip"）。「收藏」App：左边按种类、连接器分，中间一张张卡片（回答按 Markdown 排好），右边是选中那条的全文和出处；
//   「跳到原处」打开那段会话、滚到那一问、亮一下；复制为引用（带出处，贴到哪儿都知道原来在哪）；插进正在用的输入框（喂回给 agent：它压缩过、你自己也忘了的那些中间结论）。
//   标记：消息四周的橙色边框（对话里），收藏里同样列着、能跳过去。以前「摘录本」里收的一段段字照旧在（type = "clip"）
(function () {
  "use strict";
  if (window.TSU_CLIPS) return;
  var I18N = window.TSU_I18N;
  var t = function (zh, en) { return I18N && I18N.lang && I18N.lang() === "en" ? en : zh; };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var KEY = "vs-clips";
  var all = (function () { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } })();
  function sourceKind(agent, fallback) {
    var match = /^(cc|cx|agy|pi|ty|dsh):/.exec(agent || "");
    return match ? match[1] : fallback || "pm";
  }
  function normalize(rec) {
    if (rec && rec.src && rec.src.agent) rec.src.kind = sourceKind(rec.src.agent, rec.src.kind);
    return rec;
  }
  Object.values(all).forEach(normalize);
  var subs = [], revision = 0;
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* 满了 */ } };
  var fire = function () { revision++; subs.slice().forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); document.dispatchEvent(new Event("vs-clips")); };
  var rid = function () { var a = new Uint8Array(5); crypto.getRandomValues(a); return "c" + Date.now().toString(36) + Array.prototype.map.call(a, function (x) { return (x % 36).toString(36); }).join(""); };
  function push(id) {
    var SY = window.TSU_SYNC;
    if (SY && SY.push) SY.push([{ ns: "clip", id: id, data: all[id] ? JSON.stringify(all[id]) : null }]).catch(function () { /* 下次改动时再推 */ });
  }
  function put(rec) { all[rec.id] = normalize(rec); save(); push(rec.id); fire(); return rec; }
  function remove(id) { if (!all[id]) return; delete all[id]; save(); push(id); fire(); }
  // 别的设备收的、改的（agents.js 拉到 ns = "clip" 的记录交过来）
  function remote(id, data) {
    if (data == null) { if (!all[id]) return; delete all[id]; }
    else { var o; try { o = JSON.parse(data); } catch (e) { return; } if (JSON.stringify(all[id]) === data) return; all[id] = normalize(o); }
    save(); fire();
  }
  var devName = function () { var SY = window.TSU_SYNC; try { return SY && SY.name ? SY.name() : ""; } catch (e) { return ""; } };
  // 收：type = "msg"（一整条消息）/ "flag"（一处标记）/ "clip"（以前摘录本里的一段字）；src = 出处（见上）；md = 按 Markdown 排（agent 的回答）
  function add(type, text, src, note, md) {
    var ty = type === "flag" ? "flag" : type === "msg" ? "msg" : "clip";
    return put({ id: rid(), type: ty, text: String(text || "").replace(/\s+$/, ""), md: !!md, note: note || "", src: src || {}, created: Date.now(), dev: window.nadosNative?.remote ? (window.TSU_REMOTE?.name?.() || window.TSU_LOCAL?.info?.()?.host || "") : (devName() || window.TSU_LOCAL?.info?.()?.host || "") });
  }
  function list() { return Object.keys(all).map(function (k) { return all[k]; }).sort(function (a, b) { return (b.created || 0) - (a.created || 0); }); }
  function queueEntries(rt) {
    return [...(rt.pending?.() || []), ...(rt.queued ? [rt.queued] : [])];
  }
  function queueKey(q, list) {
    if (q.key || q.uuid || q.id) return "pending-" + encodeURIComponent(q.key || q.uuid || q.id);
    const signature = item => [item.at || item.first || 0, item.text || ""].join(":");
    const value = signature(q);
    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
    const index = list.indexOf(q);
    const ordinal = index > 0 ? list.slice(0,index).filter(item => signature(item) === value).length : 0;
    return "pending-" + (q.at || 0) + "-" + (hash >>> 0) + "-" + ordinal;
  }
  function peerMessage(text) {
    return /^来自 Studio 会话 (?:codex|agy):[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12} 的消息\r?\n\r?\n/i.test(text || "");
  }
  function pendingAttrs(q, list, aid) {
    const key = queueKey(q,list), turn = turnKey({uuid:key});
    return ' data-message="' + esc(key) + '"' + (savedView(aid,["flag"]).turns.has(turn) ? ' data-pending-flag' : '') +
      (savedView(aid,["msg"]).turns.has(turn) ? ' data-favorite' : '') +
      (q.from || peerMessage(q.text) ? ' data-peer-message' : '');
  }
  function messageAt(row, rt, agentId, title) {
    const turn = row.closest(".out > .blk, .gv-turn")?._t;
    if (row.dataset.message?.startsWith("pending-")) {
      const entries = queueEntries(rt), key = row.dataset.message;
      const q = entries.find(item => queueKey(item,entries) === key);
      if (!q) return null;
      const text = q.text || q.caption || "", images = q.images || [];
      return {text, images, md:false, src:{kind:sourceKind(agentId), agent:agentId, session:rt.session().id || agentId,
        title, cwd:String(rt.home?.() || ""), uuid:key, message:key, role:"user", at:q.at || 0, label:text.slice(0,160)}};
    }
    if (!turn) return null;
    const key = row.dataset.message, session = rt.session();
    const index = Number(key.split("-")[1]), reply = key.startsWith("reply-");
    const prompt = key === "ask" ? turn : turn.leadingPrompts?.[index];
    let text = reply ? turn.parts?.[index]?.text ?? (!turn.parts ? turn.answer : null) : prompt?.ask;
    if (text == null && reply) text = turn.codexLiveText?.text ?? rt.plannerFrame?.answer;
    if (!text?.trim() && !prompt?.images?.length) text = row.innerText.trim() || (prompt?.images || []).map((im, i) => "[Image #" + (im.no || i + 1) + "]").join(" ");
    if (!text && !prompt?.images?.length) return null;
    const src = {kind:sourceKind(agentId), agent:agentId, session:session.id || agentId.replace(/^[a-z]+:/, ""),
      title:title || "", cwd:String(rt.home?.() || ""), uuid:turn.uuid || "", turn:session.turns.indexOf(turn), at:turn.at || 0,
      message:key, role:reply ? "assistant" : "user", label:text.replace(/\s+/g, " ").trim().slice(0, 160)};
    return {src, text:text || "", md:reply, images:reply ? [] : prompt?.images || []};
  }
  function turnKey(s) { return s.uuid ? "u:" + s.uuid : s.at ? "a:" + s.at : "i:" + s.turn; }
  function sameTurn(a, b) { return a?.agent === b.agent && turnKey(a) === turnKey(b); }
  function favOf(src, text) {
    return list().find(r => r.type === "msg" && sameTurn(r.src, src) && r.src.role === src.role &&
      (r.src.message ? r.src.message === src.message : r.text === text.trimEnd())) || null;
  }
  const savedViews = new Map();
  function savedView(aid, modes) {
    const key = aid + ":" + modes.join(",");
    let cached = savedViews.get(key);
    if (cached?.revision === revision) return cached;
    const turns = new Map(), keys = new Set();
    for (const rec of list()) {
      if (rec.src?.agent !== aid || !modes.includes(rec.type)) continue;
      const turn = turnKey(rec.src), message = rec.src.message || (rec.src.role === "assistant" ? "" : "ask");
      const identity = JSON.stringify([turn,message || rec.text]);
      if (keys.has(identity)) continue;
      keys.add(identity);
      if (!turns.has(turn)) turns.set(turn,[]);
      turns.get(turn).push(rec);
    }
    function order(rec) {
      const message = rec.src.message || "";
      if (message.startsWith("prompt-")) return Number(message.slice(7));
      return rec.src.role === "assistant" ? 2000000 + (Number(message.slice(6)) || 0) : 1000000;
    }
    for (const rows of turns.values()) rows.sort((a,b) => order(a) - order(b));
    cached = {revision, turns, count:keys.size};
    savedViews.set(key,cached);
    return cached;
  }
  function savedRows(aid, modes, turn, index) {
    return savedView(aid,modes).turns.get(turnKey({uuid:turn.uuid,at:turn.at,turn:index})) || [];
  }
  function delivered(aid, q, turn, message) {
    const key = queueKey(q,[q]);
    for (const record of list()) {
      if (record.src?.agent !== aid || record.src.uuid !== key) continue;
      record.src = {...record.src, uuid:turn.uuid || "", at:turn.at, message};
      put(record);
    }
  }
  function flagsFor(agentId) { return list().filter(r => r.type === "flag" && r.src?.agent === agentId); }
  function flagOf(src) {
    return flagsFor(src.agent).find(r => sameTurn(r.src, src) &&
      (r.src.message === src.message || (!r.src.message && src.message === "ask")));
  }
  function flagIndex(agentId) {
    return {flags:savedView(agentId,["flag"]).turns, favorites:savedView(agentId,["msg"]).turns};
  }
  function paintFlags(block, turn, index) {
    const key = turnKey(turn), flags = index.flags.get(key), favorites = index.favorites.get(key);
    const peer = peerMessage(turn.ask) || turn.leadingPrompts?.some(p => peerMessage(p.ask));
    block.classList.toggle("vs-flag", !!flags?.some(r => !r.src.message));
    const decorated = !!(flags || favorites || peer);
    if (!decorated && !block.hasAttribute("data-decorated-messages")) return;
    block.toggleAttribute("data-decorated-messages", decorated);
    for (const row of block.querySelectorAll("[data-message]")) {
      const id = row.dataset.message, prompt = id === "ask" ? turn :
        id.startsWith("prompt-") ? turn.leadingPrompts?.[Number(id.slice(7))] : null;
      row.toggleAttribute("data-peer-message", !!peer && peerMessage(prompt?.ask));
      row.classList.toggle("message-flagged", !!flags?.some(r => r.src.message === id));
      row.toggleAttribute("data-favorite", !!favorites?.some(r => r.src.message ? r.src.message === id :
        r.src.role === "assistant" ? id.startsWith("reply-") && r.text === (turn.parts?.[Number(id.slice(6))]?.text ?? turn.answer)?.trimEnd() :
        r.text === prompt?.ask?.trimEnd()));
    }
  }
  var catalog = window.TSU_CONNECTORS.list();
  var sourceKeys = { "claude-code": "cc", codex: "cx", teyvat: "ty", paimon: "pm" };
  var KIND = Object.fromEntries(catalog.map(function (c) { return [sourceKeys[c.id] || c.id, c.name]; }));
  var when = function (ms) { if (!ms) return ""; var d = new Date(ms); return t((d.getMonth() + 1) + "月" + d.getDate() + "日 ", d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + " ") + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); };
  var srcLine = function (r) { var s = r.src || {}; return [KIND[s.kind] || "", s.title ? "「" + s.title + "」" : "", s.at ? when(s.at) : ""].filter(Boolean).join(" · "); };
  // 复制为引用：原文一行行 > 引起来，下面一行出处（连接器、会话、时间、会话 id）——贴到别的对话、笔记里也知道从哪来
  function quoteBody(text) {
    return String(text || "").replace(/\r\n?/g, "\n").split("\n").map(line => "> " + line).join("\n");
  }
  function quoteInto(pane, message) {
    pane.focus();
    const imageTag = i => t("〔图片 " + i + "〕", "[Image attachment " + i + "]");
    const text = message.text.replace(/\[Image #(\d+)\]/g, (_, i) => imageTag(i)) ||
      (message.images || []).map((im, i) => imageTag(im.no || i + 1)).join(" ");
    if (!text.trim()) return;
    if (pane.program?.addCite) {
      pane.program.addCite(text, message);
      return;
    }
    const ta = pane.program?.gui ? pane.el.querySelector(".gv textarea") :
      pane.compAway?.() ? document.activeElement : pane.ta;
    if (!(ta instanceof HTMLTextAreaElement)) return;
    const gap = !ta.value || ta.value.endsWith("\n\n") ? "" : ta.value.endsWith("\n") ? "\n" : "\n\n";
    const quote = gap + quoteBody(text) + "\n\n";
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
    if (!document.execCommand("insertText", false, quote)) {
      ta.setRangeText(quote, ta.value.length, ta.value.length, "end");
      ta.dispatchEvent(new Event("input", {bubbles:true}));
    }
  }
  function reference(r) {
    var s = r.src || {}, q = quoteBody(r.text);
    return q + "\n> — " + [srcLine(r), s.session ? "session " + s.session : "", s.cwd || ""].filter(Boolean).join(" · ");
  }
  // 跳到原处：打开那段会话（开着就切过去）、找到那一问（Claude Code 的不在读进来的那段里：从它前面一点重新读）、滚过去、亮一下
  function jump(r, tw) {
    var s = r.src || {}, aid = s.agent;
    if (!aid) return;
    tw = tw || (window.TSU_TERM && TSU_TERM.front ? TSU_TERM.front() : null);
    if (!tw) return;
    var paneOf = function () { var hit = null; (tw.ws.all ? tw.ws.all() : []).forEach(function (p) { if (!hit && p.program && p.program.agentId === aid) hit = p; }); return hit; };
    if (!paneOf()) {
      if (/^cc:/.test(aid) && tw.side && tw.side.viewCC) tw.side.viewCC(s.session || aid.slice(3));
      else if (window.TSU_TERM && TSU_TERM.agent) TSU_TERM.agent(aid);
    } else { var p0 = paneOf(); if (tw.ws.show) tw.ws.show(p0); else if (tw.ws.activate) tw.ws.activate(p0); }
    var needle = String(r.text || "").replace(/\s+/g, " ").trim().slice(0, 40), loaded = false, n = 0;
    (function go() {
      var p = paneOf(), rt = null;
      try { rt = window.TSU_AGENTS ? TSU_AGENTS.runtime(aid) : null; } catch (e) { rt = null; }
      if (s.message?.startsWith("pending-") && p) {
        const row = p.el.querySelector('[data-message="' + CSS.escape(s.message) + '"]');
        if (row) { row.scrollIntoView({block:"center"}); return; }
      }
      var turns = rt && rt.session ? rt.session().turns || [] : [], tn = null;
      if (s.uuid) tn = turns.filter(function (x) { return x.uuid === s.uuid; })[0] || (rt && rt.turnOf ? rt.turnOf(s.uuid) : null);
      if (!tn && s.at) tn = turns.filter(function (x) { return x.at === s.at; })[0];
      if (!tn && s.turn != null && !s.uuid) tn = turns[s.turn];
      if (p && tn && p.program?.reveal?.(tn, r.type === "clip" ? needle : "", 1, r.type === "clip" ? String(r.text || "").slice(0, 200) : "")) {
        if (s.message) {
          const block = Array.from(p.el.querySelectorAll(".out > .blk, .gv-turn")).find(el => el._t === tn);
          block?.querySelector('[data-message="' + CSS.escape(s.message) + '"]')?.scrollIntoView({block:"center"});
        }
        return;
      }
      if (!tn && !loaded && rt && rt.reveal && s.uuid && n > 4) { loaded = true; rt.reveal(s.uuid, s.offset || 0); } // 不在读进来的那段里
      if (++n < 60) setTimeout(go, 150);
    })();
  }
  // 插进正在用的那个输入框（终端界面的 p.ta、图形界面自己的 insertText）
  function insert(r, tw) {
    tw = tw || (window.TSU_TERM && TSU_TERM.front ? TSU_TERM.front() : null);
    var p = tw && tw.ws && tw.ws.active, prog = p && p.program, txt = reference(r) + "\n\n";
    if (prog && prog.insertText) return prog.insertText(txt);
    if (p && p.ta) { p.ta.focus(); document.execCommand("insertText", false, txt); return true; }
    return false;
  }
  window.TSU_CLIPS = {
    peerMessage, savedView, savedRows, delivered, pendingAttrs, queueKey, messageAt, flagOf, flagIndex, paintFlags, sourceKind: sourceKind, list: list, get: function (id) { return all[id] || null; }, add: add, remove: remove, remote: remote, flagsFor: flagsFor, favOf: favOf,
    setNote: function (id, note) { var r = all[id]; if (!r) return; r.note = String(note || ""); r.edited = Date.now(); put(r); },
    quoteInto, reference: reference, jump: jump, insert: insert, srcLine: srcLine, when: when,
    watch: function (f) { subs.push(f); return function () { subs = subs.filter(function (g) { return g !== f; }); }; },
  };

  // ======== 「收藏」App ========
  var S = window.STUDIO;
  if (!S || !S.pages || !S.openPage) return;
  var LOGO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M12 3.6l2.55 5.17 5.7.83-4.13 4.02.98 5.68L12 16.62l-5.1 2.68.98-5.68L3.75 9.6l5.7-.83z"/></svg>';
  var FLAG = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 14V2.5"/><path d="M3.5 3h8.2l-1.8 3 1.8 3H3.5" fill="currentColor" fill-opacity=".25"/></svg>';
  var IC = {
    all: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="M8 2.2l1.75 3.55 3.9.57-2.83 2.76.67 3.89L8 11.13l-3.49 1.84.67-3.89L2.35 6.32l3.9-.57z"/></svg>',
    user: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z"/></svg>',
    reply: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><path d="M3 4h10M3 7h10M3 10h7M3 13h4"/></svg>',
    flag: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 14V2.5"/><path d="M3.5 3h8.2l-1.8 3 1.8 3H3.5"/></svg>',
    jump: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 2.5h4v4M13.5 2.5L7.8 8.2M12 9.5v3a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3"/></svg>',
    back: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.5L5.5 8l4.5 4.5"/></svg>',
  };
  var KINDS = Object.keys(KIND);
  var logoOf = function (k) { var L = window.TSU_LOGOS || {}; return k === "cc" ? L.claude || "" : k === "cx" ? L.codex || "" : k === "pm" ? L.paimon || "" : k === "ty" ? L.teyvat || "" : L[k] || ""; };
  var roleOf = function (r) { return r.type === "flag" ? "flag" : (r.src && r.src.role) === "user" ? "user" : "reply"; };
  // agent 的回答：同对话里那样画（终端的样子：代码块上色、折行对齐），用对话的 Markdown 渲染（同 live.js / dash.js），不自己糊一套 HTML
  var termLight = function () { try { return !!(window.TSU_TERM && TSU_TERM.termLight && TSU_TERM.termLight()); } catch (e) { return false; } };
  var termLines = function (md, width) {
    var light = termLight(), theme = light ? "light" : "dark", w = width || 84, lines;
    try { lines = window.TSU_MD && TSU_MD.lines ? TSU_MD.lines(md, { width: w, theme: theme }) : (window.TTU && TTU.markdownLines ? TTU.markdownLines(md, { width: w, theme: theme }) : String(md || "").split("\n")); }
    catch (e) { lines = String(md || "").split("\n"); }
    return lines;
  };
  var termAsk = function (text) { // 你说的话：同对话里（灰底，字白）
    return '<div class="fv-term"><pre class="term terminal-style-ui"><span class="ask">' + esc(text) + "</span></pre></div>";
  };
  var Q = { q: sessionStorage.getItem("vs-favorites-query") || "", f: "", sel: "" }; // f：全部 "" / user / reply / flag / kind:cc …（来源）；sel：选中的那一条
  var hosts = [];
  function filtered() {
    var q = Q.q.trim().toLowerCase();
    return list().filter(function (r) {
      var s = r.src || {};
      if (Q.f === "user" || Q.f === "reply" || Q.f === "flag") { if (roleOf(r) !== Q.f) return false; }
      else if (/^kind:/.test(Q.f)) { var k = Q.f.slice(5); if (k === "other") { if (!s.kind || KINDS.indexOf(s.kind) >= 0) return false; } else if (s.kind !== k) return false; }
      return !q || [r.text, r.note, s.title, s.cwd, s.label, savedDevice(r)].join(" ").toLowerCase().indexOf(q) >= 0;
    });
  }
  function navHtml() {
    var L = list(), n = function (f) { return L.filter(f).length; };
    var row = function (f, ic, label, c) { return '<button type="button" class="fv-nv' + (Q.f === f ? " on" : "") + '" data-f="' + f + '"><i>' + ic + "</i><span>" + esc(label) + "</span><em>" + c + "</em></button>"; };
    var rows = KINDS.map(function (k) { var c = n(function (r) { return (r.src || {}).kind === k; }); return row("kind:" + k, logoOf(k) || IC.reply, KIND[k], c); });
    var other = n(function (r) { var k = (r.src || {}).kind; return k && KINDS.indexOf(k) < 0; }); // 不认识的新连接器：归到「其他」
    if (other) rows.push(row("kind:other", IC.reply, t("其他", "Other"), other));
    var kinds = rows.join("");
    return row("", IC.all, t("全部", "All"), L.length) + row("user", IC.user, t("你的消息", "Your messages"), n(function (r) { return roleOf(r) === "user"; })) +
      row("reply", IC.reply, t("回复", "Replies"), n(function (r) { return roleOf(r) === "reply"; })) + row("flag", IC.flag, t("标记", "Flags"), n(function (r) { return r.type === "flag"; })) +
      (kinds ? '<div class="fv-nvh">' + esc(t("来源", "Sources")) + "</div>" + kinds : "");
  }
  var kindName = function (s) { return KIND[s.kind] || (s.kind ? s.kind : t("其他", "Other")); };
  function savedDevice(r) { return r.dev || t("未知设备", "Unknown device"); }
  function cardHtml(r) {
    var s = r.src || {}, ro = roleOf(r), preview = (r.text || "").slice(0, 600);
    var body = ro === "flag" ? '<div class="fv-flag"><i>' + FLAG + "</i><span>" + esc(preview || s.label || t("一处标记", "A flag")) + "</span></div>" :
      ro === "user" ? termAsk(preview) : '<div class="fv-term" data-preview><pre class="term terminal-style-ui"></pre></div>' ;
    return '<article class="fv-card' + (Q.sel === r.id ? " on" : "") + '" data-id="' + esc(r.id) + '" tabindex="-1">' +
      '<header><span class="fv-lg">' + (logoOf(s.kind) || "") + '</span><b>' + esc(s.title || kindName(s)) + '</b><span class="fv-device" title="' + esc(savedDevice(r)) + '">' + esc(savedDevice(r)) + "</span><time>" + esc(when(r.created)) + "</time></header>" +
      '<div class="fv-prev">' + body + "</div>" +
      (r.note ? '<div class="fv-cnote">' + esc(r.note) + "</div>" : "") + "</article>";
  }
  function detailHtml(r) {
    if (!r) return "";
    var s = r.src || {}, ro = roleOf(r);
    var row = function (k, v) { return v ? "<dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd>" : ""; };
    var body = ro === "flag" ? '<div class="fv-flag big"><i>' + FLAG + "</i><span>" + esc(r.text || s.label || "") + "</span></div>" :
      '<div class="fv-full">' + (ro === "user" ? termAsk(r.text) : '<div class="fv-term"><pre class="term terminal-style-ui"></pre></div>') + "</div>";
    var mi = S.menuIcons();
    function action(key, label, icon) {
      return '<button type="button" data-a="' + key + '" title="' + esc(label) + '" aria-label="' + esc(label) + '">' + icon + '<span>' + esc(label) + '</span></button>';
    }
    return '<div class="fv-dt"><button type="button" class="fv-back" data-a="back">' + IC.back + "<span>" + esc(t("收藏", "Favorites")) + "</span></button>" +
      '<header class="fv-dh"><span class="fv-lg">' + (logoOf(s.kind) || "") + '</span><div class="fv-heading"><b>' + esc(s.title || kindName(s)) + "</b><span>" +
      esc([kindName(s), savedDevice(r), s.at ? when(s.at) : ""].filter(Boolean).join(" · ")) + '</span></div><div class="fv-acts">' +
      action("jump", t("跳到原处", "Go to source"), IC.jump) +
      action("ref", t("复制为引用", "Copy as quote"), '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M6 4H3v5h3V7H4m9-3h-3v5h3V7h-2"/></svg>') +
      action("copy", t("复制", "Copy"), '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="5" y="5" width="8" height="9" rx="1.3"/><path d="M10.5 3.5v-1h-8v9H4"/></svg>') + action("del", ro === "flag" ? t("取消标记", "Remove flag") : t("取消收藏", "Remove"), mi.bookmark) +
      "</div></header>" + body +
      '<div class="fv-note" role="textbox" aria-multiline="true" aria-label="' + esc(t("备注", "Note")) + '" contenteditable="plaintext-only" data-note="' + esc(r.id) + '" data-ph="' + esc(t("备注", "Note")) + '">' + esc(r.note || "") + "</div>" +
      '<dl class="fv-meta">' + row(t("会话", "Session"), s.title) + row(t("目录", "Folder"), s.cwd) + row(t("时间", "Time"), s.at ? when(s.at) : "") + row(t("收藏于", "Saved"), when(r.created)) + "</dl></div>";
  }
  function columnsOf(pre) {
    var style = getComputedStyle(pre), cell = parseFloat(style.getPropertyValue("--ttu-cell")) || parseFloat(style.fontSize) * 0.6;
    return Math.max(1, Math.floor((pre.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)) / cell));
  }
  function fitCards(view) {
    var cards = view.list.querySelectorAll("[data-preview]");
    if (!cards.length || !cards[0].clientWidth) return;
    var width = columnsOf(cards[0].firstElementChild);
    view.cardWidth = width;
    cards.forEach(function (wrap) {
      if (wrap._columns === width) return;
      wrap._columns = width;
      var record = all[wrap.closest(".fv-card").dataset.id];
      var lines = termLines((record.text || "").slice(0, 600), width).slice(0, 12);
      var light = termLight();
      wrap.classList.toggle("tl", light);
      wrap.firstElementChild.innerHTML = window.TTU ? TTU.ansiToHtml(lines.join("\n"), light ? "light" : "dark", { widthOf: TTU.visibleWidth, links: true }) : esc(lines.join("\n"));
    });
  }
  function fitReply(view) {
    var r = view.record;
    if (!r || roleOf(r) !== "reply") return;
    var pre = view.detail.querySelector(".fv-full pre");
    if (!pre || !pre.clientWidth) return;
    var style = getComputedStyle(pre), columns = columnsOf(pre);
    if (view.columns === columns) return;
    view.columns = columns;
    if (view.observer) view.observer.disconnect();
    var light = termLight(), theme = light ? "light" : "dark";
    pre.parentNode.classList.toggle("tl", light);
    var lines = termLines(r.text, columns);
    var lineHeight = parseFloat(style.lineHeight);
    pre.replaceChildren();
    function draw(block) {
      var start = Number(block.dataset.line);
      var part = lines.slice(start, start + 16).join("\n");
      block.innerHTML = window.TTU ? TTU.ansiToHtml(part, theme, { widthOf: TTU.visibleWidth, links: true }) : esc(part);
    }
    view.observer = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { draw(entry.target); observer.unobserve(entry.target); }
      });
    }, { root: view.detail, rootMargin: "160px 0px" });
    for (var i = 0; i < lines.length; i += 16) {
      var block = document.createElement("span");
      block.className = "fv-lines";
      block.dataset.line = i;
      block.style.height = Math.min(16, lines.length - i) * lineHeight + "px";
      pre.appendChild(block);
      if (i === 0 && view.detail.scrollTop < view.detail.clientHeight) draw(block);
      else view.observer.observe(block);
    }
  }
  function paint(host) {
    var view = host._favorites;
    if (!view) {
      host.innerHTML = '<div class="fv"><aside class="fv-nav"><header><h1>' + esc(t("收藏", "Favorites")) +
        '</h1><button type="button" data-a="sidebar">' + S.menuIcons().sideL + '</button></header><nav class="fv-nvs"></nav></aside><section class="fv-list"><header class="fv-list-tools"><nav class="fv-path" aria-label="' + esc(t("面包屑", "Breadcrumb")) + '"></nav><input class="fv-q" type="search" placeholder="' +
        esc(t("搜索", "Search")) + '"></header><div class="fv-cards"></div></section><section class="fv-detail"></section></div>';
      view = host._favorites = { root: host.firstElementChild, list: host.querySelector(".fv-cards"), detail: host.querySelector(".fv-detail") };
      host.querySelector(".fv-q").value = Q.q;
      view.resize = new ResizeObserver(function () { fitCards(view); fitReply(view); });
      view.resize.observe(view.detail); view.resize.observe(view.list);
      sidebar(host, localStorage.getItem("vs-favorites-sidebar") === "closed");
    }
    if (view.revision !== revision || view.filter !== Q.f || view.query !== Q.q) {
      var items = filtered();
      if (view.revision !== revision || view.filter !== Q.f) {
        host.querySelector(".fv-nvs").innerHTML = navHtml();
        var selected = host.querySelector(".fv-nvs .on span");
        var crumbs = [t("收藏", "Favorites")];
        if (Q.f.startsWith("kind:")) crumbs.push(t("来源", "Sources"));
        crumbs.push(selected ? selected.textContent : t("全部", "All"));
        host.querySelector(".fv-path").innerHTML = '<button type="button" data-f="">' + esc(crumbs.shift()) +
          '</button>' + crumbs.map(function (name) { return '<i aria-hidden="true">›</i><span>' + esc(name) + '</span>'; }).join("");
      }
      if (items.length && view.revision === revision) {
        // Filtering preserves the order of saved messages and their rendered TUI cells.
        var matches = new Set(items.map(function (r) { return r.id; }));
        Array.from(view.list.children).forEach(function (node) { if (!matches.has(node.dataset.id)) node.remove(); });
        var nextCard = view.list.firstElementChild;
        items.forEach(function (r) {
          if (nextCard && nextCard.dataset.id === r.id) nextCard = nextCard.nextElementSibling;
          else if (nextCard) nextCard.insertAdjacentHTML("beforebegin", cardHtml(r));
          else view.list.insertAdjacentHTML("beforeend", cardHtml(r));
        });
      } else {
        view.list.innerHTML = items.length ? items.map(cardHtml).join("") : '<div class="fv-empty">' +
          (list().length ? esc(t("没有符合的", "Nothing matches")) : '<i>' + LOGO + '</i><b>' + esc(t("暂无收藏", "No favorites yet")) + '</b>') + '</div>';
      }
      fitCards(view);
      view.revision = revision; view.filter = Q.f; view.query = Q.q;
    }
    var r = all[Q.sel];
    view.root.classList.toggle("has-sel", !!r);
    if (view.selected !== Q.sel) {
      var old = view.list.querySelector(".on"), next = r && view.list.querySelector('[data-id="' + CSS.escape(Q.sel) + '"]');
      if (old) old.classList.remove("on");
      if (next) next.classList.add("on");
    }
    if (view.record !== r || view.note !== (r && r.note) || view.selected !== Q.sel) {
      if (view.detail.contains(document.activeElement) && document.activeElement.matches("[data-note]")) return;
      if (view.observer) view.observer.disconnect();
      view.detail.innerHTML = detailHtml(r);
      if (view.selected !== Q.sel) view.detail.scrollTop = 0;
      view.record = r; view.note = r && r.note; view.selected = Q.sel;
      view.columns = 0; fitReply(view);
    }
  }
  function sidebar(host, collapsed) {
    host.firstElementChild.classList.toggle("nav-closed", collapsed);
    var search = host.querySelector(".fv-q");
    if (collapsed) host.querySelector(".fv-list-tools").appendChild(search);
    else host.querySelector(".fv-nav").insertBefore(search, host.querySelector(".fv-nvs"));
    var button = host.querySelector('[data-a="sidebar"]');
    button.setAttribute("aria-expanded", String(!collapsed));
    button.title = collapsed ? t("展开边栏", "Expand sidebar") : t("折叠边栏", "Collapse sidebar");
    button.setAttribute("aria-label", button.title);
  }
  function wire(host, P) {
    function searchChanged(event) {
      var input = event.target;
      if (!input.matches(".fv-q") || event.isComposing || Q.q === input.value) return;
      Q.q = input.value;
      sessionStorage.setItem("vs-favorites-query", Q.q);
      paint(host);
    }
    host.addEventListener("input", searchChanged);
    host.addEventListener("compositionend", searchChanged);
    host.addEventListener("focusout", function (e) { var n = e.target.closest && e.target.closest("[data-note]"); if (n) { var r = all[n.dataset.note]; if (r && (r.note || "") !== n.textContent) window.TSU_CLIPS.setNote(r.id, n.textContent); setTimeout(function () { paint(host); }, 0); } });
    host.addEventListener("keydown", function (e) {
      var n = e.target.closest && e.target.closest("[data-note]");
      if (n) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); n.blur(); } return; }
      if (e.target.closest("button, input, a")) return;
      var items = filtered(), i = items.map(function (r) { return r.id; }).indexOf(Q.sel);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); var j = Math.max(0, Math.min(items.length - 1, i + (e.key === "ArrowDown" ? 1 : -1))); if (items[j]) { Q.sel = items[j].id; paint(host); var c = host.querySelector('.fv-card[data-id="' + Q.sel + '"]'); if (c) c.scrollIntoView({ block: "nearest" }); } }
      else if (e.key === "Enter" && Q.sel && all[Q.sel]) jump(all[Q.sel], P.win);
    });
    host.addEventListener("click", function (e) {
      var toggle = e.target.closest('[data-a="sidebar"]');
      if (toggle) {
        var closed = toggle.getAttribute("aria-expanded") === "true";
        sidebar(host, closed);
        localStorage.setItem("vs-favorites-sidebar", closed ? "closed" : "open");
        return;
      }
      var nv = e.target.closest("[data-f]");
      if (nv) { Q.f = nv.dataset.f; if (Q.sel && !filtered().some(function (item) { return item.id === Q.sel; })) Q.sel = ""; return paint(host); }
      var card = e.target.closest(".fv-card");
      if (card) { Q.sel = card.dataset.id; paint(host); host.focus({ preventScroll: true }); return; }
      var b = e.target.closest("[data-a]");
      if (!b) return;
      var a = b.dataset.a, r = Q.sel ? all[Q.sel] : null;
      if (a === "back") { Q.sel = ""; return paint(host); }
      if (!r) return;
      var copy = function (s) { if (navigator.clipboard) navigator.clipboard.writeText(s).catch(function () { if (window.nadosNative) nadosNative.call("clipboard.write", { text: s }).catch(function () {}); }); b.classList.add("done"); setTimeout(function () { b.classList.remove("done"); }, 900); };
      if (a === "jump") return jump(r, P.win);
      if (a === "ref") return copy(reference(r));
      if (a === "copy") return copy(r.text || "");
      if (a === "del") { remove(r.id); Q.sel = ""; return; }
    });
    host.addEventListener("dblclick", function (e) { var card = e.target.closest(".fv-card"); if (card && all[card.dataset.id]) jump(all[card.dataset.id], P.win); });
  }
  S.pages.clips = {
    title: function () { return t("收藏", "Favorites"); },
    address: function () { return "favorites.local.paimon"; },
    focus: function (host) { if (!host.contains(document.activeElement)) host.focus({ preventScroll: true }); },
    icon: function () { return LOGO; },
    render: function (host, P, arg, V) {
      host.classList.add("st-pg-clips");
      if (!host.hasAttribute("tabindex")) host.tabIndex = -1;
      if (!V.inited) { V.inited = true; wire(host, P); hosts.push(host); }
      paint(host);
    },
  };
  window.TSU_CLIPS.watch(function () { hosts = hosts.filter(function (h) { return h.isConnected; }); hosts.forEach(paint); });
  if (S.apps && S.apps.add) S.apps.add({
    id: "clips", builtin: true, name: function () { return t("收藏", "Favorites"); },
    desc: function () { return t("对话里收藏的消息和标记", "Messages and flags saved from conversations"); },
    logo: function () { return LOGO; },
    find: function (tw) { var hit = null; (tw && tw.ws && tw.ws.all ? tw.ws.all() : []).forEach(function (p) { if (!hit && p.program && p.program.page === "clips") hit = p; }); return hit; },
    open: function (tw) { return S.openPage(tw, "clips", ""); },
  });
})();
