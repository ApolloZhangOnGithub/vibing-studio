import AppKit
import WebKit

private final class CompactWindow: NSWindow {
  override var canBecomeKey: Bool { true }
}
private final class TerminalTab: NSView {
  override func mouseDown(with event: NSEvent) { window?.performDrag(with: event) }
}

/// An independent view of a PTY owned by the source window.
@MainActor
final class CompactTerminal: NSObject, NSWindowDelegate, WKScriptMessageHandler, WKNavigationDelegate {
  let window: NSWindow
  private let web: WKWebView
  private static var prepared: WKWebView?
  private static let document: String? = {
    guard let url = Bundle.main.url(forResource: "compact-terminal", withExtension: "html", subdirectory: "web"),
          let html = try? String(contentsOf: url, encoding: .utf8) else { return nil }
    return LocalUI.inlined(html, dir: url.deletingLastPathComponent())
  }()
  static func prepare() {
    guard prepared == nil, let document else { return }
    let view = WKWebView()
    prepared = view
    view.loadHTMLString(document, baseURL: nil)
    DispatchQueue.main.asyncAfter(deadline: .now() + 15) { [weak view] in
      if prepared === view { prepared = nil }
    }
  }
  private var opening: [CheckedContinuation<Void, Error>] = []
  func waitUntilVisible() async throws {
    if window.isVisible { return }
    try await withCheckedThrowingContinuation { opening.append($0) }
  }
  private func finishOpening(_ result: Result<Void, Error>) {
    let pending = opening
    opening.removeAll()
    for callback in pending { callback.resume(with: result) }
  }
  private let pty: PTY
  private var appearance: [String: Any]
  private let options: [String: Any]
  private let initial: () -> Data
  private let toggleStatus: () -> Void
  private let onDock: () -> Void
  private var ready = false
  var sourceSize: (Int, Int)

  init(title: String, appearance: [String: Any], pty: PTY, cols: Int, rows: Int, options: [String: Any],
       initial: @escaping () -> Data, toggleStatus: @escaping () -> Void, onDock: @escaping () -> Void) throws {
    guard let document = Self.document else {
      throw BridgeError.failed("缺少终端小窗界面")
    }
    let prepared = Self.prepared
    Self.prepared = nil
    web = prepared ?? WKWebView()
    self.appearance = appearance
    self.pty = pty
    self.options = options
    self.initial = initial
    self.onDock = onDock
    self.toggleStatus = toggleStatus
    sourceSize = (cols, rows)
    window = CompactWindow(contentRect: NSRect(x: 0, y: 0, width: 320, height: 320),
                      styleMask: [.borderless, .resizable], backing: .buffered, defer: false)
    super.init()
    window.animationBehavior = .none
    window.title = title
    window.isReleasedWhenClosed = false
    window.minSize = NSSize(width: 230, height: 110)
    window.delegate = self
    window.isOpaque = false
    window.backgroundColor = .clear
    window.hasShadow = true
    let surface = NSView()
    surface.wantsLayer = true
    surface.layer?.cornerRadius = 12
    surface.layer?.masksToBounds = true
    window.contentView = surface
    surface.addSubview(web)
    let dragRegion = TerminalTab()
    surface.addSubview(dragRegion)
    for view in [web, dragRegion] { view.translatesAutoresizingMaskIntoConstraints = false }
    NSLayoutConstraint.activate([
      web.topAnchor.constraint(equalTo: surface.topAnchor), web.bottomAnchor.constraint(equalTo: surface.bottomAnchor),
      web.leadingAnchor.constraint(equalTo: surface.leadingAnchor), web.trailingAnchor.constraint(equalTo: surface.trailingAnchor),
      dragRegion.topAnchor.constraint(equalTo: surface.topAnchor), dragRegion.leadingAnchor.constraint(equalTo: surface.leadingAnchor),
      dragRegion.trailingAnchor.constraint(equalTo: surface.trailingAnchor, constant: -94), dragRegion.heightAnchor.constraint(equalToConstant: 30)
    ])
    apply(appearance)
    restoreFrame()
    web.navigationDelegate = self
    web.configuration.userContentController.add(self, name: "compact")
    if prepared == nil { web.loadHTMLString(document, baseURL: nil) }
    else { web.evaluateJavaScript("typeof start === 'function'") { [weak self] value, _ in
      if value as? Bool == true { self?.start() }
    } }
    DispatchQueue.main.asyncAfter(deadline: .now() + 10) { [weak self] in
      guard let self, !self.opening.isEmpty else { return }
      self.window.close()
    }
  }

