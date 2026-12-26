package io.github.fattoni.padelpuntopanel

import android.Manifest
import android.app.Application
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattServer
import android.bluetooth.BluetoothGattServerCallback
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.le.ScanRecord
import android.bluetooth.le.ScanResult
import android.os.Looper
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.Implementation
import org.robolectric.annotation.Implements
import org.robolectric.shadow.api.Shadow
import org.robolectric.shadows.ShadowBluetoothDevice
import org.robolectric.shadows.ShadowBluetoothGattServer
import java.time.Duration

// Keeps what the tablet answers to a write; the shadow of Robolectric keeps only the bytes.
@Implements(BluetoothGattServer::class)
class RecordingGattServer : ShadowBluetoothGattServer() {
    data class Answer(val device: String, val status: Int, val value: ByteArray?)

    val answers = mutableListOf<Answer>()

    @Implementation
    override fun sendResponse(device: BluetoothDevice, requestId: Int, status: Int, offset: Int, value: ByteArray?): Boolean {
        answers += Answer(device.address, status, value)
        return true
    }
}

// The real BlePanel on a simulated Android: pairing, whose messages are taken, long messages,
// connections and the Bluetooth name. The watch is played by calling the GATT callback as Android does.
// Run with: ./gradlew testDebugUnitTest
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], shadows = [RecordingGattServer::class])
class BlePanelTest {
    private companion object {
        const val OK = BluetoothGatt.GATT_SUCCESS
        const val REFUSED = BluetoothGatt.GATT_INSUFFICIENT_AUTHORIZATION
        const val TOO_LONG = BluetoothGatt.GATT_INVALID_ATTRIBUTE_LENGTH
        const val KEY = "abcd1234"
        const val OTHER_KEY = "zzzz9999"
        // "Uhr koppeln" looks 2.5 s for other tablets, the new name is advertised 0.6 s later
        const val LOOK_MS = 2_600L
        const val RENAME_MS = 700L
    }

    private val app: Application = RuntimeEnvironment.getApplication()
    private val adapter: BluetoothAdapter = app.getSystemService(BluetoothManager::class.java).adapter
    // a new object each time, as Android makes one for every connection
    @Suppress("DEPRECATION")
    private fun device(address: String): BluetoothDevice = ShadowBluetoothDevice.newInstance(address)
    private val watch = device("AA:BB:CC:00:00:01")
    private val stranger = device("AA:BB:CC:00:00:02")

    private val statuses = mutableListOf<String>()
    private val scores = mutableListOf<String>()
    private val states = mutableListOf<PanelState>()
    private lateinit var panel: BlePanel
    private val state get() = states.last()

    @Before
    fun setUp() {
        shadowOf(app).grantPermissions(
            Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_ADVERTISE, Manifest.permission.BLUETOOTH_SCAN,
        )
        shadowOf(adapter).setEnabled(true)
        shadowOf(adapter).setIsMultipleAdvertisementSupported(true)
        adapter.name = "Galaxy Tab A7"
        panel = newPanel()
    }

    @After
    fun tearDown() = panel.stop()

    // ---- the tablet and the watch ----

    private fun newPanel() = BlePanel(app, { statuses += it }, { scores += it }, { states += it })

