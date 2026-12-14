// WebView.swift —— WKWebView 多一样：Paimon Terminal 里从访达、截图的缩略图拖文件进来 = 把路径交给页面，贴进鼠标下面那个终端（同「终端」、iTerm；
// Claude Code 认图片路径：拖张截图进来就是附图）。页面自己里面的拖（标签页、窗格）、网页桌面里的拖都照旧交给 WebKit
import AppKit
import WebKit

final class WebView: WKWebView {
  var onFiles: (([String], NSPoint) -> Void)? // 路径；落点（页面坐标：左上角为原点）
  var onFileHover: ((NSPoint?) -> Void)?
  private var mine = false
  private var mineSeq: Int?
  private var lastHover: NSPoint?

  private func pagePoint(_ info: NSDraggingInfo) -> NSPoint {
    let p = convert(info.draggingLocation, from: nil)
    let zoom = max(0.1, pageZoom)
    return NSPoint(x: p.x / zoom, y: (isFlipped ? p.y : bounds.height - p.y) / zoom)
  }
  private func updateHover(_ point: NSPoint?) {
    guard point != lastHover else { return }
    lastHover = point
    onFileHover?(point)
  }

  private func isMine(_ info: NSDraggingInfo?) -> Bool {
    if mine { return true }
    if let seq = mineSeq, let info, info.draggingSequenceNumber == seq { return true }
    return false
  }

  private func fileURLs(_ info: NSDraggingInfo) -> [String] {
    let pb = info.draggingPasteboard
    var out: [String] = []
    if let urls = pb.readObjects(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL] {
      for u in urls {
        let path = u.standardizedFileURL.path
        if !path.isEmpty && !out.contains(path) { out.append(path) }
      }
    }
    if out.isEmpty, let legacy = pb.propertyList(forType: NSPasteboard.PasteboardType("NSFilenamesPboardType")) as? [String] {
      out = legacy.filter { !$0.isEmpty }
    }
    return out
  }

  private func hasRawImage(_ info: NSDraggingInfo) -> Bool {
    let types = info.draggingPasteboard.types ?? []
    return types.contains(.png) || types.contains(.tiff)
  }

  private func canHandle(_ info: NSDraggingInfo) -> Bool {
    guard onFiles != nil, info.draggingSource == nil else { return false } // 别的 App 拖来的才管
    return !fileURLs(info).isEmpty || hasRawImage(info)
  }

  private func saveRawImage(_ info: NSDraggingInfo) -> String? {
    let pb = info.draggingPasteboard
    let pngData: Data? = {
      if let d = pb.data(forType: .png), !d.isEmpty { return d }
      if let tiff = pb.data(forType: .tiff), let rep = NSBitmapImageRep(data: tiff) {
        return rep.representation(using: .png, properties: [:])
      }
      return nil
    }()
    guard let pngData,
          let appSupport = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first else { return nil }
    let dir = appSupport.appendingPathComponent("Vibing Studio/shots", isDirectory: true)
    try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    let file = dir.appendingPathComponent("shot-drop-\(UUID().uuidString.lowercased()).png")
    do {
      try pngData.write(to: file, options: .atomic)
      return file.path
    } catch {
      return nil
    }
  }

  private func files(_ info: NSDraggingInfo) -> [String]? {
    guard onFiles != nil, info.draggingSource == nil else { return nil }
    let urls = fileURLs(info)
    if !urls.isEmpty { return urls }
    if let saved = saveRawImage(info) { return [saved] }
    return nil
  }

  override func draggingEntered(_ info: NSDraggingInfo) -> NSDragOperation {
    if canHandle(info) {
      mine = true
      mineSeq = info.draggingSequenceNumber
      updateHover(pagePoint(info))
      return .copy
    }
    mine = false
    mineSeq = nil
    return super.draggingEntered(info)
  }
  override func draggingUpdated(_ info: NSDraggingInfo) -> NSDragOperation {
    if isMine(info) {
      mine = true
      updateHover(pagePoint(info))
      return .copy
    }
    return super.draggingUpdated(info)
  }
  override func draggingExited(_ info: NSDraggingInfo?) {
    if isMine(info) {
      mine = false
      updateHover(nil)
      return
    }
    super.draggingExited(info)
  }
  override func prepareForDragOperation(_ info: NSDraggingInfo) -> Bool {
    if isMine(info) || canHandle(info) {
      mine = true
      mineSeq = info.draggingSequenceNumber
      return true
    }
    return super.prepareForDragOperation(info)
  }
  override func performDragOperation(_ info: NSDraggingInfo) -> Bool {
    if isMine(info) || canHandle(info) {
      mine = false
      mineSeq = info.draggingSequenceNumber
      updateHover(nil)
      guard let paths = files(info), !paths.isEmpty else { return false }
      onFiles?(paths, pagePoint(info))
      return true
    }
    return super.performDragOperation(info)
  }
  override func concludeDragOperation(_ info: NSDraggingInfo?) {
    if isMine(info) {
      mine = false
      updateHover(nil)
      return
    }
    super.concludeDragOperation(info)
  }
  override func draggingEnded(_ info: NSDraggingInfo) {
    // 自己接管的拖放不要再转给 super.draggingEnded（之前没调 super.draggingEntered，转给 WKWebView 会弄坏它的拖放状态，导致第 2 次拖截图失效）
    if isMine(info) {
      mine = false
      mineSeq = nil
      updateHover(nil)
      return
    }
    super.draggingEnded(info)
  }
}
