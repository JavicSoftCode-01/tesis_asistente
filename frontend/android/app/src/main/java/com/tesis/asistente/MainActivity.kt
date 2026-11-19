package com.tesis.asistente

import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.KeyEvent
import android.view.WindowManager
import android.view.accessibility.AccessibilityManager
import com.getcapacitor.BridgeActivity
import org.json.JSONObject

class MainActivity : BridgeActivity() {

    companion object {
        private var activeActivity: MainActivity? = null

        @Volatile
        private var pendingFallPayload: Pair<Float, Float>? = null

        fun notifyFallDetected(accelG: Float, gyroRad: Float = 0f) {
            pendingFallPayload = Pair(accelG, gyroRad)
            activeActivity?.let { activity ->
                activity.runOnUiThread {
                    val script = "window.dispatchEvent(new CustomEvent('nativeFallDetected', { detail: { accelG: $accelG, gyroRad: $gyroRad, timestamp: ${System.currentTimeMillis()} } }));"
                    activity.bridge?.eval(script, null)
                }
            }
        }

        fun notifyFallCountdown(remaining: Int) {
            activeActivity?.let { activity ->
                activity.runOnUiThread {
                    val script = "window.dispatchEvent(new CustomEvent('nativeFallCountdown', { detail: { remaining: $remaining } }));"
                    activity.bridge?.eval(script, null)
                }
            }
        }

        fun notifyFallDispatched(jsonResponse: String) {
            activeActivity?.let { activity ->
                activity.runOnUiThread {
                    val escaped = JSONObject.quote(jsonResponse)
                    val script = "window.dispatchEvent(new CustomEvent('nativeFallDispatched', { detail: JSON.parse($escaped) }));"
                    activity.bridge?.eval(script, null)
                }
            }
        }

        fun notifyFallAlarmStopped(alreadyDispatched: Boolean) {
            pendingFallPayload = null
            activeActivity?.let { activity ->
                activity.runOnUiThread {
                    val script = "window.dispatchEvent(new CustomEvent('nativeFallAlarmStopped', { detail: { alreadyDispatched: $alreadyDispatched } }));"
                    activity.bridge?.eval(script, null)
                }
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(HardwareControlsPlugin::class.java)
        registerPlugin(NativeGoogleAuthPlugin::class.java)
        super.onCreate(savedInstanceState)
        activeActivity = this
        applyEmergencyLockScreenFlagsIfNeeded(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        applyEmergencyLockScreenFlagsIfNeeded(intent)
    }

    private fun applyEmergencyLockScreenFlagsIfNeeded(intent: Intent?) {
        val isFallLaunch = intent?.getBooleanExtra(InertialFallForegroundService.EXTRA_FALL_LAUNCH, false) == true ||
            InertialFallForegroundService.isAlarmActive
        if (!isFallLaunch) return

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
                    WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
            )
        }

        val accelG = intent?.getFloatExtra("accelG", 3.5f) ?: 3.5f
        val gyroRad = intent?.getFloatExtra("gyroRad", 3.0f) ?: 3.0f
        pendingFallPayload = Pair(accelG, gyroRad)
    }

    override fun onResume() {
        super.onResume()
        activeActivity = this
        checkAndDispatchTalkBackStatus()
        if (InertialFallForegroundService.isAlarmActive) {
            val payload = pendingFallPayload
            if (payload != null) {
                notifyFallDetected(payload.first, payload.second)
            }
        }
    }

    override fun onDestroy() {
        if (activeActivity == this) {
            activeActivity = null
        }
        super.onDestroy()
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        val keyCode = event.keyCode
        val action = event.action

        if (keyCode == KeyEvent.KEYCODE_VOLUME_UP) {
            if (action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
                if (InertialFallForegroundService.isAlarmActive) {
                    InertialFallForegroundService.registerVolumeUpFromActivity(this)
                }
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

    private fun checkAndDispatchTalkBackStatus() {
        val am = getSystemService(Context.ACCESSIBILITY_SERVICE) as? AccessibilityManager ?: return
        val isTouchExploration = am.isEnabled && am.isTouchExplorationEnabled
        val script = "window.dispatchEvent(new CustomEvent('talkBackStatus', { detail: { active: $isTouchExploration, isEnabled: ${am.isEnabled} } }));"
        bridge?.eval(script, null)
    }
}
