package com.tesis.asistente

import android.content.Context
import android.os.Bundle
import android.view.KeyEvent
import android.view.accessibility.AccessibilityManager
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {

    companion object {
        private var activeActivity: MainActivity? = null

        fun notifyFallDetected(accelG: Float) {
            activeActivity?.let { activity ->
                activity.runOnUiThread {
                    val script = "window.dispatchEvent(new CustomEvent('nativeFallDetected', { detail: { accelG: $accelG, timestamp: ${System.currentTimeMillis()} } }));"
                    activity.bridge?.eval(script, null)
                }
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        // Register custom native hardware and Google auth plugins before super.onCreate
        registerPlugin(HardwareControlsPlugin::class.java)
        registerPlugin(NativeGoogleAuthPlugin::class.java)
        super.onCreate(savedInstanceState)
        activeActivity = this
    }

    override fun onResume() {
        super.onResume()
        activeActivity = this
        checkAndDispatchTalkBackStatus()
    }

    override fun onDestroy() {
        if (activeActivity == this) {
            activeActivity = null
        }
        super.onDestroy()
    }

    /**
     * Intercept physical volume buttons (Volume UP / DOWN).
     * Dispatches custom JS event to webview and notifies native plugin.
     * Consumes the event to prevent unwanted system volume sliders during blind navigation.
     */
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        val keyCode = event.keyCode
        val action = event.action

        if (keyCode == KeyEvent.KEYCODE_VOLUME_UP) {
            if (action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
                dispatchVolumeEventToWeb("UP")
                HardwareControlsPlugin.notifyVolumeKey("UP")
            }
            return true
        }

        if (keyCode == KeyEvent.KEYCODE_VOLUME_DOWN) {
            if (action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
                dispatchVolumeEventToWeb("DOWN")
                HardwareControlsPlugin.notifyVolumeKey("DOWN")
            }
            return true
        }

        return super.dispatchKeyEvent(event)
    }

    private fun dispatchVolumeEventToWeb(key: String) {
        val script = "window.dispatchEvent(new CustomEvent('volumeKeyPressed', { detail: { key: '$key' } }));"
        bridge?.eval(script, null)
    }

    /**
     * Detects if TalkBack or any touch exploration screen reader is active
     */
    private fun checkAndDispatchTalkBackStatus() {
        val am = getSystemService(Context.ACCESSIBILITY_SERVICE) as? AccessibilityManager ?: return
        val isTouchExploration = am.isEnabled && am.isTouchExplorationEnabled
        val script = "window.dispatchEvent(new CustomEvent('talkBackStatus', { detail: { active: $isTouchExploration, isEnabled: ${am.isEnabled} } }));"
        bridge?.eval(script, null)
    }
}
