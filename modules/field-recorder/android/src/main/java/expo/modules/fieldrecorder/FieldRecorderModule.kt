package expo.modules.fieldrecorder

import android.media.MediaCodecList
import com.facebook.react.bridge.ReactContext
import com.oney.WebRTCModule.WebRTCModule
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.webrtc.VideoTrack
import java.io.File
import java.io.RandomAccessFile
import java.util.UUID

/**
 * Records the tablet's screen (a received WebRTC video track) to a WebM file that grows while the
 * session runs. JS cuts it into parts with `readRange` and uploads them.
 */
class FieldRecorderModule : Module() {
  private var recorder: Recorder? = null

  private val context get() = appContext.reactContext ?: throw CodedException("no_context")

  private fun videoTrack(pcId: Int, trackId: String): VideoTrack {
    val rtc = (appContext.reactContext as? ReactContext)?.getNativeModule(WebRTCModule::class.java)
      ?: throw CodedException("webrtc_unavailable")
    return rtc.getTrack(pcId, trackId) as? VideoTrack ?: throw CodedException("track_not_found")
  }

  override fun definition() = ModuleDefinition {
    Name("FieldRecorder")

    Function("isSupported") {
      val types = MediaCodecList(MediaCodecList.REGULAR_CODECS).codecInfos
        .filter { it.isEncoder }.flatMap { it.supportedTypes.toList() }
      types.contains("video/x-vnd.on2.vp8") && types.contains("audio/opus")
    }

    AsyncFunction("start") { pcId: Int, trackId: String ->
      recorder?.stop()
      val track = videoTrack(pcId, trackId)
      val dir = File(context.cacheDir, "field-recordings").apply { mkdirs() }
      val file = File(dir, "${UUID.randomUUID()}.webm")
      recorder = Recorder(context, file, track).also { it.start() }
      file.absolutePath
    }

    /** After a reconnect the video arrives on a new track: keep recording from it. */
    Function("attach") { pcId: Int, trackId: String -> recorder?.attach(videoTrack(pcId, trackId)) }

    Function("setMicEnabled") { on: Boolean -> recorder?.micOn = on }

    Function("pause") { recorder?.pause() }

    Function("resume") { recorder?.resume() }

    Function("size") { recorder?.size() ?: 0L }

    /** The encoder's own failure, if any (so JS can stop and tell the user). */
    Function("failure") { recorder?.failure }

    AsyncFunction("stop") {
      val r = recorder
      recorder = null
      r?.stop() ?: 0L
    }

    /** Copies `length` bytes from `offset` into a new file and returns its path. */
    AsyncFunction("readRange") { path: String, offset: Long, length: Long ->
      val dir = File(context.cacheDir, "field-recordings").apply { mkdirs() }
      val part = File(dir, "part-${UUID.randomUUID()}.webm")
      RandomAccessFile(path, "r").use { input ->
        input.seek(offset)
        part.outputStream().use { out ->
          val buffer = ByteArray(64 * 1024)
          var left = length
          while (left > 0) {
            val n = input.read(buffer, 0, minOf(buffer.size.toLong(), left).toInt())
            if (n <= 0) break
            out.write(buffer, 0, n)
            left -= n
          }
        }
      }
      part.absolutePath
    }

    Function("deleteFile") { path: String -> File(path).delete() }
  }
}
