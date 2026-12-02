// preload.js —— 页面最开始（主框架、只给允许的源）装上 window.nadosNative（同 app/Resources/bridge.js：call / on / off，事件同时发 window 的 "nados-native"）。
//   隔离世界里只留一条通道（__vsNative），nadosNative 本身建在页面自己的世界里（CustomEvent 的 detail 才能原样交给页面）
//   键盘：Linux 上按 Ctrl 当 ⌘（同 VS Code 的 Linux 版）——终端、会话里 Ctrl 还是 Ctrl（Ctrl+C、Ctrl+R、Ctrl+T 这些归它们），App 的快捷键用 Ctrl+Shift
"use strict";
const { contextBridge, ipcRenderer, webUtils } = require("electron");

const BOOT = ipcRenderer.sendSync("nados:boot");
if (BOOT && Array.isArray(BOOT.allowed) && BOOT.allowed.indexOf(location.origin) >= 0) {
  if (BOOT.info.platform === "windows") window.addEventListener("drop", event => {
    if (!event.isTrusted || !event.dataTransfer?.files.length) return;
    const paths = Array.from(event.dataTransfer.files, f => webUtils.getPathForFile(f)).filter(Boolean);
    if (!paths.length) return;
    const detail = JSON.stringify({paths, x:event.clientX, y:event.clientY});
    if (!window.dispatchEvent(new CustomEvent("studio-native-files", {detail, cancelable:true}))) {
      event.preventDefault(); event.stopImmediatePropagation();
    }
  }, true);
  contextBridge.exposeInMainWorld("__vsNative", {
    info: BOOT.info,
    call: (cmd, args) => ipcRenderer.invoke("nados:call", String(cmd), args == null ? {} : args),
    listen: (fn) => { ipcRenderer.on("nados:event", (_e, type, detail) => fn(type, detail)); },
  });
  contextBridge.executeInMainWorld({
    func: function () {
      var B = window.__vsNative;
      if (!B || window.nadosNative || window.__nadosLocal) return;
      var mac = new URLSearchParams(location.search).get("mac"), hybrid = !!(mac && mac !== "off"); // 连着另一台 Mac 的窗口：这台的桥换个名字交给 remote.js（同 app/Resources/bridge.js）
      var INFO = B.info, subs = {};
      var api = {
        platform: INFO.platform, app: INFO.app, version: INFO.version, protocol: INFO.protocol, local: !!INFO.local,
        call: function (cmd, args) {
          return B.call(cmd, args).then(function (r) {
            if (r && r.ok) return r.value;
            var e = new Error((r && r.error && r.error.message) || "native call failed");
            e.code = (r && r.error && r.error.code) || "E_FAILED";
            throw e;
          });
        },
        on: function (type, fn) { (subs[type] = subs[type] || []).push(fn); return function () { api.off(type, fn); }; },
        off: function (type, fn) { subs[type] = (subs[type] || []).filter(function (f) { return f !== fn; }); },
        _emit: function (type, detail) {
          (subs[type] || []).slice().forEach(function (f) { try { f(detail); } catch (e) { console.error(e); } });
          window.dispatchEvent(new CustomEvent("nados-native", { detail: { type: type, detail: detail } }));
        },
      };
      // 原生这边的事件：交给 window.nadosNative（连着另一台 Mac 的窗口里是 remote.js 搭的那个，它再发给页面）
      B.listen(function (type, detail) { var n = window.nadosNative; if (hybrid && n && n !== api && n._emit) n._emit(type, detail); else api._emit(type, detail); });
      Object.defineProperty(window, hybrid ? "__nadosLocal" : "nadosNative", { value: Object.freeze(api), enumerable: false, configurable: false, writable: false });
      var mark = function () { if (document.documentElement) { document.documentElement.classList.add("linux-app"); if (INFO.platform === "windows") document.documentElement.classList.add("windows-app"); } }; // 页面的 <html class="termapp"> 还没解析出来时加上的会被换掉：解析完再加一次
      mark(); document.addEventListener("DOMContentLoaded", mark);
      if (INFO.platform === "windows") document.addEventListener("DOMContentLoaded", function () {
        const controls = document.createElement("div");
        controls.className = "vs-window-controls";
        const style = document.createElement("style");
        style.textContent = `.vs-window-controls{position:fixed;top:0;left:12px;height:30px;display:flex;align-items:center;gap:8px;z-index:2147483646;-webkit-app-region:no-drag}
          .vs-window-controls button{appearance:none;border:1px solid #0002;padding:0;width:12px;height:12px;border-radius:50%;display:grid;place-items:center;color:transparent}
          .vs-window-controls:hover button,.vs-window-controls button:focus-visible{color:#0009}
          html.windows-app.termapp #win .bar{padding-left:74px!important;padding-right:6px!important}`;
        document.head.appendChild(style);
        for (const [action,label,en,path,color] of [["close","关闭","Close","M3 3l6 6m0-6L3 9","#ff5f57"],["minimize","最小化","Minimize","M2 6h8","#febc2e"],["zoom","最大化或还原","Maximize or restore","M2 3h5L2 8z M10 9H5l5-5z","#28c840"]]) {
          const button = document.createElement("button");
          button.title = document.documentElement.lang.startsWith("en") ? en : label;
          button.setAttribute("aria-label", button.title);
          button.innerHTML = '<svg width="8" height="8" viewBox="0 0 12 12" aria-hidden="true"><path d="' + path + '" stroke="currentColor" fill="' + (action === "zoom" ? "currentColor" : "none") + '"/></svg>';
          button.style.backgroundColor = color;
          button.onclick = () => api.call("window." + action);
          controls.appendChild(button);
        }
        document.body.appendChild(controls);
      });
      // ---- 键盘：Ctrl 当 ⌘ ----
      //   终端（xterm）、Agent / Claude Code 的对话和输入框、代码编辑器里：Ctrl+字母归它们（shell、Claude Code、编辑器自己的快捷键）；
      //     在这些地方 App 的快捷键按 Ctrl+Shift+字母（同 GNOME 终端：Ctrl+Shift+T 新标签页、Ctrl+Shift+W 关闭）；终端里 Ctrl+Shift+C / V 是拷贝 / 粘贴
      //   别处：Ctrl+… 就是 ⌘+…（Ctrl+, 设置、Ctrl+T 新标签页、Ctrl+Shift+P 命令面板）；输入框里 Ctrl+A / C / V / X / Z / Y 照旧是编辑
      var own = function (t) { return !!(t && t.closest && t.closest(".xterm, .st-cm, .cm-editor, .foot, .tpane .screen, .gv-comp, .gv-input")); };
      var editable = function (t) { return !!(t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))); };
      var as = function (e, meta, shift) {
        Object.defineProperty(e, "metaKey", { value: meta, configurable: true });
        Object.defineProperty(e, "ctrlKey", { value: false, configurable: true });
        Object.defineProperty(e, "shiftKey", { value: shift, configurable: true });
      };
      window.addEventListener("keydown", function (e) {
        if (!e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
        var t = e.target, k = String(e.key || "");
        if (/^(Control|Shift|Alt|Meta)$/.test(k)) return;
        if (own(t)) {
          if (!e.shiftKey) return;
          if (t.closest && t.closest(".xterm")) {
            if (/^c$/i.test(k)) { e.preventDefault(); e.stopImmediatePropagation(); document.execCommand("copy"); return; }
            if (/^v$/i.test(k)) return; // Chromium 自己粘贴
          }
          as(e, true, false);
          return;
        }
        if (!e.shiftKey && /^[acvxyz]$/i.test(k) && (editable(t) || String(window.getSelection() || ""))) return;
        as(e, true, e.shiftKey);
      }, true);
    },
  });
}
