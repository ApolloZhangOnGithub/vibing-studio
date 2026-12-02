// WebPanes.swift —— 内嵌的浏览器（Vibing Studio 的「浏览器」标签页）：页面给一块位置，原生在那里叠一个真的 WKWebView。
// 不受 iframe 的限制（哪个网站都能开、http://localhost 调试不算混合内容），Safari 的「开发」菜单能连上它看检查器（isInspectable）。
// 页面管地址栏、前进后退、放在哪；这边把状态（地址、标题、加载中、能不能前进后退、进度、出错）告诉页面（事件 web.state）
import AppKit
import WebKit
import AVKit

// Keep WebKit and AVKit's own layers intact. This parent owns clipping and hit testing.
private final class PaneSurface: NSView {
  private var holes: [CGRect] = []

  init(content: NSView, host: WKWebView) {
    super.init(frame: .zero)
    wantsLayer = true
    content.isHidden = false
    content.frame = bounds
    content.autoresizingMask = [.width, .height]
    addSubview(content)
    isHidden = true
    host.addSubview(self)
  }

  required init?(coder: NSCoder) { fatalError("init(coder:) is unavailable") }

  func setHoles(_ rects: [CGRect]) {
    holes = rects
    guard let layer else { return }
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    defer { CATransaction.commit() }
    guard !rects.isEmpty else { layer.mask = nil; return }
    var path = CGPath(rect: layer.bounds, transform: nil)
    for rect in rects {
      path = path.subtracting(CGPath(rect: convertToLayer(rect), transform: nil))
    }
    let mask = (layer.mask as? CAShapeLayer) ?? CAShapeLayer()
    mask.frame = layer.bounds
    mask.path = path
    layer.mask = mask
  }

  override func hitTest(_ point: NSPoint) -> NSView? {
    let local = convert(point, from: superview)
    return holes.contains(where: { $0.contains(local) }) ? nil : super.hitTest(point)
  }
}

@MainActor
final class WebPanes: NSObject, WKNavigationDelegate, WKUIDelegate {
  // 网页里存起来的密钥（WebCrypto）用的主密钥：App 自己给（WebCryptoKey.swift）——不让 WebKit 放进钥匙串（那一项每次更新都要输开机密码）
  @objc(_webCryptoMasterKeyForWebView:completionHandler:)
  func webCryptoMasterKey(_ webView: WKWebView, completionHandler: @escaping (Data?) -> Void) { WebCryptoKey.get(completionHandler) }
  static let commands = ["web.open", "web.frame", "web.nav", "web.close", "web.snapshot", "video.snapshot", "video.open", "video.transport"]
  weak var controller: WebController?
  private var views: [String: WKWebView] = [:]
  private var players: [String: AVPlayerView] = [:]
  private var kvo: [String: [NSKeyValueObservation]] = [:]
  private var errors: [String: String] = [:]