    private fun pass(ms: Long) = shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(ms))

    private fun gatt(): BluetoothGattServer =
        BlePanel::class.java.getDeclaredField("server").apply { isAccessible = true }.get(panel) as BluetoothGattServer
    private fun shadow(): RecordingGattServer = Shadow.extract(gatt())
    private fun callback(): BluetoothGattServerCallback = shadow().gattServerCallback
    private fun characteristic(): BluetoothGattCharacteristic =
        gatt().getService(BlePanel.SERVICE).getCharacteristic(BlePanel.SCORE)
    private fun advertising() = shadowOf(adapter.bluetoothLeAdvertiser).advertisementRequestCount > 0

    private fun start() {
        panel.start()
        callback().onServiceAdded(OK, gatt().getService(BlePanel.SERVICE))
        pass(RENAME_MS)
    }

    private fun connect(device: BluetoothDevice) {
        callback().onConnectionStateChange(device, OK, BluetoothProfile.STATE_CONNECTED)
        pass(0)
    }

    private fun disconnect(device: BluetoothDevice) {
        callback().onConnectionStateChange(device, OK, BluetoothProfile.STATE_DISCONNECTED)
        pass(0)
    }

    // One write in a single packet; returns the status the watch gets.
    private fun send(device: BluetoothDevice, text: String): Int {
        callback().onCharacteristicWriteRequest(device, 1, characteristic(), false, true, 0, text.toByteArray())
        pass(0)
        return shadow().answers.last().status
    }

    private fun piece(device: BluetoothDevice, offset: Int, bytes: ByteArray): RecordingGattServer.Answer {
        callback().onCharacteristicWriteRequest(device, 1, characteristic(), true, true, offset, bytes)
        return shadow().answers.last()
    }

    private fun execute(device: BluetoothDevice, really: Boolean = true): Int {
        callback().onExecuteWrite(device, 1, really)
        pass(0)
        return shadow().answers.last().status
    }

    private fun score(key: String = KEY, event: String = "point", name: String = "GRÜN") =
        """{"v":1,"id":1,"e":"$event","w":null,"n":["$name","BLAU"],"p":["15","0"],"g":[1,0],"s":[],"sv":0,"k":"$key"}"""

    private fun pairMessage(key: String = KEY, n: Int = 27, name: String = "Amazfit Bip 6") =
        """{"v":1,"e":"pair","k":"$key","dn":"$name","n":$n}"""

    private fun openWindow() {
        panel.startPairing()
        pass(LOOK_MS)
    }

    private fun pairWith(device: BluetoothDevice = watch, key: String = KEY, n: Int = 27) {
        openWindow()
        send(device, pairMessage(key, n))
        panel.confirmPairing(true)
        pass(RENAME_MS)
    }

    // Another tablet nearby, seen while this one looks for its code.
    private fun otherTablet(name: String) {
        val bytes = name.toByteArray()
        val raw = byteArrayOf((bytes.size + 1).toByte(), 0x09) + bytes // 0x09: complete local name
        val record = ScanRecord::class.java.getDeclaredMethod("parseFromBytes", ByteArray::class.java)
            .invoke(null, raw) as ScanRecord
        val device = device("AA:BB:CC:00:00:09")
        val result = ScanResult(device, 0, 1, 0, 0, 0, -50, 0, record, 0L)
        shadowOf(adapter.bluetoothLeScanner).scanCallbacks.toList().forEach { it.onScanResult(1, result) }
    }

    // ---- start, stop and the Bluetooth name ----

    @Test
    fun `the tablet advertises under its code and gives the device its name back`() {
        start()
        assertEquals("PPP-${panel.code}", adapter.name)
        assertTrue(advertising())
        val server = shadow()
        panel.stop()
        assertEquals("Galaxy Tab A7", adapter.name)
        assertFalse(advertising())
        assertTrue(server.isClosed)
    }

    @Test
    fun `after a crash the name of the panel is not taken for the name of the device`() {
        start()
        // no stop(): the app was killed and the adapter still carries the name of the panel
        panel = newPanel()
        start()
        panel.stop()
        assertEquals("Galaxy Tab A7", adapter.name)
    }

    @Test
    fun `code and paired watch are still there after a restart`() {
        start()
        pairWith()
        val code = panel.code
        panel.stop()
        panel = newPanel()
        start()
        assertEquals(code, panel.code)
        assertEquals("Bip 6", panel.watchName)
        assertEquals(OK, send(watch, score()))
        assertEquals(1, scores.size)
    }

    @Test
    fun `without Bluetooth or without advertising nothing starts, and it says why`() {
        shadowOf(adapter).setEnabled(false)
        panel.start()
        assertEquals(app.getString(R.string.bluetooth_off), statuses.last())
        shadowOf(adapter).setEnabled(true)
        shadowOf(adapter).setIsMultipleAdvertisementSupported(false)
        panel.start()
        assertEquals(app.getString(R.string.no_advertise), statuses.last())
        assertEquals("Galaxy Tab A7", adapter.name)
    }

    @Test
    fun `the name is set again when Android puts the old one back`() {
        panel.start()
        callback().onServiceAdded(OK, gatt().getService(BlePanel.SERVICE))
        pass(100)
        adapter.name = "Galaxy Tab A7"
        pass(600)
        assertEquals("PPP-${panel.code}", adapter.name)
        assertFalse("not under the wrong name", advertising())
        pass(RENAME_MS)
        assertTrue(advertising())
    }

    // ---- pairing ----

    @Test
    fun `pairing from the window to the answer in the name`() {
        start()
        val name = "PPP-${panel.code}"
        panel.startPairing()
        pass(0)
        assertTrue(state.checking)
        assertEquals("not open while it looks for other tablets", name, adapter.name)
        pass(LOOK_MS)
        assertFalse(state.checking)
        assertEquals("$name+", adapter.name)

        assertEquals(OK, send(watch, pairMessage()))
        assertEquals(27, state.check)
        assertEquals("closed for others while it asks", name, adapter.name)
        assertEquals("nothing is kept before the tap", "", panel.watchName)

        panel.confirmPairing(true)
        pass(0)
        assertEquals("$name=27", adapter.name)
        assertEquals("Bip 6", state.watch)
        assertEquals(0, state.pairLeft)
        pass(29_000)
        assertEquals("$name=27", adapter.name)
        pass(2_000)
        assertEquals("the answer ends after 30 s", name, adapter.name)
        assertEquals("a pair message is no score", 0, scores.size)
    }

    @Test
    fun `No keeps nothing and opens the window again`() {
        start()
        openWindow()
        send(watch, pairMessage())
        panel.confirmPairing(false)
        pass(0)
        assertEquals("PPP-${panel.code}+", adapter.name)
        assertEquals(0, state.check)
        assertEquals("", panel.watchName)
        assertEquals(REFUSED, send(watch, score()))
        // the right watch can still pair
        send(watch, pairMessage(n = 42))
        assertEquals(42, state.check)
    }

    @Test
    fun `nobody pairs without the window, and a tap on Yes alone does nothing`() {
        start()
        send(stranger, pairMessage())
        panel.confirmPairing(true)
        pass(0)
        assertEquals(app.getString(R.string.pair_first), statuses.last())
        assertEquals("", panel.watchName)
        assertEquals(REFUSED, send(stranger, score()))
    }

    @Test
    fun `a second watch cannot slip in while the tablet asks for the first`() {
        start()
        openWindow()
        send(watch, pairMessage())
        send(stranger, pairMessage(OTHER_KEY, 88, "Stranger"))
        assertEquals(27, state.check)
        panel.confirmPairing(true)
        assertEquals("Bip 6", panel.watchName)
        assertEquals(REFUSED, send(stranger, score(OTHER_KEY)))
        assertEquals(OK, send(watch, score()))
    }

    @Test
    fun `broken keys and numbers do not pair`() {
        start()
        openWindow()
        for (key in listOf("", "short", "ABCD1234", "abcd12345", "abcd 123")) send(stranger, pairMessage(key))
        for (n in listOf(0, 9, 100, -27)) send(stranger, pairMessage(n = n))
        assertEquals(app.getString(R.string.watch_outdated), statuses.last())
        send(stranger, """{"v":1,"e":"pair"}""")
        assertEquals(0, state.check)
        assertEquals("PPP-${panel.code}+", adapter.name)
    }

    @Test
    fun `the name of the watch is cut, and a missing one gets a default`() {
        start()
        openWindow()
        send(watch, pairMessage(name = "x".repeat(80)))
        panel.confirmPairing(true)
        assertEquals("x".repeat(24), panel.watchName)
        openWindow()
        send(watch, pairMessage(name = "  "))
        panel.confirmPairing(true)
        assertEquals(app.getString(R.string.watch_default), panel.watchName)
    }

    @Test
    fun `the window closes after a minute, also while the tablet asks`() {
        start()
        openWindow()
        pass(50_000)
        send(watch, pairMessage())
        assertEquals(27, state.check)
        pass(11_000)
        assertEquals(0, state.pairLeft)
        assertEquals(0, state.check)
        assertEquals("PPP-${panel.code}", adapter.name)
        panel.confirmPairing(true)
        assertEquals("too late", "", panel.watchName)
    }

    @Test
    fun `cancelled while it looks for other tablets, the window does not open later`() {
        start()
        panel.startPairing()
        pass(1_000)
        panel.cancelPairing()
        pass(10_000)
        assertEquals(0, state.pairLeft)
        assertFalse(state.checking)
        assertEquals("PPP-${panel.code}", adapter.name)
    }

    @Test
    fun `without the scan permission the window opens at once`() {
        shadowOf(app).denyPermissions(Manifest.permission.BLUETOOTH_SCAN)
        start()
        panel.startPairing()
        pass(0)
        assertEquals("PPP-${panel.code}+", adapter.name)
    }

    @Test
    fun `a code another tablet has is changed, but kept only once a watch is paired`() {
        start()
        val old = panel.code
        fun open() {
            panel.startPairing()
            otherTablet("PPP-$old")
            pass(LOOK_MS)
        }
        open()
        assertNotEquals(old, panel.code)
        assertEquals("PPP-${panel.code}+", adapter.name)
        panel.cancelPairing()
        assertEquals("the paired watch looks for the old one", old, panel.code)

        open()
        val new = panel.code
        assertNotEquals(old, new)
        send(watch, pairMessage())
        panel.confirmPairing(true)
        pass(RENAME_MS)
        assertEquals(new, panel.code)
        panel.stop()
        panel = newPanel()
        assertEquals(new, panel.code)
    }

    @Test
    fun `another code or a foreign name nearby changes nothing`() {
        start()
        val code = panel.code
        panel.startPairing()
        otherTablet(if (code == "1234") "PPP-4321" else "PPP-1234")
        otherTablet("My PPP-$code")
        pass(LOOK_MS)
        assertEquals(code, panel.code)
    }

    // ---- whose messages are taken ----

    @Test
    fun `only the paired watch is shown, others get an error`() {
        start()
        assertEquals("no watch paired yet", REFUSED, send(watch, score()))
        assertEquals("not even an empty key", REFUSED, send(watch, score(key = "")))
        pairWith()
        assertEquals(OK, send(watch, score()))
        assertEquals(REFUSED, send(stranger, score(OTHER_KEY)))
        assertEquals(REFUSED, send(stranger, """{"v":1,"p":["40","0"],"g":[0,0],"s":[]}"""))
        assertEquals(1, scores.size)
    }

    @Test
    fun `unpaired, the watch is refused from then on, also after a restart`() {
        start()
        pairWith()
        panel.forgetWatch()
        pass(0)
        assertEquals("", state.watch)
        assertEquals(REFUSED, send(watch, score()))
        panel.stop()
        panel = newPanel()
        start()
        assertEquals(REFUSED, send(watch, score()))
        assertEquals(0, scores.size)
    }

    @Test
    fun `a newly paired watch replaces the old one`() {
        start()
        pairWith(watch, KEY)
        pairWith(stranger, OTHER_KEY, 55)
        assertEquals(REFUSED, send(watch, score(KEY)))
        assertEquals(OK, send(stranger, score(OTHER_KEY)))
        assertEquals(1, scores.size)
    }

    @Test
    fun `what cannot be read is dropped, and the page never gets the raw text`() {
        start()
        pairWith()
        for (text in listOf("", "x", "[]", "null", "{", """{"k":"$KEY"}""")) assertEquals(text, OK, send(watch, text))
        assertEquals(0, scores.size)
        send(watch, score() + ");evil(")
        assertEquals(1, scores.size)
        assertFalse(scores.last().contains("evil"))
        assertEquals("GRÜN", JSONObject(scores.last()).getJSONArray("n").getString(0))
    }

    // ---- long messages in pieces ----

    @Test
    fun `a long message arrives in pieces, cut in the middle of an umlaut`() {
        start()
        pairWith()
        val bytes = score().toByteArray()
        val cut = bytes.indexOfFirst { it < 0 } + 1 // between the two bytes of the Ü
        val first = piece(watch, 0, bytes.copyOf(cut))
        assertEquals(OK, first.status)
        assertArrayEquals("a piece is confirmed by sending it back", bytes.copyOf(cut), first.value)
        piece(watch, cut, bytes.copyOfRange(cut, bytes.size))
        assertEquals("nothing before the end", 0, scores.size)
        assertEquals(OK, execute(watch))
        assertEquals("GRÜN", JSONObject(scores.single()).getJSONArray("n").getString(0))
    }

    @Test
    fun `a long message of another watch is refused at its end`() {
        start()
        pairWith()
        piece(stranger, 0, score(OTHER_KEY).toByteArray())
        assertEquals(REFUSED, execute(stranger))
        assertEquals(0, scores.size)
    }

    @Test
    fun `pieces of two devices do not mix`() {
        start()
        pairWith()
        val mine = score().toByteArray()
        val other = score(OTHER_KEY).toByteArray()
        piece(watch, 0, mine.copyOf(40))
        piece(stranger, 0, other.copyOf(40))
        piece(stranger, 40, other.copyOfRange(40, other.size))
        piece(watch, 40, mine.copyOfRange(40, mine.size))
        assertEquals(REFUSED, execute(stranger))
        assertEquals(OK, execute(watch))
        assertEquals(KEY, JSONObject(scores.single()).getString("k"))
    }

    @Test
    fun `a message is at most 512 bytes, a longer one is thrown away`() {
        start()
        pairWith()
        val exact = score(name = "x".repeat(512 - score(name = "").length)).toByteArray()
        assertEquals(512, exact.size)
        piece(watch, 0, exact)
        assertEquals(OK, execute(watch))
        assertEquals(1, scores.size)

        piece(watch, 0, exact)
        assertEquals(TOO_LONG, piece(watch, 512, byteArrayOf(32)).status)
        execute(watch)
        assertEquals(TOO_LONG, piece(watch, -1, byteArrayOf(32)).status)
        assertEquals(1, scores.size)
    }

    @Test
    fun `a cancelled or interrupted message leaves nothing behind`() {
        start()
        pairWith()
        val bytes = score().toByteArray()
        piece(watch, 0, bytes)
        assertEquals(OK, execute(watch, really = false))
        execute(watch)
        connect(watch)
        piece(watch, 0, bytes)
        disconnect(watch)
        connect(watch)
        execute(watch)
        assertEquals(0, scores.size)
    }

    // ---- connections ----

    @Test
    fun `connected counts only once the paired watch has shown its key`() {
        start()
        pairWith()
        connect(stranger)
        send(stranger, score(OTHER_KEY))
        assertFalse(state.connected)
        connect(watch)
        assertFalse(state.connected)
        send(watch, score(event = "sync"))
        assertTrue(state.connected)
        assertEquals(app.getString(R.string.connected, "Bip 6"), statuses.last())
        disconnect(stranger)
        assertTrue("a stranger leaving changes nothing", state.connected)
        disconnect(watch)
        assertFalse(state.connected)
    }

    @Test
    fun `who does not show the key is cut off after 15 s, the paired watch stays`() {
        start()
        pairWith()
        connect(watch)
        connect(stranger)
        send(watch, score())
        pass(14_000)
        assertFalse(shadow().isConnectionCancelled(stranger))
        pass(2_000)
        assertTrue(shadow().isConnectionCancelled(stranger))
        assertFalse(shadow().isConnectionCancelled(watch))
    }

    @Test
    fun `the time to show the key starts anew with each connection`() {
        start()
        pairWith()
        connect(watch)
        pass(10_000)
        disconnect(watch)
        val again = device(watch.address)
        connect(again)
        pass(6_000)
        assertFalse(shadow().isConnectionCancelled(again))
        send(again, score())
        pass(20_000)
        assertFalse(shadow().isConnectionCancelled(again))
    }

    @Test
    fun `an unpaired watch that stays connected is cut off`() {
        start()
        pairWith()
        connect(watch)
        send(watch, score())
        assertTrue(state.connected)
        panel.forgetWatch()
        pass(0)
        assertFalse(state.connected)
        send(watch, score())
        pass(16_000)
        assertTrue(shadow().isConnectionCancelled(watch))
    }

    @Test
    fun `stopped, late reports of Bluetooth change nothing`() {
        start()
        pairWith()
        connect(watch)
        send(watch, score())
        val late = callback()
        panel.stop()
        pass(0)
        assertFalse(state.connected)
        late.onConnectionStateChange(watch, OK, BluetoothProfile.STATE_CONNECTED)
        pass(60_000)
        assertFalse(state.connected)
        assertEquals("Galaxy Tab A7", adapter.name)
    }
}
