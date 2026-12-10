package expo.modules.fieldrecorder

import android.os.SystemClock

/** Milliseconds of recording time, not counting pauses, so a paused spell leaves no gap. */
class ActiveClock {
  private val start = SystemClock.elapsedRealtime()
  private var pausedTotal = 0L
  private var pausedAt = -1L

  @Synchronized
  fun ms(): Long {
    val now = if (pausedAt >= 0) pausedAt else SystemClock.elapsedRealtime()
    return now - start - pausedTotal
  }

  @get:Synchronized
  val paused: Boolean get() = pausedAt >= 0

  @Synchronized
  fun pause() {
    if (pausedAt < 0) pausedAt = SystemClock.elapsedRealtime()
  }

  @Synchronized
  fun resume() {
    if (pausedAt >= 0) {
      pausedTotal += SystemClock.elapsedRealtime() - pausedAt
      pausedAt = -1
    }
  }
}
