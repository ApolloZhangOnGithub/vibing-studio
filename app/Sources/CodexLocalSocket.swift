import CryptoKit
import Foundation
import Network


/// A single connection to the existing Codex daemon. The peer never supplies
/// a socket path. All framing and writes run on this private serial queue.
final class CodexLocalSocket: @unchecked Sendable {
    enum Failure: Error { case closed, overflow }
    typealias Sink = AsyncThrowingStream<Data, Error>.Continuation
    private typealias Write = CheckedContinuation<Void, Error>
    private let channel: NWConnection
    private let queue: DispatchQueue
    private let sink: Sink
    private let key = Data((0..<16).map { _ in UInt8.random(in: .min ... .max) }).base64EncodedString()
    private let limit = 64 * 1024 * 1024
    private var buffer = Data()
    private var fragmented: Data?
    private var connected = false
    private var closed = false
    private var pending: [(Data, Write)] = []

    let messages: AsyncThrowingStream<Data, Error>

    init() throws {
        let env = ProcessInfo.processInfo.environment
        let root = env["CODEX_HOME"] ?? (env["NADOS_HOME"] ?? NSHomeDirectory()) + "/.codex"
        let path = root + "/app-server-control/app-server-control.sock"
        guard FileManager.default.fileExists(atPath: path) else { throw Failure.closed }
        channel = NWConnection(to: .unix(path: path), using: .tcp)
        queue = DispatchQueue(label: "studio.remote.codex")
        (messages, sink) = AsyncThrowingStream.makeStream(of: Data.self, bufferingPolicy: .bufferingOldest(256))
    }

    func start() {
        channel.stateUpdateHandler = { [weak self] state in
            guard let self else { return }
            switch state {
            case .ready: self.upgrade()
            case let .waiting(error), let .failed(error): self.finish(error)
            case .cancelled: self.finish(nil)
            default: break
            }
        }
        channel.start(queue: queue)
    }

    private func upgrade() {
        let request = [
            "GET / HTTP/1.1", "Host: localhost", "Upgrade: websocket",
            "Connection: Upgrade", "Sec-WebSocket-Key: \(key)", "Sec-WebSocket-Version: 13", "", ""
        ].joined(separator: "\r\n")
        channel.send(content: Data(request.utf8), completion: .contentProcessed { [weak self] error in
            if let error { self?.finish(error) } else { self?.receive() }
        })
    }

    private func acceptUpgrade() throws -> Bool {
        guard let end = buffer.range(of: Data("\r\n\r\n".utf8)) else {
            if buffer.count > 16384 { throw Failure.closed }
            return false
        }
        let lines = String(decoding: buffer[..<end.lowerBound], as: UTF8.self).components(separatedBy: "\r\n")
        let digest = Insecure.SHA1.hash(data: Data((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").utf8))
        let accept = Data(digest).base64EncodedString()
        guard lines.first?.split(separator: " ").dropFirst().first == "101",
              lines.dropFirst().contains(where: { header in
                  let pair = header.split(separator: ":", maxSplits: 1)
                  return pair.count == 2 && pair[0].lowercased() == "sec-websocket-accept"
                      && pair[1].trimmingCharacters(in: .whitespaces) == accept
              }) else { throw Failure.closed }
        buffer.removeSubrange(..<end.upperBound)
        connected = true
        for (data, reply) in pending { write(data, opcode: 1, reply: reply) }
        pending.removeAll()
        return true
    }

    private func receive() {
        guard !closed else { return }
        channel.receive(minimumIncompleteLength: 1, maximumLength: 128 * 1024) { [weak self] data, _, end, error in
            guard let self, !self.closed else { return }
            if let data { self.buffer.append(data) }
            do {
                if try self.connected || self.acceptUpgrade() {
                    while try self.readFrame() {}
                }
            } catch { self.finish(error); return }
            if end || error != nil { self.finish(error); return }
            self.receive()
        }
    }

    private func deliver(_ data: Data) throws {
        if case .dropped = sink.yield(data) { throw Failure.overflow }
    }

    private func readFrame() throws -> Bool {
        guard buffer.count >= 2 else { return false }
        let offset = buffer.startIndex
        let flags = buffer[offset], size = buffer[offset + 1]
        let code = flags & 15, final = flags & 128 != 0
        guard flags & 112 == 0, size < 128 else { throw Failure.closed }
        let ext = size == 126 ? 2 : size == 127 ? 8 : 0
        let header = 2 + ext
        guard buffer.count >= header else { return false }
        let length = ext == 0 ? UInt64(size) :
            buffer[(offset+2)..<(offset+header)].reduce(UInt64(0)) { ($0 << 8) | UInt64($1) }
        guard length <= limit, code < 8 || (final && length <= 125) else { throw Failure.closed }
        guard buffer.count >= header + Int(length) else { return false }
        let end = offset + header + Int(length)
        let payload = buffer.subdata(in: (offset + header)..<end)
        buffer.removeSubrange(..<end)
        switch code {
        case 0:
            guard let count = fragmented?.count, count + payload.count <= limit else { throw Failure.closed }
            fragmented?.append(payload)
            if final, let whole = fragmented { try deliver(whole); fragmented = nil }
        case 1, 2:
            guard fragmented == nil else { throw Failure.closed }
            if final { try deliver(payload) } else { fragmented = payload }
        case 9: write(payload, opcode: 10)
        case 10: break
        default: throw Failure.closed
        }
        return true
    }

    func send(_ data: Data) async throws {
        try await withCheckedThrowingContinuation { (reply: Write) in
            queue.async {
                if self.closed || data.count > self.limit { reply.resume(throwing: Failure.closed) }
                else if self.connected { self.write(data, opcode: 1, reply: reply) }
                else { self.pending.append((data, reply)) }
            }
        }
    }

    private func write(_ data: Data, opcode: UInt8, reply: Write? = nil) {
        var frame = Data([128 | opcode])
        switch data.count {
        case 0..<126: frame.append(128 | UInt8(data.count))
        case 126...65535:
            frame.append(254)
            withUnsafeBytes(of: UInt16(data.count).bigEndian) { frame.append(contentsOf: $0) }
        default:
            frame.append(255)
            withUnsafeBytes(of: UInt64(data.count).bigEndian) { frame.append(contentsOf: $0) }
        }
        let mask = (0..<4).map { _ in UInt8.random(in: .min ... .max) }
        frame.append(contentsOf: mask)
        var masked = data
        masked.withUnsafeMutableBytes { (bytes: UnsafeMutableRawBufferPointer) in
            for i in bytes.indices { bytes[i] ^= mask[i & 3] }
        }
        frame.append(masked)
        channel.send(content: frame, completion: .contentProcessed { [weak self] error in
            if let error { reply?.resume(throwing: error); self?.finish(error) }
            else { reply?.resume() }
        })
    }

    func close(_ error: Error?) {
        queue.async { self.finish(error) }
    }

    private func finish(_ error: Error?) {
        guard !closed else { return }
        closed = true
        for (_, reply) in pending { reply.resume(throwing: error ?? Failure.closed) }
        pending.removeAll()
        sink.finish(throwing: error)
        channel.cancel()
    }
}
