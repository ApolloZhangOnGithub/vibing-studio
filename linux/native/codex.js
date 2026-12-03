// Connect to the daemon that owns terminal and Studio threads.
// One initialized server serves all Studio windows and concurrent thread reads.
"use strict";
const cp = require("child_process");
const { Duplex } = require("stream");
const WebSocket = require("ws");
const { EventEmitter } = require("events");
const { nativePath, viewPath } = require("./paths");

class CodexServer {
  constructor(argv, env, cwd) {
    this.child = cp.spawn(argv[0], argv.slice(1), { cwd, env, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    this.pending = new Map();
    this.reviews = new Map();
    this.liveText = new Map();
    this.events = new EventEmitter();
    this.nextId = 0;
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
      if (msg.id == null) {
        const p = msg.params || {}, view = this.liveText.get(p.threadId);
        if (view && p.turnId === view.turnId) {
          const retrying = msg.method === "error" ? p.willRetry === true :
            /^(item\/started|item\/.+\/delta|item\/completed|turn\/completed)$/.test(msg.method) ? false : view.retrying;
          const compacting = p.item?.type === "contextCompaction" && msg.method === "item/started" ? true :
            msg.method === "thread/compacted" || msg.method === "turn/completed" ||
            (p.item?.type === "contextCompaction" && msg.method === "item/completed") ? false : view.compacting;
          if (retrying !== view.retrying || compacting !== view.compacting) {
            view.compacting = compacting;
            view.retrying = retrying;
            view.version++;
            this.events.emit(view.key);
          }
          if (msg.method === "item/agentMessage/delta" && typeof p.delta === "string") {
            if (view.item !== p.itemId) view.text = "";
            view.item = p.itemId;
            view.text += p.delta;
            view.version++;
            this.events.emit(view.key);
          } else if (msg.method === "item/completed" && p.item?.type === "agentMessage") {
            view.item = p.item.id;
            view.text = p.item.text;
            view.version++;
            this.events.emit(view.key);
          }
        }
        if (msg.method === "serverRequest/resolved") this.reviews.delete(p.requestId);
        this.events.emit("notification", msg);
        return;
      }
      // These requests are shared with interactive clients. Leave the decision pending
      // so the TUI attached to this thread can answer with its original scope.
      if (!["item/commandExecution/requestApproval", "item/fileChange/requestApproval",
            "item/permissions/requestApproval", "mcpServer/elicitation/request",
            "item/tool/requestUserInput", "applyPatchApproval", "execCommandApproval"].includes(msg.method)) {
        this.send({id:msg.id, error:{code:-32601, message:"Unsupported Codex request: " + msg.method}});
      } else {
        this.reviews.set(msg.id, msg);
        this.events.emit("review");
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
  async readLive({threadId, turnId, version}) {
    if (typeof threadId !== "string" || typeof turnId !== "string") throw new Error("Missing thread or turn");
    let view = this.liveText.get(threadId);
    if (!view || view.turnId !== turnId) {
      if (view) this.events.emit(view.key);
      view = {turnId, key: Symbol(), version: 0, item: "", text: ""};
      this.liveText.set(threadId, view);
      view.ready = this.request("thread/resume", {threadId, excludeTurns:true});
    }
    clearTimeout(view.expiry);
    view.expiry = setTimeout(() => {
      if (this.liveText.get(threadId) === view) this.liveText.delete(threadId);
    }, 30000);
    const reply = await view.ready;
    if (reply.error) { if (this.liveText.get(threadId) === view) this.liveText.delete(threadId); return reply; }
    if (version === view.version) await new Promise(resolve => {
      const done = () => { clearTimeout(timer); this.events.off(view.key, done); resolve(); };
      const timer = setTimeout(done, 8000);
      this.events.once(view.key, done);
    });
    return {version:view.version, item:view.item, text:view.text, retrying:!!view.retrying, compacting:!!view.compacting};
  }
  async review({thread, key, result}) {
    const pending = () => [...this.reviews.values()].find(r =>
      (r.params.threadId || r.params.conversationId) === thread && (!key || this.reviewKey(r) === key));
    const resumed = await this.request("thread/resume", {threadId:thread, excludeTurns:true});
    if (resumed.error) return resumed;
    let request = pending();
    if (!request) request = await new Promise(resolve => {
      const check = () => { if (pending()) finish(); };
      const finish = () => { clearTimeout(timer); this.events.off("review", check); resolve(pending()); };
      const timer = setTimeout(finish, 2000);
      this.events.on("review", check);
    });
    if (!request) throw new Error("Request is no longer pending");
    if (result === undefined) return {key:this.reviewKey(request), method:request.method, params:request.params};
    if (key !== this.reviewKey(request)) throw new Error("Request changed");
    return new Promise((resolve, reject) => {
      const done = msg => {
        if (msg.method !== "serverRequest/resolved" || msg.params.requestId !== request.id) return;
        cleanup(); resolve({submitted:true});
      };
      const cleanup = () => { clearTimeout(timer); this.events.off("notification", done); };
      const timer = setTimeout(() => { cleanup(); reject(new Error("Resolution unconfirmed")); }, 8000);
      this.events.on("notification", done);
      try { this.send({id:request.id, result}); } catch (err) { cleanup(); reject(err); }
    });
  }
  reviewKey(request) {
    return require("node:crypto").createHash("sha256").update(JSON.stringify(request)).digest("hex");
  }
  async call({calls, wait, secs, live, review}) {
    try { await this.ready; } catch (err) {
      if (err.message === "noconn") return {error:"noconn"};
      throw err;
    }
    if (review) return this.review(review);
    if (live) return this.readLive(live);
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
