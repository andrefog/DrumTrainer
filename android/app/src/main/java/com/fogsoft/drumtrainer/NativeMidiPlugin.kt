package com.fogsoft.drumtrainer

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.hardware.usb.UsbConstants
import android.hardware.usb.UsbDevice
import android.hardware.usb.UsbDeviceConnection
import android.hardware.usb.UsbEndpoint
import android.hardware.usb.UsbInterface
import android.hardware.usb.UsbManager
import android.media.midi.MidiDevice
import android.media.midi.MidiDeviceInfo
import android.media.midi.MidiManager
import android.media.midi.MidiOutputPort
import android.media.midi.MidiReceiver
import android.os.Handler
import android.os.Looper
import android.os.Process
import android.os.SystemClock
import android.util.Log
import androidx.core.content.ContextCompat
import androidx.core.content.IntentCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Native Android MIDI Capacitor plugin with two runtime-switchable engines:
 * 1. `"usb-raw"` (default): Direct Android USB Host (`UsbManager` + `claimInterface(iface, true)` +
 *    dedicated `THREAD_PRIORITY_URGENT_AUDIO` `bulkTransfer` loop) bypassing Samsung One UI's MidiService.
 * 2. `"midi-manager"`: Native Android `MidiManager` + `MidiReceiver` for A/B latency/drop benchmarking.
 *
 * Both modes filter `0xF8..0xFF` (MIDI Clock / Real-Time) directly in Kotlin and emit decoded
 * messages as batched `[status, data1, data2, timestampMs]` arrays over a single `midiBatch` event.
 */
@CapacitorPlugin(name = "NativeMidi")
class NativeMidiPlugin : Plugin() {

    companion object {
        private const val TAG = "NativeMidiPlugin"
        private const val MODE_USB_RAW = "usb-raw"
        private const val MODE_MIDI_MANAGER = "midi-manager"
        private const val USB_SUBCLASS_MIDISTREAMING = 3
        private const val BULK_TIMEOUT_MS = 50
    }

    private data class UsbMidiTarget(
        val device: UsbDevice,
        val midiInterface: UsbInterface,
        val endpointIn: UsbEndpoint,
    )

    private val lock = Any()
    private val counters = MidiTelemetryCounters()
    private val mainHandler = Handler(Looper.getMainLooper())

    @Volatile
    private var activeMode: String = MODE_USB_RAW

    @Volatile
    private var isStarted: Boolean = false

    @Volatile
    private var connected: Boolean = false

    @Volatile
    private var currentStatus: String = "disconnected"

    @Volatile
    private var currentError: String? = null

    @Volatile
    private var activeDeviceId: String = ""

    @Volatile
    private var activeDeviceName: String = ""

    @Volatile
    private var activeManufacturer: String = ""

    @Volatile
    private var activeVendorId: Int = 0

    @Volatile
    private var activeProductId: Int = 0

    @Volatile
    private var activeMaxPacketSize: Int = 0

    // --- USB Raw state ---
    private var usbManager: UsbManager? = null
    private var usbConnection: UsbDeviceConnection? = null
    private var claimedInterface: UsbInterface? = null
    private var activeUsbDevice: UsbDevice? = null
    private val usbReaderRunning = AtomicBoolean(false)
    private var usbReaderThread: Thread? = null
    private var usbReceiverRegistered = false

    // --- Android MidiManager state ---
    private var midiManager: MidiManager? = null
    private var openMidiDevice: MidiDevice? = null
    private var openMidiOutputPort: MidiOutputPort? = null
    private var activeMidiReceiver: MidiReceiver? = null
    private var midiDeviceCallback: MidiManager.DeviceCallback? = null

    private val usbPermissionAction: String
        get() = "${context.packageName}.ACTION_USB_MIDI_PERMISSION"

