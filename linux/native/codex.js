// Connect to the daemon that owns terminal and Studio threads.
// One initialized server serves all Studio windows and concurrent thread reads.
"use strict";
const cp = require("child_process");
const { Duplex } = require("stream");
const WebSocket = require("ws");
const { EventEmitter } = require("events");
const { nativePath, viewPath } = require("./paths");

class CodexServer {
  constructor(argv, env, cwd, onRequest) {
    this.child = cp.spawn(argv[0], argv.slice(1), { cwd, env, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    this.pending = new Map();
    this.events = new EventEmitter();
    this.nextId = 0;
    this.onRequest = onRequest;
    this.failure = null;
    this.diagnostic = "";
    const transport = Duplex.from({readable:this.child.stdout, writable:this.child.stdin});
    this.socket = new WebSocket("ws://localhost/", {
      createConnection: () => transport,
      handshakeTimeout: 10000
    });
    this.socket.on("message", data => this.receive(data.toString()));
    this.socket.on("error", err => this.fail(err));
    this.socket.on("close", () => this.fail(new Error("Codex daemon connection closed")));
    this.child.stderr.on("data", chunk => { this.diagnostic = (this.diagnostic + chunk).slice(-1500); });
    this.child.stdin.on("error", err => this.fail(err));
    this.child.once("error", err => this.fail(err));
    this.child.once("close", code => this.fail(new Error(this.diagnostic.trim() || "Codex app-server exited (" + code + ")")));
    this.ready = new Promise((resolve, reject) => {
      this.socket.once("open", resolve);
      this.socket.once("error", () => reject(new Error("noconn")));
    }).then(() => this.request("initialize", {clientInfo:{name:"vibing-studio", version:"1"}, capabilities:{experimentalApi:true}}))
      .then(reply => {
        if (reply.error) throw new Error(reply.error.message || String(reply.error));
        this.send({method:"initialized"});
      }).catch(err => { this.fail(err); this.child.kill(); throw err; });
  }
  fail(error) {
    if (this.failure) return;
    this.failure = error;
    for (const entry of this.pending.values()) { clearTimeout(entry.timer); entry.reject(error); }
    this.pending.clear();
    this.events.emit("closed");
  }
  send(message) {
    if (this.failure) throw this.failure;
    this.socket.send(JSON.stringify(message));
  }
  async receive(line) {
    let msg;
    try { msg = JSON.parse(line); } catch { return; }
    if (msg.method) {
      if (msg.id == null) { this.events.emit("notification", msg); return; }
      try {
        this.send({id:msg.id, result:await this.onRequest(msg)});
      } catch (err) {
        if (!this.failure) this.send({id:msg.id, error:{code:-32601, message:err.message}});
      }
      return;
    }
    const entry = this.pending.get(msg.id);
    if (!entry) return;
    clearTimeout(entry.timer);
    this.pending.delete(msg.id);
    entry.resolve(msg);
  }
  request(method, params) {
    if (this.failure) return Promise.reject(this.failure);
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error("Codex " + method + " timed out")); }, 30000);
      this.pending.set(id, {timer, resolve, reject});
      this.send({id, method, params});
    });
  }
  async call({calls, wait, secs}) {
    try { await this.ready; } catch (err) {
      if (err.message === "noconn") return {error:"noconn"};
      throw err;
    }
    if (!Array.isArray(calls) || !calls.length || calls.length > 10) throw new Error("Expected Codex method and params");
    const last = calls[calls.length - 1];
    const expected = !wait ? [] : last[0] === "thread/compact/start" ? ["thread/compacted", "turn/completed"] : ["turn/completed"];
    let finish, timer;
    const notification = new Promise(resolve => { finish = resolve; });
    const listen = msg => { if (expected.includes(msg.method) && msg.params?.threadId === last[1]?.threadId) finish(); };
    if (wait) {
      this.events.on("notification", listen);
      this.events.once("closed", finish);
      timer = setTimeout(finish, Math.min(Math.max(Number(secs) || 8, 1), 900) * 1000);
    }
    try {
      let reply;
      for (const [method, args] of calls) {
        const params = {...args};
        if (params.cwd) params.cwd = nativePath(params.cwd) || params.cwd;
        if (Array.isArray(params.input)) params.input = params.input.map(part => part.type === "localImage" ? {...part, path:nativePath(part.path) || part.path} : part);
        reply = await this.request(method, params);
        if (reply.error) return reply;
        const rows = method === "thread/list" ? reply.result?.data : reply.result?.thread ? [reply.result.thread] : [];
        for (const thread of rows || []) {
          if (thread.path) thread.path = viewPath(thread.path);
          if (thread.cwd) thread.cwd = viewPath(thread.cwd);
        }
      }
      if (wait) await notification;
      if (this.failure) throw this.failure;
      return reply;
    } finally {
      if (wait) { clearTimeout(timer); this.events.off("notification", listen); this.events.off("closed", finish); }
    }
  }
  close() { this.socket.terminate(); this.child.kill(); }
}
module.exports = { CodexServer };
