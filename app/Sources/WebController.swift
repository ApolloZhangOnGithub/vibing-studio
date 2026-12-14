// WebController.swift —— 窗口 + WKWebView：登录状态留着（默认的持久存储）、站内留在 App 里、登录交给系统浏览器（BrowserAuth）、外链交给默认浏览器、
// 下载存到「下载」、选文件、摄像头麦克风、JS 的 alert / confirm / prompt；原生这边的事（窗口到前台、全屏、通知被点）告诉页面
import AppKit
import WebKit

// 本地界面和网站上的版本号一起等（loadLocal）：两个请求谁先回来都行，只在主线程里读写
final class VerJoin: @unchecked Sendable { var site: Int? = nil; var go: (() -> Void)? = nil }

@objc private protocol LocalPageWebPreferences {
  @objc(_isExtensibleSSOEnabled) optional func studioSSOEnabled() -> Bool
  @objc(_setExtensibleSSOEnabled:) optional func studioSetSSOEnabled(_ value: Bool)
}

@MainActor
final class WebController: NSObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, NSWindowDelegate {
  private static let isolatedStore = WKWebsiteDataStore.nonPersistent()
  let window: DesktopWindow
  let webView: WebView
  let bridge = Bridge()
  let menus = PageMenus() // 页面定的菜单（menu.set）
  private var downloads: [ObjectIdentifier: URL] = [:]
  private lazy var auth = BrowserAuth(window: window)

  var isActive: Bool { NSApp.isActive && window.isKeyWindow }
  var isFullScreen: Bool { window.styleMask.contains(.fullScreen) }
  // 红黄绿三个按钮右边到哪（页面的菜单栏左边要让出来）
  private var previousButtonVisibility: [NSWindow.ButtonType: Bool] = [:]
  private struct FocusRestore {
    let size: NSSize
    let minimum: NSSize
    let autosave: String
    let webInset: NSPoint // top-left of the expanded WebView relative to the window
    let groupOrigin: NSPoint // CSS pixels, used when restoring without a page request
    let scale: CGFloat
  }
  private var focusRestore: FocusRestore?
  // Keep the visible group's screen anchor across the WebKit layout pass.
  private struct FocusExit {
    let restore: FocusRestore
    let anchor: NSPoint

    func frame(group: NSPoint, scale: CGFloat) -> NSRect {
      NSRect(x: anchor.x - restore.webInset.x - group.x * scale,
             y: anchor.y + restore.webInset.y + group.y * scale - restore.size.height,
             width: restore.size.width, height: restore.size.height)
    }
  }
  private var focusExit: FocusExit?
  private struct FocusTransition {
    let frame: NSRect
    let entering: Bool
    let cover: NSImageView
    let shield: NSPanel?
  }
  private var focusTransition: FocusTransition?

  private struct FocusPreviewState {
    let panel: NSPanel
    let size: NSSize
    let anchorOffset: NSPoint // offset from window top-left (x right, y down) to the focus button center
  }
  private var focusPreview: FocusPreviewState?

  private var focusRequest = 0
  var isTabCropped: Bool { focusRestore != nil }
  private(set) var isAlwaysOnTop = false
  private var workspaceMinSize = NSSize(width: 460, height: 340)

  func setAlwaysOnTop(_ on: Bool) {
    isAlwaysOnTop = on
    window.level = on ? .floating : .normal
  }

  func setWorkspaceMinSize(width: Double, height: Double) {
    let scale = max(0.5, webView.pageZoom)
    let size = NSSize(
      width: max(Self.focusMinSize.width, min(1400, ceil(width * scale))),
      height: max(Self.focusMinSize.height, min(900, ceil(height * scale)))
    )
    workspaceMinSize = size
    if focusRestore == nil && focusTransition == nil {
      window.minSize = size
    }
  }

  @MainActor
  private final class FocusRefresh: NSObject {
    private var remaining = 2
    private var completion: CheckedContinuation<Void, Never>?
    private var link: CADisplayLink?

    func wait(on screen: NSScreen?) async {
      guard let screen else { return }
      await withCheckedContinuation { continuation in
        completion = continuation
        let link = screen.displayLink(target: self, selector: #selector(refresh))
        self.link = link
        link.add(to: .main, forMode: .common)
        // A disconnected or sleeping display may stop delivering refreshes.
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { [weak self] in self?.finish() }
      }
    }

    @objc private func refresh() {
      remaining -= 1
      if remaining == 0 { finish() }
    }

    private func finish() {
      link?.invalidate()
      link = nil
      completion?.resume()
      completion = nil
    }
  }

  private func focusFrame(_ on: Bool, rect: NSRect?, viewport: Double, group: NSPoint?, switchGroup: Bool = false, targetOrigin: NSPoint? = nil) -> NSRect? {
    if on, switchGroup, focusRestore != nil, !isFullScreen, let rect, viewport > 0 {
      focusExit = nil
      let bounds = webView.bounds, scale = bounds.width / viewport
      let dw = window.frame.width - bounds.width, dh = window.frame.height - bounds.height
      var w = max(Self.focusMinSize.width, rect.width * scale + dw)
      var h = max(Self.focusMinSize.height, rect.height * scale + dh)
      var x = window.frame.minX
      var y = window.frame.maxY - h
      if let vf = (window.screen ?? NSScreen.main)?.visibleFrame {
        w = min(w, vf.width)
        h = min(h, vf.height)
        x = max(vf.minX, min(x, vf.maxX - w))
        y = max(vf.minY, min(window.frame.maxY - h, vf.maxY - h))
      }
      return NSRect(x: x, y: y, width: w, height: h)
    }
    if on, focusRestore == nil, !isFullScreen, let rect, viewport > 0 {
      focusExit = nil
      let bounds = webView.bounds, scale = bounds.width / viewport
      let y = webView.isFlipped ? rect.minY * scale : bounds.height - rect.maxY * scale
      let viewRect = NSRect(x: rect.minX * scale, y: y, width: rect.width * scale,
                            height: rect.height * scale).intersection(bounds)
      guard !viewRect.isEmpty else { return nil }
      let content = window.convertToScreen(webView.convert(bounds, to: nil))
      focusRestore = FocusRestore(size: window.frame.size, minimum: window.minSize,
                                  autosave: window.frameAutosaveName,
                                  webInset: NSPoint(x: content.minX - window.frame.minX, y: window.frame.maxY - content.maxY),
                                  groupOrigin: rect.origin, scale: scale)
      let base = window.convertToScreen(webView.convert(viewRect, to: nil))
      if let topLeft = targetOrigin {
        return NSRect(x: topLeft.x, y: topLeft.y - base.height, width: base.width, height: base.height)
      }
      return base
    }
    if !on, let saved = focusRestore {
      if let topLeft = targetOrigin {
        focusExit = nil
        return NSRect(x: topLeft.x, y: topLeft.y - saved.size.height, width: saved.size.width, height: saved.size.height)
      }
      let content = window.convertToScreen(webView.convert(webView.bounds, to: nil))
      let scale = viewport > 0 ? webView.bounds.width / viewport : saved.scale
      let anchor = NSPoint(x: content.minX + (rect?.minX ?? 0) * scale,
                           y: content.maxY - (rect?.minY ?? 0) * scale)
      let exit = FocusExit(restore: saved, anchor: anchor)
      focusExit = exit
      return exit.frame(group: group ?? saved.groupOrigin, scale: saved.scale)
    }
    return nil
  }

