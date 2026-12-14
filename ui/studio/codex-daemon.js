// The app server is shared by every Codex session on the host. Serialize
// lifecycle commands here, but keep rejection and retry state per session.
(function () {
  "use strict";
  const local = window.TSU_LOCAL;
  if (!local) return;
  const tr = text => window.TSU_I18N?.t(text) || text;
  const refresh = () => document.dispatchEvent(new Event("st-settings-changed"));
  let starting, restarting, confirming = false;

  async function run(action) {
    // Use the control socket's home, even with a custom shell environment.
    const windows = local.info()?.platform === "win32" || (!window.nadosNative?.remote && window.nadosNative?.platform === "windows");
    let cmd = (windows ? "" : 'CODEX_HOME="$HOME/.codex" ') +
      (action === "restart" ? "codex app-server daemon restart" : "codex app-server daemon start");
    if (!windows && action === "start") {
      // A cold start (unlike restart) replaces featureOverrides with CLI flags.
      // Preserve the existing overrides when the draining process exits itself.
      const {doc} = await settings();
      for (const [name, value] of Object.entries(doc.featureOverrides ?? {})) {
        if (!/^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/.test(name) || typeof value !== "boolean")
          throw new Error(tr("无法读取 Codex 服务设置，请检查设置文件。"));
        cmd += (value ? " --enable " : " --disable ") + name;
      }
    }
    const controller = new AbortController();
    // Codex allows a configured shutdown grace period of up to five minutes.
    const timer = setTimeout(() => controller.abort(), action === "restart" ? 330000 : 30000);
    try {
      const result = await local.exec({cmd}, controller.signal);
      if (result.code !== 0) throw new Error((result.err || result.out || "").trim().slice(-240));
    } finally { clearTimeout(timer); }
  }
  function start() {
    if (restarting) return restarting;
    if (!starting) starting = run("start").finally(() => { starting = null; });
    return starting;
  }
  function changed(restarted = false) {
    document.dispatchEvent(new CustomEvent("tsu-cx-daemon", {detail:{restarted}}));
    refresh();
  }
  function confirmRestart() {
    const title = tr("重启 Codex 服务？");
    const message = tr("这会中断此设备上所有 Codex 会话中正在运行的后台任务。");
    const ok = tr("重启服务");
    if (!window.TSU_DESK?.alert) return STUDIO.ask({title, text:message, ok, danger:true});
    return new Promise(resolve => TSU_DESK.alert({title, message, icon:"caution", buttons:[
      {label:tr("取消"), role:"cancel", run:() => resolve(false)},
      {label:ok, role:"destructive", run:() => resolve(true)}
    ]}));
  }
  async function restart(stillNeeded) {
    if (confirming || restarting || saving || !window.STUDIO?.ask) return;
    let restarted = false;
    confirming = true;
    try {
      if (!await confirmRestart()) return;
      await starting?.catch(() => {});
      if (stillNeeded && !stillNeeded()) return;
      restarting = run("restart");
      changed();
      await restarting;
      restarted = true;
      STUDIO.toast(tr("Codex 服务已重启"));
    } catch (error) {
      STUDIO.toast(tr("无法重启 Codex 服务") + (error.message ? " · " + error.message : ""));
    } finally {
      confirming = false;
      if (restarting) { restarting = null; changed(restarted); }
    }
  }

  const isObject = value => value && typeof value === "object" && !Array.isArray(value);
  let enabled, reading, saving = false, lastRead = 0;
  async function settings() {
    const home = (await local.ready)?.home;
    if (!home) throw new Error("No Codex home");
    const path = home + "/.codex/app-server-daemon/settings.json";
    let bytes;
    try {
      bytes = await local.read(path);
    } catch (error) {
      if (!/No such file|ENOENT/i.test(error.message)) throw error;
    }
    const doc = bytes ? JSON.parse(new TextDecoder("utf-8", {fatal:true}).decode(bytes)) : {};
    if (!isObject(doc) || ("updater" in doc && !isObject(doc.updater)) ||
        (doc.updater && "autoUpdateEnabled" in doc.updater && typeof doc.updater.autoUpdateEnabled !== "boolean"))
      throw new Error("Invalid Codex daemon settings");
    // Codex defaults to automatic updates when the file or this key is absent.
    return {path, doc, enabled:doc.updater?.autoUpdateEnabled ?? true};
  }
  function read() {
    if (reading || saving) return;
    const previous = enabled;
    reading = settings().then(data => { enabled = data.enabled; }, () => { enabled = null; })
      .finally(() => { lastRead = Date.now(); reading = null; if (previous !== enabled || enabled === null) refresh(); });
    return reading;
  }
  async function setAutoUpdate(value) {
    if (saving || restarting || typeof value !== "boolean" || typeof enabled !== "boolean") return;
    saving = true;
    refresh();
    try {
      await reading;
      // Re-read at click time. The CLI can change remoteControlEnabled and
      // other keys while the settings page is open. fs.write is atomic on Mac.
      const {path, doc} = await settings();
      doc.updater ||= {};
      doc.updater.autoUpdateEnabled = value;
      await local.write(path, JSON.stringify(doc, null, 2) + "\n");
      enabled = (await settings()).enabled;
      if (enabled !== value) throw new Error();
      STUDIO.toast(tr("自动更新设置已保存，重启 Codex 服务后生效。"));
    } catch (_) {
      enabled = null;
      STUDIO.toast(tr("无法保存 Codex 服务设置，请检查设置文件。"));
    } finally {
      saving = false; lastRead = Date.now(); refresh();
    }
  }
  function fields() {
    if (Date.now() - lastRead > 5000) read();
    const update = {key:"codex.autoUpdate", label:"Codex 服务自动更新", must:true};
    if (typeof enabled === "boolean")
      Object.assign(update, {kind:"toggle", value:enabled, disabled:saving || !!restarting,
        desc:"由 Codex 自动检查并安装服务更新。更改后重启 Codex 服务生效。"});
    else if (reading) Object.assign(update, {kind:"info", value:"正在读取…"});
    else Object.assign(update, {kind:"button", act:"codex-read", text:"重新读取", desc:"无法读取 Codex 服务设置，请检查设置文件。"});
    return [update, {key:"codex.restart", label:"本地 Codex 服务", must:true,
      desc:"重启会中断正在运行的后台任务。", ...(restarting || saving
        ? {kind:"info", value:restarting ? "正在重启…" : "正在保存…"}
        : {kind:"button", act:"codex-restart", text:"重启服务…"})}];
  }
  window.TSU_CODEX_DAEMON = {start, restart, fields, read, setAutoUpdate, get restarting() { return restarting; }};
})();
