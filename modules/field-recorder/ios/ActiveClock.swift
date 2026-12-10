import Foundation

/// Milliseconds of recording time, not counting pauses, so a paused spell leaves no gap.
final class ActiveClock {
  private let lock = NSLock()
  private let start = ProcessInfo.processInfo.systemUptime
  private var pausedTotal: TimeInterval = 0
  private var pausedAt: TimeInterval?

  var paused: Bool {
    lock.lock()
    defer { lock.unlock() }
    return pausedAt != nil
  }

  func ms() -> Int64 {
    lock.lock()
    defer { lock.unlock() }
    let now = pausedAt ?? ProcessInfo.processInfo.systemUptime
    return Int64((now - start - pausedTotal) * 1000)
  }

  func pause() {
    lock.lock()
    defer { lock.unlock() }
    if pausedAt == nil { pausedAt = ProcessInfo.processInfo.systemUptime }
  }

  func resume() {
    lock.lock()
    defer { lock.unlock() }
    if let at = pausedAt {
      pausedTotal += ProcessInfo.processInfo.systemUptime - at
      pausedAt = nil
    }
  }
}
