// apps.js —— 「App」：活动栏上面那一组的最后一个按钮，点一下从旁边弹出一块（同「开始」菜单：按内容的高度，不是整条侧栏），再点一下、点别处、按 Esc 收起；一格一个 App
//   一份登记表，同连接器、扩展：id、名字、图标、find(tw)（开着的那一页，没有是 null）、open(tw, fresh)、ok()（这台设备上能不能用）；
//   内置的现在三个：访达（dash.js 的 explorer 页：「文件」「Agent」两边，记住上次那一边）、终端（新开一个 shell 标签页，不进任何 agent）、浏览器（webview.js）。
//   以后加的走 STUDIO.apps.add({ … })，弹出来的那块、命令面板跟着有。图标同活动栏上对应的那个（Agent Finder ↔ Agents 的 ✦，File Finder ↔ 文件）
(function () {
  "use strict";
  var S = window.STUDIO;
  if (!S || !S.addView || !S.openPage) return;
  var I18N = window.TSU_I18N;
  var t = function (zh, en) { return I18N && I18N.lang && I18N.lang() === "en" ? en : zh; };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var T = function () { return window.TSU_TERM; };
  var front = function () { return T() && T().front ? T().front() : null; };
  var iosApp = function () { return !!(window.vsApp && window.webkit && webkit.messageHandlers && webkit.messageHandlers.vsApp); };

  // ---- 活动栏上的图标（24 格）：三行三列的点 ----
  var ICON24 = (function () {
    var d = "";
    [5.5, 12, 18.5].forEach(function (y) { [5.5, 12, 18.5].forEach(function (x) { d += '<circle cx="' + x + '" cy="' + y + '" r="1.8"/>'; }); });
    return '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none">' + d + "</svg>";
  })();

  // ---- App 的图标：同活动栏上对应的那个（24 格细线）——Agent Finder 用 Agents 的 ✦、File Finder 用「文件」的两张纸 ----
  var LI = function (b) { return function () { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + b + "</svg>"; }; };
  var LOGO = {
    // 访达：照 macOS 的访达图标——眼睛短、一样高（左 8.25、右 15.2，同它的位置），侧脸的额头、鼻子、下巴、笑的弧线照它的轮廓
    finder: function () { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M14.6 3.6C12.7 5.1 11.6 6.6 11.3 8.4L10.5 12.7l1.6.6c0 1.6.1 2.9.5 3.9.4 1.1.7 2.1 1 3.2"/><path d="M8.25 9.25v.7M15.2 9.25v.7"/><path d="M7.4 15c2.9 2.1 6 2.1 8.95-.1"/></svg>'; },
    agents: LI('<path d="M10 4.5C10.5 9.2 12.8 11.5 17.5 12C12.8 12.5 10.5 14.8 10 19.5C9.5 14.8 7.2 12.5 2.5 12C7.2 11.5 9.5 9.2 10 4.5Z"/><path d="M18.5 2.8C18.7 4.6 19.4 5.3 21.2 5.5C19.4 5.7 18.7 6.4 18.5 8.2C18.3 6.4 17.6 5.7 15.8 5.5C17.6 5.3 18.3 4.6 18.5 2.8Z"/>'),
    files: LI('<path d="M9.5 3.5h5.2l4.3 4.3v8.7a1.5 1.5 0 0 1-1.5 1.5h-8a1.5 1.5 0 0 1-1.5-1.5V5a1.5 1.5 0 0 1 1.5-1.5z"/><path d="M14.5 3.7v3.1a1 1 0 0 0 1 1h3.3"/><path d="M5 7.5v11.2a1.8 1.8 0 0 0 1.8 1.8H15"/>'),
    term: LI('<rect x="2.7" y="4.2" width="18.6" height="15.6" rx="2.7"/><path d="M7 9.3l3 2.7-3 2.7M12.6 15.2h4.5"/>'),
    web: LI('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.7 2.7 3.9 5.7 3.9 9s-1.2 6.3-3.9 9M12 3C9.3 5.7 8.1 8.7 8.1 12s1.2 6.3 3.9 9"/>'),
  };

  // ---- 登记表 ----
  var APPS = [];
  function paintAll() { if (pop && popFor) openPop(popTw, popFor); if (typeof dockPaint === "function") dockPaint(); } // 登记表变了：开着的那块、程序坞重画
  // 这个窗口里开着的、test(program) 为真的那一页（几组编辑器都找）
  function findTab(tw, test) {
    var hit = null;
    if (!tw || !tw.ws) return null;
    (tw.ws.all ? tw.ws.all() : []).forEach(function (p) { if (!hit && p.program && test(p.program)) hit = p; });
    return hit;
  }
  function reveal(tw, p) { if (tw.ws.show) tw.ws.show(p); else tw.ws.activate(p); p.focus(); return p; }
  function newTab(tw, page, arg) { var P = tw.ws.active; return tw.ws.newTab({ sh: { cwd: P && P.shell && P.shell.cwd ? P.shell.cwd() : "" }, page: page, arg: arg }); }
  // explorer 这一页是哪个 App：地址是 finder.local.paimon… 的是 File Finder，别的是 Agent Finder
  var finderKind = function (arg) { var ex = S.pages && S.pages.explorer; return ex && ex.address && /^finder\./.test(ex.address(arg || "")) ? "files" : "agents"; };
  function add(a) {
    if (!a || !a.id) return;
    APPS = APPS.filter(function (x) { return x.id !== a.id; }).concat([a]);
    if (S.command) S.command("app." + a.id, { title: function () { return t("打开 ", "Open ") + nameOf(a); }, run: function (tw) { openApp(a, tw || front()); } });
    paintAll();
  }
  var nameOf = function (a) { return typeof a.name === "function" ? a.name() : a.name; };
  var descOf = function (a) { return typeof a.desc === "function" ? a.desc() : a.desc || ""; };
  var okOf = function (a) { return !a.ok || a.ok(); };
  function openApp(a, tw, fresh) {
    tw = tw || front();
    if (!tw || !okOf(a)) return null;
    var p = !fresh && !a.always && a.find ? a.find(tw) : null; // always：每次都新开一个（终端）
    return p ? reveal(tw, p) : a.open(tw, !!fresh);
  }

  add({
    id: "finder", builtin: true, name: function () { return t("访达", "Finder"); }, logo: LOGO.finder,
    find: function (tw) { return findTab(tw, function (pr) { return pr.page === "explorer" && finderKind(pr.arg) === "files"; }); },
    open: function (tw, fresh) {
      return fresh ? newTab(tw, "explorer", "~") : S.openPage(tw, "explorer", "~");
    },
  });
  add({
    id: "terminal", launcher: false, builtin: true, always: true, name: function () { return t("终端", "Terminal"); }, logo: LOGO.term,
    desc: function () { return okOf(this) ? t("新的 shell 标签页", "A new shell tab") : t("连接 Mac 后可用", "Available after connecting a Mac"); },
    ok: function () { return !!window.TSU_LOCAL; },
    find: function (tw) { return findTab(tw, function (pr) { return !!pr.pty; }); },
    // 有名字的终端（terms.js，同 tmux）：先在 Agents 视图的「终端」里输名字（同新建文件夹，回车就开）；那里用不了时直接开一个（名字是「终端 N」，之后能改）。
    //   从当前这个终端的目录开（同 iTerm 的新标签页）；不是终端就从家目录
    open: function (tw, fresh) {
      if (!fresh && tw.side && tw.side.newTerm && window.TSU_TERMS) return tw.side.newTerm();
      var P = tw.ws.active, L = window.TSU_LOCAL, i = L && L.info && L.info();
      var cwd = P && P.program && P.program.pty && P.shell && P.shell.cwd ? P.shell.cwd() : (i && i.home) || "";
      return tw.ws.newTab({ sh: { cwd: cwd, pty: true } });
    },
  });
  add({
    id: "browser", launcher: false, builtin: true, name: function () { return t("浏览器", "Browser"); }, logo: LOGO.web,
    desc: function () { return t("在标签页中打开网页", "Web pages in a tab"); },
    find: function (tw) { return findTab(tw, function (pr) { return pr.page === "web"; }); },
    // iPhone / iPad App：先开一页带地址栏的空白页，输了网址交给 App 自己的 Safari 视图（webview.js）
    open: function (tw, fresh) { return fresh || iosApp() ? newTab(tw, "web", "") : S.openBrowser ? S.openBrowser(tw) : S.openPage(tw, "web", ""); },
  });

  // ======== 弹出来的那块（同「开始」菜单）：点活动栏上的按钮开 / 关（不是指上去就弹）；开在按钮旁边：
  //   活动栏竖着在左边——按钮右边、顶边对齐按钮；在右边（主侧栏移到右侧）——按钮左边；横着（顶部 / 底部 / 标题栏里）——按钮下面（底部时上面）
  var pop = null, popFor = null, popTw = null;
  var byId = function (id) { return APPS.filter(function (a) { return a.id === id; })[0] || null; };
  function closePop(back) { if (pop) { pop.remove(); pop = null; } if (popFor) { popFor.classList.remove("apv-on"); if (back) popFor.focus(); } popFor = null; }
  function place(el, anchor) {
    var r = anchor.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, bar = anchor.parentNode && anchor.parentNode.getBoundingClientRect ? anchor.parentNode.getBoundingClientRect() : r;
    var flat = bar.width > bar.height * 1.5, x, y, cls = "";
    if (flat) { x = r.left; y = r.top > innerHeight / 2 ? r.top - h - 6 : r.bottom + 6; cls = y < r.top ? "up" : "down"; }
    else if (r.left + r.width / 2 > innerWidth / 2) { x = r.left - w - 8; y = r.top; cls = "left"; }
    else { x = r.right + 8; y = r.top; }
    el.style.left = Math.round(Math.max(8, Math.min(innerWidth - w - 8, x))) + "px";
    el.style.top = Math.round(Math.max(8, Math.min(innerHeight - h - 8, y))) + "px";
    if (cls) el.classList.add(cls);
  }
  window.addEventListener("load", function () {
    add({id:"history", builtin:true, name:() => t("历史记录", "History"),
      logo: LI('<path d="M3 10a9 9 0 1 1 1.6 7M3 4.5V10h5.5M12 7v5l3.5 2"/>'),
      find:tw => findTab(tw, pr => pr.page === "history"),
      open:tw => newTab(tw, "history", null)});
  });
  function launcherApps() { return APPS.filter(function (a) { return a.launcher !== false; }); }
  function tiles() { return pop ? Array.prototype.slice.call(pop.querySelectorAll(".apv-tile")) : []; }
  function openPop(tw, anchor, kbd) {
    closePop();
    var el = pop = document.createElement("div");
    popFor = anchor; popTw = tw;
    anchor.classList.add("apv-on");
    el.className = "apv-pop";
    el.setAttribute("role", "menu");
    el.innerHTML = '<div class="apv-grid">' + launcherApps().map(function (a) {
      var ok = okOf(a), open = ok && a.find && a.find(tw);
      return '<button type="button" role="menuitem" class="apv-tile' + (ok ? "" : " off") + '" data-app="' + esc(a.id) + '"' + (ok ? "" : ' aria-disabled="true"') + (ok ? "" : ' title="' + esc(t("连接 Mac 后可用", "Available after connecting a Mac")) + '"') + '>' +
        '<span class="apv-tic">' + (typeof a.logo === "function" ? a.logo() : a.logo || "") + '</span><span class="apv-tn">' + esc(nameOf(a)) + "</span>" + (open ? '<i class="apv-dot"></i>' : "") + "</button>";
    }).join("") + "</div>";
    document.body.appendChild(el);
    place(el, anchor);
    el.addEventListener("click", function (e) {
      var b = e.target.closest(".apv-tile"), a = b && byId(b.dataset.app);
      if (!a || !okOf(a)) return;
      var tw0 = popTw;
      closePop();
      openApp(a, tw0, e.metaKey || e.ctrlKey); // ⌘ 点：新开一页
    });
    el.addEventListener("contextmenu", function (e) {
      var b = e.target.closest(".apv-tile"), a = b && byId(b.dataset.app);
      if (!a) return;
      e.preventDefault();
      var tw0 = popTw;
      S.menu([
        { label: t("打开", "Open"), disabled: !okOf(a), run: function () { closePop(); openApp(a, tw0); } },
        { label: t("在新标签页中打开", "Open in New Tab"), disabled: !okOf(a), run: function () { closePop(); openApp(a, tw0, true); } },
      ], { x: e.clientX, y: e.clientY });
    });
    // 键盘：方向键在格子里走（两列），回车 / 空格打开，Tab 不出这一块
    el.addEventListener("keydown", function (e) {
      var ts = tiles(), i = ts.indexOf(document.activeElement), k = e.key, step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 }[k];
      if (step === undefined && k !== "Tab" && k !== "Home" && k !== "End") return;
      e.preventDefault();
      var n = k === "Home" ? 0 : k === "End" ? ts.length - 1 : k === "Tab" ? (i + (e.shiftKey ? -1 : 1) + ts.length) % ts.length : Math.max(0, Math.min(ts.length - 1, (i < 0 ? 0 : i + step)));
      if (ts[n]) ts[n].focus();
    });
    if (kbd) { var f = el.querySelector(".apv-tile:not(.off)"); if (f) f.focus(); } // 用键盘开的：焦点到第一个
  }
  document.addEventListener("keydown", function (e) { if (pop && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePop(pop.contains(document.activeElement)); } }, true);
  document.addEventListener("mousedown", function (e) { if (pop && !pop.contains(e.target) && !(popFor && popFor.contains(e.target)) && !(e.target.closest && e.target.closest(".st-menu"))) closePop(); }, true);
  window.addEventListener("blur", function () { if (!(S.menuOpen && S.menuOpen())) closePop(); });
  window.addEventListener("resize", function () { closePop(); });
  // 点按钮：开着就收起，没开就开（kbd：用键盘按的——焦点进到格子里）
  function popup(tw, anchor, kbd) { if (pop && popFor === anchor) return closePop(); openPop(tw || front(), anchor, kbd); }
  if (I18N && I18N.onChange) I18N.onChange(function () { if (pop && popFor) openPop(popTw, popFor); });

  // ======== 程序坞（设置 › 布局 › App 启动器 选「程序坞」）：窗口最下面一排 App 的图标，同 macOS 的程序坞——平时藏着，鼠标移到窗口底边时升起来，
  //   移开一会儿再落下（不挡对话、输入框）；开着的 App 下面一个小点；点一下打开（⌘ 点新开一页），右键同开始菜单那几项
  var dockEl = null, dockHot = null, dockT = 0;
  var dockOn = function () { return S.get && S.get("appLauncher") === "dock"; };
  function dockPaint() {
    if (!dockEl) return;
    var tw = front();
    dockEl.innerHTML = '<div class="apv-dk">' + launcherApps().map(function (a) {
      var ok = okOf(a), open = ok && tw && a.find && a.find(tw);
      return '<button type="button" class="apv-di' + (ok ? "" : " off") + '" data-app="' + esc(a.id) + '" title="' + esc(ok ? nameOf(a) : t("连接 Mac 后可用", "Available after connecting a Mac")) + '"' + (ok ? "" : ' aria-disabled="true"') + ">" +
        '<span class="apv-tic">' + (typeof a.logo === "function" ? a.logo() : a.logo || "") + "</span>" + (open ? '<i class="apv-dot"></i>' : "") + "</button>";
    }).join("") + "</div>";
  }
  function dockShow(on) {
    clearTimeout(dockT);
    if (!dockEl) return;
    if (on) { dockPaint(); dockEl.classList.add("on"); }
    else dockT = setTimeout(function () { if (dockEl && !dockEl.matches(":hover")) dockEl.classList.remove("on"); }, 450);
  }
  function dock() {
    if (!dockOn()) { if (dockEl) { dockEl.remove(); dockEl = null; } if (dockHot) { dockHot.remove(); dockHot = null; } return; }
    if (dockEl) return dockPaint();
    dockHot = document.createElement("div"); dockHot.className = "apv-dockhot"; // 窗口底边一条看不见的感应区
    dockEl = document.createElement("div"); dockEl.className = "apv-dock"; dockEl.setAttribute("role", "toolbar"); dockEl.setAttribute("aria-label", t("程序坞", "Dock"));
    document.body.appendChild(dockHot); document.body.appendChild(dockEl);
    dockPaint();
    dockHot.addEventListener("mouseenter", function () { dockShow(true); });
    dockEl.addEventListener("mouseenter", function () { dockShow(true); });
    dockEl.addEventListener("mouseleave", function () { dockShow(false); });
    dockEl.addEventListener("click", function (e) {
      var b = e.target.closest(".apv-di"), a = b && byId(b.dataset.app);
      if (!a || !okOf(a)) return;
      openApp(a, front(), e.metaKey || e.ctrlKey);
      dockPaint();
    });
    dockEl.addEventListener("contextmenu", function (e) {
      var b = e.target.closest(".apv-di"), a = b && byId(b.dataset.app);
      if (!a) return;
      e.preventDefault();
      S.menu([
        { label: t("打开", "Open"), disabled: !okOf(a), run: function () { openApp(a, front()); } },
        { label: t("在新标签页中打开", "Open in New Tab"), disabled: !okOf(a), run: function () { openApp(a, front(), true); } },
        { sep: true },
        { label: t("改用开始菜单", "Use Start Menu Instead"), run: function () { if (S.setv) S.setv("appLauncher", "menu"); } },
      ], { x: e.clientX, y: e.clientY });
    });
  }
  setTimeout(dock, 0);
  if (I18N && I18N.onChange) I18N.onChange(function () { if (dockEl) { dockEl.setAttribute("aria-label", t("程序坞", "Dock")); dockPaint(); } });

  S.apps = { add: add, popup: popup, close: closePop, dock: dock, icon: ICON24, list: function () { return launcherApps(); }, open: function (id, tw, fresh) { var a = APPS.filter(function (x) { return x.id === id; })[0]; return a ? openApp(a, tw, fresh) : null; } };
})();
