package expo.modules.fieldrecorder

import java.io.ByteArrayOutputStream
import java.io.OutputStream

/**
 * A streaming WebM muxer: the header goes out first, then a cluster about every second, so the
 * file can be cut into parts and uploaded while it grows. Parts joined in order are one WebM.
 */
class WebmWriter(
  private val out: OutputStream,
  private val width: Int,
  private val height: Int,
  private val sampleRate: Int,
  private val channels: Int,
  private val opusHead: ByteArray,
) {
  private class Block(val track: Int, val timeMs: Long, val key: Boolean, val data: ByteArray)

  private val pending = ArrayList<Block>()
  private var clusterStart = -1L
  private var closed = false

  companion object {
    const val VIDEO = 1
    const val AUDIO = 2
    private const val CLUSTER_MS = 1000L
  }

  init {
    writeHeader()
  }

  @Synchronized
  fun write(track: Int, timeMs: Long, key: Boolean, data: ByteArray) {
    if (closed) return
    if (clusterStart < 0) clusterStart = timeMs
    pending.add(Block(track, timeMs, key, data))
    if (timeMs - clusterStart >= CLUSTER_MS) flushCluster()
  }

  /** Writes what is buffered (also called on a timer so a quiet screen still reaches the file). */
  @Synchronized
  fun flush() {
    if (!closed) flushCluster()
    out.flush()
  }

  @Synchronized
  fun close() {
    if (closed) return
    flushCluster()
    closed = true
    out.flush()
    out.close()
  }

  private fun flushCluster() {
    if (pending.isEmpty()) return
    val base = pending.minOf { it.timeMs }
    val body = ByteArrayOutputStream()
    body.write(element(0xE7, uint(base)))
    for (b in pending) {
      val rel = (b.timeMs - base).coerceIn(-32768, 32767).toInt()
      val block = ByteArrayOutputStream()
      block.write(0x80 or b.track)
      block.write(rel shr 8 and 0xFF)
      block.write(rel and 0xFF)
      block.write(if (b.key) 0x80 else 0x00)
      block.write(b.data)
      body.write(element(0xA3, block.toByteArray()))
    }
    out.write(element(0x1F43B675, body.toByteArray()))
    pending.clear()
    clusterStart = -1
  }

  private fun writeHeader() {
    val ebml = ByteArrayOutputStream().apply {
      write(element(0x4286, uint(1)))
      write(element(0x42F7, uint(1)))
      write(element(0x42F2, uint(4)))
      write(element(0x42F3, uint(8)))
      write(element(0x4282, "webm".toByteArray()))
      write(element(0x4287, uint(4)))
      write(element(0x4285, uint(2)))
    }
    out.write(element(0x1A45DFA3, ebml.toByteArray()))
    // Segment of unknown size: it simply runs to the end of the file.
    out.write(byteArrayOf(0x18, 0x53, 0x80.toByte(), 0x67, 0x01, -1, -1, -1, -1, -1, -1, -1))

    val info = ByteArrayOutputStream().apply {
      write(element(0x2AD7B1, uint(1_000_000)))
      write(element(0x4D80, "FIELD".toByteArray()))
      write(element(0x5741, "FIELD".toByteArray()))
    }
    out.write(element(0x1549A966, info.toByteArray()))

    val video = ByteArrayOutputStream().apply {
      write(element(0xD7, uint(VIDEO.toLong())))
      write(element(0x73C5, uint(1)))
      write(element(0x83, uint(1)))
      write(element(0x9C, uint(0)))
      write(element(0x86, "V_VP8".toByteArray()))
      write(
        element(
          0xE0,
          element(0xB0, uint(width.toLong())) + element(0xBA, uint(height.toLong())),
        ),
      )
    }
    val audio = ByteArrayOutputStream().apply {
      write(element(0xD7, uint(AUDIO.toLong())))
      write(element(0x73C5, uint(2)))
      write(element(0x83, uint(2)))
      write(element(0x9C, uint(0)))
      write(element(0x86, "A_OPUS".toByteArray()))
      write(element(0x63A2, opusHead))
      write(element(0x56AA, uint(6_500_000)))
      write(element(0x56BB, uint(80_000_000)))
      write(
        element(
          0xE1,
          element(0xB5, float64(sampleRate.toDouble())) + element(0x9F, uint(channels.toLong())),
        ),
      )
    }
    val tracks = element(0xAE, video.toByteArray()) + element(0xAE, audio.toByteArray())
    out.write(element(0x1654AE6B, tracks))
    out.flush()
  }

  private fun element(id: Long, payload: ByteArray): ByteArray = element(id.toInt(), payload)

  /** ID bytes, then an 8-byte size (always valid, never needs the payload length in advance). */
  private fun element(id: Int, payload: ByteArray): ByteArray {
    val idBytes = when {
      id > 0xFFFFFF -> byteArrayOf((id shr 24).toByte(), (id shr 16).toByte(), (id shr 8).toByte(), id.toByte())
      id > 0xFFFF -> byteArrayOf((id shr 16).toByte(), (id shr 8).toByte(), id.toByte())
      id > 0xFF -> byteArrayOf((id shr 8).toByte(), id.toByte())
      else -> byteArrayOf(id.toByte())
    }
    val size = ByteArray(8)
    size[0] = 0x01
    var n = payload.size.toLong()
    for (i in 7 downTo 1) {
      size[i] = (n and 0xFF).toByte()
      n = n shr 8
    }
    return idBytes + size + payload
  }

  private fun uint(value: Long): ByteArray {
    var bytes = 1
    while (bytes < 8 && value ushr (8 * bytes) != 0L) bytes++
    return ByteArray(bytes) { i -> (value ushr (8 * (bytes - 1 - i)) and 0xFF).toByte() }
  }

  private fun float64(value: Double): ByteArray {
    val bits = java.lang.Double.doubleToLongBits(value)
    return ByteArray(8) { i -> (bits ushr (8 * (7 - i)) and 0xFF).toByte() }
  }
}
