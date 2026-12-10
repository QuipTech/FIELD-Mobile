package expo.modules.fieldrecorder

import android.content.Context
import org.webrtc.VideoTrack
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit

/** One recording: remote video + microphone into a growing WebM file. */
class Recorder(context: Context, val file: File, private var track: VideoTrack) {
  private val clock = ActiveClock()
  private val lock = Any()
  private var writer: WebmWriter? = null
  private var flusher: ScheduledExecutorService? = null

  @Volatile
  var failure: String? = null
    private set

  private val audio = AudioPipe(
    context, clock,
    onData = { data, timeMs -> writer?.write(WebmWriter.AUDIO, timeMs, true, data) },
    onFailure = { failure = it },
  )

  private val video = VideoPipe(
    clock,
    onReady = { w, h ->
      synchronized(lock) {
        file.parentFile?.mkdirs()
        writer = WebmWriter(
          BufferedOutputStream(FileOutputStream(file)),
          w, h, AudioPipe.SAMPLE_RATE, 1, AudioPipe.opusHead(),
        )
      }
    },
    onData = { data, timeMs, key -> writer?.write(WebmWriter.VIDEO, timeMs, key, data) },
    onFailure = { failure = it },
  )

  var micOn: Boolean
    get() = audio.micOn
    set(value) {
      audio.micOn = value
    }

  fun start() {
    track.addSink(video)
    audio.start()
    flusher = Executors.newSingleThreadScheduledExecutor().also {
      it.scheduleAtFixedRate({ runCatching { writer?.flush() } }, 1, 1, TimeUnit.SECONDS)
    }
  }

  /** The peer was rebuilt: follow the new video track. */
  @Synchronized
  fun attach(next: VideoTrack) {
    runCatching { track.removeSink(video) }
    track = next
    next.addSink(video)
  }

  fun pause() = clock.pause()

  fun resume() = clock.resume()

  /** Bytes written so far; 0 until the first video frame has arrived. */
  fun size(): Long = if (file.exists()) file.length() else 0L

  fun stop(): Long {
    runCatching { track.removeSink(video) }
    flusher?.shutdownNow()
    audio.stop()
    video.stop()
    synchronized(lock) {
      runCatching { writer?.close() }
      writer = null
    }
    return size()
  }
}
