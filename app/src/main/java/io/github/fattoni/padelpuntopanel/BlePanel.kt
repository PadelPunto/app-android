package io.github.fattoni.padelpuntopanel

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
import android.content.Context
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
// opens a pairing window: the name becomes "PPP-4711+", and the first watch that writes a pair
// message in that time is kept (its key and name). The tablet is used only as the scoreboard, so
// the Bluetooth name of the whole tablet is changed.
@SuppressLint("MissingPermission")
class BlePanel(
    private val context: Context,
    private val onStatus: (String) -> Unit,
    private val onScore: (String) -> Unit,
    // code, seconds left in the pairing window (0 = closed), name of the paired watch ("" = none),
    // whether a watch is connected
    private val onPanel: (String, Int, String, Boolean) -> Unit,
) {
    companion object {
        val SERVICE: UUID = UUID.fromString("e5f2a000-6b3c-4c2a-9f1e-7061646c7074")
        val SCORE: UUID = UUID.fromString("e5f2a001-6b3c-4c2a-9f1e-7061646c7074")
        const val PAIR_SECONDS = 60
        private val CCCD: UUID = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb")
        // Android sets a new adapter name a moment later; advertising restarts after that.
        private const val NAME_DELAY_MS = 600L
    }

    private val prefs = context.getSharedPreferences("panel", Context.MODE_PRIVATE)
    private val main = Handler(Looper.getMainLooper())

    // Made once and kept, so the watch finds the same tablet again.
    val code: String = prefs.getString("code", null) ?: Random.nextInt(1000, 10000).toString().also {
        prefs.edit().putString("code", it).apply()
    }
    var watchName: String = prefs.getString("watchName", "") ?: ""
        private set
    private var watchKey: String = prefs.getString("watchKey", "") ?: ""
    private var pairLeft = 0
    private val connected = mutableSetOf<String>()

    private fun name() = "PPP-$code" + if (pairLeft > 0) "+" else ""
    private fun report() = main.post { onPanel(code, pairLeft, watchName, connected.isNotEmpty()) }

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

    // Opens the pairing window for PAIR_SECONDS (again from the start if it is open).
    fun startPairing() {
        if (server == null) return
        pairLeft = PAIR_SECONDS
        main.removeCallbacks(tick)
        main.postDelayed(tick, 1000)
        rename()
        onStatus("Koppeln: auf der Uhr den Ball antippen, dann Koppeln")
        report()
    }

    private fun closePairing() {
        pairLeft = 0
        main.removeCallbacks(tick)
        rename()
        report()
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

    private val restart = Runnable { if (server != null) startAdvertising() }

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
        watchKey = key
        watchName = msg.optString("dn").removePrefix("Amazfit ").ifBlank { "Uhr" }
        prefs.edit().putString("watchKey", watchKey).putString("watchName", watchName).apply()
        main.post { closePairing() }
        onStatus("$watchName gekoppelt ✓")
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
            if (status == BluetoothGatt.GATT_SUCCESS) startAdvertising()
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
        connected.clear()
        if (advertising) manager?.adapter?.bluetoothLeAdvertiser?.stopAdvertising(advertiseCallback)
        advertising = false
        server?.close()
        server = null
    }
}
