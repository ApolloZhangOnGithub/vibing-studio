// Windows processes take an argv array. npm's extensionless command shims can be run by Git Bash.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const cp = require("child_process");
const { nativePath } = require("./paths");

function exists(file) {
  try { return fs.statSync(file).isFile(); } catch { return false; }
}
function find(exe, searchPath, extensions = [".exe", ".com"]) {
  const names = path.extname(exe) ? [exe] : extensions.map(ext => exe + ext);
  for (const dir of String(searchPath || "").split(";")) {
    if (!dir) continue;
    for (const name of names) {
      const file = path.join(dir.replace(/^"|"$/g, ""), name);
      if (exists(file)) return file;
    }
  }
  return null;
}
function commandPath() {
  const home = os.homedir(), local = process.env.LOCALAPPDATA, roaming = process.env.APPDATA;
  const extra = [path.join(home, ".local", "bin"), path.join(home, ".cargo", "bin"), path.join(home, ".bun", "bin")];
  if (roaming) extra.push(path.join(roaming, "npm"));
  if (local) extra.push(path.join(local, "Microsoft", "WinGet", "Links"));
  return [process.env.PATH || "", ...extra.filter(dir => fs.existsSync(dir))].filter(Boolean).join(";");
}
function gitBash(searchPath) {
  const git = find("git", searchPath);
  const roots = [process.env.ProgramFiles && path.join(process.env.ProgramFiles, "Git"), process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Programs", "Git"), git && path.resolve(path.dirname(git), "..")];
  return roots.filter(Boolean).map(dir => path.join(dir, "bin", "bash.exe")).find(exists) || null;
}
function powershell(searchPath) {
  return find("pwsh.exe", searchPath) || path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
}
function npmCommand(name, searchPath) {
  // npm's Windows shim and the package containing its CLI live in the same prefix.
  const shim = find(name, searchPath, [".cmd"]);
  const pkg = {codex: "@openai/codex", claude: "@anthropic-ai/claude-code", pi: "@mariozechner/pi-coding-agent"}[name];
  if (!shim || !pkg) return null;
  const dir = path.join(path.dirname(shim), "node_modules", pkg);
  try {
    const bin = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).bin;
    const entry = path.join(dir, typeof bin === "string" ? bin : bin[name]);
    if (!exists(entry)) return null;
    if (/\.exe$/i.test(entry)) return [entry];
    const node = find("node", searchPath);
    return node ? [node, entry] : null;
  } catch { return null; }
}
function launch(argv, searchPath, bash) {
  const name = String(argv[0]), args = argv.slice(1).map(String);
  if (bash && ["/bin/bash", "/bin/sh", "/usr/bin/bash"].includes(name)) return [bash, ...args];
  const full = nativePath(name);
  const exe = full || find(name, searchPath);
  if (exe && /\.(exe|com)$/i.test(exe)) return [exe, ...args];
  const npm = !full && npmCommand(name, searchPath);
  if (npm) return npm.concat(args);
  const shim = full || find(name, searchPath, [""]);
  if (shim && exists(shim) && bash && !path.extname(shim)) return [bash, shim.replace(/\\/g, "/"), ...args];
  throw new Error("Executable not found: " + name + (bash ? "" : ". Install the native executable or Git for Windows for npm shims."));
}
function env(searchPath) {
  const out = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (!/^(PATH$|ELECTRON_|CHROME_|GOOGLE_API_KEY$|ORIGINAL_XDG_)/i.test(key)) out[key] = value;
  }
  out.PATH = searchPath;
  return out;
}
function kill(child) {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
  const taskkill = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "taskkill.exe");
  cp.execFile(taskkill, ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true }, error => {
    if (error && child.exitCode === null && child.signalCode === null) { try { child.kill(); } catch {} }
  });
}
async function detect(searchPath, bash) {
  const rows = await Promise.all(["claude", "codex", "pi", "agy", "dsh", "genshin"].map(async name => {
    let argv;
    try { argv = launch([name, "--version"], searchPath, bash); } catch { return name + "||"; }
    const location = find(name, searchPath, [".exe", ".cmd", ""]) || argv[0];
    if (name === "genshin") return name + "|" + location + "|";
    const version = await new Promise(resolve => cp.execFile(argv[0], argv.slice(1), {env: env(searchPath), windowsHide: true, timeout: 5000, maxBuffer: 65536}, (_err, stdout) => resolve(String(stdout || "").split(/\r?\n/)[0])));
    return name + "|" + location + "|" + version;
  }));
  return { out: rows.join("\n") };
}

function rename(from, to, searchPath) {
  // File.Move and Directory.Move both refuse to replace an existing destination.
  const script = "if ([IO.Directory]::Exists($env:STUDIO_MOVE_FROM)) { [IO.Directory]::Move($env:STUDIO_MOVE_FROM, $env:STUDIO_MOVE_TO) } else { [IO.File]::Move($env:STUDIO_MOVE_FROM, $env:STUDIO_MOVE_TO) }";
  return new Promise((resolve, reject) => cp.execFile(powershell(searchPath), ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", "$ErrorActionPreference='Stop'; " + script], {
    env: {...env(searchPath), STUDIO_MOVE_FROM: from, STUDIO_MOVE_TO: to}, windowsHide: true
  }, error => error ? reject(error) : resolve({ok:true})));
}
module.exports = { detect, rename, commandPath, gitBash, powershell, launch, env, kill };
