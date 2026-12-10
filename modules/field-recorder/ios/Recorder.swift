import Foundation
import WebRTC

/// One recording: remote video + microphone into a growing WebM file.
final class Recorder {
  let path: String
  private var track: RTCVideoTrack
  private let clock = ActiveClock()
  private let lock = NSLock()
  private var writer: WebmWriter?
  private var flusher: DispatchSourceTimer?
  private(set) var failure: String?
  private var video: VideoPipe!
  private var audio: AudioPipe!

  init(path: String, track: RTCVideoTrack) {
    self.path = path
    self.track = track
    video = VideoPipe(
      clock: clock,
      onReady: { [weak self] width, height in self?.openWriter(width, height) },
      onData: { [weak self] data, timeMs, key in self?.writer?.write(.video, timeMs: timeMs, key: key, data: data) },
      onFailure: { [weak self] in self?.failure = $0 }
    )
    audio = AudioPipe(
      clock: clock,
      onData: { [weak self] data, timeMs in self?.writer?.write(.audio, timeMs: timeMs, key: true, data: data) },
      onFailure: { [weak self] in self?.failure = $0 }
    )
  }

  private func openWriter(_ width: Int, _ height: Int) {
    lock.lock()
    defer { lock.unlock() }
    let dir = (path as NSString).deletingLastPathComponent
    try? FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true)
    do {
      writer = try WebmWriter(
        path: path, width: width, height: height,
        sampleRate: AudioPipe.sampleRate, channels: 1, opusHead: AudioPipe.opusHead())
    } catch {
      failure = "file: \(error.localizedDescription)"
    }
  }

  func start() {
    track.add(video)
    audio.start()
    let timer = DispatchSource.makeTimerSource(queue: .global(qos: .utility))
    timer.schedule(deadline: .now() + 1, repeating: 1)
    timer.setEventHandler { [weak self] in self?.writer?.flush() }
    timer.resume()
    flusher = timer
  }

  /// The peer was rebuilt: follow the new video track.
  func attach(_ next: RTCVideoTrack) {
    track.remove(video)
    track = next
    next.add(video)
  }

  func setMic(_ on: Bool) { audio.setMic(on) }
  func pause() { clock.pause() }
  func resume() { clock.resume() }

  /// Bytes written so far; 0 until the first video frame has arrived.
  func size() -> Int64 {
    let attributes = try? FileManager.default.attributesOfItem(atPath: path)
    return (attributes?[.size] as? NSNumber)?.int64Value ?? 0
  }

  func stop() -> Int64 {
    track.remove(video)
    flusher?.cancel()
    audio.stop()
    video.stop()
    lock.lock()
    writer?.close()
    writer = nil
    lock.unlock()
    return size()
  }
}