  private func focusPreviewFrame(size: NSSize, offset: NSPoint) -> NSRect {
    let m = NSEvent.mouseLocation
    return NSRect(x: (m.x - offset.x).rounded(),
                  y: (m.y + offset.y - size.height).rounded(),
                  width: size.width.rounded(),
                  height: size.height.rounded())
  }

  private func closeFocusPreview() -> [String: Any] {
    guard let st = focusPreview else { return ["active": false] }
    let frame = st.panel.frame
    st.panel.orderOut(nil)
    focusPreview = nil
    return ["active": false, "x": Double(frame.minX), "y": Double(frame.maxY),
            "w": Double(frame.width), "h": Double(frame.height)]
  }

  func handleFocusPreview(action: String, args: [String: Any]) -> [String: Any] {
    if action == "end" || action == "cancel" {
      return closeFocusPreview()
    }
    if action == "move" {
      guard let st = focusPreview else { return ["active": false] }
      let f = focusPreviewFrame(size: st.size, offset: st.anchorOffset)
      st.panel.setFrame(f, display: false)
      return ["active": true, "x": Double(f.minX), "y": Double(f.maxY)]
    }
    guard action == "start", !isFullScreen else { return closeFocusPreview() }
    _ = closeFocusPreview()
    let entering = args["entering"] as? Bool ?? (focusRestore == nil)
    let viewport = args["viewport"] as? Double ?? 0
    let btnOffX = args["btnOffsetX"] as? Double ?? 0
    let btnOffY = args["btnOffsetY"] as? Double ?? 0
    let size: NSSize
    let anchorOffset: NSPoint
    var innerRect: NSRect?
    if entering {
      guard focusRestore == nil, viewport > 0,
            let w = args["w"] as? Double, let h = args["h"] as? Double, w > 0, h > 0 else {
        return ["active": false]
      }
      let bounds = webView.bounds, scale = bounds.width / viewport
      let content = window.convertToScreen(webView.convert(bounds, to: nil))
      let insetX = content.minX - window.frame.minX
      let insetY = window.frame.maxY - content.maxY
      let fw = max(Self.focusMinSize.width, w * scale)
      let fh = max(Self.focusMinSize.height, h * scale)
      size = NSSize(width: fw, height: fh)
      anchorOffset = NSPoint(x: insetX + btnOffX * scale, y: insetY + btnOffY * scale)
    } else {
      guard let saved = focusRestore else { return ["active": false] }
      let scale = saved.scale
      size = saved.size
      anchorOffset = NSPoint(x: saved.webInset.x + btnOffX * scale, y: saved.webInset.y + btnOffY * scale)
      if let ix = args["innerX"] as? Double, let iy = args["innerY"] as? Double,
         let iw = args["innerW"] as? Double, let ih = args["innerH"] as? Double, iw > 0, ih > 0 {
        let rx = saved.webInset.x + ix * scale
        let rw = iw * scale
        let rh = ih * scale
        let ry = size.height - (saved.webInset.y + iy * scale + rh)
        innerRect = NSRect(x: rx, y: ry, width: rw, height: rh)
      }
    }
    let frame = focusPreviewFrame(size: size, offset: anchorOffset)
    let panel = WorkspaceShield(contentRect: frame, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
    panel.isOpaque = false
    panel.backgroundColor = .clear
    panel.hasShadow = true
    panel.animationBehavior = .none
    panel.hidesOnDeactivate = false
    panel.ignoresMouseEvents = true
    panel.isExcludedFromWindowsMenu = true
    panel.isReleasedWhenClosed = false
    panel.collectionBehavior = [.transient, .ignoresCycle, .fullScreenAuxiliary]
    panel.level = NSWindow.Level(rawValue: max(window.level.rawValue, NSWindow.Level.floating.rawValue) + 1)
    let vfx = NSVisualEffectView(frame: NSRect(origin: .zero, size: frame.size))
    vfx.autoresizingMask = [.width, .height]
    vfx.material = .hudWindow
    vfx.blendingMode = .behindWindow
    vfx.state = .active
    vfx.alphaValue = 0.42
    vfx.wantsLayer = true
    vfx.layer?.cornerRadius = 12
    vfx.layer?.masksToBounds = true
    let accent = NSColor.controlAccentColor
    let root = NSView(frame: NSRect(origin: .zero, size: frame.size))
    root.wantsLayer = true
    root.layer?.cornerRadius = 12
    root.layer?.borderWidth = 2
    root.layer?.borderColor = accent.withAlphaComponent(0.78).cgColor
    root.layer?.backgroundColor = accent.withAlphaComponent(0.06).cgColor
    root.addSubview(vfx)
    if let ir = innerRect {
      let box = NSView(frame: ir)
      box.wantsLayer = true
      box.layer?.cornerRadius = 8
      box.layer?.borderWidth = 1.5
      box.layer?.borderColor = accent.withAlphaComponent(0.55).cgColor
      box.layer?.backgroundColor = accent.withAlphaComponent(0.11).cgColor
      root.addSubview(box)
    }
    let ringR: CGFloat = 9
    let ring = NSView(frame: NSRect(x: anchorOffset.x - ringR, y: frame.size.height - anchorOffset.y - ringR, width: ringR * 2, height: ringR * 2))
    ring.wantsLayer = true
    ring.layer?.cornerRadius = ringR
    ring.layer?.borderWidth = 1.5
    ring.layer?.borderColor = accent.withAlphaComponent(0.95).cgColor
    ring.layer?.backgroundColor = accent.withAlphaComponent(0.18).cgColor
    root.addSubview(ring)
    panel.contentView = root
    panel.setFrame(frame, display: true)
    panel.orderFront(nil)
    focusPreview = FocusPreviewState(panel: panel, size: size, anchorOffset: anchorOffset)
    return ["active": true, "x": Double(frame.minX), "y": Double(frame.maxY)]
  }

  // The WindowServer can present the resized backing store one refresh before
  // its new contents. Keep the expanded workspace in a fixed-size surface
  // across that boundary; the panel never takes focus or handles input.
  private final class WorkspaceShield: NSPanel {
    override func constrainFrameRect(_ frameRect: NSRect, to screen: NSScreen?) -> NSRect { frameRect }
  }

  private func workspaceShield(_ image: NSImage, frame: NSRect) -> NSPanel {
    let style = window.styleMask.intersection([.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView])
    let panel = WorkspaceShield(contentRect: frame, styleMask: style.union(.nonactivatingPanel), backing: .buffered, defer: false)
    panel.animationBehavior = .none
    panel.hidesOnDeactivate = false
    panel.ignoresMouseEvents = true
    panel.isExcludedFromWindowsMenu = true
    panel.isReleasedWhenClosed = false
    panel.collectionBehavior = [.transient, .ignoresCycle, .fullScreenAuxiliary]
    panel.hasShadow = false
    panel.level = window.level
    panel.appearance = window.effectiveAppearance
    panel.titleVisibility = .hidden
    panel.titlebarAppearsTransparent = true
    panel.backgroundColor = window.backgroundColor
    let content = NSImageView()
    content.image = image
    content.imageScaling = .scaleAxesIndependently
    panel.contentView = content
    panel.setFrame(frame, display: true)
    panel.order(.above, relativeTo: window.windowNumber)
    panel.displayIfNeeded()
    CATransaction.flush()
    return panel
  }

  // A snapshot is cosmetic. WebKit can withhold its completion during a
  // navigation; release the transition and discard any late image.
  func pageSnapshot(_ configuration: WKSnapshotConfiguration?) async -> NSImage? {
    await withCheckedContinuation { continuation in
      var waiting = true
      func finish(_ image: NSImage?) {
        guard waiting else { return }
        waiting = false
        continuation.resume(returning: image)
      }
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { finish(nil) }
      webView.takeSnapshot(with: configuration) { image, _ in finish(image) }
    }
  }

  // Lay out WebKit at the destination size while the window still displays its
  // original frame. Resizing the window first can expose the old backing tiles.
  func prepareTabFocus(_ on: Bool, rect: NSRect?, viewport: Double, group: NSPoint?, hold: Bool, switchGroup: Bool = false, targetOrigin: NSPoint? = nil) async -> (held: Bool, switched: Bool) {
    _ = closeFocusPreview()
    let request = focusRequest
    let image = hold && !isFullScreen ? await pageSnapshot(nil) : nil
    guard request == focusRequest else { return (false, false) }
    guard let host = window.contentView,
          let frame = focusFrame(on, rect: rect, viewport: viewport, group: group, switchGroup: switchGroup, targetOrigin: targetOrigin) else {
      if !switchGroup { showFocusButtons(on) }
      return (false, false)
    }
    if let image {
      let cover = NSImageView(frame: host.bounds)
      cover.wantsLayer = true
      cover.image = image
      cover.imageScaling = .scaleAxesIndependently
      host.addSubview(cover, positioned: .above, relativeTo: nil)
      focusTransition = FocusTransition(frame: frame, entering: on, cover: cover, shield: (on && !switchGroup) ? workspaceShield(image, frame: window.frame) : nil)
      host.displayIfNeeded()
      CATransaction.flush()
      await FocusRefresh().wait(on: window.screen)
      guard focusTransition?.cover === cover else { return (false, false) }
      webView.autoresizingMask = []
      webView.frame = host.convert(window.convertFromScreen(frame), from: nil)
      // Also release the cover if the page navigates or its reply is lost.
      DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self, weak cover] in
        if let self, let cover, self.focusTransition?.cover === cover { self.commitTabFrame() }
      }
      return (true, switchGroup)
    }
    applyFocusFrame(frame, entering: on)
    return (false, switchGroup)
  }