  func run(_ cmd: String, _ a: [String: Any]) async throws -> Any? {
    guard let id = a["id"] as? String, !id.isEmpty else { throw BridgeError.args("\(cmd) { id, … }") }
    switch cmd {
    case "video.snapshot": return try await snapshot(a)
    case "video.open":
      guard let path = a["path"] as? String, path.hasPrefix("/"),
            let host = controller?.webView else { throw BridgeError.args("video.open { id, path }") }
      let view = AVPlayerView()
      let player = AVPlayer(url: URL(fileURLWithPath: path))
      player.automaticallyWaitsToMinimizeStalling = false
      view.player = player
      view.controlsStyle = .floating
      view.showsFullScreenToggleButton = true
      view.isHidden = true
      if let item = player.currentItem {
        let sizeObserver = item.observe(\.presentationSize, options: [.initial, .new]) { [weak self] item, _ in
          let size = item.presentationSize
          guard size.width > 0 && size.height > 0 else { return }
          Task { @MainActor in self?.controller?.emit("video.size", ["id": id, "width": size.width, "height": size.height]) }
        }
        kvo[id] = [sizeObserver, item.observe(\.status, options: [.initial, .new]) { [weak self] item, _ in
          if item.status == .failed {
            Task { @MainActor in self?.controller?.emit("video.error", ["id": id]) }
          }
        }]
      }
      players[id] = view
      _ = PaneSurface(content: view, host: host)
      return nil
    case "video.transport":
      guard let view = players[id], let player = view.player else { return nil }
      switch a["action"] as? String {
      case "play": player.play()
      case "pause": player.pause()
      case "toggle": if player.rate == 0 { player.play() } else { player.pause() }
      case "seek":
        guard let seconds = a["seconds"] as? Double, seconds.isFinite else { throw BridgeError.args("video.seek time") }
        let time = CMTime(seconds: max(0, seconds), preferredTimescale: 600)
        _ = await player.seek(to: time, toleranceBefore: .zero, toleranceAfter: .zero)
      case "state": break
      default: throw BridgeError.args("Unknown video action")
      }
      let t = player.currentTime().seconds, duration = player.currentItem?.duration.seconds ?? 0
      let item = player.currentItem
      let fps = item?.tracks.map { $0.currentVideoFrameRate }.max() ?? 0
      let drops = item?.accessLog()?.events.last?.numberOfDroppedVideoFrames ?? -1
      return ["fps": fps, "droppedFrames": drops, "ready": view.isReadyForDisplay, "time": t.isFinite ? t : 0,
              "duration": duration.isFinite ? duration : 0, "rate": player.rate,
              "error": player.currentItem?.error?.localizedDescription ?? ""] as [String: Any]
    case "web.open":
      // 开一个（有了就复用）；给了地址就去那里
      let url = (a["url"] as? String).flatMap { URL(string: $0) }
      let localHTML = url.map { $0.isFileURL && ["html", "htm"].contains($0.pathExtension.lowercased()) } ?? false
      let v = views[id] ?? make(id, localDocument: localHTML)
      if let u = url, u.scheme != nil {
        errors[id] = nil
        if localHTML {
          v.loadFileURL(u, allowingReadAccessTo: u.deletingLastPathComponent())
        } else {
          v.load(URLRequest(url: u))
        }
      }
      return nil
    case "web.frame":
      // 放在页面的哪一块（CSS 像素，相对窗口里的网页）；visible: false 或太小就藏起来
      guard let view: NSView = (players[id] as NSView?) ?? views[id],
            let surface = view.superview as? PaneSurface, let host = controller?.webView else { return nil }
      let zoom = host.pageZoom
      let x = num(a["x"]) * zoom, y = num(a["y"]) * zoom
      let w = max(0, num(a["w"]) * zoom), h = max(0, num(a["h"]) * zoom)
      surface.frame = NSRect(x: x, y: host.isFlipped ? y : host.bounds.height - y - h, width: w, height: h)
      let cuts = a["cuts"] as? [[Double]] ?? [a["cut"] as? [Double] ?? []]
      surface.setHoles(cuts.compactMap { cut in
        guard cut.count == 4 else { return nil }
        let hole = CGRect(x: cut[0] * zoom - x, y: h + y - (cut[1] + cut[3]) * zoom,
                          width: cut[2] * zoom, height: cut[3] * zoom).intersection(surface.bounds)
        return hole.isEmpty ? nil : hole
      })
      surface.isHidden = !((a["visible"] as? Bool) ?? true) || w < 4 || h < 4
      return nil
    case "web.nav":
      guard let v = views[id] else { return nil }
      switch a["action"] as? String ?? "" {
      case "back": v.goBack()
      case "forward": v.goForward()
      case "reload": errors[id] = nil; v.reload()
      case "stop": v.stopLoading()
      default: throw BridgeError.args("web.nav { id, action: back | forward | reload | stop }")
      }
      return nil
    case "web.close":
      if let view = players.removeValue(forKey: id) {
        view.player?.pause()
        view.player = nil
        view.superview?.removeFromSuperview()
      }
      kvo[id] = nil
      errors[id] = nil
      if let v = views.removeValue(forKey: id) { v.stopLoading(); v.superview?.removeFromSuperview() }
      return nil
    default:
      return nil
    }
  }

  func closeAll() {
    for view in players.values {
      view.player?.pause()
      view.player = nil
      view.superview?.removeFromSuperview()
    }
    players.removeAll()
    kvo.removeAll()
    errors.removeAll()
    for view in views.values {
      view.navigationDelegate = nil
      view.uiDelegate = nil
      view.stopLoading()
      view.superview?.removeFromSuperview()
    }
    views.removeAll()
  }

  private func num(_ x: Any?) -> CGFloat { CGFloat((x as? NSNumber)?.doubleValue ?? 0) }

