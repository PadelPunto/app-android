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
        private val TABLET = Regex("PPP-(\\d{4})\\+?")
    }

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
    private val connected = mutableSetOf<String>()

    private fun newCode(taken: Set<String>): String {
        while (true) {
            val c = Random.nextInt(1000, 10000).toString()
            if (c !in taken) return c
        }
    }

    // The "+" only while new watches may pair: not while looking for other tablets or waiting for
    // "Passt".
    private fun name() = "PPP-$code" + if (pairLeft > 0 && !checking && check == 0) "+" else ""
    private fun report() {
        val state = PanelState(code, pairLeft, checking, check, watchName, connected.isNotEmpty())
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
                onStatus("Code war schon vergeben, neuer Code: $code")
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
        onStatus(if (watchName.isEmpty()) "Noch keine Uhr gekoppelt" else "Wartet auf $watchName")
    }

    private fun canScan() = Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
        context.checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN) == PackageManager.PERMISSION_GRANTED

    private fun openWindow() {
        pairLeft = PAIR_SECONDS
        main.removeCallbacks(tick)
        main.postDelayed(tick, 1000)
        rename()
        onStatus("Koppeln: auf der Uhr den Ball antippen, dann Koppeln")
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
        prefs.edit().remove("watchKey").remove("watchName").apply()
        onStatus("Uhr entkoppelt")
        report()
    }

    // "Passt" (ok) or "Nein" on the tablet for the watch waiting with its check number.
    fun confirmPairing(ok: Boolean) {
        if (check == 0) return
        if (!ok) {
            dropPending()
            onStatus("Nicht gekoppelt – auf der Uhr noch einmal koppeln")
            openWindow()
            return
        }
        watchKey = pendingKey
        watchName = pendingName
        savedCode = code
        prefs.edit().putString("watchKey", watchKey).putString("watchName", watchName)
            .putString("code", code).apply()
        closePairing()
        onStatus("$watchName gekoppelt ✓")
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
    private fun handlePair(text: String): Boolean {
        val msg = try {
            JSONObject(text)
        } catch (e: Exception) {
            return false
        }
        if (msg.optString("e") != "pair") return false
        val key = msg.optString("k")
        if (pairLeft <= 0 || !Regex("[0-9a-z]{8}").matches(key)) {
            onStatus("Uhr will koppeln: erst am Tablet „Uhr koppeln“ tippen")
            return true
        }
        val n = msg.optInt("n", 0)
        if (n !in 10..99) {
            onStatus("Diese Uhr kann noch nicht koppeln: Padel Punto bitte aktualisieren")
            return true
        }
        main.post {
            if (pairLeft <= 0 || checking || check != 0) return@post
            pendingKey = key
            pendingName = msg.optString("dn").removePrefix("Amazfit ").ifBlank { "Uhr" }
            check = n
            rename()
            onStatus("Zeigt $pendingName die Zahl $n? Dann „Passt“ tippen")
            report()
        }
        return true
    }

    // Score messages are taken only from the paired watch (its key in "k"); test texts that are
    // not JSON still show.
    private fun received(text: String) {
        if (handlePair(text)) return
        val msg = try {
            JSONObject(text)
        } catch (e: Exception) {
            null
        }
        if (msg != null && msg.has("v")) {
            if (watchKey.isEmpty() || msg.optString("k") != watchKey) {
                onStatus("Nachricht von einer fremden Uhr verworfen")
                return
            }
            if (msg.optString("e") == "sync") onStatus("$watchName verbunden ✓")
        }
        onScore(text)
    }

    private val manager = context.getSystemService(BluetoothManager::class.java)
    private var server: BluetoothGattServer? = null
    private var advertising = false
    // Long writes come in pieces (prepared writes) and are put together here until executed.
    private val pending = mutableMapOf<String, ByteArray>()

    private val advertiseCallback = object : AdvertiseCallback() {
        override fun onStartSuccess(settingsInEffect: AdvertiseSettings) {
            advertising = true
            if (pairLeft == 0) onStatus(if (watchName.isEmpty()) "Noch keine Uhr gekoppelt" else "Wartet auf $watchName")
        }

        override fun onStartFailure(errorCode: Int) {
            onStatus("Anbieten fehlgeschlagen (Fehler $errorCode)")
        }
    }

    private val gattCallback = object : BluetoothGattServerCallback() {
        override fun onServiceAdded(status: Int, service: BluetoothGattService) {
            if (status == BluetoothGatt.GATT_SUCCESS) main.post { rename() }
            else onStatus("Dienst nicht angelegt (Fehler $status)")
        }

        override fun onConnectionStateChange(device: BluetoothDevice, status: Int, newState: Int) {
            when (newState) {
                BluetoothProfile.STATE_CONNECTED -> {
                    connected.add(device.address)
                    onStatus("Uhr verbindet …")
                }
                BluetoothProfile.STATE_DISCONNECTED -> {
                    connected.remove(device.address)
                    pending.remove(device.address)
                    onStatus("Getrennt, wartet auf die Uhr")
                }
            }
            report()
        }

        override fun onCharacteristicWriteRequest(
            device: BluetoothDevice, requestId: Int, characteristic: BluetoothGattCharacteristic,
            preparedWrite: Boolean, responseNeeded: Boolean, offset: Int, value: ByteArray,
        ) {
            if (preparedWrite) {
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
            if (responseNeeded) {
                server?.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, offset, null)
            }
            received(String(value, Charsets.UTF_8))
        }

        override fun onExecuteWrite(device: BluetoothDevice, requestId: Int, execute: Boolean) {
            val joined = pending.remove(device.address)
            server?.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, 0, null)
            if (execute && joined != null) received(String(joined, Charsets.UTF_8))
        }

        override fun onMtuChanged(device: BluetoothDevice, mtu: Int) {
            // the payload of one write is the MTU minus 3 bytes of header
            onStatus("Verbunden mit ${device.address} · Paket bis ${mtu - 3} Byte")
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
            onStatus("Bluetooth ist aus – bitte einschalten")
            return
        }
        if (!adapter.isMultipleAdvertisementSupported) {
            onStatus("Dieses Tablet kann sich nicht als Bluetooth-Gerät anbieten")
            return
        }
        // The name the device had before is kept, so stop() can give it back.
        adapter.name?.let { if (!TABLET.matches(it)) prefs.edit().putString("deviceName", it).apply() }
        if (adapter.name != name()) adapter.name = name()
        report()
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
        onStatus("Starte …")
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
        pairLeft = 0
        checking = false
        dropPending()
        connected.clear()
        if (advertising) manager?.adapter?.bluetoothLeAdvertiser?.stopAdvertising(advertiseCallback)
        advertising = false
        server?.close()
        server = null
        // The device gets its own Bluetooth name back when the app closes (a phone should not stay
        // "PPP-4711" for the car or the headphones). Not possible while Bluetooth is off.
        val adapter = manager?.adapter ?: return
        val own = prefs.getString("deviceName", null) ?: return
        if (adapter.isEnabled && adapter.name != own) adapter.name = own
    }
}

// What the page shows: code, seconds left in the pairing window (0 = closed), whether the tablet
// first looks for other tablets with its code, the check number of a watch waiting for "Passt"
// (0 = none), name of the paired watch ("" = none), whether a watch is connected.
data class PanelState(
    val code: String,
    val pairLeft: Int,
    val checking: Boolean,
    val check: Int,
    val watch: String,
    val connected: Boolean,
)
