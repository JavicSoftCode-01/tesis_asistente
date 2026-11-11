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
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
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
    private var localVisionEngine: GemmaLocalVisionEngine? = null

    companion object {
        private var instance: HardwareControlsPlugin? = null
        private val networkExecutor = Executors.newSingleThreadExecutor()
        private const val PREFS_MODEL_SYNC = "asistente_model_sync_prefs"
        private const val KEY_MODEL_DOWNLOAD_ID = "model_download_id"
        private const val KEY_MMPROJ_DOWNLOAD_ID = "mmproj_download_id"
        @Volatile
        private var activeModelDownloadId: Long = -1L
        @Volatile
        private var activeMmprojDownloadId: Long = -1L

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
            if (appCtx != null) {
                localVisionEngine = GemmaLocalVisionEngine(appCtx)
                val prefs = appCtx.getSharedPreferences(PREFS_MODEL_SYNC, Context.MODE_PRIVATE)
                activeModelDownloadId = prefs.getLong(KEY_MODEL_DOWNLOAD_ID, -1L)
                activeMmprojDownloadId = prefs.getLong(KEY_MMPROJ_DOWNLOAD_ID, -1L)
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

    /**
     * Solicita al arrancar la aplicación (Login / Registro / Inicio) los permisos necesarios
     * para notificaciones visibles de descarga del modelo de IA y cámara.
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
        if (ContextCompat.checkSelfPermission(currentActivity, Manifest.permission.CAMERA)
            != PackageManager.PERMISSION_GRANTED
        ) {
            permsToRequest.add(Manifest.permission.CAMERA)
        }

        if (permsToRequest.isNotEmpty()) {
            ActivityCompat.requestPermissions(currentActivity, permsToRequest.toTypedArray(), 901)
        }
        call.resolve(JSObject().put("granted", permsToRequest.isEmpty()))
    }

    private fun resolveReachableMirrorUrl(candidates: List<String>): String? {
        for (urlStr in candidates) {
            if (urlStr.isBlank()) continue
            var conn: HttpURLConnection? = null
            try {
                val url = URL(urlStr)
                conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "HEAD"
                    instanceFollowRedirects = true
                    connectTimeout = 3500
                    readTimeout = 3500
                }
                val code = conn.responseCode
                val contentLength = conn.contentLengthLong
                if ((code == 200 || code == 206) && contentLength > 100L * 1024L * 1024L) {
                    return urlStr
                }
            } catch (_: Exception) {
                // Servidor apagado o inalcanzable -> probar siguiente espejo
            } finally {
                try {
                    conn?.disconnect()
                } catch (_: Exception) {}
            }
        }
        return null
    }

    /**
     * Limpia cualquier versión antigua (Gemma 3, .task, o modelos previos) apenas entra una actualización.
     * Solo conserva los dos archivos vigentes de Gemma 4 26B-A4B.
     */
    private fun cleanupObsoleteModels(modelsDir: File, keepModelName: String, keepMmprojName: String) {
        if (!modelsDir.exists()) return
        modelsDir.listFiles()?.forEach { file ->
            val name = file.name
            val isCurrent = name == keepModelName || name == keepMmprojName || name == "current_model.json"
            if (!isCurrent) {
                try {
                    file.delete()
                } catch (_: Exception) {}
            }
        }
    }

    private fun saveDownloadIdPref(ctx: Context, key: String, id: Long) {
        try {
            ctx.getSharedPreferences(PREFS_MODEL_SYNC, Context.MODE_PRIVATE)
                .edit()
                .putLong(key, id)
                .apply()
        } catch (_: Exception) {}
    }

    /**
     * Busca en DownloadManager TODAS las descargas activas/pausadas/completadas con ese título
     * para impedir duplicados aunque la app haya sido cerrada o reiniciada tras apagarse el teléfono.
     */
    private fun findAndDeduplicateActiveDownload(
        dm: android.app.DownloadManager,
        expectedTitle: String,
        savedId: Long
    ): Pair<Long, Int>? {
        val matching = mutableListOf<Triple<Long, Int, Long>>()
        try {
            val query = android.app.DownloadManager.Query()
            val cursor = dm.query(query)
            cursor?.use {
                val idIdx = it.getColumnIndex(android.app.DownloadManager.COLUMN_ID)
                val titleIdx = it.getColumnIndex(android.app.DownloadManager.COLUMN_TITLE)
                val statusIdx = it.getColumnIndex(android.app.DownloadManager.COLUMN_STATUS)
                val bytesIdx = it.getColumnIndex(android.app.DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)

                while (it.moveToNext()) {
                    val id = if (idIdx >= 0) it.getLong(idIdx) else -1L
                    val title = if (titleIdx >= 0) it.getString(titleIdx) ?: "" else ""
                    val status = if (statusIdx >= 0) it.getInt(statusIdx) else 0
                    val bytes = if (bytesIdx >= 0) it.getLong(bytesIdx) else 0L

                    val isAlive = status == android.app.DownloadManager.STATUS_RUNNING ||
                        status == android.app.DownloadManager.STATUS_PENDING ||
                        status == android.app.DownloadManager.STATUS_PAUSED

                    if (isAlive && (title == expectedTitle || id == savedId)) {
                        matching.add(Triple(id, status, bytes))
                    } else if (status == android.app.DownloadManager.STATUS_FAILED && (title == expectedTitle || id == savedId)) {
                        try { dm.remove(id) } catch (_: Exception) {}
                    }
                }
            }
        } catch (_: Exception) {}

        if (matching.isEmpty()) return null
        // Conservar únicamente la descarga con más bytes descargados y purgar duplicados
        matching.sortByDescending { it.third }
        val primary = matching.first()
        for (i in 1 until matching.size) {
            try { dm.remove(matching[i].first) } catch (_: Exception) {}
        }
        return Pair(primary.first, primary.second)
    }

    /**
     * Gestión global y anti-duplicados del modelo multimodal Gemma 4 26B-A4B:
     * - Persiste IDs en SharedPreferences y escanea DownloadManager del sistema para NUNCA duplicar descargas.
     * - Elimina únicamente versiones viejas (Gemma 3), jamás borra progreso parcial vivo aunque sea < 1GB.
     */
    @PluginMethod
    fun checkOrSyncLocalModel(call: PluginCall) {
        val targetModelId = call.getString("modelId") ?: "gemma-4-26b-a4b-it-iq2"
        val targetVersion = call.getString("version") ?: "2.0.0"
        val targetFileName = call.getString("fileName") ?: "gemma-4-26B-A4B-it-UD-IQ2_XXS.gguf"
        val targetMmprojName = call.getString("mmprojFileName") ?: "gemma-4-26B-mmproj-BF16.gguf"

        val downloadUrls = mutableListOf<String>()
        call.getArray("downloadUrls")?.let { arr ->
            for (i in 0 until arr.length()) {
                arr.optString(i)?.takeIf { it.isNotBlank() }?.let { downloadUrls.add(it) }
            }
        }
        call.getString("downloadUrl")?.takeIf { it.isNotBlank() }?.let { downloadUrls.add(it) }

        val mmprojUrls = mutableListOf<String>()
        call.getArray("mmprojUrls")?.let { arr ->
            for (i in 0 until arr.length()) {
                arr.optString(i)?.takeIf { it.isNotBlank() }?.let { mmprojUrls.add(it) }
            }
        }

        val ctx = context ?: return call.reject("Context is null")
        val modelsDir = File(ctx.getExternalFilesDir(null), "models")
        if (!modelsDir.exists()) {
            modelsDir.mkdirs()
        }

        val downloadManager = ctx.getSystemService(Context.DOWNLOAD_SERVICE) as android.app.DownloadManager

        // Siempre limpiar modelos de versiones viejas (ej. Gemma 3) sin tocar archivos actuales ni en descarga
        cleanupObsoleteModels(modelsDir, targetFileName, targetMmprojName)

        val versionMetaFile = File(modelsDir, "current_model.json")
        val modelFile = File(modelsDir, targetFileName)
        val mmprojFile = File(modelsDir, targetMmprojName)

        // Si ambos archivos existen completos en disco (aunque se haya apagado el teléfono o faltado meta), validar y marcar ready
        val hasFullFiles = modelFile.exists() && modelFile.length() > 8000L * 1024L * 1024L &&
            mmprojFile.exists() && mmprojFile.length() > 1000L * 1024L * 1024L

        if (hasFullFiles) {
            try {
                val meta = org.json.JSONObject().apply {
                    put("modelId", targetModelId)
                    put("version", targetVersion)
                    put("fileName", targetFileName)
                    put("mmprojFileName", targetMmprojName)
                    put("installedAt", System.currentTimeMillis())
                }
                versionMetaFile.writeText(meta.toString())
            } catch (_: Exception) {}

            return call.resolve(JSObject().apply {
                put("status", "ready")
                put("modelId", targetModelId)
                put("version", targetVersion)
                put("filePath", modelFile.absolutePath)
                put("mmprojPath", mmprojFile.absolutePath)
                put("fileSizeBytes", modelFile.length())
                put("progressPercent", 100)
            })
        }

        // Buscar descarga viva o pausada en DownloadManager (inmune a cierre de app o apagón de teléfono)
        val existingModelDownload = findAndDeduplicateActiveDownload(
            downloadManager,
            "Modelo IA Gemma 4 26B-A4B",
            activeModelDownloadId
        )
        if (existingModelDownload != null) {
            activeModelDownloadId = existingModelDownload.first
            saveDownloadIdPref(ctx, KEY_MODEL_DOWNLOAD_ID, activeModelDownloadId)

            var pct = 0
            try {
                val cursor = downloadManager.query(android.app.DownloadManager.Query().setFilterById(activeModelDownloadId))
                cursor?.use {
                    if (it.moveToFirst()) {
                        val total = it.getLong(it.getColumnIndexOrThrow(android.app.DownloadManager.COLUMN_TOTAL_SIZE_BYTES))
                        val downloaded = it.getLong(it.getColumnIndexOrThrow(android.app.DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))
                        if (total > 0) pct = ((downloaded * 100L) / total).toInt().coerceIn(0, 99)
                    }
                }
            } catch (_: Exception) {}

            return call.resolve(JSObject().apply {
                put("status", "downloading")
                put("downloadId", activeModelDownloadId)
                put("modelId", targetModelId)
                put("version", targetVersion)
                put("progressPercent", pct)
            })
        }

        if (downloadUrls.isEmpty()) {
            return call.resolve(JSObject().apply {
                put("status", "missing")
                put("message", "No hay fuentes configuradas para descargar Gemma 4")
            })
        }

        // Pre-verificación en hilo de red: solo iniciar DownloadManager si al menos un espejo responde HTTP 200 con tamaño real
        networkExecutor.execute {
            val reachableModelUrl = resolveReachableMirrorUrl(downloadUrls)
            if (reachableModelUrl == null) {
                call.resolve(JSObject().apply {
                    put("status", "unreachable")
                    put("message", "Servidores de modelo no alcanzables en este momento (sin falsas descargas)")
                })
                return@execute
            }

            val reachableMmprojUrl = resolveReachableMirrorUrl(mmprojUrls)

            try {
                // Re-verificar justo antes de encolar para evitar condiciones de carrera entre llamadas paralelas
                val raceCheck = findAndDeduplicateActiveDownload(
                    downloadManager,
                    "Modelo IA Gemma 4 26B-A4B",
                    activeModelDownloadId
                )
                if (raceCheck != null) {
                    activeModelDownloadId = raceCheck.first
                    saveDownloadIdPref(ctx, KEY_MODEL_DOWNLOAD_ID, activeModelDownloadId)
                    call.resolve(JSObject().apply {
                        put("status", "downloading")
                        put("downloadId", activeModelDownloadId)
                        put("modelId", targetModelId)
                        put("version", targetVersion)
                        put("progressPercent", 1)
                    })
                    return@execute
                }

                // 1. Descargar proyector de visión solo si no está completo y no hay descarga activa de mmproj
                val isMmprojComplete = mmprojFile.exists() && mmprojFile.length() > 1000L * 1024L * 1024L
                val existingMmproj = findAndDeduplicateActiveDownload(
                    downloadManager,
                    "Proyector Visión Gemma 4 26B",
                    activeMmprojDownloadId
                )
                var launchedMmprojId = -1L
                if (existingMmproj != null) {
                    activeMmprojDownloadId = existingMmproj.first
                    launchedMmprojId = existingMmproj.first
                    saveDownloadIdPref(ctx, KEY_MMPROJ_DOWNLOAD_ID, activeMmprojDownloadId)
                } else if (!isMmprojComplete && reachableMmprojUrl != null) {
                    if (mmprojFile.exists()) mmprojFile.delete()
                    val mmReq = android.app.DownloadManager.Request(android.net.Uri.parse(reachableMmprojUrl)).apply {
                        setTitle("Proyector Visión Gemma 4 26B")
                        setDescription("Descargando módulo visual multimodal...")
                        setAllowedOverMetered(false)
                        setAllowedOverRoaming(false)
                        setNotificationVisibility(android.app.DownloadManager.Request.VISIBILITY_VISIBLE)
                        setDestinationInExternalFilesDir(ctx, null, "models/$targetMmprojName")
                    }
                    activeMmprojDownloadId = downloadManager.enqueue(mmReq)
                    launchedMmprojId = activeMmprojDownloadId
                    saveDownloadIdPref(ctx, KEY_MMPROJ_DOWNLOAD_ID, activeMmprojDownloadId)
                }

                // 2. Descargar pesos principales de Gemma 4 26B-A4B SOLO si aún no existen completos en disco
                val isModelComplete = modelFile.exists() && modelFile.length() > 8000L * 1024L * 1024L
                var launchedModelId = -1L
                if (!isModelComplete) {
                    if (modelFile.exists()) {
                        modelFile.delete()
                    }
                    val request = android.app.DownloadManager.Request(android.net.Uri.parse(reachableModelUrl)).apply {
                        setTitle("Modelo IA Gemma 4 26B-A4B")
                        setDescription("Descargando pesos neuronales cuantizados para uso sin internet...")
                        setAllowedOverMetered(false)
                        setAllowedOverRoaming(false)
                        setNotificationVisibility(android.app.DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                        setDestinationInExternalFilesDir(ctx, null, "models/$targetFileName")
                    }

                    launchedModelId = downloadManager.enqueue(request)
                    activeModelDownloadId = launchedModelId
                    saveDownloadIdPref(ctx, KEY_MODEL_DOWNLOAD_ID, launchedModelId)
                }

                val receiver = object : android.content.BroadcastReceiver() {
                    override fun onReceive(recvContext: Context?, intent: Intent?) {
                        if (android.app.DownloadManager.ACTION_DOWNLOAD_COMPLETE == intent?.action) {
                            val id = intent.getLongExtra(android.app.DownloadManager.EXTRA_DOWNLOAD_ID, -1)
                            if (id == launchedModelId) {
                                activeModelDownloadId = -1L
                                saveDownloadIdPref(ctx, KEY_MODEL_DOWNLOAD_ID, -1L)
                            }
                            if (id == launchedMmprojId) {
                                activeMmprojDownloadId = -1L
                                saveDownloadIdPref(ctx, KEY_MMPROJ_DOWNLOAD_ID, -1L)
                            }
                            if (id == launchedModelId || id == launchedMmprojId) {
                                try {
                                    val bothReady = modelFile.exists() && modelFile.length() > 8000L * 1024L * 1024L &&
                                        mmprojFile.exists() && mmprojFile.length() > 1000L * 1024L * 1024L
                                    if (bothReady) {
                                        val meta = org.json.JSONObject().apply {
                                            put("modelId", targetModelId)
                                            put("version", targetVersion)
                                            put("fileName", targetFileName)
                                            put("mmprojFileName", targetMmprojName)
                                            put("installedAt", System.currentTimeMillis())
                                        }
                                        versionMetaFile.writeText(meta.toString())
                                        notifyListeners("localModelSyncComplete", JSObject().apply {
                                            put("success", true)
                                            put("modelId", targetModelId)
                                            put("version", targetVersion)
                                        })
                                        try {
                                            ctx.unregisterReceiver(this)
                                        } catch (_: Exception) {}
                                    }
                                } catch (_: Exception) {}
                            }
                        }
                    }
                }

                ContextCompat.registerReceiver(
                    ctx,
                    receiver,
                    android.content.IntentFilter(android.app.DownloadManager.ACTION_DOWNLOAD_COMPLETE),
                    ContextCompat.RECEIVER_EXPORTED
                )

                val reportedId = if (launchedModelId != -1L) launchedModelId else launchedMmprojId
                call.resolve(JSObject().apply {
                    put("status", "downloading")
                    put("downloadId", reportedId)
                    put("modelId", targetModelId)
                    put("version", targetVersion)
                    put("progressPercent", 1)
                })
            } catch (e: Exception) {
                call.reject("Error al iniciar sincronización del modelo Gemma 4: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun getLocalModelDownloadProgress(call: PluginCall) {
        val ctx = context ?: return call.reject("Context is null")
        val modelsDir = File(ctx.getExternalFilesDir(null), "models")
        val metaFile = File(modelsDir, "current_model.json")
        val modelFile = File(modelsDir, "gemma-4-26B-A4B-it-UD-IQ2_XXS.gguf")
        val mmprojFile = File(modelsDir, "gemma-4-26B-mmproj-BF16.gguf")

        val hasFullFiles = modelFile.exists() && modelFile.length() > 8000L * 1024L * 1024L &&
            mmprojFile.exists() && mmprojFile.length() > 1000L * 1024L * 1024L

        if (hasFullFiles) {
            if (!metaFile.exists()) {
                try {
                    metaFile.writeText(org.json.JSONObject().apply {
                        put("modelId", "gemma-4-26b-a4b-it-iq2")
                        put("version", "2.0.0")
                        put("fileName", modelFile.name)
                        put("mmprojFileName", mmprojFile.name)
                        put("installedAt", System.currentTimeMillis())
                    }.toString())
                } catch (_: Exception) {}
            }
            return call.resolve(JSObject().apply {
                put("status", "ready")
                put("progressPercent", 100)
                put("downloadedBytes", modelFile.length() + mmprojFile.length())
                put("totalBytes", modelFile.length() + mmprojFile.length())
            })
        }

        val downloadManager = ctx.getSystemService(Context.DOWNLOAD_SERVICE) as android.app.DownloadManager
        val active = findAndDeduplicateActiveDownload(
            downloadManager,
            "Modelo IA Gemma 4 26B-A4B",
            activeModelDownloadId
        ) ?: findAndDeduplicateActiveDownload(
            downloadManager,
            "Proyector Visión Gemma 4 26B",
            activeMmprojDownloadId
        )

        if (active == null) {
            return call.resolve(JSObject().apply {
                put("status", "missing")
                put("progressPercent", 0)
                put("downloadedBytes", 0)
                put("totalBytes", 0)
            })
        }

        val activeId = active.first
        try {
            val cursor = downloadManager.query(android.app.DownloadManager.Query().setFilterById(activeId))
            cursor?.use {
                if (it.moveToFirst()) {
                    val st = it.getInt(it.getColumnIndexOrThrow(android.app.DownloadManager.COLUMN_STATUS))
                    val total = it.getLong(it.getColumnIndexOrThrow(android.app.DownloadManager.COLUMN_TOTAL_SIZE_BYTES))
                    val downloaded = it.getLong(it.getColumnIndexOrThrow(android.app.DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))
                    val pct = if (total > 0) ((downloaded * 100L) / total).toInt().coerceIn(0, 100) else 0

                    val mappedStatus = when (st) {
                        android.app.DownloadManager.STATUS_SUCCESSFUL -> "ready"
                        android.app.DownloadManager.STATUS_PAUSED -> "paused"
                        else -> "downloading"
                    }

                    return call.resolve(JSObject().apply {
                        put("status", mappedStatus)
                        put("progressPercent", pct)
                        put("downloadedBytes", downloaded)
                        put("totalBytes", total)
                    })
                }
            }
        } catch (_: Exception) {}

        call.resolve(JSObject().apply {
            put("status", "missing")
            put("progressPercent", 0)
            put("downloadedBytes", 0)
            put("totalBytes", 0)
        })
    }

    /**
     * Pipeline de Visión Multimodal Real On-Device con Gemma 4 26B-A4B (llama.cpp + mmproj).
     * Lee el fotograma recortado del canvas y devuelve la descripción natural directa en español.
     */
    @PluginMethod
    fun analyzeImageOffline(call: PluginCall) {
        val rawBase64 = call.getString("imageBase64") ?: return call.reject("imageBase64 requerido")
        val mode = call.getString("mode") ?: "text"
        val ctx = context ?: return call.reject("Context is null")

        val decodedBytes: ByteArray
        val bitmap: Bitmap
        try {
            val cleanBase64 = rawBase64.substringAfter("base64,", rawBase64)
            decodedBytes = Base64.decode(cleanBase64, Base64.DEFAULT)
            bitmap = BitmapFactory.decodeByteArray(decodedBytes, 0, decodedBytes.size)
                ?: return call.reject("No se pudo decodificar la imagen capturada")
        } catch (e: Exception) {
            return call.reject("Imagen base64 inválida: ${e.message}", e)
        }

        val modelsDir = File(ctx.getExternalFilesDir(null), "models")
        val metaFile = File(modelsDir, "current_model.json")
        var modelFile = File(modelsDir, "gemma-4-26B-A4B-it-UD-IQ2_XXS.gguf")
        var mmprojFile = File(modelsDir, "gemma-4-26B-mmproj-BF16.gguf")

        if (metaFile.exists()) {
            try {
                val meta = org.json.JSONObject(metaFile.readText())
                meta.optString("fileName").takeIf { it.isNotBlank() }?.let {
                    modelFile = File(modelsDir, it)
                }
                meta.optString("mmprojFileName").takeIf { it.isNotBlank() }?.let {
                    mmprojFile = File(modelsDir, it)
                }
            } catch (_: Exception) {}
        }

        if (!modelFile.exists() || modelFile.length() < 8000L * 1024L * 1024L ||
            !mmprojFile.exists() || mmprojFile.length() < 1000L * 1024L * 1024L
        ) {
            val msg = if (activeModelDownloadId != -1L) {
                "El modelo local Gemma 4 aún se está descargando en el teléfono. Espera a que complete la descarga en notificaciones o conéctate a internet."
            } else {
                "Los archivos completos de Gemma 4 aún no terminan de instalarse en este dispositivo. Conéctate a Wi-Fi para completar la descarga."
            }
            return call.resolve(JSObject().apply {
                put("success", false)
                put("text", msg)
                put("modelUsed", "gemma-4-pending-download")
            })
        }

        val tempImg = File(ctx.cacheDir, "gemma4_capture.jpg")
        try {
            tempImg.outputStream().use { out ->
                bitmap.compress(Bitmap.CompressFormat.JPEG, 88, out)
            }
        } catch (e: Exception) {
            return call.reject("No se pudo guardar imagen temporal para Gemma 4: ${e.message}", e)
        }

        val engine = localVisionEngine ?: GemmaLocalVisionEngine(ctx.applicationContext).also {
            localVisionEngine = it
        }

        pluginScope.launch {
            try {
                val answer = engine.analyzeImage(
                    modelFile = modelFile,
                    mmprojFile = mmprojFile,
                    imageFile = tempImg,
                    mode = mode
                )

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
                    put("modelUsed", "gemma-4-26b-a4b-llamacpp")
                })
            } catch (err: Exception) {
                val errMsg = err.message ?: "Error desconocido"
                val userMsg = when {
                    errMsg.contains("DEVICE_32BIT_UNSUPPORTED") ->
                        "Este teléfono es de 32 bits y no soporta modelos de 26B sin internet. Conéctate a internet para usar la nube."
                    errMsg.contains("LLAMA_INIT_FAILED") ->
                        "La memoria disponible del teléfono no alcanzó para cargar el modelo de 26B. Cierra otras aplicaciones o usa conexión a internet."
                    else ->
                        "No se pudo procesar la imagen en modo local. Intenta de nuevo."
                }
                call.resolve(JSObject().apply {
                    put("success", false)
                    put("text", userMsg)
                    put("modelUsed", "gemma-4-error")
                })
            }
        }
    }
}