  // 这一页现在的样子（标签页概览用）：{ id, width? } → JPEG 的 data URL；没有这一页返回 null
  func snapshot(_ a: [String: Any]) async throws -> Any? {
    guard let id = a["id"] as? String else { return nil }
    if let player = players[id]?.player, let item = player.currentItem {
      let generator = AVAssetImageGenerator(asset: item.asset)
      generator.appliesPreferredTrackTransform = true
      let width = min(1280, max(64, num(a["width"])))
      generator.maximumSize = CGSize(width: width, height: width)
      generator.requestedTimeToleranceBefore = .zero
      generator.requestedTimeToleranceAfter = generator.requestedTimeToleranceBefore
      let frame = try await generator.image(at: player.currentTime()).image
      guard let jpeg = NSBitmapImageRep(cgImage: frame).representation(using: .jpeg, properties: [.compressionFactor: 0.78]) else { return nil }
      return "data:image/jpeg;base64," + jpeg.base64EncodedString()
    }
    guard let v = views[id] else { return nil }
    let cfg = WKSnapshotConfiguration()
    if let w = (a["width"] as? NSNumber)?.doubleValue, w > 0 { cfg.snapshotWidth = NSNumber(value: w) }
    let img = try await v.takeSnapshot(configuration: cfg)
    guard let tiff = img.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff),
          let jpg = rep.representation(using: .jpeg, properties: [.compressionFactor: 0.72]) else { return nil }
    return "data:image/jpeg;base64," + jpg.base64EncodedString()
  }

  private func make(_ id: String, localDocument: Bool) -> WKWebView {
    let cfg = WKWebViewConfiguration()
    cfg.websiteDataStore = localDocument ? .nonPersistent() : .default()
    cfg.preferences.isElementFullscreenEnabled = true
    cfg.preferences.javaScriptCanOpenWindowsAutomatically = true
    cfg.mediaTypesRequiringUserActionForPlayback = []
    // 网站按 Safari 待遇：不写「Version/… Safari/…」的 WKWebView 会被当成老古董或不认识的浏览器——Google 给的是十几年前的纯 HTML 版，
    //   有的站（learn.chatgpt.com）干脆一片白。版本号照这台 Mac 上的 Safari（读不到就 26.0）
    let sv = (Bundle(path: "/Applications/Safari.app")?.infoDictionary?["CFBundleShortVersionString"] as? String) ?? "26.0"
    cfg.applicationNameForUserAgent = "Version/\(sv) Safari/605.1.15"
    // 滚到最上、最下不再回弹（用户 2026-10-28：回弹太夸张）——每个网站一打开就带上这一条样式（只管整页的滚动，页面里自己的滚动区不动）
    let noBounce = "(function(){var s=document.createElement('style');s.textContent='html,body{overscroll-behavior:none !important}';(document.head||document.documentElement).appendChild(s);})();"
    cfg.userContentController.addUserScript(WKUserScript(source: noBounce, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    let v = WKWebView(frame: .zero, configuration: cfg)
    v.isInspectable = true // Safari › 开发 › 这台 Mac › 这一页：检查器
    v.allowsBackForwardNavigationGestures = true
    v.allowsMagnification = true
    v.navigationDelegate = self
    v.uiDelegate = self
    v.isHidden = true
    v.identifier = NSUserInterfaceItemIdentifier(id)
    if let host = controller?.webView { _ = PaneSurface(content: v, host: host) }
    views[id] = v
    kvo[id] = [
      v.observe(\.url) { [weak self] _, _ in MainActor.assumeIsolated { self?.send(id) } },
      v.observe(\.title) { [weak self] _, _ in MainActor.assumeIsolated { self?.send(id) } },
      v.observe(\.isLoading) { [weak self] _, _ in MainActor.assumeIsolated { self?.send(id) } },
      v.observe(\.canGoBack) { [weak self] _, _ in MainActor.assumeIsolated { self?.send(id) } },
      v.observe(\.canGoForward) { [weak self] _, _ in MainActor.assumeIsolated { self?.send(id) } },
      v.observe(\.estimatedProgress) { [weak self] _, _ in MainActor.assumeIsolated { self?.send(id) } },
    ]
    return v
  }

  private func send(_ id: String) {
    guard let v = views[id] else { return }
    controller?.emit("web.state", ["id": id, "url": v.url?.absoluteString ?? "", "title": v.title ?? "", "loading": v.isLoading,
                                   "back": v.canGoBack, "forward": v.canGoForward, "progress": v.estimatedProgress, "error": errors[id] ?? ""])
  }
  private func idOf(_ v: WKWebView) -> String? { views.first { $0.value === v }?.key }

  // 新窗口（target=_blank、window.open）：就在这个视图里开
  func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
    if let u = navigationAction.request.url { webView.load(URLRequest(url: u)) }
    return nil
  }
  // 打不开（连不上 localhost、证书不对……）：告诉页面，页面在那块上写出来
  func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { failed(webView, error) }
  func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { failed(webView, error) }
  private func failed(_ v: WKWebView, _ error: Error) {
    let e = error as NSError
    if e.domain == NSURLErrorDomain && e.code == NSURLErrorCancelled { return }
    guard let id = idOf(v) else { return }
    errors[id] = e.localizedDescription
    send(id)
  }
  func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) { if let id = idOf(webView) { errors[id] = nil; send(id) } }
  // 网页里的 alert / confirm：用系统的对话框
  func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor @Sendable () -> Void) {
    let a = NSAlert(); a.messageText = message; a.runModal(); completionHandler()
  }
  func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor @Sendable (Bool) -> Void) {
    let a = NSAlert(); a.messageText = message; a.addButton(withTitle: "好"); a.addButton(withTitle: "取消"); completionHandler(a.runModal() == .alertFirstButtonReturn)
  }
}
