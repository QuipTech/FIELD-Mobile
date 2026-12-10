import ExpoModulesCore
import React
import WebRTC

/**
 Records the tablet's screen (a received WebRTC video track) to a WebM file that grows while the
 session runs. JS cuts it into parts with `readRange` and uploads them.
 */
public class FieldRecorderModule: Module {
  private var recorder: Recorder?

  /// react-native-webrtc keeps the peer connections; its tracks are found by connection and track id.
  private func videoTrack(_ pcId: Int, _ trackId: String) throws -> RTCVideoTrack {
    guard let cls = NSClassFromString("WebRTCModule"),
      let bridge = RCTBridge.current(),
      let rtc = bridge.module(for: cls) as? NSObject,
      let connections = rtc.value(forKey: "peerConnections") as? [NSNumber: RTCPeerConnection],
      let connection = connections[NSNumber(value: pcId)],
      let tracks = connection.value(forKey: "remoteTracks") as? [String: RTCMediaStreamTrack],
      let track = tracks[trackId] as? RTCVideoTrack
    else { throw Exception(name: "track_not_found", description: "The tablet's video track was not found.") }
    return track
  }

  private var directory: String {
    (NSTemporaryDirectory() as NSString).appendingPathComponent("field-recordings")
  }

  public func definition() -> ModuleDefinition {
    Name("FieldRecorder")

    Function("isSupported") { () -> Bool in true }

    AsyncFunction("start") { (pcId: Int, trackId: String) -> String in
      _ = self.recorder?.stop()
      let track = try self.videoTrack(pcId, trackId)
      try? FileManager.default.createDirectory(atPath: self.directory, withIntermediateDirectories: true)
      let path = (self.directory as NSString).appendingPathComponent("\(UUID().uuidString).webm")
      let recorder = Recorder(path: path, track: track)
      recorder.start()
      self.recorder = recorder
      return path
    }

    /// After a reconnect the video arrives on a new track: keep recording from it.
    Function("attach") { (pcId: Int, trackId: String) in
      self.recorder?.attach(try self.videoTrack(pcId, trackId))
    }

    Function("setMicEnabled") { (on: Bool) in self.recorder?.setMic(on) }
    Function("pause") { self.recorder?.pause() }
    Function("resume") { self.recorder?.resume() }
    Function("size") { () -> Int64 in self.recorder?.size() ?? 0 }
    /// The encoder's own failure, if any (so JS can stop and tell the user).
    Function("failure") { () -> String? in self.recorder?.failure }

    AsyncFunction("stop") { () -> Int64 in
      let recorder = self.recorder
      self.recorder = nil
      return recorder?.stop() ?? 0
    }

    /// Copies `length` bytes from `offset` into a new file and returns its path.
    AsyncFunction("readRange") { (path: String, offset: Int64, length: Int64) -> String in
      try? FileManager.default.createDirectory(atPath: self.directory, withIntermediateDirectories: true)
      let part = (self.directory as NSString).appendingPathComponent("part-\(UUID().uuidString).webm")
      FileManager.default.createFile(atPath: part, contents: nil)
      let input = try FileHandle(forReadingFrom: URL(fileURLWithPath: path))
      let output = try FileHandle(forWritingTo: URL(fileURLWithPath: part))
      defer {
        try? input.close()
        try? output.close()
      }
      try input.seek(toOffset: UInt64(offset))
      var left = Int(length)
      while left > 0 {
        let chunk = try input.read(upToCount: min(64 * 1024, left)) ?? Data()
        if chunk.isEmpty { break }
        output.write(chunk)
        left -= chunk.count
      }
      return part
    }

    Function("deleteFile") { (path: String) -> Bool in
      (try? FileManager.default.removeItem(atPath: path)) != nil
    }
  }
}
