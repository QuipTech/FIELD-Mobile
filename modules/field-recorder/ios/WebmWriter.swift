import Foundation

/**
 A streaming WebM muxer: the header goes out first, then a cluster about every second, so the file
 can be cut into parts and uploaded while it grows. Parts joined in order are one WebM.
 */
final class WebmWriter {
  enum Track: UInt8 { case video = 1, audio = 2 }

  private struct Block {
    let track: Track
    let timeMs: Int64
    let key: Bool
    let data: Data
  }

  private let handle: FileHandle
  private let lock = NSLock()
  private var pending: [Block] = []
  private var clusterStart: Int64 = -1
  private var closed = false
  private static let clusterMs: Int64 = 1000

  init(path: String, width: Int, height: Int, sampleRate: Int, channels: Int, opusHead: Data) throws {
    FileManager.default.createFile(atPath: path, contents: nil)
    handle = try FileHandle(forWritingTo: URL(fileURLWithPath: path))
    handle.write(WebmWriter.header(width: width, height: height, sampleRate: sampleRate, channels: channels, opusHead: opusHead))
  }

  func write(_ track: Track, timeMs: Int64, key: Bool, data: Data) {
    lock.lock()
    defer { lock.unlock() }
    if closed { return }
    if clusterStart < 0 { clusterStart = timeMs }
    pending.append(Block(track: track, timeMs: timeMs, key: key, data: data))
    if timeMs - clusterStart >= WebmWriter.clusterMs { flushCluster() }
  }

  /// Writes what is buffered (also called on a timer so a quiet screen still reaches the file).
  func flush() {
    lock.lock()
    defer { lock.unlock() }
    if !closed { flushCluster() }
    try? handle.synchronize()
  }

  func close() {
    lock.lock()
    defer { lock.unlock() }
    if closed { return }
    flushCluster()
    closed = true
    try? handle.synchronize()
    try? handle.close()
  }

  private func flushCluster() {
    guard let base = pending.map({ $0.timeMs }).min() else { return }
    var body = WebmWriter.element(0xE7, WebmWriter.uint(UInt64(max(base, 0))))
    for block in pending {
      let rel = Int16(clamping: block.timeMs - base)
      var payload = Data([0x80 | block.track.rawValue, UInt8(truncatingIfNeeded: rel >> 8), UInt8(truncatingIfNeeded: rel)])
      payload.append(block.key ? 0x80 : 0x00)
      payload.append(block.data)
      body.append(WebmWriter.element(0xA3, payload))
    }
    handle.write(WebmWriter.element(0x1F43B675, body))
    pending.removeAll()
    clusterStart = -1
  }

  // MARK: EBML

  private static func header(width: Int, height: Int, sampleRate: Int, channels: Int, opusHead: Data) -> Data {
    var ebml = Data()
    ebml.append(element(0x4286, uint(1)))
    ebml.append(element(0x42F7, uint(1)))
    ebml.append(element(0x42F2, uint(4)))
    ebml.append(element(0x42F3, uint(8)))
    ebml.append(element(0x4282, Data("webm".utf8)))
    ebml.append(element(0x4287, uint(4)))
    ebml.append(element(0x4285, uint(2)))

    var out = element(0x1A45DFA3, ebml)
    // Segment of unknown size: it simply runs to the end of the file.
    out.append(Data([0x18, 0x53, 0x80, 0x67, 0x01, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF]))

    var info = element(0x2AD7B1, uint(1_000_000))
    info.append(element(0x4D80, Data("FIELD".utf8)))
    info.append(element(0x5741, Data("FIELD".utf8)))
    out.append(element(0x1549A966, info))

    var video = element(0xD7, uint(1))
    video.append(element(0x73C5, uint(1)))
    video.append(element(0x83, uint(1)))
    video.append(element(0x9C, uint(0)))
    video.append(element(0x86, Data("V_VP8".utf8)))
    video.append(element(0xE0, element(0xB0, uint(UInt64(width))) + element(0xBA, uint(UInt64(height)))))

    var audio = element(0xD7, uint(2))
    audio.append(element(0x73C5, uint(2)))
    audio.append(element(0x83, uint(2)))
    audio.append(element(0x9C, uint(0)))
    audio.append(element(0x86, Data("A_OPUS".utf8)))
    audio.append(element(0x63A2, opusHead))
    audio.append(element(0x56AA, uint(6_500_000)))
    audio.append(element(0x56BB, uint(80_000_000)))
    audio.append(element(0xE1, element(0xB5, float64(Double(sampleRate))) + element(0x9F, uint(UInt64(channels)))))

    out.append(element(0x1654AE6B, element(0xAE, video) + element(0xAE, audio)))
    return out
  }

  /// ID bytes, then an 8-byte size (always valid, never needs the payload length in advance).
  private static func element(_ id: UInt32, _ payload: Data) -> Data {
    var out = Data()
    var started = false
    for shift in stride(from: 24, through: 0, by: -8) {
      let byte = UInt8((id >> UInt32(shift)) & 0xFF)
      if byte != 0 || started || shift == 0 {
        out.append(byte)
        started = true
      }
    }
    out.append(0x01)
    var n = UInt64(payload.count)
    var size = [UInt8](repeating: 0, count: 7)
    for i in stride(from: 6, through: 0, by: -1) {
      size[i] = UInt8(n & 0xFF)
      n >>= 8
    }
    out.append(contentsOf: size)
    out.append(payload)
    return out
  }

  private static func uint(_ value: UInt64) -> Data {
    var bytes = 1
    while bytes < 8 && (value >> UInt64(8 * bytes)) != 0 { bytes += 1 }
    return Data((0..<bytes).map { UInt8((value >> UInt64(8 * (bytes - 1 - $0))) & 0xFF) })
  }

  private static func float64(_ value: Double) -> Data {
    let bits = value.bitPattern
    return Data((0..<8).map { UInt8((bits >> UInt64(8 * (7 - $0))) & 0xFF) })
  }
}