    private val usbBroadcastReceiver = object : BroadcastReceiver() {
        override fun onReceive(ctx: Context?, intent: Intent?) {
            val action = intent?.action ?: return
            val device = IntentCompat.getParcelableExtra(intent, UsbManager.EXTRA_DEVICE, UsbDevice::class.java)
            when (action) {
                usbPermissionAction -> {
                    val granted = intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false)
                    synchronized(lock) {
                        if (!isStarted || activeMode != MODE_USB_RAW) return
                        if (granted && device != null) {
                            val target = findMidiInterface(device)
                            if (target != null) {
                                openUsbRawTargetLocked(target)
                            }
                        } else {
                            currentStatus = "denied"
                            currentError = null
                            connected = false
                            emitConnectionChangedLocked()
                        }
                    }
                }
                UsbManager.ACTION_USB_DEVICE_ATTACHED -> {
                    synchronized(lock) {
                        if (!isStarted || activeMode != MODE_USB_RAW) return
                        if (device != null && findMidiInterface(device) != null) {
                            connectUsbRawLocked(requestPermissionIfNeeded = true)
                        }
                    }
                }
                UsbManager.ACTION_USB_DEVICE_DETACHED -> {
                    synchronized(lock) {
                        if (activeMode != MODE_USB_RAW) return
                        if (device == null || activeUsbDevice?.deviceId == device.deviceId) {
                            stopUsbRawLocked()
                            clearActiveDeviceLocked()
                            currentStatus = "disconnected"
                            currentError = null
                            emitConnectionChangedLocked()
                        }
                    }
                }
            }
        }
    }

    override fun load() {
        super.load()
        usbManager = context.getSystemService(Context.USB_SERVICE) as? UsbManager
        midiManager = context.getSystemService(Context.MIDI_SERVICE) as? MidiManager
        registerUsbReceiverIfNeeded()
    }

    override fun handleOnNewIntent(intent: Intent?) {
        super.handleOnNewIntent(intent)
        if (intent?.action == UsbManager.ACTION_USB_DEVICE_ATTACHED) {
            synchronized(lock) {
                if (isStarted && activeMode == MODE_USB_RAW) {
                    connectUsbRawLocked(requestPermissionIfNeeded = true)
                }
            }
        }
    }

    override fun handleOnDestroy() {
        synchronized(lock) {
            isStarted = false
            stopAllModesLocked()
            unregisterUsbReceiverIfNeeded()
        }
        super.handleOnDestroy()
    }

    @PluginMethod
    fun start(call: PluginCall) {
        val requested = normalizeMode(call.getString("mode"))
        val result = synchronized(lock) {
            stopAllModesLocked()
            activeMode = requested
            isStarted = true
            startActiveModeLocked(requestPermissionIfNeeded = true)
            buildStateObjectLocked()
        }
        call.resolve(result)
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        synchronized(lock) {
            isStarted = false
            stopAllModesLocked()
            clearActiveDeviceLocked()
            currentStatus = "disconnected"
            currentError = null
            emitConnectionChangedLocked()
        }
        call.resolve()
    }

    @PluginMethod
    fun setMode(call: PluginCall) {
        val requested = normalizeMode(call.getString("mode"))
        val result = synchronized(lock) {
            stopAllModesLocked()
            clearActiveDeviceLocked()
            activeMode = requested
            isStarted = true
            startActiveModeLocked(requestPermissionIfNeeded = true)
            buildStateObjectLocked()
        }
        call.resolve(result)
    }

    @PluginMethod
    fun reconnect(call: PluginCall) {
        val result = synchronized(lock) {
            stopAllModesLocked()
            clearActiveDeviceLocked()
            isStarted = true
            startActiveModeLocked(requestPermissionIfNeeded = true)
            buildStateObjectLocked()
        }
        call.resolve(result)
    }

    @PluginMethod
    fun getStats(call: PluginCall) {
        val stats = synchronized(lock) {
            buildStatsObjectLocked()
        }
        call.resolve(stats)
    }

    @PluginMethod
    fun resetStats(call: PluginCall) {
        counters.reset()
        call.resolve()
    }

    private fun normalizeMode(raw: String?): String {
        return if (raw == MODE_MIDI_MANAGER) MODE_MIDI_MANAGER else MODE_USB_RAW
    }

    private fun registerUsbReceiverIfNeeded() {
        if (usbReceiverRegistered) return
        val filter = IntentFilter().apply {
            addAction(usbPermissionAction)
            addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED)
            addAction(UsbManager.ACTION_USB_DEVICE_DETACHED)
        }
        // Android 14-17 compliant registration: RECEIVER_NOT_EXPORTED receives both system USB
        // broadcasts and our explicit app-scoped PendingIntent while blocking third-party spoofing.
        ContextCompat.registerReceiver(
            context,
            usbBroadcastReceiver,
            filter,
            ContextCompat.RECEIVER_NOT_EXPORTED,
        )
        usbReceiverRegistered = true
    }

    private fun unregisterUsbReceiverIfNeeded() {
        if (!usbReceiverRegistered) return
        try {
            context.unregisterReceiver(usbBroadcastReceiver)
        } catch (_: Throwable) {
            // Receiver already unregistered
        }
        usbReceiverRegistered = false
    }

    private fun startActiveModeLocked(requestPermissionIfNeeded: Boolean) {
        currentError = null
        if (activeMode == MODE_MIDI_MANAGER) {
            connectMidiManagerLocked()
        } else {
            connectUsbRawLocked(requestPermissionIfNeeded)
        }
    }

    private fun stopAllModesLocked() {
        stopUsbRawLocked()
        stopMidiManagerLocked()
    }

    private fun clearActiveDeviceLocked() {
        connected = false
        activeDeviceId = ""
        activeDeviceName = ""
        activeManufacturer = ""
        activeVendorId = 0
        activeProductId = 0
        activeMaxPacketSize = 0
    }

    // =========================================================================
    // Mode 1: Direct USB Host ("usb-raw")
    // =========================================================================

    private fun connectUsbRawLocked(requestPermissionIfNeeded: Boolean) {
        val manager = usbManager
        if (manager == null) {
            currentStatus = "unsupported"
            currentError = "UsbManager unavailable"
            emitConnectionChangedLocked()
            return
        }

        val target = findFirstUsbMidiTarget(manager)
        if (target == null) {
            clearActiveDeviceLocked()
            currentStatus = "disconnected"
            currentError = null
            emitConnectionChangedLocked()
            return
        }

        if (!manager.hasPermission(target.device)) {
            connected = false
            activeDeviceName = displayNameForUsbDevice(target.device)
            activeManufacturer = target.device.manufacturerName ?: ""
            activeVendorId = target.device.vendorId
            activeProductId = target.device.productId
            currentStatus = "available"
            currentError = null
            if (requestPermissionIfNeeded) {
                requestUsbPermissionLocked(manager, target.device)
            }
            emitConnectionChangedLocked()
            return
        }

        openUsbRawTargetLocked(target)
    }

    private fun requestUsbPermissionLocked(manager: UsbManager, device: UsbDevice) {
        // Android 14-17 requirement: explicit package-scoped Intent + PendingIntent.FLAG_MUTABLE.
        val permissionIntent = Intent(usbPermissionAction).apply {
            setPackage(context.packageName)
        }
        val pendingIntent = PendingIntent.getBroadcast(
            context,
            0,
            permissionIntent,
            PendingIntent.FLAG_MUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        manager.requestPermission(device, pendingIntent)
    }

    private fun openUsbRawTargetLocked(target: UsbMidiTarget) {
        stopUsbRawLocked()
        val manager = usbManager ?: return

        val connection = try {
            manager.openDevice(target.device)
        } catch (t: Throwable) {
            currentStatus = "error"
            currentError = "${t.javaClass.simpleName}: ${t.message ?: "openDevice failed"}"
            connected = false
            emitConnectionChangedLocked()
            return
        }

        if (connection == null) {
            currentStatus = "error"
            currentError = "Failed to open USB device connection"
            connected = false
            emitConnectionChangedLocked()
            return
        }

        // force = true detaches Samsung One UI MidiService / kernel audio-midi driver claim.
        val claimed = try {
            connection.claimInterface(target.midiInterface, true)
        } catch (t: Throwable) {
            connection.close()
            currentStatus = "error"
            currentError = "${t.javaClass.simpleName}: ${t.message ?: "claimInterface failed"}"
            connected = false
            emitConnectionChangedLocked()
            return
        }

        if (!claimed) {
            connection.close()
            currentStatus = "error"
            currentError = "claimInterface(force=true) returned false"
            connected = false
            emitConnectionChangedLocked()
            return
        }

        usbConnection = connection
        claimedInterface = target.midiInterface
        activeUsbDevice = target.device

        val packetSize = target.endpointIn.maxPacketSize.coerceAtLeast(64)
        connected = true
        currentStatus = "connected"
        currentError = null
        activeDeviceId = "usb:${target.device.vendorId}:${target.device.productId}:${target.device.deviceId}"
        activeDeviceName = displayNameForUsbDevice(target.device)
        activeManufacturer = target.device.manufacturerName ?: ""
        activeVendorId = target.device.vendorId
        activeProductId = target.device.productId
        activeMaxPacketSize = packetSize

        startUsbReaderThreadLocked(target.device, connection, target.endpointIn, packetSize)
        emitConnectionChangedLocked()
    }

    private fun startUsbReaderThreadLocked(
        device: UsbDevice,
        connection: UsbDeviceConnection,
        endpointIn: UsbEndpoint,
        packetSize: Int,
    ) {
        usbReaderRunning.set(true)
        val thread = Thread({
            try {
                Process.setThreadPriority(Process.THREAD_PRIORITY_URGENT_AUDIO)
            } catch (t: Throwable) {
                Log.w(TAG, "Could not elevate USB MIDI thread priority", t)
            }

            val buffer = ByteArray(packetSize)
            while (usbReaderRunning.get()) {
                val bytesRead = try {
                    connection.bulkTransfer(endpointIn, buffer, packetSize, BULK_TIMEOUT_MS)
                } catch (t: Throwable) {
                    if (usbReaderRunning.get()) {
                        counters.usbReadErrors.incrementAndGet()
                        Log.w(TAG, "USB bulkTransfer exception", t)
                    }
                    break
                }

                if (bytesRead > 0) {
                    val tsMs = SystemClock.elapsedRealtimeNanos() / 1_000_000.0
                    counters.rawBulkReads.incrementAndGet()
                    val decoded = UsbMidiPacketParser.parse(buffer, bytesRead, tsMs, counters)
                    if (decoded.isNotEmpty()) {
                        emitMidiBatch(decoded, bytesRead)
                    }
                } else if (bytesRead < 0) {
                    // bulkTransfer returns -1 on normal 50ms idle timeout; only count as an error
                    // if the USB device actually vanished from UsbManager.
                    val stillPresent = usbManager?.deviceList?.values?.any { it.deviceId == device.deviceId } == true
                    if (!stillPresent && usbReaderRunning.get()) {
                        counters.usbReadErrors.incrementAndGet()
                        break
                    }
                }
            }
        }, "DrumTrainer-UsbMidiRaw")
        thread.isDaemon = true
        usbReaderThread = thread
        thread.start()
    }

    private fun stopUsbRawLocked() {
        usbReaderRunning.set(false)
        val thread = usbReaderThread
        usbReaderThread = null
        val conn = usbConnection
        val iface = claimedInterface
        usbConnection = null
        claimedInterface = null
        activeUsbDevice = null

        if (conn != null && iface != null) {
            try {
                conn.releaseInterface(iface)
            } catch (_: Throwable) {
                // Ignore release errors during disconnect
            }
        }
        if (conn != null) {
            try {
                conn.close()
            } catch (_: Throwable) {
                // Ignore close errors
            }
        }
        if (thread != null && thread !== Thread.currentThread()) {
            try {
                thread.join(250)
            } catch (_: InterruptedException) {
                Thread.currentThread().interrupt()
            }
        }
    }

    private fun findFirstUsbMidiTarget(manager: UsbManager): UsbMidiTarget? {
        for (device in manager.deviceList.values) {
            val target = findMidiInterface(device)
            if (target != null) return target
        }
        return null
    }

    private fun findMidiInterface(device: UsbDevice): UsbMidiTarget? {
        for (i in 0 until device.interfaceCount) {
            val iface = device.getInterface(i)
            if (
                iface.interfaceClass == UsbConstants.USB_CLASS_AUDIO &&
                iface.interfaceSubclass == USB_SUBCLASS_MIDISTREAMING
            ) {
                for (e in 0 until iface.endpointCount) {
                    val ep = iface.getEndpoint(e)
                    if (
                        ep.type == UsbConstants.USB_ENDPOINT_XFER_BULK &&
                        ep.direction == UsbConstants.USB_DIR_IN
                    ) {
                        return UsbMidiTarget(device, iface, ep)
                    }
                }
            }
        }
        return null
    }

    private fun displayNameForUsbDevice(device: UsbDevice): String {
        val product = device.productName?.trim().orEmpty()
        if (product.isNotEmpty()) return product
        val manufacturer = device.manufacturerName?.trim().orEmpty()
        if (manufacturer.isNotEmpty()) return "$manufacturer USB MIDI"
        return "USB MIDI (${device.vendorId}:${device.productId})"
    }

    // =========================================================================
    // Mode 2: Android MidiManager ("midi-manager") — A/B comparison mode
    // =========================================================================

    private fun connectMidiManagerLocked() {
        val manager = midiManager
        if (manager == null) {
            currentStatus = "unsupported"
            currentError = "MidiManager unavailable"
            emitConnectionChangedLocked()
            return
        }

        val callback = object : MidiManager.DeviceCallback() {
            override fun onDeviceAdded(device: MidiDeviceInfo) {
                synchronized(lock) {
                    if (!isStarted || activeMode != MODE_MIDI_MANAGER || connected) return
                    if (device.outputPortCount > 0) {
                        openMidiManagerDeviceLocked(manager, device)
                    }
                }
            }

            override fun onDeviceRemoved(device: MidiDeviceInfo) {
                synchronized(lock) {
                    if (activeMode != MODE_MIDI_MANAGER) return
                    val currentId = "midi:${device.id}"
                    if (activeDeviceId == currentId) {
                        closeMidiManagerPortLocked()
                        clearActiveDeviceLocked()
                        currentStatus = "disconnected"
                        currentError = null
                        emitConnectionChangedLocked()
                    }
                }
            }
        }
        midiDeviceCallback = callback
        manager.registerDeviceCallback(callback, mainHandler)

        val candidates = getMidiInputCapableDevices(manager)
        val first = candidates.firstOrNull()
        if (first == null) {
            clearActiveDeviceLocked()
            currentStatus = "disconnected"
            currentError = null
            emitConnectionChangedLocked()
            return
        }

        openMidiManagerDeviceLocked(manager, first)
    }

    @Suppress("DEPRECATION")
    private fun getMidiInputCapableDevices(manager: MidiManager): List<MidiDeviceInfo> {
        val devices = try {
            manager.devices.toList()
        } catch (_: Throwable) {
            emptyList()
        }
        return devices.filter { it.outputPortCount > 0 }
    }

    private fun openMidiManagerDeviceLocked(manager: MidiManager, info: MidiDeviceInfo) {
        closeMidiManagerPortLocked()
        val props = info.properties
        val devName = props.getString(MidiDeviceInfo.PROPERTY_NAME)?.trim()
            ?: props.getString(MidiDeviceInfo.PROPERTY_PRODUCT)?.trim()
            ?: "Android MIDI #${info.id}"
        val manufacturer = props.getString(MidiDeviceInfo.PROPERTY_MANUFACTURER)?.trim().orEmpty()

        manager.openDevice(
            info,
            { device ->
                synchronized(lock) {
                    if (!isStarted || activeMode != MODE_MIDI_MANAGER) {
                        try {
                            device?.close()
                        } catch (_: Throwable) {
                        }
                        return@synchronized
                    }
                    if (device == null) {
                        currentStatus = "error"
                        currentError = "MidiManager.openDevice returned null"
                        connected = false
                        emitConnectionChangedLocked()
                        return@synchronized
                    }

                    val port = device.openOutputPort(0)
                    if (port == null) {
                        try {
                            device.close()
                        } catch (_: Throwable) {
                        }
                        currentStatus = "error"
                        currentError = "MidiDevice.openOutputPort(0) returned null"
                        connected = false
                        emitConnectionChangedLocked()
                        return@synchronized
                    }

                    val receiver = object : MidiReceiver() {
                        override fun onSend(msg: ByteArray, offset: Int, count: Int, timestamp: Long) {
                            if (count <= 0) return
                            val tsMs = if (timestamp > 0L) {
                                timestamp / 1_000_000.0
                            } else {
                                SystemClock.elapsedRealtimeNanos() / 1_000_000.0
                            }
                            counters.rawBulkReads.incrementAndGet()
                            val decoded = UsbMidiPacketParser.parseRawMidiStream(msg, offset, count, tsMs, counters)
                            if (decoded.isNotEmpty()) {
                                emitMidiBatch(decoded, count)
                            }
                        }
                    }

                    port.connect(receiver)
                    openMidiDevice = device
                    openMidiOutputPort = port
                    activeMidiReceiver = receiver

                    connected = true
                    currentStatus = "connected"
                    currentError = null
                    activeDeviceId = "midi:${info.id}"
                    activeDeviceName = devName
                    activeManufacturer = manufacturer
                    activeVendorId = 0
                    activeProductId = 0
                    activeMaxPacketSize = 0
                    emitConnectionChangedLocked()
                }
            },
            mainHandler,
        )
    }

    private fun closeMidiManagerPortLocked() {
        val port = openMidiOutputPort
        val receiver = activeMidiReceiver
        val device = openMidiDevice
        openMidiOutputPort = null
        activeMidiReceiver = null
        openMidiDevice = null

        if (port != null && receiver != null) {
            try {
                port.disconnect(receiver)
            } catch (_: Throwable) {
            }
        }
        if (port != null) {
            try {
                port.close()
            } catch (_: Throwable) {
            }
        }
        if (device != null) {
            try {
                device.close()
            } catch (_: Throwable) {
            }
        }
    }

    private fun stopMidiManagerLocked() {
        closeMidiManagerPortLocked()
        val cb = midiDeviceCallback
        midiDeviceCallback = null
        if (cb != null) {
            try {
                midiManager?.unregisterDeviceCallback(cb)
            } catch (_: Throwable) {
            }
        }
    }

    // =========================================================================
    // Bridge event emission & telemetry payloads
    // =========================================================================

    private fun emitMidiBatch(messages: List<DecodedMidiMessage>, packetBytes: Int) {
        val arr = JSArray()
        for (i in messages.indices) {
            val m = messages[i]
            val tuple = JSArray()
            tuple.put(m.status)
            tuple.put(m.data1)
            tuple.put(m.data2)
            tuple.put(m.timestampMs)
            arr.put(tuple)
        }
        val payload = JSObject()
        payload.put("messages", arr)
        payload.put("packetBytes", packetBytes)
        notifyListeners("midiBatch", payload)
    }

    private fun emitConnectionChangedLocked() {
        notifyListeners("connectionChanged", buildStateObjectLocked())
    }

    private fun buildStateObjectLocked(): JSObject {
        val devicesArr = JSArray()
        if (activeMode == MODE_USB_RAW) {
            usbManager?.deviceList?.values?.forEach { dev ->
                if (findMidiInterface(dev) != null) {
                    val item = JSObject()
                    item.put("id", "usb:${dev.vendorId}:${dev.productId}:${dev.deviceId}")
                    item.put("name", displayNameForUsbDevice(dev))
                    item.put("manufacturer", dev.manufacturerName ?: "")
                    devicesArr.put(item)
                }
            }
        } else {
            midiManager?.let { mgr ->
                getMidiInputCapableDevices(mgr).forEach { info ->
                    val props = info.properties
                    val item = JSObject()
                    item.put("id", "midi:${info.id}")
                    item.put(
                        "name",
                        props.getString(MidiDeviceInfo.PROPERTY_NAME)
                            ?: props.getString(MidiDeviceInfo.PROPERTY_PRODUCT)
                            ?: "Android MIDI #${info.id}",
                    )
                    item.put("manufacturer", props.getString(MidiDeviceInfo.PROPERTY_MANUFACTURER) ?: "")
                    devicesArr.put(item)
                }
            }
        }

        val state = JSObject()
        state.put("mode", activeMode)
        state.put("status", currentStatus)
        state.put("connected", connected)
        state.put("deviceId", activeDeviceId)
        state.put("deviceName", activeDeviceName)
        state.put("manufacturer", activeManufacturer)
        if (currentError != null) state.put("error", currentError)
        state.put("devices", devicesArr)
        state.put("stats", buildStatsObjectLocked())
        return state
    }

    private fun buildStatsObjectLocked(): JSObject {
        val stats = JSObject()
        stats.put("mode", activeMode)
        stats.put("connected", connected)
        stats.put("deviceName", activeDeviceName)
        stats.put("vendorId", activeVendorId)
        stats.put("productId", activeProductId)
        stats.put("maxPacketSize", activeMaxPacketSize)
        stats.put("rawBulkReads", counters.rawBulkReads.get())
        stats.put("rawUsbPackets", counters.rawUsbPackets.get())
        stats.put("rawNoteOnCount", counters.rawNoteOnCount.get())
        stats.put("rawNoteOffCount", counters.rawNoteOffCount.get())
        stats.put("clockFilteredCount", counters.clockFilteredCount.get())
        stats.put("multiPacketReads", counters.multiPacketReads.get())
        stats.put("usbReadErrors", counters.usbReadErrors.get())
        return stats
    }
}
