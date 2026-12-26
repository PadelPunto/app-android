package io.github.fattoni.padelpuntopanel

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.ActivityManager
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import org.json.JSONObject

// Shows the scoreboard (assets/index.html) full screen with the screen kept on, and passes
// what the watch sends over Bluetooth (BlePanel) to the page.
class MainActivity : Activity() {

    private lateinit var web: WebView
    private lateinit var panel: BlePanel
    // The last of each call to the page, sent again when a page loads (e.g. after a design change).
    private val last = linkedMapOf<String, String>()
    // Bluetooth runs only while the app is on screen (onStart … onStop), see onStop.
    private var visible = false
    // Android has refused the permission once; see askPermission.
    private var refused = false

    // Starts Bluetooth when it is switched on while the app is open, and reports when it is off.
    private val bluetoothState = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            when (intent.getIntExtra(BluetoothAdapter.EXTRA_STATE, -1)) {
                BluetoothAdapter.STATE_ON -> if (visible) startPanel()
                BluetoothAdapter.STATE_OFF -> {
                    panel.stop()
                    run("setBluetooth", "false")
                    status(getString(R.string.bluetooth_off))
                }
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        panel = BlePanel(this, ::status, { call("setScore", it) }) { s ->
            val state = JSONObject().put("code", s.code).put("pairLeft", s.pairLeft)
                .put("checking", s.checking).put("check", s.check).put("watch", s.watch)
                .put("connected", s.connected)
            run("setPanel", state.toString())
        }
        web = WebView(this)
        // the page's own background from the first frame on, no white flash while it loads
        web.setBackgroundColor(Color.rgb(11, 13, 15))
        web.settings.javaScriptEnabled = true
        // the chosen design is kept in localStorage (designs/panel.js)
        web.settings.domStorageEnabled = true
        // All sizes follow the screen (--u in common.css); the font size of Android on top would cut off
        // names and push the lines apart.
        web.settings.textZoom = 100
        // "Uhr koppeln" on the page opens the pairing window (BlePanel.startPairing).
        web.addJavascriptInterface(object {
            @JavascriptInterface
            fun startPairing() = runOnUiThread { pairWatch() }

            // "Abbrechen" in the pairing window (BlePanel.cancelPairing).
            @JavascriptInterface
            fun cancelPairing() = runOnUiThread { panel.cancelPairing() }

            // "Entkoppeln" on the start screen, under "Uhr" (BlePanel.forgetWatch).
            @JavascriptInterface
            fun forgetWatch() = runOnUiThread { panel.forgetWatch() }

            // "Passt" (true) or "Nein" for the check number of a watch that wants to pair.
            @JavascriptInterface
            fun confirmPairing(ok: Boolean) = runOnUiThread { panel.confirmPairing(ok) }

            // "Erlaubnis geben" on the page, shown while the Bluetooth permission is missing.
            @JavascriptInterface
            fun askPermission() = runOnUiThread { askBluetoothPermission() }

            // "Anheften"/"Lösen" in the info view: Android's screen pinning, so nobody leaves Panel by
            // accident. Android asks before it pins; onWindowFocusChanged tells the page the result.
            @JavascriptInterface
            fun pinScreen(on: Boolean) = runOnUiThread { pin(on) }

            // The version for the info view.
            @JavascriptInterface
            fun version(): String = packageManager.getPackageInfo(packageName, 0).versionName ?: ""
        }, "Panel")
        web.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, url: String) {
                for ((fn, arg) in last) view.evaluateJavascript("window.$fn && $fn($arg)", null)
                if (visible) startPanel()
            }
        }
        // For the design drafts: adb shell am start -n …/.MainActivity --es page designs/arena.html
        // Only in a debug build; the released app always opens its own start page.
        val debug = applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0
        val page = intent.getStringExtra("page")?.takeIf { debug } ?: "index.html"
        web.loadUrl("file:///android_asset/$page")
        setContentView(besideCutout(web))
        registerReceiver(bluetoothState, IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED))
    }

    override fun onStart() {
        super.onStart()
        visible = true
        startPanel()
    }

    // The app leaves the screen: Home, Back, the app overview, swiping it away. Android 12 often
    // ends the app without onDestroy (swiped away) or keeps it alive in the background (Back), so the
    // device gets its own Bluetooth name back here (BlePanel.stop). Back on screen, onStart starts
    // it again with the same code; a paired watch connects again by itself.
    override fun onStop() {
        visible = false
        panel.stop()
        super.onStop()
    }

    override fun onDestroy() {
        unregisterReceiver(bluetoothState)
        panel.stop()
        super.onDestroy()
    }

    // Advertising and connecting are needed and asked for at the start. Scanning only finds other
    // tablets with the same code (BlePanel.startPairing), so it is asked for when pairing; without it
    // Panel still runs and pairs. Before Android 12 none is asked for:
    // granted() is true there, so these names (new in Android 12) are never requested on older ones.
    @SuppressLint("InlinedApi")
    private val must = arrayOf(Manifest.permission.BLUETOOTH_ADVERTISE, Manifest.permission.BLUETOOTH_CONNECT)
    @SuppressLint("InlinedApi")
    private val scan = arrayOf(Manifest.permission.BLUETOOTH_SCAN)

    private companion object {
        const val ASK_START = 1
        const val ASK_PAIR = 2
    }

    private fun granted(perms: Array<String>) = Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
        perms.all { checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }

    private fun startPanel() {
        if (!granted(must)) return requestPermissions(must, ASK_START)
        run("setPermission", "true")
        val on = getSystemService(BluetoothManager::class.java)?.adapter?.isEnabled == true
        run("setBluetooth", on.toString())
        panel.start()
    }

    // The page uses the whole screen except the strip with the camera hole, on every Android version
    // (by itself Android 15 draws below the hole, older ones leave the strip black).
    private fun besideCutout(view: View): View {
        val frame = FrameLayout(this)
        frame.setBackgroundColor(Color.BLACK)
        frame.addView(view)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
            frame.setOnApplyWindowInsetsListener { v, insets ->
                val c = insets.displayCutout
                v.setPadding(c?.safeInsetLeft ?: 0, c?.safeInsetTop ?: 0, c?.safeInsetRight ?: 0, c?.safeInsetBottom ?: 0)
                insets
            }
        }
        return frame
    }

    private fun pin(on: Boolean) {
        try {
            if (on) startLockTask() else stopLockTask()
        } catch (e: RuntimeException) {
            // not allowed here (e.g. pinned by a device owner): nothing changes
        }
        web.postDelayed(::reportPinned, 500)
    }

    private fun reportPinned() {
        val manager = getSystemService(ActivityManager::class.java)
        run("setPinned", (manager.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE).toString())
    }

    // Back first closes an open view of the start screen (closeView on the page), then the app.
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        web.evaluateJavascript("!!(window.closeView && closeView())") {
            @Suppress("DEPRECATION")
            if (it != "true") super.onBackPressed()
        }
    }

    // "Pair watch" on the page. Android gives the scan permission without a question when the others
    // are given (same group, "Nearby devices"); the answer comes to onRequestPermissionsResult.
    private fun pairWatch() {
        if (granted(scan)) panel.startPairing() else requestPermissions(scan, ASK_PAIR)
    }

    // "Allow" (Panel.askPermission on the page): asks again while Android still shows its question. After "Don't allow"
    // twice Android answers by itself without asking, so then the app's settings open, where the
    // permission can be given (Permissions › Nearby devices); back in Panel, onStart starts it.
    private fun askBluetoothPermission() {
        if (granted(must)) return startPanel()
        if (refused && must.none { shouldShowRequestPermissionRationale(it) }) {
            startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
        } else requestPermissions(must, ASK_START)
    }

    override fun onRequestPermissionsResult(code: Int, perms: Array<String>, results: IntArray) {
        // With or without the scan permission: pairing goes on.
        if (code == ASK_PAIR) return panel.startPairing()
        // An empty result means the question was closed without an answer: nothing changes.
        if (results.isEmpty()) return
        if (granted(must)) {
            run("setPermission", "true")
            if (visible) panel.start()
        } else {
            refused = true
            run("setPermission", "false")
            status(getString(R.string.no_permission))
        }
    }

    private fun status(text: String) = call("setStatus", text)

    private fun call(fn: String, arg: String) = run(fn, JSONObject.quote(arg))

    // Calls fn(arg) on the page, arg already as JavaScript; a page without fn ignores it.
    private fun run(fn: String, arg: String) = runOnUiThread {
        last[fn] = arg
        web.evaluateJavascript("window.$fn && $fn($arg)", null)
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            hideSystemBars()
            reportPinned()
        }
    }

    // Full screen; the bars come back for a moment with a swipe from the edge. Android 8–10 know
    // only the old flags (the new controller came with Android 11).
    private fun hideSystemBars() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.insetsController?.let {
                it.hide(WindowInsets.Type.systemBars())
                it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
                View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
                View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        }
    }
}