  private static let frameKey = "terminal.compact.frame"
  private func restoreFrame() {
    guard let primary = NSApp.keyWindow?.screen ?? NSScreen.main else { window.center(); return }
    let available = primary.visibleFrame
    let first = NSRect(x: available.maxX - window.frame.width - 14, y: available.maxY - window.frame.height - 14,
                       width: window.frame.width, height: window.frame.height)
    guard let saved = UserDefaults.standard.string(forKey: Self.frameKey) else { window.setFrame(first, display: false); return }
    var frame = NSRectFromString(saved)
    guard frame.width >= window.minSize.width, frame.height >= window.minSize.height else { window.setFrame(first, display: false); return }
    let screen = NSScreen.screens.max { a, b in
      let left = a.visibleFrame.intersection(frame), right = b.visibleFrame.intersection(frame)
      return left.width * left.height < right.width * right.height
    }
    let bounds = screen.flatMap { $0.visibleFrame.intersects(frame) ? $0.visibleFrame : nil } ?? available
    frame.size.width = min(frame.width, bounds.width)
    frame.size.height = min(frame.height, bounds.height)
    frame.origin.x = min(max(frame.minX, bounds.minX), bounds.maxX - frame.width)
    frame.origin.y = min(max(frame.minY, bounds.minY), bounds.maxY - frame.height)
    window.setFrame(frame, display: false)
  }

  private func saveFrame() {
    if window.isVisible { UserDefaults.standard.set(NSStringFromRect(window.frame), forKey: Self.frameKey) }
  }
  func windowDidMove(_ notification: Notification) { saveFrame() }
  func windowDidResize(_ notification: Notification) { if !window.inLiveResize { saveFrame() } }
  func windowDidEndLiveResize(_ notification: Notification) { saveFrame() }

  func apply(_ value: [String: Any]) {
    appearance = value
    let theme = value["theme"] as? [String: Any] ?? options["theme"] as? [String: Any] ?? [:]
    let light = value["light"] as? Bool ?? false
    window.appearance = NSAppearance(named: light ? .aqua : .darkAqua)
    func color(_ input: Any?, _ fallback: NSColor) -> NSColor {
      guard let hex = input as? String, hex.count == 7, hex.first == "#", let rgb = Int(hex.dropFirst(), radix: 16) else { return fallback }
      return NSColor(srgbRed: CGFloat(rgb >> 16) / 255, green: CGFloat((rgb >> 8) & 255) / 255, blue: CGFloat(rgb & 255) / 255, alpha: 1)
    }
    let bg = color(theme["background"], light ? .white : .black)
    web.underPageBackgroundColor = bg
    if ready { web.callAsyncJavaScript("applyAppearance(value)", arguments: ["value": value], in: nil, in: .page, completionHandler: nil) }
  }

  func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
               decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    decisionHandler(action.request.url?.absoluteString == "about:blank" ? .allow : .cancel)
  }

  func feed(_ b64: String) {
    guard ready else { return }
    web.callAsyncJavaScript("feed(data)", arguments: ["data": b64], in: nil, in: .page, completionHandler: nil)
  }

  private func start() {
    guard !ready else { return }
    let replay = initial().base64EncodedString()
    ready = true
    web.callAsyncJavaScript("start(options, replay, appearance)", arguments: ["options": options, "replay": replay, "appearance": appearance], in: nil, in: .page, completionHandler: nil)
  }

  func userContentController(_ controller: WKUserContentController, didReceive msg: WKScriptMessage) {
    guard msg.frameInfo.isMainFrame, msg.webView === web,
          let body = msg.body as? [String: Any] else { return }
    switch body["action"] as? String {
    case "ready":
      start()
    case "tmux-status": toggleStatus()
    case "pin":
      window.level = window.level == .floating ? .normal : .floating
      web.callAsyncJavaScript("setPinned(pinned)", arguments: ["pinned": window.level == .floating], in: nil, in: .page, completionHandler: nil)
    case "dock": window.close()
    case "painted":
      window.makeKeyAndOrderFront(nil)
      finishOpening(.success(()))
    case "input": if let s = body["text"] as? String { pty.write(Data(s.utf8)) }
    case "size":
      if let c = body["cols"] as? Int, let r = body["rows"] as? Int { pty.resize(cols: c, rows: r) }
    default: break
    }
  }

  func windowWillClose(_ notification: Notification) {
    finishOpening(.failure(BridgeError.failed("终端小窗已关闭")))
    saveFrame()
    ready = false
    web.configuration.userContentController.removeScriptMessageHandler(forName: "compact")
    pty.resize(cols: sourceSize.0, rows: sourceSize.1)
    onDock()
  }
}
