import Foundation
import WebRTC

/// Remote video frames in, VP8 out (1280x720 at most, 15 fps, about 1 Mbps).
final class VideoPipe: NSObject, RTCVideoRenderer {
  private let clock: ActiveClock
  private let onReady: (_ width: Int, _ height: Int) -> Void
  private let onData: (_ data: Data, _ timeMs: Int64, _ key: Bool) -> Void
  private let onFailure: (String) -> Void
  private let queue = DispatchQueue(label: "field-rec-video")
  private let lock = NSLock()
  private var busy = false
  private var running = true
  private var encoder: RTCVideoEncoder?
  private var width = 0
  private var height = 0
  private var lastFrameMs: Int64 = -1000
  private var lastKeyMs: Int64 = 0

  private static let maxWidth = 1280
  private static let maxHeight = 720
  private static let fps: Int64 = 15
  private static let bitrateKbps: UInt32 = 1000

  init(
    clock: ActiveClock,
    onReady: @escaping (Int, Int) -> Void,
    onData: @escaping (Data, Int64, Bool) -> Void,
    onFailure: @escaping (String) -> Void
  ) {
    self.clock = clock
    self.onReady = onReady
    self.onData = onData
    self.onFailure = onFailure
  }

  func setSize(_ size: CGSize) {}

  func renderFrame(_ frame: RTCVideoFrame?) {
    guard let frame = frame, !clock.paused else { return }
    let now = clock.ms()
    lock.lock()
    let skip = !running || busy || now - lastFrameMs < 1000 / VideoPipe.fps
    if !skip { busy = true }
    lock.unlock()
    if skip { return }
    queue.async { [weak self] in
      guard let self = self else { return }
      defer {
        self.lock.lock()
        self.busy = false
        self.lock.unlock()
      }
      self.encode(frame, at: now)
    }
  }

  private func startEncoder(srcWidth: Int, srcHeight: Int) -> Bool {
    let scale = min(1.0, min(Double(VideoPipe.maxWidth) / Double(srcWidth), Double(VideoPipe.maxHeight) / Double(srcHeight)))
    width = Int(Double(srcWidth) * scale) & ~1
    height = Int(Double(srcHeight) * scale) & ~1
    let settings = RTCVideoEncoderSettings()
    settings.name = "VP8"
    settings.width = UInt16(width)
    settings.height = UInt16(height)
    settings.startBitrate = UInt32(VideoPipe.bitrateKbps)
    settings.maxBitrate = UInt32(VideoPipe.bitrateKbps)
    settings.minBitrate = 100
    settings.maxFramerate = UInt32(VideoPipe.fps)
    settings.qpMax = 56
    settings.mode = .screensharing
    let vp8 = RTCVideoEncoderVP8.vp8Encoder()
    vp8.setCallback { [weak self] image, _ in
      guard let self = self else { return false }
      // The RTP timestamp carries the recording time we gave the frame (90 kHz).
      let timeMs = Int64(image.timeStamp) / 90
      self.onData(image.buffer, timeMs, image.frameType == .videoFrameKey)
      return true
    }
    guard vp8.startEncode(with: settings, numberOfCores: 2) == 0 else { return false }
    encoder = vp8
    onReady(width, height)
    return true
  }

  private func encode(_ frame: RTCVideoFrame, at nowMs: Int64) {
    let src = frame.buffer
    if encoder == nil, !startEncoder(srcWidth: Int(src.width), srcHeight: Int(src.height)) {
      running = false
      onFailure("video: the VP8 encoder did not start")
      return
    }
    guard let encoder = encoder else { return }
    var buffer: RTCVideoFrameBuffer = src
    if Int(src.width) != width || Int(src.height) != height {
      guard let scale = src.cropAndScale else { return }
      buffer = scale(0, 0, src.width, src.height, Int32(width), Int32(height))
    }
    let out = RTCVideoFrame(buffer: buffer, rotation: ._0, timeStampNs: nowMs * 1_000_000)
    out.timeStamp = Int32(truncatingIfNeeded: nowMs * 90)
    // A key frame to start with and every two seconds.
    let key = lastFrameMs < 0 || nowMs - lastKeyMs >= 2000
    if key { lastKeyMs = nowMs }
    let types: [NSNumber] = [NSNumber(value: (key ? RTCFrameType.videoFrameKey : RTCFrameType.videoFrameDelta).rawValue)]
    if encoder.encode(out, codecSpecificInfo: nil, frameTypes: types) == 0 { lastFrameMs = nowMs }
  }

  func stop() {
    lock.lock()
    running = false
    lock.unlock()
    queue.sync {
      _ = self.encoder?.release()
      self.encoder = nil
    }
  }
}
