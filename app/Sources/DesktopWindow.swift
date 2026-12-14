// DesktopWindow.swift —— 装网页桌面的那个窗口：没有标题栏（网页自己画了菜单栏），菜单栏里空着的地方当标题栏用；⌘Q / ⌘H 归原生，别的 ⌘ 组合都给网页
import AppKit

final class DesktopWindow: NSWindow {
  // 网页报上来的拖动区（CSS 像素，左上角为原点；页面不缩放时 = 窗口里的点）
  var dragRegions: [NSRect] = []
  let bottomEdge = BottomResizeEdge()

  private var tabRestoreFrame: NSRect?

  func setTabRestoreFrame(_ frame: NSRect) {
    tabRestoreFrame = frame
    setFrame(frame, display: true)
  }

  override func constrainFrameRect(_ frameRect: NSRect, to screen: NSScreen?) -> NSRect {
    // AppKit checks this again after presentation. Keep that exact placement
    // while it intersects the screen; other moves and resizes use AppKit's rules.
    if frameRect == tabRestoreFrame, screen?.frame.intersects(frameRect) != false { return frameRect }
    tabRestoreFrame = nil
    return super.constrainFrameRect(frameRect, to: screen)
  }

  var imageWheelZoom = false
  var imageTrackpadPan = false
  var onImagePan: ((NSEvent, NSPoint) -> Void)?
  var diagramZoomRect: NSRect?
  var onDiagramMagnify: ((CGFloat, NSPoint) -> Void)?

  override func sendEvent(_ event: NSEvent) {
    // The final points can hit the window frame instead of its content view.
    // Pick one owner on press and keep it until release, even outside the view.
    switch event.type {
    case .leftMouseDown:
      bottomEdge.cancelDrag()
      if bottomEdge.superview != nil, !bottomEdge.isHidden, !styleMask.contains(.fullScreen),
         styleMask.contains(.resizable), bottomEdge.bounds.contains(bottomEdge.convert(event.locationInWindow, from: nil)) {
        bottomEdge.mouseDown(with: event)
        return
      }
    case .leftMouseDragged where bottomEdge.dragging:
      bottomEdge.mouseDragged(with: event)
      return
    case .leftMouseUp where bottomEdge.dragging:
      bottomEdge.mouseUp(with: event)
      return
    default: break
    }
    let wheelZoom = event.type == .scrollWheel && imageWheelZoom &&
      !event.hasPreciseScrollingDeltas && event.scrollingDeltaY != 0
    if event.type == .scrollWheel, imageTrackpadPan, event.hasPreciseScrollingDeltas,
       !event.phase.isEmpty || !event.momentumPhase.isEmpty,
       event.modifierFlags.intersection([.control, .command]).isEmpty,
       let rect = diagramZoomRect, let cv = contentView, let onImagePan {
      let local = cv.convert(event.locationInWindow, from: nil)
      let point = NSPoint(x: local.x, y: cv.isFlipped ? local.y : cv.bounds.height - local.y)
      if rect.contains(point) {
        onImagePan(event, point)
        return
      }
    }
    if event.type == .magnify || wheelZoom, let rect = diagramZoomRect, let cv = contentView {
      let local = cv.convert(event.locationInWindow, from: nil)
      let top = NSPoint(x: local.x, y: cv.isFlipped ? local.y : cv.bounds.height - local.y)
      if rect.contains(top), let onDiagramMagnify {
        let delta = wheelZoom ? exp(max(-2, min(2, event.scrollingDeltaY * 0.096))) - 1 : event.magnification
        onDiagramMagnify(delta, top)
        return
      }
    }
    if event.type == .leftMouseDown, !styleMask.contains(.fullScreen), let cv = contentView, !dragRegions.isEmpty {
      let p = event.locationInWindow, top = NSPoint(x: p.x, y: cv.bounds.height - p.y)
      if dragRegions.contains(where: { $0.contains(top) }) {
        if event.clickCount == 2 { titlebarDoubleClick() } else { performDrag(with: event) }
        return
      }
    }
    super.sendEvent(event)
  }

  // 同 macOS：双击标题栏按「系统设置 › 桌面与程序坞」里选的来（缩放 / 最小化 / 不动）
  private func titlebarDoubleClick() {
    switch UserDefaults.standard.string(forKey: "AppleActionOnDoubleClick") ?? "Maximize" {
    case "Minimize": miniaturize(nil)
    case "None": break
    default: zoom(nil)
    }
  }

  // 网页先拿到按键（WKWebView 会把没用掉的再交给菜单）；只有退出、隐藏不让网页拦
  override func performKeyEquivalent(with event: NSEvent) -> Bool {
    let m = event.modifierFlags.intersection(.deviceIndependentFlagsMask).subtracting([.capsLock, .numericPad, .function])
    switch (event.charactersIgnoringModifiers?.lowercased() ?? "", m) {
    case ("q", [.command]): DispatchQueue.main.async { NSApp.terminate(nil) }; return true
    case ("h", [.command]): NSApp.hide(nil); return true
    case ("h", [.command, .option]): NSApp.hideOtherApplications(nil); return true
    default: return super.performKeyEquivalent(with: event)
    }
  }
}

// AppKit handles drags from outside the frame. Give the inside of the bottom
// border the same affordance before WebKit can treat it as a text selection.
final class BottomResizeEdge: NSView {
  private var start: (frame: NSRect, y: CGFloat)?
  var dragging: Bool { start != nil }

  func install(in host: NSView) {
    // Leave the two corners to the system's diagonal resizing.
    frame = NSRect(x: 16, y: 0, width: host.bounds.width - 32, height: 5)
    autoresizingMask = [.width, .maxYMargin]
    host.addSubview(self)
  }

  override func resetCursorRects() {
    addCursorRect(bounds, cursor: .resizeUpDown)
  }

  override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }

  override func mouseDown(with event: NSEvent) {
    guard let window, window.styleMask.contains(.resizable), !window.styleMask.contains(.fullScreen) else { return }
    start = (window.frame, window.convertPoint(toScreen: event.locationInWindow).y)
  }

  override func mouseDragged(with event: NSEvent) {
    guard let window, let start, !window.styleMask.contains(.fullScreen) else { return }
    // Always use the original screen position so fractional row movements accumulate.
    let y = window.convertPoint(toScreen: event.locationInWindow).y
    var target = start.frame
    let proposed = NSSize(width: target.width, height: target.height + start.y - y)
    let size = window.delegate?.windowWillResize?(window, to: proposed) ?? proposed
    let lowerLimit = min(target.minY, window.screen?.visibleFrame.minY ?? target.minY)
    let maximum = min(window.maxSize.height, target.maxY - lowerLimit)
    let height = max(window.minSize.height, min(maximum, size.height))
    guard height != window.frame.height else { return }
    target.origin.y = target.maxY - height
    target.size.height = height
    window.setFrame(target, display: true)
  }

  func cancelDrag() { start = nil }
  override func mouseUp(with event: NSEvent) { cancelDrag() }
}
