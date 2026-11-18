package com.tesis.asistente

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.AudioManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Base64
import android.view.accessibility.AccessibilityManager
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.File
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

@CapacitorPlugin(name = "HardwareControls")
class HardwareControlsPlugin : Plugin(), TextToSpeech.OnInitListener {

    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private val pendingSpeechCalls = ConcurrentHashMap<String, PluginCall>()
    private val pluginScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var localVisionEngine: LocalVisionEngine? = null

    companion object {
        private var instance: HardwareControlsPlugin? = null
        private const val DEFAULT_MODEL_ID = "mlkit-dual-bundled-v2"
        private const val DEFAULT_MODEL_VERSION = "7.0.0"

        fun notifyVolumeKey(key: String) {
            instance?.let { plugin ->
                val data = JSObject().apply {
                    put("key", key)
                    put("timestamp", System.currentTimeMillis())
                }
                plugin.notifyListeners("volumeKeyPressed", data)
            }
        }

        fun notifyFallDetected(accelG: Float, gyroRad: Float = 0f) {
            instance?.let { plugin ->
                val data = JSObject().apply {
                    put("accelG", accelG)
                    put("gyroRad", gyroRad)
                    put("timestamp", System.currentTimeMillis())
                    put("source", "native-inertial-service")
                }
                plugin.notifyListeners("fallDetected", data)
            }
        }

        fun notifyFallDispatched(jsonResponse: String) {
            instance?.let { plugin ->
                val data = JSObject().apply {
                    put("payload", jsonResponse)
                }
                plugin.notifyListeners("fallDispatched", data)
            }
        }

        fun notifyFallAlarmStopped(alreadyDispatched: Boolean) {
            instance?.let { plugin ->
                val data = JSObject().apply {
                    put("alreadyDispatched", alreadyDispatched)
                }
                plugin.notifyListeners("fallAlarmStopped", data)
            }
        }
    }

