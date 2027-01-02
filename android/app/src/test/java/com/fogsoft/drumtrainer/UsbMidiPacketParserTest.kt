package com.fogsoft.drumtrainer

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class UsbMidiPacketParserTest {

    @Test
    fun parsesSingleNoteOnPacket() {
        val counters = MidiTelemetryCounters()
        // USB-MIDI 1.0 packet: CIN=0x09 (Note On), status=0x99 (ch 10), note=38 (snare), vel=100
        val buffer = byteArrayOf(0x09, 0x99.toByte(), 38, 100)

        val messages = UsbMidiPacketParser.parse(buffer, buffer.size, 1234.5, counters)

        assertEquals(1, messages.size)
        assertEquals(DecodedMidiMessage(0x99, 38, 100, 1234.5), messages[0])
        assertEquals(1L, counters.rawUsbPackets.get())
        assertEquals(1L, counters.rawNoteOnCount.get())
        assertEquals(0L, counters.clockFilteredCount.get())
        assertEquals(0L, counters.multiPacketReads.get())
    }

    @Test
    fun parsesThreeNoteChordInSingle64ByteBufferAndDiscardsZeroBlocks() {
        val counters = MidiTelemetryCounters()
        val buffer = ByteArray(64) // zero-filled (trailing 52 bytes have CIN == 0)

        // Packet 0: Kick (note 36, vel 118)
        buffer[0] = 0x09
        buffer[1] = 0x99.toByte()
        buffer[2] = 36
        buffer[3] = 118

        // Packet 1: Snare (note 38, vel 105)
        buffer[4] = 0x09
        buffer[5] = 0x99.toByte()
        buffer[6] = 38
        buffer[7] = 105

        // Packet 2: Floor Tom (note 43, vel 92)
        buffer[8] = 0x09
        buffer[9] = 0x99.toByte()
        buffer[10] = 43
        buffer[11] = 92

        val messages = UsbMidiPacketParser.parse(buffer, 64, 5000.25, counters)

        assertEquals(3, messages.size)
        assertEquals(DecodedMidiMessage(0x99, 36, 118, 5000.25), messages[0])
        assertEquals(DecodedMidiMessage(0x99, 38, 105, 5000.25), messages[1])
        assertEquals(DecodedMidiMessage(0x99, 43, 92, 5000.25), messages[2])
        assertEquals(3L, counters.rawUsbPackets.get())
        assertEquals(3L, counters.rawNoteOnCount.get())
        assertEquals(1L, counters.multiPacketReads.get())
        assertEquals(0L, counters.clockFilteredCount.get())
    }

    @Test
    fun filtersMidiClock0xF8AndActiveSensing0xFEWithoutEmittingToJs() {
        val counters = MidiTelemetryCounters()
        val buffer = byteArrayOf(
            // MIDI Clock via CIN=0x0F (Single Byte)
            0x0F, 0xF8.toByte(), 0x00, 0x00,
            // MIDI Clock via CIN=0x05 (1-byte System Common/RT)
            0x05, 0xF8.toByte(), 0x00, 0x00,
            // Real Note On: Hi-Hat closed (note 42, vel 76)
            0x09, 0x99.toByte(), 42, 76,
            // Active Sensing 0xFE
            0x0F, 0xFE.toByte(), 0x00, 0x00,
            // Zero padding block (CIN=0)
            0x00, 0x00, 0x00, 0x00,
        )

        val messages = UsbMidiPacketParser.parse(buffer, buffer.size, 8100.0, counters)

        assertEquals(1, messages.size)
        assertEquals(DecodedMidiMessage(0x99, 42, 76, 8100.0), messages[0])
        assertEquals(4L, counters.rawUsbPackets.get())
        assertEquals(3L, counters.clockFilteredCount.get())
        assertEquals(1L, counters.rawNoteOnCount.get())
        assertEquals(0L, counters.multiPacketReads.get())
    }

    @Test
    fun decodesAllChannelVoiceTypesAndZeroVelocityNoteOff() {
        val counters = MidiTelemetryCounters()
        val buffer = byteArrayOf(
            // Note Off (0x08)
            0x08, 0x89.toByte(), 38, 0,
            // Note On vel 0 (canonical Note Off)
            0x09, 0x99.toByte(), 42, 0,
            // Poly Pressure (0x0A)
            0x0A, 0xA9.toByte(), 49, 64,
            // Control Change CC4 hi-hat pedal (0x0B)
            0x0B, 0xB9.toByte(), 4, 90,
            // Program Change (0x0C, 2-byte)
            0x0C, 0xC9.toByte(), 12, 0,
            // Channel Pressure (0x0D, 2-byte)
            0x0D, 0xD9.toByte(), 55, 0,
            // Pitch Bend (0x0E)
            0x0E, 0xE9.toByte(), 0x00, 0x40,
        )

        val messages = UsbMidiPacketParser.parse(buffer, buffer.size, 900.0, counters)

        assertEquals(7, messages.size)
        assertEquals(DecodedMidiMessage(0x89, 38, 0, 900.0), messages[0])
        assertEquals(DecodedMidiMessage(0x99, 42, 0, 900.0), messages[1])
        assertEquals(DecodedMidiMessage(0xA9, 49, 64, 900.0), messages[2])
        assertEquals(DecodedMidiMessage(0xB9, 4, 90, 900.0), messages[3])
        assertEquals(DecodedMidiMessage(0xC9, 12, 0, 900.0), messages[4])
        assertEquals(DecodedMidiMessage(0xD9, 55, 0, 900.0), messages[5])
        assertEquals(DecodedMidiMessage(0xE9, 0, 64, 900.0), messages[6])
        assertEquals(0L, counters.rawNoteOnCount.get())
        assertEquals(2L, counters.rawNoteOffCount.get())
    }

    @Test
    fun parsesMidiManagerRawStreamWithClockFilteredAndMultiNoteChord() {
        val counters = MidiTelemetryCounters()
        val stream = byteArrayOf(
            0xF8.toByte(),
            0x99.toByte(), 36, 110,
            0xF8.toByte(),
            38, 98, // running status Note On
            0x99.toByte(), 43, 88,
        )

        val messages = UsbMidiPacketParser.parseRawMidiStream(stream, 0, stream.size, 2222.0, counters)

        assertEquals(3, messages.size)
        assertEquals(36, messages[0].data1)
        assertEquals(38, messages[1].data1)
        assertEquals(43, messages[2].data1)
        assertEquals(2L, counters.clockFilteredCount.get())
        assertEquals(3L, counters.rawNoteOnCount.get())
        assertEquals(1L, counters.multiPacketReads.get())
        counters.reset()
        assertTrue(counters.rawNoteOnCount.get() == 0L && counters.clockFilteredCount.get() == 0L)
    }
}
