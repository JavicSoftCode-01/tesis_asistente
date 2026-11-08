package com.tesis.asistente

import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.speech.tts.TextToSpeech
import android.view.accessibility.AccessibilityManager
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.util.Locale

@CapacitorPlugin(name = "HardwareControls")
class HardwareControlsPlugin : Plugin(), TextToSpeech.OnInitListener {

    private var tts: TextToSpeech? = null
    private var ttsReady = false

    companion object {
        private var instance: HardwareControlsPlugin? = null

        fun notifyVolumeKey(key: String) {
            instance?.let { plugin ->
                val data = JSObject().apply {
                    put("key", key)
                    put("timestamp", System.currentTimeMillis())
                }
                plugin.notifyListeners("volumeKeyPressed", data)
            }
        }

        fun notifyFallDetected(accelG: Float) {
            instance?.let { plugin ->
                val data = JSObject().apply {
                    put("accelG", accelG)
                    put("timestamp", System.currentTimeMillis())
                    put("source", "native-inertial-service")
                }
                plugin.notifyListeners("fallDetected", data)
            }
        }
    }

    override fun load() {
        super.load()
        instance = this
        try {
            val appCtx = context?.applicationContext ?: context
            tts = TextToSpeech(appCtx, this)
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            tts?.let { engine ->
                val res = engine.setLanguage(Locale("es", "ES"))
                if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                    engine.setLanguage(Locale.getDefault())
                }
                ttsReady = true
            }
        }
    }

    @PluginMethod
    fun speak(call: PluginCall) {
        val text = call.getString("text") ?: return call.reject("Texto requerido")
        val rate = call.getFloat("rate") ?: 1.0f

        val engine = tts
        if (engine != null && ttsReady) {
            engine.setSpeechRate(rate)
            val params = android.os.Bundle().apply {
                putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC)
            }
            val utteranceId = "utt_${System.currentTimeMillis()}"
            engine.speak(text, TextToSpeech.QUEUE_FLUSH, params, utteranceId)
            call.resolve(JSObject().put("success", true))
        } else {
            // Reintentar inicialización inmediata
            try {
                val appCtx = context?.applicationContext ?: context
                tts = TextToSpeech(appCtx) { st ->
                    if (st == TextToSpeech.SUCCESS) {
                        tts?.setLanguage(Locale("es", "ES"))
                        ttsReady = true
                        val params = android.os.Bundle().apply {
                            putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC)
                        }
                        tts?.speak(text, TextToSpeech.QUEUE_FLUSH, params, "utt_fallback")
                    }
                }
            } catch (_: Exception) {}
            call.resolve(JSObject().put("success", true))
        }
    }

    @PluginMethod
    fun stopSpeaking(call: PluginCall) {
        try {
            tts?.stop()
        } catch (_: Exception) {}
        call.resolve(JSObject().put("success", true))
    }

    override fun handleOnDestroy() {
        if (instance == this) {
            instance = null
        }
        try {
            tts?.stop()
            tts?.shutdown()
        } catch (_: Exception) {}
        super.handleOnDestroy()
    }

    /**
     * Check if Android TalkBack (or any Touch Exploration accessibility service) is active
     */
    @PluginMethod
    fun isTalkBackActive(call: PluginCall) {
        val context = context ?: return call.reject("Context is null")
        val am = context.getSystemService(Context.ACCESSIBILITY_SERVICE) as AccessibilityManager
        val isEnabled = am.isEnabled
        val isTouchExploration = am.isTouchExplorationEnabled

        val ret = JSObject().apply {
            put("active", isEnabled && isTouchExploration)
            put("isEnabled", isEnabled)
            put("isTouchExplorationEnabled", isTouchExploration)
        }
        call.resolve(ret)
    }

    /**
     * Start the persistent background inertial fall detection service
     */
    @PluginMethod
    fun startBackgroundFallService(call: PluginCall) {
        val context = context ?: return call.reject("Context is null")
        try {
            val serviceIntent = Intent(context, InertialFallForegroundService::class.java).apply {
                action = InertialFallForegroundService.ACTION_START
            }
            ContextCompat.startForegroundService(context, serviceIntent)

            val ret = JSObject().apply {
                put("success", true)
                put("running", true)
                put("message", "InertialFallForegroundService iniciado")
            }
            call.resolve(ret)
        } catch (e: Exception) {
            call.reject("Error al iniciar servicio: ${e.message}", e)
        }
    }

    /**
     * Stop the persistent background inertial fall detection service
     */
    @PluginMethod
    fun stopBackgroundFallService(call: PluginCall) {
        val context = context ?: return call.reject("Context is null")
        try {
            val serviceIntent = Intent(context, InertialFallForegroundService::class.java).apply {
                action = InertialFallForegroundService.ACTION_STOP
            }
            context.stopService(serviceIntent)

            val ret = JSObject().apply {
                put("success", true)
                put("running", false)
                put("message", "InertialFallForegroundService detenido")
            }
            call.resolve(ret)
        } catch (e: Exception) {
            call.reject("Error al detener servicio: ${e.message}", e)
        }
    }

    /**
     * Get the current status of the background fall detection service
     */
    @PluginMethod
    fun getServiceStatus(call: PluginCall) {
        val ret = JSObject().apply {
            put("running", InertialFallForegroundService.isRunning)
        }
        call.resolve(ret)
    }

    /**
     * Trigger high-intensity emergency haptic vibration pattern for blind user awareness
     */
    @PluginMethod
    fun triggerEmergencyHaptics(call: PluginCall) {
        val context = context ?: return call.reject("Context is null")
        try {
            val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
                vm.defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
            }

            val pattern = longArrayOf(0, 500, 150, 500, 150, 1000)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val effect = VibrationEffect.createWaveform(pattern, -1)
                vibrator.vibrate(effect)
            } else {
                @Suppress("DEPRECATION")
                vibrator.vibrate(pattern, -1)
            }

            call.resolve(JSObject().put("vibrating", true))
        } catch (e: Exception) {
            call.reject("Error al activar vibración: ${e.message}", e)
        }
    }

    /**
     * Download APK and trigger native Android package installer
     */
    @PluginMethod
    fun installApkFromUrl(call: PluginCall) {
        val apkUrl = call.getString("url") ?: return call.reject("URL requerida")
        val context = context ?: return call.reject("Context is null")

        try {
            // Verificar permiso para instalar paquetes desconocidos en Android 8+
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !context.packageManager.canRequestPackageInstalls()) {
                val permissionIntent = Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES).apply {
                    data = android.net.Uri.parse("package:${context.packageName}")
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(permissionIntent)
            }

            val downloadsDir = context.getExternalFilesDir(android.os.Environment.DIRECTORY_DOWNLOADS)
            // Limpiar descargas previas para evitar update-1.apk
            downloadsDir?.listFiles { _, name -> name.startsWith("update") && name.endsWith(".apk") }?.forEach {
                try { it.delete() } catch (_: Exception) {}
            }

            val downloadManager = context.getSystemService(Context.DOWNLOAD_SERVICE) as android.app.DownloadManager
            val uri = android.net.Uri.parse(apkUrl)

            val request = android.app.DownloadManager.Request(uri).apply {
                setTitle("Actualización Asistente Visual")
                setDescription("Descarga lista para instalar")
                setNotificationVisibility(android.app.DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                setDestinationInExternalFilesDir(context, android.os.Environment.DIRECTORY_DOWNLOADS, "update.apk")
                setMimeType("application/vnd.android.package-archive")
            }

            val downloadId = downloadManager.enqueue(request)

            // Registrar BroadcastReceiver con RECEIVER_EXPORTED para escuchar el sistema Android 14+
            val receiver = object : android.content.BroadcastReceiver() {
                override fun onReceive(recvContext: Context?, intent: Intent?) {
                    val action = intent?.action
                    if (android.app.DownloadManager.ACTION_DOWNLOAD_COMPLETE == action) {
                        val id = intent.getLongExtra(android.app.DownloadManager.EXTRA_DOWNLOAD_ID, -1)
                        if (id == downloadId) {
                            try {
                                val file = java.io.File(downloadsDir, "update.apk")
                                if (file.exists()) {
                                    val contentUri = androidx.core.content.FileProvider.getUriForFile(
                                        context,
                                        "${context.packageName}.fileprovider",
                                        file
                                    )

                                    val installIntent = Intent(Intent.ACTION_VIEW).apply {
                                        setDataAndType(contentUri, "application/vnd.android.package-archive")
                                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                    }
                                    context.startActivity(installIntent)
                                    notifyListeners("apkDownloadComplete", JSObject().put("success", true))
                                }
                            } catch (ex: Exception) {
                                ex.printStackTrace()
                            } finally {
                                try {
                                    context.unregisterReceiver(this)
                                } catch (_: Exception) {}
                            }
                        }
                    }
                }
            }

            ContextCompat.registerReceiver(
                context,
                receiver,
                android.content.IntentFilter(android.app.DownloadManager.ACTION_DOWNLOAD_COMPLETE),
                ContextCompat.RECEIVER_EXPORTED
            )

            call.resolve(JSObject().put("status", "downloading").put("downloadId", downloadId))
        } catch (e: Exception) {
            call.reject("Error al iniciar descarga de APK: ${e.message}", e)
        }
    }
}
