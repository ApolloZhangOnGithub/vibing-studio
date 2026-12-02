// The shared file UI and Git Bash address drives as /c/…; Node and ConPTY use native paths.
"use strict";
const path = require("path");
const WINDOWS = process.platform === "win32";
function viewPath(value) {
  if (!WINDOWS || !value) return value;
  return value.replace(/\\/g, "/").replace(/^([a-z]):(?:\/|$)/i, (_, drive) => "/" + drive.toLowerCase() + "/").replace(/^\/(\w)\/$/, "/$1");
}
function nativePath(value) {
  if (typeof value !== "string" || !value) return null;
  if (!WINDOWS) return path.isAbsolute(value) ? path.normalize(value) : null;
  const p = value.replace(/\\/g, "/");
  if (/^\/\/[?.]\//.test(p) || p.includes("\0")) return null;
  const drive = /^\/([a-z])(?:\/(.*)|$)/i.exec(p);
  if (drive) return path.normalize(drive[1].toUpperCase() + ":/" + (drive[2] || ""));
  if (/^[a-z]:\//i.test(p) || /^\/\/[^/]+\/[^/]+/.test(p)) return path.normalize(p);
  return null;
}
module.exports = { WINDOWS, viewPath, nativePath, platform: WINDOWS ? "windows" : "linux" };
