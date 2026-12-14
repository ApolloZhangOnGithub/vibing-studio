import Foundation
import OSLog
import WebKit

// Collected from AppKit, outside the page's timers and file bridge. Only keep
// operation names, counters and session IDs; never log arguments or results.
@MainActor
final class SessionHealth {
  private let log = Logger(subsystem: Config.bundleID, category: "SessionHealth")
  private weak var owner: WebController?
  private var timer: Timer?
  private var navigation = 0, next = 0, floor = 0, replies = 0
  private var lastDocument = 0, lastRequest = 0, lastReply = 0
  private var pageProbe: TimeInterval?, executorProbe: TimeInterval?, filesystemProbe: TimeInterval?
  private var executorMs = -1, filesystemMs = -1
  private var lastSummary: TimeInterval?, lastStalled = false
  private struct Call {
    let doc: Int, seq: Int, name: String, at: TimeInterval
    var started = false
  }
  private var pending: [Int: Call] = [:]
  private static let named = Set([Bridge.commands, Local.commands, SystemInfo.commands, RemoteHost.commands,
                                  WebPanes.commands, RdpPanes.commands, ScreenPanes.commands,
                                  ["menu.checklist", "menu.checklist.state", "menu.checklist.content", "window.diagramZoomRect"]].joined())
  private static func name(_ cmd: String) -> String { named.contains(cmd) ? cmd : "other" }
  private static func transition(_ cmd: String) -> Bool {
    cmd == "page.snapshot" || cmd == "window.focusTab" || cmd == "window.focusTabPresented"
      || cmd == "window.reload" || cmd == "window.reloadAll"
  }
  private var now: TimeInterval { ProcessInfo.processInfo.systemUptime }

  func willReload() { logState("reloading current window") }
  func retryingLocalReload() { logState("local reload still waiting for navigation policy; retrying local response") }
  func navigationStarted() { logState("navigation started") }

  func commit(_ controller: WebController) {
    owner = controller
    logState("commit (previous document)")
    navigation += 1
    floor = next; replies = 0; lastDocument = 0; lastRequest = 0; lastReply = 0
    pending.removeAll(keepingCapacity: true)
    pageProbe = nil; lastSummary = nil; lastStalled = false
    timer?.invalidate()
    let timer = Timer(timeInterval: 15, repeats: true) { [weak self] timer in
      MainActor.assumeIsolated {
        guard let self else { timer.invalidate(); return }
        self.sample()
      }
    }
    timer.tolerance = 2
    self.timer = timer
    RunLoop.main.add(timer, forMode: .common)
    logState("committed")
  }

  func received(_ command: String, doc: Int, seq: Int) -> Int {
    next += 1
    lastDocument = doc; lastRequest = seq
    let name = Self.name(command)
    if pending.count < 64 { pending[next] = Call(doc: doc, seq: seq, name: name, at: now) }
    if Self.transition(name) { logState("received \(name)#\(seq)") }
    return next
  }
  func began(_ id: Int) { pending[id]?.started = true }
  func answered(_ id: Int, seq: Int, success: Bool) {
    guard id > floor else { return }
    replies += 1; lastReply = seq
    if let call = pending.removeValue(forKey: id), Self.transition(call.name) {
      logState("answered \(call.name)#\(seq) ok=\(success) ms=\(Int((now - call.at) * 1000))")
    }
  }

  private func logState(_ detail: String) {
    let oldest = pending.min { $0.key < $1.key }?.value
    let flight = oldest.map { "\($0.doc)/\($0.seq):\($0.name):\($0.started ? "running" : "queued"):\(Int((now - $0.at) * 1000))ms" } ?? "-"
    let line = "win=\(owner?.winId ?? 0) nav=\(navigation) doc=\(lastDocument) native=\(next - floor)/\(replies) last=\(lastRequest)/\(lastReply) oldest=\(flight) \(detail)"
    log.notice("\(line, privacy: .public)")
  }

