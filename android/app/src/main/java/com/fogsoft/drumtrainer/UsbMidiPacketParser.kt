package com.fogsoft.drumtrainer

import java.util.concurrent.atomic.AtomicLong

/** Decoded MIDI message ready to be batched across the Capacitor JS bridge. */
data class DecodedMidiMessage(
    val status: Int,
    val data1: Int,
    val data2: Int,
    val timestampMs: Double,
)

/**
 * Thread-safe low-level MIDI transport telemetry counters read by JS for Trace v2
 * cross-checking (`rawNoteOnCount` read from USB vs `totalInputs` processed by `HitJudge`).
 */
class MidiTelemetryCounters {
    val rawBulkReads = AtomicLong(0L)
    val rawUsbPackets = AtomicLong(0L)
    val rawNoteOnCount = AtomicLong(0L)
    val rawNoteOffCount = AtomicLong(0L)
    val clockFilteredCount = AtomicLong(0L)
    val multiPacketReads = AtomicLong(0L)
    val usbReadErrors = AtomicLong(0L)

    fun reset() {
        rawBulkReads.set(0L)
        rawUsbPackets.set(0L)
        rawNoteOnCount.set(0L)
        rawNoteOffCount.set(0L)
        clockFilteredCount.set(0L)
        multiPacketReads.set(0L)
        usbReadErrors.set(0L)
    }
}

/**
 * Pure JVM parser for USB-MIDI 1.0 4-byte Event Packets (`usb-raw` mode) and
 * MIDI 1.0 byte streams (`midi-manager` mode).
 *
 * Filters System Real-Time bytes (`0xF8..0xFF`, e.g. Alesis Nitro Pro's ~48 msg/s `0xF8` MIDI Clock)
 * directly in Kotlin so they never cross the WebView JS bridge.
 */
object UsbMidiPacketParser {

    /**
     * Parse all 4-byte USB-MIDI 1.0 Event Packets inside `buffer[0 until length]`.
     * A single 64-byte `bulkTransfer` can carry up to 16 packets (e.g. an entire simultaneous chord).
     */
    fun parse(
        buffer: ByteArray,
        length: Int,
        timestampMs: Double = 0.0,
        counters: MidiTelemetryCounters? = null,
    ): List<DecodedMidiMessage> {
        val safeLen = length.coerceIn(0, buffer.size)
        if (safeLen < 4) return emptyList()

        var out: ArrayList<DecodedMidiMessage>? = null
        var realNoteOnsInTransfer = 0
        var offset = 0

        while (offset + 4 <= safeLen) {
            val header = buffer[offset].toInt() and 0xFF
            val cin = header and 0x0F

            // CIN 0x00 (misc/zero padding) and 0x01 (cable events reserved) are ignored.
            if (cin == 0x00 || cin == 0x01) {
                offset += 4
                continue
            }

            counters?.rawUsbPackets?.incrementAndGet()

            val b1 = buffer[offset + 1].toInt() and 0xFF
            val b2 = buffer[offset + 2].toInt() and 0xFF
            val b3 = buffer[offset + 3].toInt() and 0xFF

            // System Real-Time (0xF8..0xFF: MIDI Clock 0xF8, Active Sensing 0xFE, etc.)
            // Filter strictly in Kotlin: increment atomic counter and never forward to JS.
            if (b1 >= 0xF8) {
                counters?.clockFilteredCount?.incrementAndGet()
                offset += 4
                continue
            }

            val message: DecodedMidiMessage? = when (cin) {
                // Note Off (3 bytes)
                0x08 -> {
                    counters?.rawNoteOffCount?.incrementAndGet()
                    DecodedMidiMessage(b1, b2 and 0x7F, b3 and 0x7F, timestampMs)
                }
                // Note On (3 bytes; velocity == 0 is canonical MIDI Note Off)
                0x09 -> {
                    val vel = b3 and 0x7F
                    if (vel > 0) {
                        counters?.rawNoteOnCount?.incrementAndGet()
                        realNoteOnsInTransfer += 1
                    } else {
                        counters?.rawNoteOffCount?.incrementAndGet()
                    }
                    DecodedMidiMessage(b1, b2 and 0x7F, vel, timestampMs)
                }
                // Poly KeyPress / Aftertouch (3 bytes)
                0x0A -> DecodedMidiMessage(b1, b2 and 0x7F, b3 and 0x7F, timestampMs)
                // Control Change (3 bytes, e.g. CC4 hi-hat pedal)
                0x0B -> DecodedMidiMessage(b1, b2 and 0x7F, b3 and 0x7F, timestampMs)
                // Program Change (2 bytes)
                0x0C -> DecodedMidiMessage(b1, b2 and 0x7F, 0, timestampMs)
                // Channel Pressure (2 bytes)
                0x0D -> DecodedMidiMessage(b1, b2 and 0x7F, 0, timestampMs)
                // Pitch Bend Change (3 bytes)
                0x0E -> DecodedMidiMessage(b1, b2 and 0x7F, b3 and 0x7F, timestampMs)
                else -> null
            }

            if (message != null) {
                if (out == null) out = ArrayList(4)
                out.add(message)
            }
            offset += 4
        }

        if (realNoteOnsInTransfer >= 2) {
            counters?.multiPacketReads?.incrementAndGet()
        }

        return out ?: emptyList()
    }

