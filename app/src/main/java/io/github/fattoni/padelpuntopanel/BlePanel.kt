package io.github.fattoni.padelpuntopanel

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattDescriptor
import android.bluetooth.BluetoothGattServer
import android.bluetooth.BluetoothGattServerCallback
import android.bluetooth.BluetoothGattService
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.le.AdvertiseCallback
import android.bluetooth.le.AdvertiseData
import android.bluetooth.le.AdvertiseSettings
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.ParcelUuid
import org.json.JSONObject
import java.util.UUID
import kotlin.random.Random

// The tablet as a Bluetooth LE peripheral: it advertises SERVICE, and the watch connects and
// writes the score as UTF-8 text into SCORE. Permissions are checked by MainActivity first.
//
// Pairing (PROTOCOL.md): the tablet has a 4-digit code and advertises as "PPP-4711". "Uhr koppeln"
// first looks a moment for other tablets nearby: if one already has this code, this tablet takes a
// new one (kept only once a watch is paired). Then it opens a pairing window: the name becomes
// "PPP-4711+". The watch writes a pair message with its key, name and a check number; the tablet
// shows the number, and only "Passt" on the tablet keeps the watch ("Nein" opens the window again).
// The watch cannot read anything from the tablet, so "Passt" is answered in the name: for
// ANSWER_MS it is "PPP-4711=27" (27 = the check number), and only then does the watch keep the code.
// The code travels in the Bluetooth name, so the name of the whole device is changed while the app
// is open; stop() puts the old name back.
@SuppressLint("MissingPermission")
class BlePanel(
    private val context: Context,
    private val onStatus: (String) -> Unit,
    private val onScore: (String) -> Unit,
    private val onPanel: (PanelState) -> Unit,
) {
    companion object {
        val SERVICE: UUID = UUID.fromString("e5f2a000-6b3c-4c2a-9f1e-7061646c7074")
        val SCORE: UUID = UUID.fromString("e5f2a001-6b3c-4c2a-9f1e-7061646c7074")
        const val PAIR_SECONDS = 60
        private val CCCD: UUID = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb")
        // Android sets a new adapter name a moment later; advertising restarts after that.
        private const val NAME_DELAY_MS = 600L
        // How long "Uhr koppeln" first looks for other tablets with the same code.
        private const val DUPLICATE_SCAN_MS = 2500L
        private val TABLET = Regex("PPP-(\\d{4})(\\+|=\\d\\d)?")
        // How long the name carries the answer to "Passt" (the watch waits up to 62 s).
        private const val ANSWER_MS = 30_000L
        // One message is at most 512 bytes (PROTOCOL.md, the largest GATT value); a longer one is dropped.
        private const val MAX_MESSAGE = 512
        // A device that has not shown the key of the paired watch (or paired) by then is disconnected.
        // The watch sends its first message within 10 s of connecting.
        private const val PROVE_MS = 15_000L
    }

    // The status texts, in the language of the device (res/values*/strings.xml).
    private fun s(id: Int, vararg args: Any) = context.getString(id, *args)
    private fun waiting() = if (watchName.isEmpty()) s(R.string.no_watch) else s(R.string.waiting_for, watchName)

    private val prefs = context.getSharedPreferences("panel", Context.MODE_PRIVATE)
    private val main = Handler(Looper.getMainLooper())

    // Made once and kept, so the watch finds the same tablet again. Taken anew only when another
    // tablet nearby has it (see startPairing); the new one is kept once a watch is paired.
    private var savedCode: String = prefs.getString("code", null) ?: newCode(emptySet()).also {
        prefs.edit().putString("code", it).apply()
    }
    var code: String = savedCode
        private set
    var watchName: String = prefs.getString("watchName", "") ?: ""
        private set
    private var watchKey: String = prefs.getString("watchKey", "") ?: ""
    private var pairLeft = 0
    private var checking = false
    // A watch that asked to pair and waits for "Passt" on the tablet (check = its number, 0 = none).
    private var check = 0
    private var pendingKey = ""
    private var pendingName = ""
    // Everyone nearby can connect: connected holds all devices, proven only those that sent a message with
    // the key of the paired watch. Only they count as "connected" on the page (main thread only).
    private val connected = mutableMapOf<String, BluetoothDevice>()
    private val proven = mutableSetOf<String>()

    private fun cutUnlessProven(device: BluetoothDevice) {
        main.postDelayed({
            if (connected[device.address] !== device || device.address in proven) return@postDelayed
            // Android only ends a connection this app has a part in: it was opened by the other side, so join it first.
            server?.connect(device, false)
            server?.cancelConnection(device)
        }, PROVE_MS)
    }

    // The paired watch changed or was forgotten: whoever is connected has to show the key anew.
    private fun distrust() {
        proven.clear()
        connected.values.forEach(::cutUnlessProven)
    }

    private fun newCode(taken: Set<String>): String {
        while (true) {
            val c = Random.nextInt(1000, 10000).toString()
            if (c !in taken) return c
        }
    }

    // The check number of the watch just taken with "Passt", carried in the name for ANSWER_MS.
    private var answer = 0
    private val answerOver = Runnable {
        answer = 0
        if (server != null) rename()
    }

    // The "+" only while new watches may pair: not while looking for other tablets or waiting for
    // "Passt". After "Passt" the answer "=<check number>" for a while.
    private fun name() = "PPP-$code" + when {
        pairLeft > 0 && !checking && check == 0 -> "+"
        answer > 0 -> "=$answer"
        else -> ""
    }
    private fun report() {
        val state = PanelState(code, pairLeft, checking, check, watchName, proven.isNotEmpty())
        main.post { onPanel(state) }
    }

    private val tick = object : Runnable {
        override fun run() {
            if (pairLeft <= 0) return
            pairLeft--
            if (pairLeft == 0) {
                closePairing()
            } else {
                report()
                main.postDelayed(this, 1000)
            }
        }
    }

    // Looks for other tablets with the same code first, then opens the pairing window for
    // PAIR_SECONDS (again from the start if it is open).
    fun startPairing() {
        if (server == null || checking) return
        dropPending()
        answer = 0
        main.removeCallbacks(answerOver)
        val scanner = manager?.adapter?.bluetoothLeScanner
        if (scanner == null || !canScan()) {
            openWindow()
            return
        }
        checking = true
        pairLeft = PAIR_SECONDS
        main.removeCallbacks(tick)
        report()
        val run = ++scanRun
        val seen = mutableSetOf<String>()
        val callback = object : ScanCallback() {
            override fun onScanResult(callbackType: Int, result: ScanResult) {
                val name = result.scanRecord?.deviceName ?: result.device.name ?: return
                TABLET.matchEntire(name)?.let { seen.add(it.groupValues[1]) }
            }
        }
        val filter = ScanFilter.Builder().setServiceUuid(ParcelUuid(SERVICE)).build()
        val settings = ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build()
        try {
            scanner.startScan(listOf(filter), settings, callback)
        } catch (e: Exception) {
            checking = false
            openWindow()
            return
        }
        main.postDelayed({
            try {
                scanner.stopScan(callback)
            } catch (e: Exception) {
                // Bluetooth went off meanwhile
            }
            if (run != scanRun || !checking) return@postDelayed // cancelled meanwhile
            checking = false
            if (code in seen) {
                code = newCode(seen + code)
                onStatus(s(R.string.code_taken, code))
            }
            if (server != null) openWindow()
        }, DUPLICATE_SCAN_MS)
    }

    // Each look for other tablets has a number, so a cancelled one does not open the window later.
    private var scanRun = 0

    // "Abbrechen" on the tablet: closes the window (or the look for other tablets) at once.
    fun cancelPairing() {
        if (!checking && pairLeft <= 0 && check == 0) return
        checking = false
        scanRun++
        closePairing()
        onStatus(waiting())
    }

    private fun canScan() = Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
        context.checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN) == PackageManager.PERMISSION_GRANTED

    private fun openWindow() {
        pairLeft = PAIR_SECONDS
        main.removeCallbacks(tick)
        main.postDelayed(tick, 1000)
        rename()
        onStatus(s(R.string.pairing_how))
        report()
    }

    private fun dropPending() {
        check = 0
        pendingKey = ""
        pendingName = ""
    }

    // Closes the window; without a newly paired watch the old code comes back.
    private fun closePairing() {
        pairLeft = 0
        dropPending()
        main.removeCallbacks(tick)
        if (code != savedCode) code = savedCode
        rename()
        report()
    }

    // "Entkoppeln" on the tablet: the watch is forgotten, its messages are dropped from now on.
    fun forgetWatch() {
        watchKey = ""
        watchName = ""
        distrust()
        prefs.edit().remove("watchKey").remove("watchName").apply()
        onStatus(s(R.string.unpaired))
        report()
    }

    // "Passt" (ok) or "Nein" on the tablet for the watch waiting with its check number.
    fun confirmPairing(ok: Boolean) {
        if (check == 0) return
        if (!ok) {
            dropPending()
            onStatus(s(R.string.not_paired))
            openWindow()
            return
        }
        watchKey = pendingKey
        watchName = pendingName
        distrust()
        answer = check
        main.removeCallbacks(answerOver)
        main.postDelayed(answerOver, ANSWER_MS)
        savedCode = code
        prefs.edit().putString("watchKey", watchKey).putString("watchName", watchName)
            .putString("code", code).apply()
        closePairing()
        onStatus(s(R.string.paired, watchName))
    }

    // Sets the name for the current state and restarts advertising, so the scan response carries it.
    private fun rename() {
        val adapter = manager?.adapter ?: return
        val want = name()
        if (adapter.name != want) adapter.name = want
        if (advertising) adapter.bluetoothLeAdvertiser?.stopAdvertising(advertiseCallback)
        advertising = false
        main.removeCallbacks(restart)
        main.postDelayed(restart, NAME_DELAY_MS)
    }

    // Advertising starts only once the adapter carries the name: right after Bluetooth is switched
    // on, Android (Samsung) puts the device name back ("Galaxy Tab A7") and may ignore a new one, so
    // it is set again until it holds (a few tries).
    private var nameTries = 0
    private val restart = object : Runnable {
        override fun run() {
            if (server == null) return
            val adapter = manager?.adapter ?: return
            if (adapter.name != name() && nameTries < 10) {
                nameTries++
                adapter.name = name()
                main.postDelayed(this, NAME_DELAY_MS)
                return
            }
            nameTries = 0
            startAdvertising()
        }
    }

    // A pair message is taken only while the pairing window is open. Returns true if the message
    // was a pair message (it is not shown as a score then).
    private fun handlePair(msg: JSONObject): Boolean {
        if (msg.optString("e") != "pair") return false
        val key = msg.optString("k")
        if (pairLeft <= 0 || !Regex("[0-9a-z]{8}").matches(key)) {
            onStatus(s(R.string.pair_first))
            return true
        }
        val n = msg.optInt("n", 0)
        if (n !in 10..99) {
            onStatus(s(R.string.watch_outdated))
            return true
        }
        main.post {
            if (pairLeft <= 0 || checking || check != 0) return@post
            pendingKey = key
            pendingName = msg.optString("dn").removePrefix("Amazfit ").trim().take(24).ifBlank { s(R.string.watch_default) }
            check = n
            rename()
            onStatus(s(R.string.confirm_number, pendingName, n))
            report()
        }
        return true
    }

    // Anyone nearby can write to the tablet. Score messages are taken only from the paired watch (its
    // key in "k"), and what cannot be read here is dropped. The page gets the message as read here,
    // never the raw text, so it cannot understand anything different from what was checked.
    // Returns false only for a score message from another watch (or with no watch paired): the
    // write is then answered with an error, so that watch sees it is not taken (grey, searches
    // with longer pauses) instead of staying green after "Entkoppeln" or a new pairing.
    private fun received(device: BluetoothDevice, text: String): Boolean {
        val msg = try {
            JSONObject(text)
        } catch (e: Exception) {
            return true
        }
        if (handlePair(msg) || !msg.has("v")) return true
        if (watchKey.isEmpty() || msg.optString("k") != watchKey) {
            onStatus(s(R.string.foreign_watch))
            return false
        }
        main.post {
            if (device.address in connected && proven.add(device.address)) report()
        }
        if (msg.optString("e") == "sync") onStatus(s(R.string.connected, watchName))
        onScore(msg.toString())
        return true
    }

    private val manager = context.getSystemService(BluetoothManager::class.java)
    private var server: BluetoothGattServer? = null
    private var advertising = false
    // Long writes come in pieces (prepared writes) and are put together here until executed.
    private val pending = mutableMapOf<String, ByteArray>()

    private val advertiseCallback = object : AdvertiseCallback() {
        override fun onStartSuccess(settingsInEffect: AdvertiseSettings) {
            advertising = true
            if (pairLeft == 0 && proven.isEmpty()) onStatus(waiting())
        }

        override fun onStartFailure(errorCode: Int) {
            onStatus(s(R.string.advertise_failed, errorCode))
        }
    }

    private val gattCallback = object : BluetoothGattServerCallback() {
        override fun onServiceAdded(status: Int, service: BluetoothGattService) {
            if (status == BluetoothGatt.GATT_SUCCESS) main.post { rename() }
            else onStatus(s(R.string.service_failed, status))
        }

        override fun onConnectionStateChange(device: BluetoothDevice, status: Int, newState: Int) {
            // pending belongs to the Bluetooth thread, connected (read by report) to the main thread
            if (newState == BluetoothProfile.STATE_DISCONNECTED) pending.remove(device.address)
            main.post {
                if (server == null) return@post // stopped meanwhile
                when (newState) {
                    BluetoothProfile.STATE_CONNECTED -> {
                        connected[device.address] = device
                        cutUnlessProven(device)
                        if (proven.isEmpty()) onStatus(s(R.string.connecting))
                    }
                    BluetoothProfile.STATE_DISCONNECTED -> {
                        connected.remove(device.address)
                        proven.remove(device.address)
                        if (proven.isEmpty()) onStatus(s(R.string.disconnected))
                    }
                }
                report()
            }
        }

        override fun onCharacteristicWriteRequest(
            device: BluetoothDevice, requestId: Int, characteristic: BluetoothGattCharacteristic,
            preparedWrite: Boolean, responseNeeded: Boolean, offset: Int, value: ByteArray,
        ) {
            if (preparedWrite) {
                if (offset < 0 || offset + value.size > MAX_MESSAGE) {
                    pending.remove(device.address)
                    if (responseNeeded) {
                        server?.sendResponse(device, requestId, BluetoothGatt.GATT_INVALID_ATTRIBUTE_LENGTH, offset, null)
                    }
                    return
                }
                val buf = pending[device.address] ?: ByteArray(0)
                val joined = buf.copyOf(maxOf(buf.size, offset + value.size))
                value.copyInto(joined, offset)
                pending[device.address] = joined
                // a prepared write is confirmed by sending its piece back
                if (responseNeeded) {
                    server?.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, offset, value)
                }
                return
            }
            val taken = received(device, String(value, Charsets.UTF_8))
            if (responseNeeded) server?.sendResponse(device, requestId, status(taken), offset, null)
        }

        // Most messages are longer than one packet: the answer to the execute is what the watch sees.
        override fun onExecuteWrite(device: BluetoothDevice, requestId: Int, execute: Boolean) {
            val joined = pending.remove(device.address)
            val taken = !execute || joined == null || received(device, String(joined, Charsets.UTF_8))
            server?.sendResponse(device, requestId, status(taken), 0, null)
        }

        private fun status(taken: Boolean) =
            if (taken) BluetoothGatt.GATT_SUCCESS else BluetoothGatt.GATT_INSUFFICIENT_AUTHORIZATION

        override fun onMtuChanged(device: BluetoothDevice, mtu: Int) {
            // the payload of one write is the MTU minus 3 bytes of header
            onStatus(s(R.string.mtu, device.address, mtu - 3))
        }

        override fun onDescriptorWriteRequest(
            device: BluetoothDevice, requestId: Int, descriptor: BluetoothGattDescriptor,
            preparedWrite: Boolean, responseNeeded: Boolean, offset: Int, value: ByteArray,
        ) {
            if (responseNeeded) {
                server?.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, offset, null)
            }
        }
    }

    fun start() {
        if (server != null) return
        val adapter = manager?.adapter
        if (adapter == null || !adapter.isEnabled) {
            onStatus(s(R.string.bluetooth_off))
            return
        }
        if (!adapter.isMultipleAdvertisementSupported) {
            onStatus(s(R.string.no_advertise))
            return
        }
        // The name the device had before is kept, so stop() can give it back.
        adapter.name?.let { if (!TABLET.matches(it)) prefs.edit().putString("deviceName", it).apply() }
        if (adapter.name != name()) adapter.name = name()
        report()
        // Nothing is notified so far (the tablet answers the watch in its name). NOTIFY and its
        // descriptor stay all the same: without them the GATT layout would differ from 1.0.0, and a
        // watch may remember the layout it knows.
        val score = BluetoothGattCharacteristic(
            SCORE,
            BluetoothGattCharacteristic.PROPERTY_WRITE or
                BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE or
                BluetoothGattCharacteristic.PROPERTY_NOTIFY,
            BluetoothGattCharacteristic.PERMISSION_WRITE,
        )
        score.addDescriptor(
            BluetoothGattDescriptor(
                CCCD,
                BluetoothGattDescriptor.PERMISSION_READ or BluetoothGattDescriptor.PERMISSION_WRITE,
            )
        )
        val service = BluetoothGattService(SERVICE, BluetoothGattService.SERVICE_TYPE_PRIMARY)
        service.addCharacteristic(score)

        server = manager.openGattServer(context, gattCallback)
        onStatus(s(R.string.starting))
        server?.addService(service)
    }

    private fun startAdvertising() {
        val advertiser = manager?.adapter?.bluetoothLeAdvertiser ?: return
        val settings = AdvertiseSettings.Builder()
            .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY)
            .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_HIGH)
            .setConnectable(true)
            .build()
        // The 128-bit UUID fills most of the 31 bytes, so the name goes into the scan response.
        val data = AdvertiseData.Builder().addServiceUuid(ParcelUuid(SERVICE)).build()
        val scanResponse = AdvertiseData.Builder().setIncludeDeviceName(true).build()
        advertiser.startAdvertising(settings, data, scanResponse, advertiseCallback)
    }

    fun stop() {
        main.removeCallbacks(tick)
        main.removeCallbacks(restart)
        main.removeCallbacks(answerOver)
        answer = 0
        pairLeft = 0
        checking = false
        dropPending()
        // A new code counts only once a watch is paired with it; the paired watch looks for the old one.
        code = savedCode
        connected.clear()
        proven.clear()
        if (advertising) manager?.adapter?.bluetoothLeAdvertiser?.stopAdvertising(advertiseCallback)
        advertising = false
        server?.close()
        server = null
        // A closed server reports no more disconnects, so the page hears it here.
        report()
        // The device gets its own Bluetooth name back when the app closes (a phone should not stay
        // "PPP-4711" for the car or the headphones). Not possible while Bluetooth is off.
        val adapter = manager?.adapter ?: return
        val own = prefs.getString("deviceName", null) ?: return
        if (adapter.isEnabled && adapter.name != own) adapter.name = own
    }
}

// What the page shows: code, seconds left in the pairing window (0 = closed), whether the tablet
// first looks for other tablets with its code, the check number of a watch waiting for "Passt"
// (0 = none), name of the paired watch ("" = none), whether that watch is connected (it has shown its key).
data class PanelState(
    val code: String,
    val pairLeft: Int,
    val checking: Boolean,
    val check: Int,
    val watch: String,
    val connected: Boolean,
)