  // Each lane has at most one probe outstanding. Even a permanently blocked
  // worker cannot cause a growing queue of diagnostic tasks.
  func sample() {
    guard let owner, !owner.isStandby, owner.window.isVisible, !owner.window.isMiniaturized,
          let url = owner.webView.url, let origin = Config.origin(url), Config.bridgeAllowed(origin) else { return }
    let start = now
    if executorProbe == nil {
      executorProbe = start
      Task.detached(priority: .userInitiated) { [weak self] in await self?.executorReturned(start) }
    }
    if filesystemProbe == nil, let local = owner.bridge.local {
      filesystemProbe = start
      local.measureFilesystemQueue { [weak self] in
        guard let self else { return }
        self.filesystemMs = Int((self.now - start) * 1000); self.filesystemProbe = nil
      }
    }
    if let pageProbe { logState("page probe outstanding ms=\(Int((start - pageProbe) * 1000)) \(lanes())"); return }
    pageProbe = start
    let generation = navigation
    owner.webView.evaluateJavaScript("({bridge:(window.__nadosLocal || window.nadosNative)?._health?.() || null, viewer:window.TSU_PERF?.health?.() || null})") { [weak self] value, error in
      guard let self, generation == self.navigation else { return }
      self.pageProbe = nil
      let report = value as? [String: Any]
      guard let b = report?["bridge"] as? [String: Any] else {
        self.logState("page probe returned bridge unavailable error=\((error as NSError?)?.code ?? 0) \(self.lanes())"); return
      }
      let v = report?["viewer"] as? [String: Any] ?? [:]
      func n(_ d: [String: Any], _ k: String) -> Int { (d[k] as? NSNumber)?.intValue ?? -1 }
      let stalled = n(b, "ms") >= 2500 || (self.executorProbe.map { start - $0 >= 2.5 } ?? false)
        || (self.filesystemProbe.map { start - $0 >= 2.5 } ?? false)
      if let last = self.lastSummary, self.lastStalled == stalled, !stalled, start - last < 60 { return }
      self.lastSummary = start; self.lastStalled = stalled
      let cmd = Self.name(b["cmd"] as? String ?? "")
      let connector = v["connector"] as? String
      let session = (v["sid"] as? String).flatMap(UUID.init(uuidString:))?.uuidString ?? "-"
      let page = "pageDoc=\(n(b,"doc")) js=\(n(b,"sent"))/\(n(b,"settled")) lastReply=\(n(b,"lastReply")) waiting=\(n(b,"oldest")):\(cmd):\(n(b,"ms"))ms hidden=\(n(b,"hidden")) preview=\(n(b,"preview")) focusClicks=\(n(b,"focusClicks"))"
      let input = "keys=\(n(v,"keys")) edits=\(n(v,"edits")) ime=\(n(v,"starts"))/\(n(v,"ends")) composing=\(n(v,"composing")) editorFocused=\(n(v,"editorFocused"))"
      let viewer = "loopMs=\(n(v,"loopMs")) session=\(connector == "agy" ? "agy" : connector == "codex" ? "codex" : "other")/\(session) subscribers=\(n(v,"subscribers")) pending=\(n(v,"pending")) polling=\(n(v,"polling")) loading=\(n(v,"loading")) statAt=\(n(v,"lastStatAt")) bytes=\(n(v,"consumedBytes"))/\(n(v,"fileBytes"))"
      self.logState("\(page) \(input) \(viewer) \(self.lanes())")
    }
  }
  private func executorReturned(_ start: TimeInterval) {
    executorMs = Int((now - start) * 1000); executorProbe = nil
  }
  private func lanes() -> String {
    func delay(_ start: TimeInterval?, _ last: Int) -> String {
      start.map { "pending:\(Int((now - $0) * 1000))" } ?? String(last)
    }
    return "swiftMs=\(delay(executorProbe, executorMs)) filesystemMs=\(delay(filesystemProbe, filesystemMs))"
  }
}