    /**
     * Parse raw MIDI 1.0 bytes delivered by `android.media.midi.MidiReceiver.onSend(...)`
     * for `"midi-manager"` A/B comparison mode, filtering `0xF8..0xFF` in Kotlin.
     */
    fun parseRawMidiStream(
        buffer: ByteArray,
        startOffset: Int,
        count: Int,
        timestampMs: Double = 0.0,
        counters: MidiTelemetryCounters? = null,
    ): List<DecodedMidiMessage> {
        val safeStart = startOffset.coerceAtLeast(0)
        val end = (safeStart + count.coerceAtLeast(0)).coerceAtMost(buffer.size)
        if (safeStart >= end) return emptyList()

        var out: ArrayList<DecodedMidiMessage>? = null
        var realNoteOnsInCall = 0
        var runningStatus = 0
        var i = safeStart

        while (i < end) {
            val b = buffer[i].toInt() and 0xFF

            // 1. System Real-Time (0xF8..0xFF): 1 byte, never alters runningStatus, filtered in Kotlin
            if (b >= 0xF8) {
                counters?.rawUsbPackets?.incrementAndGet()
                counters?.clockFilteredCount?.incrementAndGet()
                i += 1
                continue
            }

            // 2. SysEx (0xF0..0xF7): clears runningStatus
            if (b == 0xF0) {
                runningStatus = 0
                counters?.rawUsbPackets?.incrementAndGet()
                i += 1
                while (i < end) {
                    val sb = buffer[i].toInt() and 0xFF
                    if (sb >= 0xF8) {
                        counters?.rawUsbPackets?.incrementAndGet()
                        counters?.clockFilteredCount?.incrementAndGet()
                        i += 1
                        continue
                    }
                    if (sb == 0xF7) {
                        i += 1
                        break
                    }
                    if (sb >= 0x80) break
                    i += 1
                }
                continue
            }

            // 3. System Common (0xF1..0xF7): clears runningStatus
            if (b >= 0xF1) {
                runningStatus = 0
                counters?.rawUsbPackets?.incrementAndGet()
                val expectedData = when (b) {
                    0xF2 -> 2
                    0xF1, 0xF3 -> 1
                    else -> 0
                }
                i += 1
                var read = 0
                while (read < expectedData && i < end) {
                    val nb = buffer[i].toInt() and 0xFF
                    if (nb >= 0xF8) {
                        counters?.rawUsbPackets?.incrementAndGet()
                        counters?.clockFilteredCount?.incrementAndGet()
                        i += 1
                        continue
                    }
                    if (nb >= 0x80) break
                    read += 1
                    i += 1
                }
                continue
            }

            // 4. Channel Voice status (0x80..0xEF) or Running Status data byte (< 0x80)
            val status: Int
            var d1 = 0
            var d2 = 0
            var read = 0

            if (b >= 0x80) {
                status = b
                runningStatus = b
                i += 1
            } else if (runningStatus in 0x80..0xEF) {
                status = runningStatus
                d1 = b
                read = 1
                i += 1
            } else {
                i += 1
                continue
            }

            val cmd = status and 0xF0
            val expectedData = if (cmd == 0xC0 || cmd == 0xD0) 1 else 2

            while (read < expectedData && i < end) {
                val nb = buffer[i].toInt() and 0xFF
                if (nb >= 0xF8) {
                    counters?.rawUsbPackets?.incrementAndGet()
                    counters?.clockFilteredCount?.incrementAndGet()
                    i += 1
                    continue
                }
                if (nb >= 0x80) break
                if (read == 0) d1 = nb else d2 = nb
                read += 1
                i += 1
            }

            if (read == expectedData) {
                counters?.rawUsbPackets?.incrementAndGet()
                when (cmd) {
                    0x80 -> counters?.rawNoteOffCount?.incrementAndGet()
                    0x90 -> {
                        if (d2 > 0) {
                            counters?.rawNoteOnCount?.incrementAndGet()
                            realNoteOnsInCall += 1
                        } else {
                            counters?.rawNoteOffCount?.incrementAndGet()
                        }
                    }
                }
                if (out == null) out = ArrayList(4)
                out.add(DecodedMidiMessage(status, d1 and 0x7F, if (expectedData == 2) d2 and 0x7F else 0, timestampMs))
            }
        }

        if (realNoteOnsInCall >= 2) {
            counters?.multiPacketReads?.incrementAndGet()
        }

        return out ?: emptyList()
    }
}
