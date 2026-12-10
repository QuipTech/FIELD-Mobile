package expo.modules.fieldrecorder

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaCodec
import android.media.MediaFormat
import android.media.MediaRecorder
import android.os.SystemClock
import androidx.core.content.ContextCompat

/**
 * Opus audio, 48 kHz mono, 64 kbps: the viewer's microphone while it is on, silence otherwise.
 * The WebRTC build has no hook for the tablet's own audio, so that is not recorded here.
 */
class AudioPipe(
  private val context: Context,
  private val clock: ActiveClock,
  private val onData: (data: ByteArray, timeMs: Long) -> Unit,
  private val onFailure: (String) -> Unit,
) {
  companion object {
    const val SAMPLE_RATE = 48_000
    private const val FRAME_MS = 20
    private const val FRAME_SAMPLES = SAMPLE_RATE * FRAME_MS / 1000
    private const val BITRATE = 64_000

    /** The 19-byte OpusHead the WebM track needs (mono, 48 kHz, pre-skip 312). */
    fun opusHead(): ByteArray = byteArrayOf(
      'O'.code.toByte(), 'p'.code.toByte(), 'u'.code.toByte(), 's'.code.toByte(),
      'H'.code.toByte(), 'e'.code.toByte(), 'a'.code.toByte(), 'd'.code.toByte(),
      1, 1, 0x38, 0x01,
      (SAMPLE_RATE and 0xFF).toByte(), (SAMPLE_RATE shr 8 and 0xFF).toByte(),
      (SAMPLE_RATE shr 16 and 0xFF).toByte(), (SAMPLE_RATE shr 24 and 0xFF).toByte(),
      0, 0, 0,
    )
  }

  @Volatile
  private var running = false

  @Volatile
  var micOn = false

  private var thread: Thread? = null

  fun start() {
    running = true
    thread = Thread({ loop() }, "field-rec-audio").also { it.start() }
  }

  private fun openMic(): AudioRecord? {
    val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) ==
      PackageManager.PERMISSION_GRANTED
    if (!granted) return null
    val min = AudioRecord.getMinBufferSize(SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
    return try {
      val record = AudioRecord(
        MediaRecorder.AudioSource.MIC, SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO,
        AudioFormat.ENCODING_PCM_16BIT, maxOf(min, FRAME_SAMPLES * 8),
      )
      if (record.state != AudioRecord.STATE_INITIALIZED) {
        record.release()
        null
      } else {
        record.startRecording()
        if (record.recordingState == AudioRecord.RECORDSTATE_RECORDING) record else {
          record.release()
          null
        }
      }
    } catch (_: Exception) {
      null
    }
  }

  private fun loop() {
    var codec: MediaCodec? = null
    var mic: AudioRecord? = null
    try {
      val format = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_OPUS, SAMPLE_RATE, 1).apply {
        setInteger(MediaFormat.KEY_BIT_RATE, BITRATE)
      }
      codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_OPUS)
      codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
      codec.start()
      val pcm = ByteArray(FRAME_SAMPLES * 2)
      val info = MediaCodec.BufferInfo()
      var frames = 0L
      var nextAt = SystemClock.elapsedRealtime()
      while (running) {
        if (clock.paused) {
          Thread.sleep(FRAME_MS.toLong())
          nextAt = SystemClock.elapsedRealtime()
          continue
        }
        if (micOn && mic == null) mic = openMic()
        if (!micOn && mic != null) {
          mic.release()
          mic = null
        }
        var filled = false
        if (mic != null) {
          var read = 0
          while (read < pcm.size && running) {
            val n = mic.read(pcm, read, pcm.size - read)
            if (n <= 0) break
            read += n
          }
          filled = read == pcm.size
        }
        if (!filled) {
          pcm.fill(0)
          val wait = nextAt - SystemClock.elapsedRealtime()
          if (wait > 0) Thread.sleep(wait)
        }
        nextAt += FRAME_MS
        val index = codec.dequeueInputBuffer(10_000)
        if (index >= 0) {
          codec.getInputBuffer(index)!!.apply { clear(); put(pcm) }
          codec.queueInputBuffer(index, 0, pcm.size, frames * FRAME_MS * 1000, 0)
          frames++
        }
        drain(codec, info)
      }
    } catch (e: Exception) {
      onFailure("audio: ${e.message}")
    } finally {
      mic?.release()
      try {
        codec?.stop()
      } catch (_: Exception) {
      }
      codec?.release()
    }
  }

  private fun drain(codec: MediaCodec, info: MediaCodec.BufferInfo) {
    while (true) {
      val index = codec.dequeueOutputBuffer(info, 0)
      if (index < 0) return
      if (info.size > 0 && info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0) {
        val buffer = codec.getOutputBuffer(index)!!
        buffer.position(info.offset)
        buffer.limit(info.offset + info.size)
        val bytes = ByteArray(info.size)
        buffer.get(bytes)
        onData(bytes, info.presentationTimeUs / 1000)
      }
      codec.releaseOutputBuffer(index, false)
    }
  }

  fun stop() {
    running = false
    thread?.join(2_000)
  }
}