    override fun load() {
        super.load()
        instance = this
        try {
            val appCtx = context?.applicationContext ?: context
            tts = TextToSpeech(appCtx, this)
            if (appCtx != null) {
                localVisionEngine = LocalVisionEngine(appCtx)
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    private fun configureSpanishVoice(engine: TextToSpeech) {
        val preferredLocales = listOf(
            Locale("es", "EC"),
            Locale("es", "US"),
            Locale("es", "MX"),
            Locale("es", "ES"),
            Locale.getDefault()
        )
        for (loc in preferredLocales) {
            val res = engine.setLanguage(loc)
            if (res != TextToSpeech.LANG_MISSING_DATA && res != TextToSpeech.LANG_NOT_SUPPORTED) {
                break
            }
        }
        engine.setPitch(1.0f)
        engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {}

            override fun onDone(utteranceId: String?) {
                if (utteranceId != null) {
                    pendingSpeechCalls.remove(utteranceId)?.resolve(JSObject().put("success", true))
                }
            }

            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) {
                if (utteranceId != null) {
                    pendingSpeechCalls.remove(utteranceId)?.resolve(JSObject().put("success", false))
                }
            }

            override fun onError(utteranceId: String?, errorCode: Int) {
                if (utteranceId != null) {
                    pendingSpeechCalls.remove(utteranceId)?.resolve(JSObject().put("success", false))
                }
            }

            override fun onStop(utteranceId: String?, interrupted: Boolean) {
                if (utteranceId != null) {
                    pendingSpeechCalls.remove(utteranceId)?.resolve(JSObject().put("success", true))
                }
            }
        })
    }

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            tts?.let { engine ->
                configureSpanishVoice(engine)
                ttsReady = true
            }
        }
    }

    /**
     * Normalizador fonético Anti-Deletreo:
     * Evita que Android TTS deletree palabras en MAYÚSCULAS letra por letra o lea símbolos de OCR.
     */
    private fun normalizeTextForFluentSpeech(raw: String): String {
        var cleaned = raw
            .replace(Regex("[|_~*#\\[\\]{}<>^`]+"), " ")
            .replace(Regex("(?<=\\p{L})-(?=\\s+\\p{L})"), "")
            .replace(Regex("\\b(\\d+)\\s*(ml|mL|ML)\\b"), "$1 mililitros")
            .replace(Regex("\\b(\\d+)\\s*(mg|MG)\\b"), "$1 miligramos")
            .replace(Regex("\\b(\\d+)\\s*(gr|g|GR|G)\\b"), "$1 gramos")
            .replace(Regex("\\b(\\d+)\\s*(kg|KG)\\b"), "$1 kilogramos")
            .replace(Regex("\\b(\\d+)\\s*(lt|l|L|LT)\\b"), "$1 litros")
            .replace(Regex("\\b(und|UND|unid|UNID)\\.?\\b"), "unidades")
            .replace(Regex("\\b(nro|NRO|no|NO)\\.\\s*"), "número ")
            .replace(Regex("\\b(av|AV)\\.\\s*"), "avenida ")
            .replace(Regex("\\b(dr|DR)\\.\\s*"), "doctor ")
            .replace(Regex("\\s+"), " ")
            .trim()

        // Convertir palabras enteramente en MAYÚSCULAS (2+ letras) a minúsculas naturales
        // para que el sintetizador nunca las interprete como siglas deletreadas.
        cleaned = Regex("\\b[A-ZÁÉÍÓÚÑ]{2,}\\b").replace(cleaned) { match ->
            match.value.lowercase(Locale("es", "EC"))
        }

        // Eliminar letras mayúsculas o consonantes sueltas de 1 carácter producto de ruido de bordes OCR
        cleaned = Regex("(?<=\\s)[B-DF-HJ-NP-TV-Z](?=\\s)").replace(cleaned, "")

        // Eliminar fragmentos de URLs, nombres de archivo o barra de herramientas de navegadores/editores
        cleaned = cleaned
            .replace(Regex("https?://\\S+", RegexOption.IGNORE_CASE), " ")
            .replace(Regex("\\b\\S*google\\s*com/document/\\S*", RegexOption.IGNORE_CASE), " ")
            .replace(Regex("\\b\\S+\\.(docx?|pdf|xlsx?|txt)\\b", RegexOption.IGNORE_CASE), " ")
            .replace(Regex("\\b(archivo|editar|ver|insertar|formato|herramientas|extensiones|ayuda|zotero|calibri|arial|encabezado)\\b", RegexOption.IGNORE_CASE), " ")

        return cleaned.replace(Regex("\\s+"), " ").trim()
    }

    @PluginMethod
    fun speak(call: PluginCall) {
        val rawText = call.getString("text") ?: return call.reject("Texto requerido")
        val rate = call.getFloat("rate") ?: 1.0f
        val fluentText = normalizeTextForFluentSpeech(rawText)

        // Liberar cualquier llamada previa que vaya a ser reemplazada por QUEUE_FLUSH
        for ((oldId, oldCall) in pendingSpeechCalls) {
            pendingSpeechCalls.remove(oldId)
            try {
                oldCall.resolve(JSObject().put("success", true))
            } catch (_: Exception) {}
        }

        val engine = tts
        if (engine != null && ttsReady) {
            engine.setSpeechRate(rate)
            val params = android.os.Bundle().apply {
                putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC)
            }
            val utteranceId = "utt_${System.currentTimeMillis()}"
            pendingSpeechCalls[utteranceId] = call
            val speakResult = engine.speak(fluentText, TextToSpeech.QUEUE_FLUSH, params, utteranceId)
            if (speakResult == TextToSpeech.ERROR) {
                pendingSpeechCalls.remove(utteranceId)
                call.resolve(JSObject().put("success", false))
            }
        } else {
            try {
                val appCtx = context?.applicationContext ?: context
                tts = TextToSpeech(appCtx) { st ->
                    if (st == TextToSpeech.SUCCESS) {
                        tts?.let { initializedEngine ->
                            configureSpanishVoice(initializedEngine)
                            ttsReady = true
                            val params = android.os.Bundle().apply {
                                putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC)
                            }
                            val utteranceId = "utt_init_${System.currentTimeMillis()}"
                            pendingSpeechCalls[utteranceId] = call
                            initializedEngine.speak(fluentText, TextToSpeech.QUEUE_FLUSH, params, utteranceId)
                        }
                    } else {
                        call.resolve(JSObject().put("success", false))
                    }
                }
            } catch (_: Exception) {
                call.resolve(JSObject().put("success", false))
            }
        }
    }

    @PluginMethod
    fun stopSpeaking(call: PluginCall) {
        try {
            tts?.stop()
        } catch (_: Exception) {}
        for ((oldId, oldCall) in pendingSpeechCalls) {
            pendingSpeechCalls.remove(oldId)
            try {
                oldCall.resolve(JSObject().put("success", true))
            } catch (_: Exception) {}
        }
        call.resolve(JSObject().put("success", true))
    }

    /**
     * Verifica instantáneamente si el teléfono tiene conexión activa a Wi-Fi o Datos Móviles
     * sin necesidad de enviar un fotograma de la cámara.
     */
    @PluginMethod
    fun checkInternetStatus(call: PluginCall) {
        val ctx = context ?: return call.reject("Context is null")
        try {
            val cm = ctx.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            val activeNetwork = cm.activeNetwork
            val caps = if (activeNetwork != null) cm.getNetworkCapabilities(activeNetwork) else null

            val hasWifi = caps?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true
            val hasCellular = caps?.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) == true
            val hasInternetCapability = caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true
            val isConnected = (hasWifi || hasCellular) && hasInternetCapability

            val ret = JSObject().apply {
                put("online", isConnected)
                put("hasWifi", hasWifi)
                put("hasCellular", hasCellular)
            }
            call.resolve(ret)
        } catch (e: Exception) {
            val ret = JSObject().apply {
                put("online", false)
                put("hasWifi", false)
                put("hasCellular", false)
            }
            call.resolve(ret)
        }
    }

    override fun handleOnDestroy() {
        if (instance == this) {
            instance = null
        }
        try {
            tts?.stop()
            tts?.shutdown()
            localVisionEngine?.release()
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

    @PluginMethod
    fun syncSosNativeConfig(call: PluginCall) {
        val ctx = context ?: return call.reject("Context is null")
        val prefs = ctx.applicationContext.getSharedPreferences(
            InertialFallForegroundService.PREFS_NAME,
            Context.MODE_PRIVATE
        )
        prefs.edit().apply {
            call.getString("apiBaseUrl")?.let { putString("apiBaseUrl", it) }
            call.getString("jwtToken")?.let { putString("jwtToken", it) }
            call.getString("userEmail")?.let { putString("userEmail", it) }
            call.getString("userName")?.let { putString("userName", it) }
            call.getString("contactsJson")?.let { putString("contactsJson", it) }
            apply()
        }
        call.resolve(JSObject().put("synced", true))
    }

    @PluginMethod
    fun stopFallAlarm(call: PluginCall) {
        val ctx = context ?: return call.reject("Context is null")
        InertialFallForegroundService.stopAlarmFromExternal(ctx)
        call.resolve(JSObject().put("stopped", true))
    }

    @PluginMethod
    fun triggerTestFallAlarm(call: PluginCall) {
        val ctx = context ?: return call.reject("Context is null")
        InertialFallForegroundService.triggerTestAlarm(ctx)
        call.resolve(JSObject().put("triggered", true))
    }

    @PluginMethod
    fun getFallSensorDiagnostics(call: PluginCall) {
        val ctx = context ?: return call.reject("Context is null")
        val sm = ctx.getSystemService(Context.SENSOR_SERVICE) as android.hardware.SensorManager
        val hasAccel = sm.getDefaultSensor(android.hardware.Sensor.TYPE_ACCELEROMETER) != null
        val hasGyro = sm.getDefaultSensor(android.hardware.Sensor.TYPE_GYROSCOPE) != null
        val pm = ctx.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
        val ignoringBattery = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            pm.isIgnoringBatteryOptimizations(ctx.packageName)
        } else {
            true
        }
        val canDrawOverlays = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            android.provider.Settings.canDrawOverlays(ctx)
        } else {
            true
        }
        val prefs = ctx.applicationContext.getSharedPreferences(
            InertialFallForegroundService.PREFS_NAME,
            Context.MODE_PRIVATE
        )
        val hasSosToken = !prefs.getString("jwtToken", "").isNullOrBlank()

        call.resolve(JSObject().apply {
            put("serviceRunning", InertialFallForegroundService.isRunning)
            put("hasAccelerometer", hasAccel)
            put("hasGyroscope", hasGyro)
            put("ignoringBattery", ignoringBattery)
            put("canDrawOverlays", canDrawOverlays)
            put("hasSosToken", hasSosToken)
        })
    }

    /**
     * Solicita al arrancar la aplicación (al instalar / abrir) todos los permisos críticos:
     * Notificaciones, Cámara, Micrófono (Voz "Cancelar") y Ubicación GPS exacta para SOS,
     * además de exención de ahorro de batería para mantener sensores 24/7 en segundo plano.
     */
    @PluginMethod
    fun requestStartupPermissions(call: PluginCall) {
        val currentActivity = activity ?: return call.resolve(JSObject().put("granted", false))
        val permsToRequest = mutableListOf<String>()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(currentActivity, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED
            ) {
                permsToRequest.add(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
        val requiredPerms = listOf(
            Manifest.permission.CAMERA,
            Manifest.permission.RECORD_AUDIO,
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION
        )
        for (perm in requiredPerms) {
            if (ContextCompat.checkSelfPermission(currentActivity, perm) != PackageManager.PERMISSION_GRANTED) {
                permsToRequest.add(perm)
            }
        }

        if (permsToRequest.isNotEmpty()) {
            ActivityCompat.requestPermissions(currentActivity, permsToRequest.toTypedArray(), 901)
        } else {
            var openedSettingsScreen = false
            // 1. Verificar que el GPS/Ubicación del teléfono esté encendido al instalar o actualizar
            try {
                val lm = currentActivity.getSystemService(Context.LOCATION_SERVICE) as android.location.LocationManager
                val isGpsOn = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    lm.isLocationEnabled
                } else {
                    lm.isProviderEnabled(android.location.LocationManager.GPS_PROVIDER) ||
                        lm.isProviderEnabled(android.location.LocationManager.NETWORK_PROVIDER)
                }
                if (!isGpsOn) {
                    openedSettingsScreen = true
                    currentActivity.runOnUiThread {
                        android.widget.Toast.makeText(
                            currentActivity,
                            "Activa la ubicación GPS para alertas de emergencia SOS",
                            android.widget.Toast.LENGTH_LONG
                        ).show()
                    }
                    val locIntent = Intent(android.provider.Settings.ACTION_LOCATION_SOURCE_SETTINGS)
                    currentActivity.startActivity(locIntent)
                }
            } catch (_: Exception) {}

            val prefs = currentActivity.getSharedPreferences(
                InertialFallForegroundService.PREFS_NAME,
                Context.MODE_PRIVATE
            )
            val appVersion = try {
                @Suppress("DEPRECATION")
                currentActivity.packageManager.getPackageInfo(currentActivity.packageName, 0).versionName ?: "1.0"
            } catch (_: Exception) {
                "1.0"
            }

            // 2. Pedir SIEMPRE en cada instalación/actualización el permiso "Mostrar sobre otras apps" si aún no se otorga
            if (!openedSettingsScreen && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
                !android.provider.Settings.canDrawOverlays(currentActivity) &&
                prefs.getString("askedOverlayVersion", "") != appVersion
            ) {
                openedSettingsScreen = true
                prefs.edit().putString("askedOverlayVersion", appVersion).apply()
                currentActivity.runOnUiThread {
                    android.widget.Toast.makeText(
                        currentActivity,
                        "Permite 'Mostrar sobre otras apps' para alertas SOS en segundo plano",
                        android.widget.Toast.LENGTH_LONG
                    ).show()
                }
                try {
                    val overlayIntent = Intent(
                        android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        android.net.Uri.parse("package:${currentActivity.packageName}")
                    )
                    currentActivity.startActivity(overlayIntent)
                } catch (_: Exception) {}
            }

            // 3. Solicitar exención de batería para mantener sensores 24/7 sin que Android duerma el servicio
            if (!openedSettingsScreen) {
                try {
                    val pm = currentActivity.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
                        !pm.isIgnoringBatteryOptimizations(currentActivity.packageName) &&
                        prefs.getString("askedBatteryVersion", "") != appVersion
                    ) {
                        prefs.edit().putString("askedBatteryVersion", appVersion).apply()
                        val batteryIntent = Intent(
                            android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                            android.net.Uri.parse("package:${currentActivity.packageName}")
                        )
                        currentActivity.startActivity(batteryIntent)
                    }
                } catch (_: Exception) {}
            }
        }
        call.resolve(JSObject().put("granted", permsToRequest.isEmpty()))
    }

    /**
     * Purga archivos .gguf/.part heredados de versiones anteriores para liberar >545 MB en el teléfono.
     */
    private fun cleanupLegacyExternalModels(ctx: Context) {
        val modelsDir = File(ctx.getExternalFilesDir(null), "models")
        if (modelsDir.exists()) {
            modelsDir.listFiles()?.forEach { file ->
                try { file.delete() } catch (_: Exception) {}
            }
            try { modelsDir.delete() } catch (_: Exception) {}
        }
        try {
            val dm = ctx.getSystemService(Context.DOWNLOAD_SERVICE) as android.app.DownloadManager
            val cursor = dm.query(android.app.DownloadManager.Query())
            cursor?.use {
                val idIdx = it.getColumnIndex(android.app.DownloadManager.COLUMN_ID)
                val titleIdx = it.getColumnIndex(android.app.DownloadManager.COLUMN_TITLE)
                while (it.moveToNext()) {
                    val title = if (titleIdx >= 0) it.getString(titleIdx) ?: "" else ""
                    if (title.contains("Gemma", ignoreCase = true) ||
                        title.contains("Qwen", ignoreCase = true) ||
                        title.contains("SmolVLM", ignoreCase = true) ||
                        title.contains("Proyector Visión", ignoreCase = true)
                    ) {
                        if (idIdx >= 0) dm.remove(it.getLong(idIdx))
                    }
                }
            }
        } catch (_: Exception) {}
    }

    /**
     * Los modelos locales (ML Kit Text Recognition v2 + Image Labeling + EfficientNet-Lite2 TFLite + Object Detection)
     * ya vienen empaquetados dentro del APK. Limpia residuos previos y reporta "ready" de inmediato.
     */
    @PluginMethod
    fun checkOrSyncLocalModel(call: PluginCall) {
        val ctx = context ?: return call.reject("Context is null")
        val targetModelId = call.getString("modelId") ?: DEFAULT_MODEL_ID
        val targetVersion = call.getString("version") ?: DEFAULT_MODEL_VERSION

        pluginScope.launch {
            cleanupLegacyExternalModels(ctx)
        }

        notifyListeners("localModelSyncComplete", JSObject().apply {
            put("success", true)
            put("modelId", targetModelId)
            put("version", targetVersion)
        })

        call.resolve(JSObject().apply {
            put("status", "ready")
            put("modelId", targetModelId)
            put("version", targetVersion)
            put("filePath", "android_asset/models/efficientnet_lite2.tflite")
            put("fileSizeBytes", 0)
            put("progressPercent", 100)
        })
    }

    @PluginMethod
    fun getLocalModelDownloadProgress(call: PluginCall) {
        call.resolve(JSObject().apply {
            put("status", "ready")
            put("progressPercent", 100)
            put("downloadedBytes", 0)
            put("totalBytes", 0)
        })
    }

    private fun scaleBitmapForEdgeVision(source: Bitmap, maxDimension: Int = 640): Bitmap {
        val width = source.width
        val height = source.height
        if (width <= maxDimension && height <= maxDimension) {
            return source
        }
        val ratio = width.toFloat() / height.toFloat()
        val targetW: Int
        val targetH: Int
        if (width >= height) {
            targetW = maxDimension
            targetH = (maxDimension / ratio).toInt().coerceAtLeast(1)
        } else {
            targetH = maxDimension
            targetW = (maxDimension * ratio).toInt().coerceAtLeast(1)
        }
        return Bitmap.createScaledBitmap(source, targetW, targetH, true)
    }

    /**
     * Pipeline de Visión Local On-Device embebido exclusivamente para el módulo Escáner Visual:
     * - mode = "text": Google ML Kit Text Recognition v2
     * - mode = "object": ML Kit Image Labeling + EfficientNet-Lite2 TFLite + Object Detection espacial
     */
    @PluginMethod
    fun analyzeImageOffline(call: PluginCall) {
        val rawBase64 = call.getString("imageBase64") ?: return call.reject("imageBase64 requerido")
        val mode = call.getString("mode") ?: "text"
        val ctx = context ?: return call.reject("Context is null")

        val decodedBytes: ByteArray
        val rawBitmap: Bitmap
        try {
            val cleanBase64 = rawBase64.substringAfter("base64,", rawBase64)
            decodedBytes = Base64.decode(cleanBase64, Base64.DEFAULT)
            rawBitmap = BitmapFactory.decodeByteArray(decodedBytes, 0, decodedBytes.size)
                ?: return call.reject("No se pudo decodificar la imagen capturada")
        } catch (e: Exception) {
            return call.reject("Imagen base64 inválida: ${e.message}", e)
        }

        val scaledBitmap = scaleBitmapForEdgeVision(rawBitmap, 640)
        if (scaledBitmap !== rawBitmap) {
            rawBitmap.recycle()
        }

        val engine = localVisionEngine ?: LocalVisionEngine(ctx.applicationContext).also {
            localVisionEngine = it
        }

        pluginScope.launch {
            try {
                val answer = engine.analyzeBitmap(scaledBitmap, mode)
                val cleanAnswer = if (answer.isNotBlank()) {
                    answer
                } else if (mode == "text") {
                    "No se detectó ningún texto frente a la cámara."
                } else {
                    "No se pudo identificar el objeto con claridad. Acerca un poco más la cámara."
                }

                call.resolve(JSObject().apply {
                    put("success", true)
                    put("text", cleanAnswer)
                    put("modelUsed", DEFAULT_MODEL_ID)
                })
            } catch (err: Throwable) {
                call.resolve(JSObject().apply {
                    put("success", false)
                    put("text", "No se pudo procesar la imagen en modo local. Intenta de nuevo.")
                    put("modelUsed", "mlkit-error")
                })
            } finally {
                try {
                    if (!scaledBitmap.isRecycled) {
                        scaledBitmap.recycle()
                    }
                } catch (_: Exception) {}
            }
        }
    }
}
