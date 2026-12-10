package expo.modules.fieldrecorder

import android.media.Image
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import org.webrtc.VideoFrame
import org.webrtc.VideoSink
import java.nio.ByteBuffer

/** Remote video frames in, VP8 out (1280x720 at most, 15 fps, about 1 Mbps). */
class VideoPipe(
  private val clock: ActiveClock,
  private val onReady: (width: Int, height: Int) -> Unit,
  private val onData: (data: ByteArray, timeMs: Long, key: Boolean) -> Unit,
  private val onFailure: (String) -> Unit,
) : VideoSink {
  private var codec: MediaCodec? = null
  private var outputThread: Thread? = null
  private var width = 0
  private var height = 0
  private var lastFrameMs = -1000L

  @Volatile
  private var running = true

  companion object {
    private const val MAX_W = 1280
    private const val MAX_H = 720
    private const val FPS = 15
    private const val BITRATE = 1_000_000
    private const val FRAME_GAP_MS = 1000L / FPS
  }

  override fun onFrame(frame: VideoFrame) {
    if (!running || clock.paused) return
    val now = clock.ms()
    if (now - lastFrameMs < FRAME_GAP_MS) return
    try {
      if (codec == null) start(frame.buffer.width, frame.buffer.height)
      encode(frame, now)
    } catch (e: Exception) {
      running = false
      onFailure("video: ${e.message}")
    }
  }

  private fun start(srcW: Int, srcH: Int) {
    val scale = minOf(1.0, minOf(MAX_W.toDouble() / srcW, MAX_H.toDouble() / srcH))
    width = (srcW * scale).toInt() and 1.inv()
    height = (srcH * scale).toInt() and 1.inv()
    val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_VP8, width, height).apply {
      setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible)
      setInteger(MediaFormat.KEY_BIT_RATE, BITRATE)
      setInteger(MediaFormat.KEY_FRAME_RATE, FPS)
      setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 2)
    }
    val c = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_VP8)
    c.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
    c.start()
    codec = c
    onReady(width, height)
    outputThread = Thread({ drain(c) }, "field-rec-video-out").also { it.start() }
  }

  private fun encode(frame: VideoFrame, nowMs: Long) {
    val c = codec ?: return
    val index = c.dequeueInputBuffer(5_000)
    if (index < 0) return
    val i420 = frame.buffer.toI420() ?: return
    val scaled = if (i420.width == width && i420.height == height) {
      i420.retain()
      i420
    } else {
      i420.cropAndScale(0, 0, i420.width, i420.height, width, height).toI420()!!
    }
    try {
      val image = c.getInputImage(index)!!
      copyPlane(image.planes[0], scaled.dataY, scaled.strideY, width, height)
      copyPlane(image.planes[1], scaled.dataU, scaled.strideU, width / 2, height / 2)
      copyPlane(image.planes[2], scaled.dataV, scaled.strideV, width / 2, height / 2)
      c.queueInputBuffer(index, 0, width * height * 3 / 2, nowMs * 1000, 0)
      lastFrameMs = nowMs
    } finally {
      scaled.release()
      i420.release()
    }
  }

  private fun copyPlane(dest: Image.Plane, src: ByteBuffer, srcStride: Int, w: Int, h: Int) {
    val out = dest.buffer
    val rowStride = dest.rowStride
    val pixelStride = dest.pixelStride
    val s = src.duplicate()
    val row = ByteArray(w)
    for (y in 0 until h) {
      s.position(y * srcStride)
      s.get(row, 0, w)
      if (pixelStride == 1) {
        out.position(y * rowStride)
        out.put(row, 0, w)
      } else {
        for (x in 0 until w) out.put(y * rowStride + x * pixelStride, row[x])
      }
    }
  }

  private fun drain(c: MediaCodec) {
    val info = MediaCodec.BufferInfo()
    try {
      while (true) {
        val index = c.dequeueOutputBuffer(info, 20_000)
        if (index >= 0) {
          if (info.size > 0 && info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0) {
            val buffer = c.getOutputBuffer(index)!!
            buffer.position(info.offset)
            buffer.limit(info.offset + info.size)
            val bytes = ByteArray(info.size)
            buffer.get(bytes)
            onData(bytes, info.presentationTimeUs / 1000, info.flags and MediaCodec.BUFFER_FLAG_KEY_FRAME != 0)
          }
          c.releaseOutputBuffer(index, false)
          if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
        } else if (!running && codec == null) break
      }
    } catch (_: Exception) {
      // The codec was released while draining.
    }
  }

  fun stop() {
    running = false
    val c = codec ?: return
    try {
      val index = c.dequeueInputBuffer(50_000)
      if (index >= 0) c.queueInputBuffer(index, 0, 0, clock.ms() * 1000, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
      outputThread?.join(2_000)
    } catch (_: Exception) {
    }
    codec = null
    try {
      c.stop()
    } catch (_: Exception) {
    }
    c.release()
  }
}