  func finishTabFrame(group: NSPoint?, viewport: CGFloat) async {
    let aligned = group.flatMap { point in
      viewport > 0 ? focusExit?.frame(group: point, scale: webView.bounds.width / viewport) : nil
    }
    focusExit = nil
    guard let transition = focusTransition else {
      // If no snapshot was available the expanded frame is already on screen.
      if let aligned { window.setTabRestoreFrame(aligned) }
      return
    }
    let frame = aligned ?? transition.frame
    let cfg = WKSnapshotConfiguration()
    cfg.afterScreenUpdates = true
    let image = await pageSnapshot(cfg)
    guard focusTransition?.cover === transition.cover else { return }
    let shield = transition.shield ?? image.map { workspaceShield($0, frame: frame) }
    if let shield {
      DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak shield] in shield?.orderOut(nil) }
    }
    if !transition.entering {
      await FocusRefresh().wait(on: window.screen)
      guard focusTransition?.cover === transition.cover else { shield?.orderOut(nil); return }
    }
    commitTabFrame(image, frame: frame, keepingShield: true)
    let presented = WKSnapshotConfiguration()
    presented.rect = NSRect(x: 0, y: 0, width: 1, height: 1)
    presented.afterScreenUpdates = true
    _ = await pageSnapshot(presented)
    transition.cover.removeFromSuperview()
    window.displayIfNeeded()
    CATransaction.flush()
    await FocusRefresh().wait(on: window.screen)
    shield?.orderOut(nil)
  }

  private func commitTabFrame(_ image: NSImage? = nil, frame: NSRect? = nil, keepingShield: Bool = false) {
    guard let t = focusTransition, let host = window.contentView else { return }
    focusTransition = nil
    window.disableScreenUpdatesUntilFlush()
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    if let image {
      t.cover.image = image
      t.cover.frame = webView.frame
    }
    applyFocusFrame(frame ?? t.frame, entering: t.entering)
    webView.frame = host.bounds
    webView.autoresizingMask = [.width, .height]
    if image != nil { t.cover.frame = host.bounds } else { t.cover.removeFromSuperview() }
    host.displayIfNeeded()
    window.displayIfNeeded()
    CATransaction.commit()
    CATransaction.flush()
    if !keepingShield { t.shield?.orderOut(nil) }
  }

  private static let focusMinSize = NSSize(width: 380, height: 300)

  private func applyFocusFrame(_ frame: NSRect, entering: Bool) {
    if entering {
      window.setFrameAutosaveName("")
      window.minSize = Self.focusMinSize
    } else if let saved = focusRestore {
      if isAlwaysOnTop { setAlwaysOnTop(false) }
      window.minSize = workspaceMinSize
      window.setFrameAutosaveName(saved.autosave)
      focusRestore = nil
    }
    window.setTabRestoreFrame(frame)
    showFocusButtons(entering)
  }

  private func resetTabFocus() {
    defer { focusExit = nil }
    _ = closeFocusPreview()
    focusRequest &+= 1
    commitTabFrame()
    if let frame = focusFrame(false, rect: nil, viewport: 0, group: nil) {
      applyFocusFrame(frame, entering: false)
    } else { showFocusButtons(false) }
  }

  private func showFocusButtons(_ on: Bool) {
    for kind in [NSWindow.ButtonType.closeButton, .miniaturizeButton, .zoomButton] {
      guard let button = window.standardWindowButton(kind) else { continue }
      if on {
        if previousButtonVisibility[kind] == nil { previousButtonVisibility[kind] = button.isHidden }
        button.isHidden = true
      } else if let hidden = previousButtonVisibility.removeValue(forKey: kind) {
        button.isHidden = hidden
      }
    }
  }
  var buttonsInset: Double {
    guard let b = window.standardWindowButton(.zoomButton), !b.isHidden, let sv = b.superview else { return 0 }
    return Double(sv.convert(b.frame, to: nil).maxX.rounded(.up))
  }

  let startURL: URL
  // 本地界面（LocalUI.swift）：界面文件从这台 Mac 上读，账号那些照旧走网站；simulatedAt：刚交给 WKWebView 的那一页（它自己的这次导航放行）；
  // bypassOnce：没登录时照旧打开网站那一页（登录页）一次
  let localOn: Bool
  private var displayedLocalPage: (url: URL, injection: String)?
  private static let localReloadHeader = "X-Studio-Local-Reload"
  private var localReloadID: String?
  private var awaitingLocalReload: WKNavigation?
  private var simulatedAt: Date? = nil, bypassOnce = false
  var badgeSessions = Set<String>()
  let winId: Int // 1 = 主窗口（红色按钮只是收起来）；2、3… = 新建的窗口（关了就关）
  let remoteMac: String? // 连着另一台 Mac 的窗口：那台的设备号（关了窗口就断开）
  var isStandby: Bool
  var standbyReady = false
  init(url: URL = Config.startURL, winId: Int = 1, remoteMac: String? = nil, standby: Bool = false) {
    startURL = url
    self.winId = winId
    self.remoteMac = remoteMac
    self.isStandby = standby
    let cfg = WKWebViewConfiguration()
    let env = ProcessInfo.processInfo.environment
    let isolated = env["NADOS_TESTJS"] != nil || env["NADOS_SELFTEST"] == "1"
    cfg.websiteDataStore = isolated ? Self.isolatedStore : .default()
    cfg.preferences.javaScriptCanOpenWindowsAutomatically = true
    cfg.preferences.isElementFullscreenEnabled = true
    cfg.preferences.inactiveSchedulingPolicy = .none // 窗口藏起来、被挡住时页面照常跑（agent 在后台干活）
    cfg.mediaTypesRequiringUserActionForPlayback = []
    cfg.applicationNameForUserAgent = "Version/26.0 Safari/605.1.15 Paimon/" + Config.version
    cfg.setURLSchemeHandler(LocalUISchemeHandler(), forURLScheme: LocalUI.scheme) // 本地界面文件（LocalUI.swift）
    // https 的页面里引用 vibing-ui:// 的脚本：WebKit 默认当它是「不安全的」混合内容、不给跑——这里把它登记成安全的协议（WebKit 的 SPI，找不到就算了，退回内联）
    let secSel = NSSelectorFromString("_registerURLSchemeAsSecure:")
    if let pool = cfg.value(forKey: "processPool") as? NSObject, pool.responds(to: secSel) { pool.perform(secSel, with: LocalUI.scheme as NSString); LocalUI.secureScheme = true } // processPool 已经不推荐用（这个 SPI 还得经它）
    localOn = LocalUI.enabled(for: url)
    webView = WebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 800), configuration: cfg)
    window = DesktopWindow(contentRect: NSRect(x: 0, y: 0, width: 1280, height: 800), styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
    super.init()

    let ucc = cfg.userContentController
    if isolated { ucc.addUserScript(WKUserScript(source: "window.TSU_VERIFICATION_RUN = true", injectionTime: .atDocumentStart, forMainFrameOnly: true)) }
    ucc.addUserScript(WKUserScript(source: WebController.bridgeSource(), injectionTime: .atDocumentStart, forMainFrameOnly: true))
    // 自动测试（量启动）：NADOS_PROBE_JS=<文件> 在页面最开头跑一段（记时间点）；NADOS_APPEARANCE=light|dark 让整个 App 当成系统是浅色 / 深色（不动系统设置）
    if let p = env["NADOS_PROBE_JS"], let src = try? String(contentsOfFile: p, encoding: .utf8) {
      ucc.addUserScript(WKUserScript(source: src, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
    if let a = env["NADOS_APPEARANCE"] { NSApp.appearance = NSAppearance(named: a == "light" ? .aqua : .darkAqua) }
    ucc.addScriptMessageHandler(bridge, contentWorld: .page, name: "nados")
    bridge.controller = self
    menus.controller = self

    webView.navigationDelegate = self
    webView.uiDelegate = self
    webView.allowsBackForwardNavigationGestures = false // 两指左右滑是网页桌面自己的手势，不是「后退」
    window.onDiagramMagnify = { [weak self] delta, point in
      self?.emit("diagram-magnify", ["delta": delta, "x": point.x, "y": point.y])
    }
    window.onImagePan = { [weak self] event, point in
      self?.emit("image-pan", ["dx": -event.scrollingDeltaX, "dy": -event.scrollingDeltaY,
                               "began": event.phase.contains(.began), "momentum": !event.momentumPhase.isEmpty,
                               "x": point.x, "y": point.y])
    }
    webView.allowsMagnification = false
    webView.isInspectable = Config.debug
    // 启动时的底色：页面上次记下的（见 bootLook）。WKWebView 不画它自己的白底：页面画出来之前露出来的就是窗口的底色——一开窗就是 App 的深 / 浅色，不闪白
    let look = WebController.bootLook()
    if ["setDrawsBackground:", "_setDrawsBackground:"].contains(where: { webView.responds(to: NSSelectorFromString($0)) }) { webView.setValue(false, forKey: "drawsBackground") } // KVC 找得到才设（找不到会抛异常）
    webView.underPageBackgroundColor = look.bg

    window.title = remoteMac.flatMap { UserDefaults.standard.string(forKey: "remote.name." + $0) } ?? Config.appName
    window.titleVisibility = .hidden
    window.titlebarAppearsTransparent = true
    window.tabbingMode = .disallowed
    window.collectionBehavior.insert(.fullScreenPrimary)
    window.minSize = workspaceMinSize
    window.backgroundColor = look.bg
    if let ap = look.appearance { window.appearance = ap } // 页面定死了深 / 浅（不跟系统）：红黄绿、标题栏一开始就对
    window.isReleasedWhenClosed = false
    let host = NSView(frame: webView.frame)
    host.wantsLayer = true
    window.contentView = host
    webView.frame = host.bounds
    webView.autoresizingMask = [.width, .height]
    host.addSubview(webView)
    if Config.terminal { window.bottomEdge.install(in: host) }
    window.delegate = self
    let frameName = remoteMac.map { "PaimonRemote-" + $0 } ?? (Config.terminal ? "PaimonTerminalMain" : "PaimonMain") + (winId > 1 ? "-\(winId)" : "") // 连另一台 Mac 的窗口：按那台记大小、位置
    if !window.setFrameUsingName(frameName) {
      let vf = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
      window.setFrame(vf.insetBy(dx: vf.width * 0.06, dy: vf.height * 0.06), display: false)
    }
    if isStandby {
      window.isExcludedFromWindowsMenu = true
      window.isRestorable = false
      window.setFrameAutosaveName("")
    } else {
      window.setFrameAutosaveName(frameName) // 记住大小、位置（下次开还在那）
    }
    // Paimon Terminal：拖进来的文件交给页面（贴路径），窗口到前面好接着打字
    if Config.terminal {
      webView.onFileHover = { [weak self] point in
        self?.emit("drop.hover", point.map { ["x": $0.x, "y": $0.y] } ?? [:])
      }
      webView.onFiles = { [weak self] paths, at in
        MainActor.assumeIsolated {
          guard let self else { return }
          NSApp.activate()
          self.window.makeKeyAndOrderFront(nil)
          self.emit("drop.paths", ["paths": paths, "x": at.x, "y": at.y])
        }
      }
    }

    let nc = NotificationCenter.default
    for n in [NSApplication.didBecomeActiveNotification, NSApplication.didResignActiveNotification] {
      nc.addObserver(forName: n, object: nil, queue: .main) { [weak self] _ in MainActor.assumeIsolated { self?.emitActive() } }
    }
  }

  func activateStandby(open: String?, topLeft: NSPoint?, cascadeFrom key: NSWindow?) {
    isStandby = false
    standbyReady = false
    window.isExcludedFromWindowsMenu = false
    let frameName = (Config.terminal ? "PaimonTerminalMain" : "PaimonMain") + (winId > 1 ? "-\(winId)" : "")
    if let topLeft {
      window.setFrameTopLeftPoint(topLeft)
    } else if let key {
      window.setFrameTopLeftPoint(NSPoint(x: key.frame.minX + 30, y: key.frame.maxY - 30))
    }
    window.setFrameAutosaveName(frameName)
    emit("standby.open", ["open": open ?? "", "fresh": open == nil || open!.isEmpty])
    window.makeKeyAndOrderFront(nil)
    NSApp.activate()
  }

  // 启动时窗口的底色、深浅：页面记下的（window.appearance 带的 boot：mode = auto 跟系统 / dark / light，深、浅各一个颜色，存在 UserDefaults），
  // 没记过：跟系统，纯黑 / 纯白
  static func bootLook() -> (bg: NSColor, appearance: NSAppearance?, dark: Bool) {
    let d = UserDefaults.standard, mode = d.string(forKey: "boot.mode") ?? "auto"
    let dark = mode == "dark" ? true : mode == "light" ? false : NSApp.effectiveAppearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
    let bg = d.string(forKey: dark ? "boot.bg.dark" : "boot.bg.light").flatMap(color(hex:)) ?? (dark ? .black : .white)
    return (bg, mode == "auto" ? nil : NSAppearance(named: dark ? .darkAqua : .aqua), dark)
  }
  // "#rrggbb" → NSColor（别的写法不认）
  static func color(hex: String) -> NSColor? {
    var s = hex.trimmingCharacters(in: .whitespaces)
    if s.hasPrefix("#") { s.removeFirst() }
    guard s.count == 6, let v = UInt32(s, radix: 16) else { return nil }
    return NSColor(srgbRed: CGFloat((v >> 16) & 255) / 255, green: CGFloat((v >> 8) & 255) / 255, blue: CGFloat(v & 255) / 255, alpha: 1)
  }

  static func bridgeSource() -> String {
    let url = Bundle.main.url(forResource: "bridge", withExtension: "js")
    let src = url.flatMap { try? String(contentsOf: $0, encoding: .utf8) } ?? ""
    let allowed = (try? JSONSerialization.data(withJSONObject: Config.bridgeOrigins)).flatMap { String(data: $0, encoding: .utf8) } ?? "[]"
    let info = (try? JSONSerialization.data(withJSONObject: ["platform": "macos", "app": Config.appName, "version": Config.version, "protocol": Bridge.protocolVersion, "local": Config.terminal] as [String: Any]))
      .flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
    return src.replacingOccurrences(of: "__ALLOWED__", with: allowed).replacingOccurrences(of: "__INFO__", with: info)
  }

  // 载入桌面。连不上（断网、服务器在重启）就显示一行字、隔几秒再试；15 秒还没有回应也重来一次
  private var loadGen = 0, committed = false, retries = 0
  func load() {
    loadGen += 1
    let gen = loadGen
    committed = false
    trace("load " + startURL.absoluteString)
    // 自动测试：NADOS_LOCAL_UI_SIMULATE=<网址> 直接把本地界面当成那个网址的页面打开（不去网站取账号那一段；量 https 源下本地脚本能不能用）
    if let sim = ProcessInfo.processInfo.environment["NADOS_LOCAL_UI_SIMULATE"], let su = URL(string: sim) { showLocal(su, "<script>window.TSU_UID = 0; window.TSU_SBX = false;</script>"); return }
    if localOn && LocalUI.isPage(startURL) { loadLocal(startURL) } else { webView.load(URLRequest(url: startURL)) }
    DispatchQueue.main.asyncAfter(deadline: .now() + 15) { [weak self] in
      MainActor.assumeIsolated { if let self, gen == self.loadGen, !self.committed { self.trace("no response in 15s"); self.load() } }
    }
  }
  // 本地界面：带着这个站的 Cookie 去网站取一次页面，只为那一段账号信息（window.TSU_UID …）；拿到了就用本地的界面文件拼好这一页交给 WKWebView。
  //   没登录（网站给的是登录页）：照旧打开网站（登录流程不变，登好了回到这一页时再换成本地的）；断网：用上次拿到的那一段，照样打开本地界面
  func loadLocal(_ page: URL) {
    let key = "localUI.inject." + (Config.origin(page) ?? "")
    webView.configuration.websiteDataStore.httpCookieStore.getAllCookies { [weak self] cookies in
      MainActor.assumeIsolated {
        guard let self else { return }
        let host = (page.host ?? "").lowercased()
        let jar = cookies.filter { c in
          let d = (c.domain.hasPrefix(".") ? String(c.domain.dropFirst()) : c.domain).lowercased()
          return (host == d || host.hasSuffix("." + d)) && page.path.hasPrefix(c.path.isEmpty ? "/" : c.path)
        }
        var req = URLRequest(url: page, cachePolicy: .reloadIgnoringLocalAndRemoteCacheData, timeoutInterval: 8)
        req.httpShouldHandleCookies = false
        let cookie = jar.map { $0.name + "=" + $0.value }.joined(separator: "; ")
        if !jar.isEmpty { req.setValue(cookie, forHTTPHeaderField: "Cookie") }
        req.setValue("text/html", forHTTPHeaderField: "Accept")
        // 自动模式下并行取网站构建号，防止首次启动的安装包被较旧的网站界面覆盖。
        let join = VerJoin()
        var verReq: URLRequest? = nil
        if LocalUI.source == "auto", var vc = URLComponents(url: page, resolvingAgainstBaseURL: false) {
          vc.path = "/version.json"; vc.query = nil; vc.fragment = nil
          if let vu = vc.url {
            var vr = URLRequest(url: vu, cachePolicy: .reloadIgnoringLocalAndRemoteCacheData, timeoutInterval: 5)
            vr.httpShouldHandleCookies = false
            if !jar.isEmpty { vr.setValue(cookie, forHTTPHeaderField: "Cookie") }
            verReq = vr
          }
        }
        let wantVer = verReq != nil // 真的问了才等它
        if let vr = verReq {
          URLSession.shared.dataTask(with: vr) { d, resp, _ in
            let b = (resp as? HTTPURLResponse)?.statusCode == 200 ? LocalUI.build(of: d) : 0
            DispatchQueue.main.async { MainActor.assumeIsolated { join.site = b; join.go?(); join.go = nil } }
          }.resume()
        }
        URLSession.shared.dataTask(with: req) { data, _, err in
          let inj = LocalUI.injection(in: data.flatMap { String(data: $0, encoding: .utf8) } ?? "")
          let failed = err != nil
          DispatchQueue.main.async {
            MainActor.assumeIsolated {
              if let inj {
                UserDefaults.standard.set(inj, forKey: key)
                if LocalUI.source == "site" { self.trace("ui source: site"); self.bypassOnce = true; self.webView.load(URLRequest(url: page)); return }
                let go = {
                  let lb = LocalUI.localBuild(), sb = join.site ?? 0
                  if wantVer && (sb > lb || (sb > 0 && sb == lb && LocalUI.bundledOnly)) { self.trace("load site UI build \(sb), local build \(lb)"); self.bypassOnce = true; self.webView.load(URLRequest(url: page)); return }
                  self.showLocal(page, inj)
                }
                if wantVer && join.site == nil { join.go = go } else { go() } // 网站的版本号还没回来：等它（最多 5 秒）
                return
              }
              if failed, let old = UserDefaults.standard.string(forKey: key) { self.trace("offline: local UI with the last account"); self.showLocal(page, old); return }
              self.trace("not signed in (or site error): load the site page")
              self.bypassOnce = true
              self.webView.load(URLRequest(url: page))
            }
          }
        }.resume()
      }
    }
  }
  private func showLocal(_ page: URL, _ inj: String, reload: Bool = false) {
    localReloadID = nil; awaitingLocalReload = nil
    guard let html = LocalUI.page(injection: inj, inline: ProcessInfo.processInfo.environment["NADOS_LOCAL_UI_INLINE"] == "1" || (!LocalUI.secureScheme && page.scheme == "https")) else { bypassOnce = true; webView.load(URLRequest(url: page)); return }
    let resp = HTTPURLResponse(url: page, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store"])!
    trace("local UI from " + (LocalUI.dir?.path ?? "?"))
    displayedLocalPage = (page, inj)
    simulatedAt = Date()
    let data = Data(html.utf8)
    let navigation = webView.loadSimulatedRequest(URLRequest(url: page), response: resp, responseData: data)
    guard reload, webView.url == page else { return }
    awaitingLocalReload = navigation
    // A normal navigation reaches didStart before the document itself loads.
    // Retry just this supplied response if WebKit is still waiting on policy.
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self, weak navigation] in
      guard let self, let navigation, self.awaitingLocalReload === navigation, self.webView.url == page else { return }
      self.awaitingLocalReload = nil
      self.webView.stopLoading()
      let id = UUID().uuidString
      self.localReloadID = id
      self.simulatedAt = Date()
      var request = URLRequest(url: page)
      request.setValue(id, forHTTPHeaderField: Self.localReloadHeader)
      self.bridge.health?.retryingLocalReload()
      self.webView.loadSimulatedRequest(request, response: resp, responseData: data)
    }
  }
  // 强制重新载入当前页面：对 loadSimulatedRequest 载入的本地界面直接重走 showLocal，
  // 避免 WebKit 对 simulated request 静默忽略 webView.reload() / location.reload() 导致「刷新不了」。
  func reloadPageNow() {
    bridge.health?.willReload()
    webView.stopLoading()
    if localOn {
      if let current = displayedLocalPage {
        showLocal(current.url, current.injection, reload: true)
      } else {
        load()
      }
    } else {
      webView.reload()
    }
  }
  private func offline(_ error: NSError) {
    let esc = { (s: String) in s.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;") }
    let wait = min(30, 3 << min(retries, 3))
    retries += 1
    loadGen += 1
    let gen = loadGen
    let look = WebController.bootLook(), hi = look.dark ? "#e5e5ea" : "#1d1d1f", lo = look.dark ? "#8e8e93" : "#6e6e73" // 同启动的底色：深就深、浅就浅
    webView.loadHTMLString("<!doctype html><meta charset=\"utf-8\"><body style=\"margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:transparent;color:\(lo);" +
      "font:14px -apple-system,'PingFang SC',sans-serif;text-align:center;-webkit-user-select:none\"><div><div style=\"font-size:17px;color:\(hi);margin-bottom:8px\">无法连接到 " +
      esc(Config.startURL.host ?? "") + "</div><div>" + esc(error.localizedDescription) + "</div><div style=\"margin-top:14px\">\(wait) 秒后重试</div></div>", baseURL: nil)
    DispatchQueue.main.asyncAfter(deadline: .now() + .seconds(wait)) { [weak self] in MainActor.assumeIsolated { if let self, gen == self.loadGen { self.load() } } }
  }

  // ---- 原生 → 页面 ----
  func emit(_ type: String, _ detail: [String: Any]) {
    webView.callAsyncJavaScript("if (window.nadosNative && window.nadosNative._emit) window.nadosNative._emit(type, detail)", arguments: ["type": type, "detail": detail], in: nil, in: .page) { _ in }
  }
  private var lastActive: Bool?
  func emitActive() {
    let a = isActive
    if a == lastActive { return }
    lastActive = a
    emit("active", ["active": a])
  }

  // ---- 窗口 ----
  private var rowStep: CGFloat = 14
  private var columnStep: CGFloat = 7
  private var lastGridChange: TimeInterval?
  private var lastResizeSize: NSSize?
  private var fixedWidth: CGFloat = 0
  private var fixedHeight: CGFloat = 0

  func setRowGrid(row: CGFloat, chrome: CGFloat, viewport: CGFloat, column: CGFloat?, chromeWidth: CGFloat?) {
    let scale = webView.pageZoom
    // Layout reports describe the grid for the next drag. Resizing the window
    // here feeds intermediate sidebar and composer measurements back to WebKit.
    guard Config.terminal, row > 0, !window.inLiveResize, !window.bottomEdge.dragging,
          abs(webView.bounds.height - viewport * scale) < 2 else { return }
    rowStep = row * scale
    fixedHeight = window.frame.height - webView.bounds.height + chrome * scale
    if let column, column > 0, let chromeWidth, chromeWidth >= 0 {
      columnStep = column * scale
      fixedWidth = window.frame.width - webView.bounds.width + chromeWidth * scale
    }
  }

  private func snappedWidth(_ width: CGFloat) -> CGFloat {
    let minimum = ceil((window.minSize.width - fixedWidth) / columnStep)
    let columns = max(minimum, ((width - fixedWidth) / columnStep).rounded())
    return (fixedWidth + columns * columnStep).rounded()
  }

  private func snappedHeight(_ height: CGFloat) -> CGFloat {
    let minimum = ceil((window.minSize.height - fixedHeight) / rowStep)
    let rows = max(minimum, ((height - fixedHeight) / rowStep).rounded())
    return (fixedHeight + rows * rowStep).rounded()
  }

  func windowWillResize(_ sender: NSWindow, to proposed: NSSize) -> NSSize {
    guard Config.terminal, !isFullScreen else { return proposed }
    let current = sender.frame.size
    let snapped = NSSize(width: proposed.width == current.width ? current.width : snappedWidth(proposed.width),
                  height: proposed.height == current.height ? current.height : snappedHeight(proposed.height))
    let previous = window.bottomEdge.dragging ? current : lastResizeSize
    if (sender.inLiveResize || window.bottomEdge.dragging), let previous, previous != snapped {
      let now = ProcessInfo.processInfo.systemUptime
      // Mark the first detent or a deliberate step after a pause. Each crossed
      // grid line extends the quiet interval during a continuous drag.
      if lastGridChange.map({ now - $0 >= 0.18 }) ?? true {
        NSHapticFeedbackManager.defaultPerformer.perform(.alignment, performanceTime: .now)
      }
      lastGridChange = now
      lastResizeSize = snapped
    }
    return snapped
  }

  func windowDidBecomeKey(_ notification: Notification) { emitActive(); menus.reapply(); restorePageInputIfReady() } // 菜单栏跟着前面那个窗口
  func windowWillClose(_ notification: Notification) { menus.closeChecklist(); bridge.local?.dockTerminals(); bridge.rdp?.closeAll(); if winId > 1 { (NSApp.delegate as? AppDelegate)?.closed(self) } } // 关窗口：这个窗口里的远程桌面都断开
  func windowDidResignKey(_ notification: Notification) {
    window.bottomEdge.cancelDrag()
    menus.closeChecklist()
    emitActive()
  }
  func windowWillStartLiveResize(_ notification: Notification) {
    menus.closeChecklist()
    lastResizeSize = window.frame.size
    lastGridChange = nil
  }
  func windowDidEndLiveResize(_ notification: Notification) { lastResizeSize = nil }
  func windowDidEnterFullScreen(_ notification: Notification) {
    window.bottomEdge.isHidden = true
    emit("fullscreen", ["on": true, "inset": 0])
  }
  func windowDidExitFullScreen(_ notification: Notification) {
    window.bottomEdge.isHidden = false
    emit("fullscreen", ["on": false, "inset": buttonsInset])
  }
  // 点红色按钮：窗口收起来但页面不关（agent 还在跑）；点 Dock 图标再出来
  func windowShouldClose(_ sender: NSWindow) -> Bool {
    if remoteMac != nil { return true } // 连着另一台 Mac 的窗口：关了就是断开（终端、程序在那台 Mac 上照常跑，下次打开接回来）
    if winId > 1, (bridge.local?.running() ?? []).isEmpty { return true } // 新建的窗口：里面没有程序在跑才真关掉
    sender.orderOut(nil) // 主窗口、有程序在跑的窗口：只收起来（不小心点了红色按钮也不影响 Agent、命令）；菜单栏图标、程序坞叫回来
    if winId > 1 { (NSApp.delegate as? AppDelegate)?.windowVisibilityChanged() }
    return false
  }

  // WebKit normally looks up an external sign-in provider even for bytes we
  // already supplied. Only the native replacement of the current local page
  // needs a local policy decision. Network and login requests use the original
  // preferences, including any navigation that follows this callback.
  private func allowLocalReplacement(_ decide: @MainActor (WKNavigationActionPolicy) -> Void) {
    let preferences = webView.configuration.preferences as AnyObject
    guard preferences.responds(to: #selector(LocalPageWebPreferences.studioSetSSOEnabled(_:))),
          preferences.studioSSOEnabled?() == true else { decide(.allow); return }
    preferences.studioSetSSOEnabled?(false)
    defer { preferences.studioSetSSOEnabled?(true) }
    decide(.allow)
  }

  // ---- 导航：站内留在 App 里；登录（/auth/login）交给系统浏览器，做完回到 App；别的交给默认浏览器 ----
  func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor @Sendable (WKNavigationActionPolicy) -> Void) {
    if action.shouldPerformDownload { return decisionHandler(.download) }
    guard let url = action.request.url, let scheme = url.scheme?.lowercased() else { return decisionHandler(.cancel) }
    if !(action.targetFrame?.isMainFrame ?? true) { return decisionHandler(.allow) } // 页面里的 iframe（Safari 里开的网页等）不管
    if url != displayedLocalPage?.url { awaitingLocalReload = nil; localReloadID = nil }
    // 本地界面：要打开（刷新、登好了回来、location.href）的是这一页 → 换成本地拼的那一页；本地拼好交给 WebKit 的那一次放行
    if localOn, LocalUI.isPage(url), Config.origin(url) == Config.origin(startURL) {
      if let id = localReloadID, url == displayedLocalPage?.url, url == webView.url,
         action.request.value(forHTTPHeaderField: Self.localReloadHeader) == id {
        localReloadID = nil; simulatedAt = nil
        allowLocalReplacement(decisionHandler)
        return
      }
      if let t = simulatedAt, Date().timeIntervalSince(t) < 5 { simulatedAt = nil; return decisionHandler(.allow) }
      if bypassOnce { bypassOnce = false; return decisionHandler(.allow) }
      decisionHandler(.cancel)
      if action.navigationType == .reload, let current = displayedLocalPage, current.url == url, webView.url == url {
        showLocal(url, current.injection, reload: true)
      } else {
        displayedLocalPage = nil
        loadLocal(url)
      }
      return
    }
    if url.path == "/auth/login", !(url.query ?? "").contains("dev="), let o = Config.origin(url), o == Config.origin(Config.startURL) || Config.bridgeAllowed(o) { // ?dev=：本地开发的测试登录，照常在页面里
      let next = Config.startURL.path.isEmpty ? "/" : Config.startURL.path
      let browser = { [weak self] in
        guard let self else { return }
        self.trace("login in the browser: " + o)
        self.auth.start(origin: o, next: next) { [weak self] back in self?.webView.load(URLRequest(url: back)) }
      }
      // 这台 Mac 开了「用 Touch ID 登录」：先按指纹（系统的框），不开浏览器；取消了、不成再走浏览器
      if AuthKey.enrolled(origin: o) {
        trace("login with Touch ID: " + o)
        Task { @MainActor [weak self] in
          if let back = await AuthKey.login(origin: o, next: next) { self?.webView.load(URLRequest(url: back)) } else { browser() }
        }
      } else { browser() }
      return decisionHandler(.cancel)
    }
    if ["about", "blob", "data"].contains(scheme) || Config.inApp(url) { return decisionHandler(.allow) }
    if ["http", "https", "mailto", "tel", "facetime"].contains(scheme) { NSWorkspace.shared.open(url) }
    decisionHandler(.cancel)
  }
  func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse, decisionHandler: @escaping @MainActor @Sendable (WKNavigationResponsePolicy) -> Void) {
    let cd = (response.response as? HTTPURLResponse)?.value(forHTTPHeaderField: "Content-Disposition") ?? ""
    decisionHandler(!response.canShowMIMEType || cd.lowercased().hasPrefix("attachment") ? .download : .allow)
  }
  func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
  func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }
  // 网页进程崩了（内存等）：重新载入，同刷新
  private func clearDockBadgeSessions() {
    guard !badgeSessions.isEmpty else { return }
    badgeSessions.removeAll()
    (NSApp.delegate as? AppDelegate)?.syncDockBadge()
  }
  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { clearDockBadgeSessions(); trace("web content process terminated"); if localOn { load() } else { webView.reload() } }
  // 载入过程记一笔（自测时写进结果，查「页面一直白着」这类问题）
  var events: [String] = []
  func trace(_ s: String) { if events.count < 200 { events.append(String(format: "%.1f ", Date().timeIntervalSince(started)) + s) } }
  private let started = Date()
  func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
    if navigation === awaitingLocalReload { awaitingLocalReload = nil }
    bridge.health?.navigationStarted()
    pendingPageInput = false; clearDockBadgeSessions(); resetTabFocus(); window.diagramZoomRect = nil
    trace("start " + (webView.url?.absoluteString ?? ""))
  }
  func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
    bridge.health?.commit(self)
    bridge.web?.closeAll()
    bridge.local?.cancelPageWork()
    trace("commit " + (webView.url?.absoluteString ?? ""))
    if webView.url?.scheme != "about" { committed = true; retries = 0 }
  }
  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    trace("finish " + (webView.url?.absoluteString ?? ""))
    bridge.health?.sample()
    pendingPageInput = true
    restorePageInputIfReady()
  }
  private var pendingPageInput = false
  private func restorePageInputIfReady() {
    guard pendingPageInput, window.isKeyWindow, window.attachedSheet == nil else { return }
    if let view = window.firstResponder as? NSView, view !== webView, !view.isDescendant(of: webView), view !== window.contentView { return }
    if let view = window.firstResponder as? NSView, view.isDescendant(of: webView) {
      // WebKit may already be composing in its internal content view.
    } else if !window.makeFirstResponder(webView) { return }
    pendingPageInput = false
    webView.evaluateJavaScript("""
      if (document.activeElement === document.body && !document.querySelector('.st-modal,.st-menu,.st-pal,[aria-modal="true"]')) {
        window.TSU_TERM?.front()?.ws?.active?.focus?.();
      }
      """, completionHandler: nil)
  }
  // 网页里存起来的密钥（WebCrypto）用的主密钥：App 自己给（WebCryptoKey.swift）——不让 WebKit 放进钥匙串（那一项每次更新都要输开机密码）
  @objc(_webCryptoMasterKeyForWebView:completionHandler:)
  func webCryptoMasterKey(_ webView: WKWebView, completionHandler: @escaping (Data?) -> Void) { WebCryptoKey.get(completionHandler) }

  func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
    if navigation === awaitingLocalReload { awaitingLocalReload = nil }
    let e = error as NSError
    trace("fail provisional: \(e.domain) \(e.code) " + e.localizedDescription)
    // 取消（点了别的链接）、转成下载（WebKit 的 102）不算；网络上的错：显示一行字、过一会儿重试
    if e.domain == NSURLErrorDomain && e.code != NSURLErrorCancelled { committed = true; offline(e) }
  }
  func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { trace("fail: " + error.localizedDescription) }

  // ---- 新窗口（target=_blank、window.open）：交给默认浏览器 ----
  func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
    if let u = action.request.url, let s = u.scheme?.lowercased(), ["http", "https", "mailto"].contains(s) { NSWorkspace.shared.open(u) }
    return nil
  }

  // ---- alert / confirm / prompt ----
  func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor @Sendable () -> Void) {
    let a = NSAlert()
    a.messageText = message
    a.addButton(withTitle: "好")
    a.beginSheetModal(for: window) { _ in completionHandler() }
  }
  func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor @Sendable (Bool) -> Void) {
    let a = NSAlert()
    a.messageText = message
    a.addButton(withTitle: "好")
    a.addButton(withTitle: "取消")
    a.beginSheetModal(for: window) { r in completionHandler(r == .alertFirstButtonReturn) }
  }
  func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor @Sendable (String?) -> Void) {
    let a = NSAlert()
    a.messageText = prompt
    let f = NSTextField(frame: NSRect(x: 0, y: 0, width: 280, height: 24))
    f.stringValue = defaultText ?? ""
    a.accessoryView = f
    a.addButton(withTitle: "好")
    a.addButton(withTitle: "取消")
    a.window.initialFirstResponder = f
    a.beginSheetModal(for: window) { r in completionHandler(r == .alertFirstButtonReturn ? f.stringValue : nil) }
  }

  // ---- <input type=file> ----
  func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor @Sendable ([URL]?) -> Void) {
    let p = NSOpenPanel()
    p.allowsMultipleSelection = parameters.allowsMultipleSelection
    p.canChooseDirectories = parameters.allowsDirectories
    p.canChooseFiles = true
    p.beginSheetModal(for: window) { r in completionHandler(r == .OK ? p.urls : nil) }
  }

  // ---- 摄像头、麦克风：本站直接给（系统那一层的授权另外由 macOS 问）；别的网页照常问 ----
  func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping @MainActor @Sendable (WKPermissionDecision) -> Void) {
    decisionHandler(Config.bridgeAllowed(Config.origin(origin)) ? .grant : .prompt)
  }

  // ---- 下载：存进「下载」文件夹（重名加 (1)、(2)），完成后 Dock 里的下载堆栈跳一下 ----
  func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping @MainActor @Sendable (URL?) -> Void) {
    let dir = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0]
    let name = suggestedFilename.isEmpty ? "download" : suggestedFilename
    var url = dir.appendingPathComponent(name), n = 1
    let base = (name as NSString).deletingPathExtension, ext = (name as NSString).pathExtension
    while FileManager.default.fileExists(atPath: url.path) {
      url = dir.appendingPathComponent(base + " (\(n))" + (ext.isEmpty ? "" : "." + ext))
      n += 1
    }
    downloads[ObjectIdentifier(download)] = url
    completionHandler(url)
  }
  func downloadDidFinish(_ download: WKDownload) {
    guard let url = downloads.removeValue(forKey: ObjectIdentifier(download)) else { return }
    DistributedNotificationCenter.default().post(name: Notification.Name("com.apple.DownloadFileFinished"), object: url.path)
  }
  func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
    downloads.removeValue(forKey: ObjectIdentifier(download))
    NSLog("Paimon: download failed: %@", error.localizedDescription)
  }
}
