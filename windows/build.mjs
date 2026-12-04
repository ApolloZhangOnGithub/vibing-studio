// Run with Node.js on a Windows or macOS build host.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const desktop = path.join(root, "linux");
const shared = JSON.parse(fs.readFileSync(path.join(desktop, "package.json"), "utf8"));
const { version, devBuild } = JSON.parse(fs.readFileSync(path.join(root, "ui", "version.json"), "utf8"));
if (!/^\d+\.\d+\.\d+(?:\.\d+)?$/.test(version)) throw new Error("Invalid Studio version");

const cache = process.platform === "win32"
  ? process.env.LOCALAPPDATA || os.tmpdir()
  : process.platform === "darwin" ? path.join(os.homedir(), "Library", "Caches") : process.env.XDG_CACHE_HOME || path.join(os.homedir(), ".cache");
const work = path.resolve(process.env.VS_WINDOWS_WORK || path.join(cache, "VibingStudio", "windows-dist"));
const tools = path.join(work, "tools");
const output = path.join(work, "dist");
fs.mkdirSync(tools, { recursive: true });
fs.mkdirSync(output, { recursive: true });

function install(directory, options = []) {
  // npm.cmd is part of Node's Windows distribution. Only these fixed flags reach cmd.exe.
  execFileSync(process.platform === "win32" ? "npm.cmd" : "npm", ["install", "--no-audit", "--no-fund", ...options], {
    cwd: directory, stdio: "inherit", shell: process.platform === "win32"
  });
}

const toolPackage = { private: true, dependencies: { "electron-builder": shared.devDependencies["electron-builder"] } };
fs.writeFileSync(path.join(tools, "package.json"), JSON.stringify(toolPackage));
install(tools);

const staging = fs.mkdtempSync(path.join(work, "build-"));
const app = path.join(staging, "app");
const artifacts = path.join(staging, "dist");
try {
  fs.mkdirSync(app);
  for (const name of ["main.js", "preload.js", "native", "icons", "bin"]) {
    fs.cpSync(path.join(desktop, name), path.join(app, name), { recursive: true });
  }
  const ui = path.join(root, "ui");
  fs.cpSync(ui, path.join(app, "ui"), {
    recursive: true,
    filter: source => source !== path.join(ui, "downloads") && !["__pycache__", ".DS_Store"].includes(path.basename(source)) && !/\.py[co]$/.test(source)
  });
  const pkg = {
    ...shared,
    version: devBuild ? version + "-dev." + devBuild : version.replace(/^(\d+\.\d+\.\d+)\.(\d+)$/, "$1-$2"),
    vsVersion: version, vsDevBuild: devBuild,
    build: { ...shared.build, electronVersion: shared.devDependencies.electron, npmRebuild: false }
  };
  delete pkg.devDependencies;
  fs.writeFileSync(path.join(app, "package.json"), JSON.stringify(pkg, null, 2));
  install(app, ["--os=win32", "--cpu=x64", "--include=optional"]);
  // ConPTY is prebuilt for Windows. A cross-build must never silently ship a host-only addon.
  fs.accessSync(path.join(app, "node_modules", "@lydell", "node-pty-win32-x64", "package.json"));
  const cli = path.join(tools, "node_modules", "electron-builder", "cli.js");
  execFileSync(process.execPath, [cli, "--win", "nsis", "--x64", "--publish", "never", "--config.directories.output=" + artifacts], {
    cwd: app, stdio: "inherit", env: { ...process.env, VS_VERSION: version }
  });
  const filename = `Vibing-Studio-${version}-Windows-x64-Setup.exe`;
  const installer = path.join(output, filename);
  fs.renameSync(path.join(artifacts, filename), installer);
  console.log(installer);
} finally {
  fs.rmSync(staging, { recursive: true, force: true });
}
