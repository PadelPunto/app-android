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
import android.os.ParcelUuid
import java.util.UUID

// The tablet as a Bluetooth LE peripheral: it advertises SERVICE, and the watch connects and
// writes the score as UTF-8 text into SCORE. Permissions are checked by MainActivity first.
@SuppressLint("MissingPermission")
class BlePanel(
    private val context: Context,
    private val onStatus: (String) -> Unit,
    private val onScore: (String) -> Unit,
) {
    companion object {
        val SERVICE: UUID = UUID.fromString("e5f2a000-6b3c-4c2a-9f1e-7061646c7074")
        val SCORE: UUID = UUID.fromString("e5f2a001-6b3c-4c2a-9f1e-7061646c7074")
        // The tablet is used only as the scoreboard, so it gets a name the watch can look for.
        const val NAME = "PadelPuntoPanel"
        private val CCCD: UUID = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb")
    }

    private val manager = context.getSystemService(BluetoothManager::class.java)
    private var server: BluetoothGattServer? = null
    private var advertising = false
    // Long writes come in pieces (prepared writes) and are put together here until executed.
    private val pending = mutableMapOf<String, ByteArray>()

    private val advertiseCallback = object : AdvertiseCallback() {
        override fun onStartSuccess(settingsInEffect: AdvertiseSettings) {
            advertising = true
            onStatus("Wartet auf die Uhr")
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
                BluetoothProfile.STATE_CONNECTED -> onStatus("Verbunden mit ${device.address}")
                BluetoothProfile.STATE_DISCONNECTED -> onStatus("Getrennt, wartet auf die Uhr")
            }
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
            onScore(String(value, Charsets.UTF_8))
        }

        override fun onExecuteWrite(device: BluetoothDevice, requestId: Int, execute: Boolean) {
            val joined = pending.remove(device.address)
            server?.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, 0, null)
            if (execute && joined != null) onScore(String(joined, Charsets.UTF_8))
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
        if (adapter.name != NAME) adapter.name = NAME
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
        if (advertising) manager?.adapter?.bluetoothLeAdvertiser?.stopAdvertising(advertiseCallback)
        advertising = false
        server?.close()
        server = null
    }
}
