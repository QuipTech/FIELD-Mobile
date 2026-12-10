import AVFoundation
import Foundation

/**
 Opus audio, 48 kHz mono, 64 kbps: the viewer's microphone while it is on, silence otherwise.
 The tablet's own audio is not recorded here.
 */
final class AudioPipe {
  static let sampleRate = 48_000
  private static let frameSamples = 960 // 20 ms

  /// The 19-byte OpusHead the WebM track needs (mono, 48 kHz, pre-skip 312).
  static func opusHead() -> Data {
    var head = Data("OpusHead".utf8)
    head.append(contentsOf: [1, 1, 0x38, 0x01])
    head.append(contentsOf: withUnsafeBytes(of: UInt32(sampleRate).littleEndian) { Array($0) })
    head.append(contentsOf: [0, 0, 0])
    return head
  }

  private let clock: ActiveClock
  private let onData: (Data, Int64) -> Void
  private let onFailure: (String) -> Void
  private let queue = DispatchQueue(label: "field-rec-audio")
  private let lock = NSLock()
  private var samples: [Float] = []
  private var timer: DispatchSourceTimer?
  private var engine: AVAudioEngine?
  private var micOn = false
  private var frames: Int64 = 0

  private let pcmFormat = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: Double(sampleRate), channels: 1, interleaved: false)!
  private lazy var opusFormat = AVAudioFormat(settings: [
    AVFormatIDKey: kAudioFormatOpus,
    AVSampleRateKey: Double(AudioPipe.sampleRate),
    AVNumberOfChannelsKey: 1,
  ])
  private var converter: AVAudioConverter?

  init(clock: ActiveClock, onData: @escaping (Data, Int64) -> Void, onFailure: @escaping (String) -> Void) {
    self.clock = clock
    self.onData = onData
    self.onFailure = onFailure
  }

  func start() {
    guard let opus = opusFormat, let converter = AVAudioConverter(from: pcmFormat, to: opus) else {
      return onFailure("audio: Opus is not available")
    }
    converter.bitRate = 64_000
    self.converter = converter
    let timer = DispatchSource.makeTimerSource(queue: queue)
    timer.schedule(deadline: .now(), repeating: .milliseconds(20))
    timer.setEventHandler { [weak self] in self?.tick() }
    timer.resume()
    self.timer = timer
  }

  func setMic(_ on: Bool) {
    queue.async { [weak self] in
      guard let self = self, on != self.micOn else { return }
      self.micOn = on
      on ? self.startMic() : self.stopMic()
    }
  }

  private func startMic() {
    let engine = AVAudioEngine()
    let input = engine.inputNode
    let format = input.outputFormat(forBus: 0)
    guard format.sampleRate > 0, let toRecording = AVAudioConverter(from: format, to: pcmFormat) else { return }
    input.installTap(onBus: 0, bufferSize: 2048, format: format) { [weak self] buffer, _ in
      guard let self = self else { return }
      let ratio = self.pcmFormat.sampleRate / format.sampleRate
      let capacity = AVAudioFrameCount(Double(buffer.frameLength) * ratio) + 16
      guard let out = AVAudioPCMBuffer(pcmFormat: self.pcmFormat, frameCapacity: capacity) else { return }
      var given = false
      var error: NSError?
      toRecording.convert(to: out, error: &error) { _, status in
        if given {
          status.pointee = .noDataNow
          return nil
        }
        given = true
        status.pointee = .haveData
        return buffer
      }
      guard error == nil, let channel = out.floatChannelData?[0] else { return }
      let count = Int(out.frameLength)
      self.lock.lock()
      self.samples.append(contentsOf: UnsafeBufferPointer(start: channel, count: count))
      // Never hold more than a second: a stalled timer must not build up a delay.
      if self.samples.count > AudioPipe.sampleRate { self.samples.removeFirst(self.samples.count - AudioPipe.sampleRate) }
      self.lock.unlock()
    }
    do {
      try engine.start()
      self.engine = engine
    } catch {
      input.removeTap(onBus: 0)
    }
  }

  private func stopMic() {
    engine?.inputNode.removeTap(onBus: 0)
    engine?.stop()
    engine = nil
    lock.lock()
    samples.removeAll()
    lock.unlock()
  }

  private func tick() {
    guard let converter = converter, !clock.paused else { return }
    guard let input = AVAudioPCMBuffer(pcmFormat: pcmFormat, frameCapacity: AVAudioFrameCount(AudioPipe.frameSamples)),
      let channel = input.floatChannelData?[0]
    else { return }
    input.frameLength = AVAudioFrameCount(AudioPipe.frameSamples)
    lock.lock()
    if samples.count >= AudioPipe.frameSamples {
      for i in 0..<AudioPipe.frameSamples { channel[i] = samples[i] }
      samples.removeFirst(AudioPipe.frameSamples)
    } else {
      for i in 0..<AudioPipe.frameSamples { channel[i] = 0 }
    }
    lock.unlock()

    let out = AVAudioCompressedBuffer(format: converter.outputFormat, packetCapacity: 4, maximumPacketSize: converter.maximumOutputPacketSize)
    var given = false
    var error: NSError?
    converter.convert(to: out, error: &error) { _, status in
      if given {
        status.pointee = .noDataNow
        return nil
      }
      given = true
      status.pointee = .haveData
      return input
    }
    if error != nil { return }
    let timeMs = frames * 20
    frames += 1
    guard let descriptions = out.packetDescriptions else { return }
    for i in 0..<Int(out.packetCount) {
      let d = descriptions[i]
      let packet = Data(bytes: out.data.advanced(by: Int(d.mStartOffset)), count: Int(d.mDataByteSize))
      onData(packet, timeMs)
    }
  }

  func stop() {
    timer?.cancel()
    timer = nil
    queue.sync { self.stopMic() }
  }
}
