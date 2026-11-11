package com.tesis.asistente

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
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
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.label.ImageLabel
import com.google.mlkit.vision.label.ImageLabeling
import com.google.mlkit.vision.label.defaults.ImageLabelerOptions
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.io.File
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap

@CapacitorPlugin(name = "HardwareControls")
class HardwareControlsPlugin : Plugin(), TextToSpeech.OnInitListener {

    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private val pendingSpeechCalls = ConcurrentHashMap<String, PluginCall>()

    companion object {
        private var instance: HardwareControlsPlugin? = null
        @Volatile
        private var activeModelDownloadId: Long = -1L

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
     * Gestión del ciclo de vida y sincronización inteligente del modelo multimodal local:
     * - Comprueba si existe el archivo del modelo en almacenamiento persistente del teléfono.
     * - Si no existe o si pertenece a una versión obsoleta, elimina el modelo antiguo y descarga la nueva versión.
     * - Si ya existe la versión esperada, la mantiene intacta sin descargarla de nuevo.
     */
    @PluginMethod
    fun checkOrSyncLocalModel(call: PluginCall) {
        val targetModelId = call.getString("modelId") ?: "gemma-3-multimodal-int4"
        val targetVersion = call.getString("version") ?: "1.0.0"
        val downloadUrl = call.getString("downloadUrl")
        val context = context ?: return call.reject("Context is null")

        val modelsDir = File(context.getExternalFilesDir(null), "models")
        if (!modelsDir.exists()) {
            modelsDir.mkdirs()
        }

        val versionMetaFile = File(modelsDir, "current_model.json")
        val targetFileName = if (!downloadUrl.isNullOrBlank()) {
            downloadUrl.substringAfterLast("/").takeIf { it.isNotBlank() } ?: "gemma-3-12b-it-Q4_K_M.gguf"
        } else {
            "gemma-3-12b-it-Q4_K_M.gguf"
        }
        val modelFile = File(modelsDir, targetFileName)

        var isModelValid = false
        if (versionMetaFile.exists() && modelFile.exists() && modelFile.length() > 1024L * 1024L * 100L) {
            try {
                val jsonStr = versionMetaFile.readText()
                val meta = org.json.JSONObject(jsonStr)
                if (meta.optString("modelId") == targetModelId && meta.optString("version") == targetVersion) {
                    isModelValid = true
                }
            } catch (_: Exception) {}
        }

        if (isModelValid) {
            val res = JSObject().apply {
                put("status", "ready")
                put("modelId", targetModelId)
                put("version", targetVersion)
                put("filePath", modelFile.absolutePath)
                put("fileSizeBytes", modelFile.length())
            }
            return call.resolve(res)
        }

        val downloadManager = context.getSystemService(Context.DOWNLOAD_SERVICE) as android.app.DownloadManager

        // Verificar si ya hay una descarga en curso para NO borrarla ni duplicar notificaciones
        if (activeModelDownloadId != -1L) {
            try {
                val query = android.app.DownloadManager.Query().setFilterById(activeModelDownloadId)
                val cursor = downloadManager.query(query)
                cursor?.use {
                    if (it.moveToFirst()) {
                        val statusIdx = it.getColumnIndex(android.app.DownloadManager.COLUMN_STATUS)
                        if (statusIdx >= 0) {
                            val st = it.getInt(statusIdx)
                            if (st == android.app.DownloadManager.STATUS_RUNNING ||
                                st == android.app.DownloadManager.STATUS_PENDING ||
                                st == android.app.DownloadManager.STATUS_PAUSED
                            ) {
                                val res = JSObject().apply {
                                    put("status", "downloading")
                                    put("downloadId", activeModelDownloadId)
                                    put("modelId", targetModelId)
                                    put("version", targetVersion)
                                }
                                return call.resolve(res)
                            }
                        }
                    }
                }
            } catch (_: Exception) {}
            activeModelDownloadId = -1L
        }

        if (downloadUrl.isNullOrBlank()) {
            val res = JSObject().apply {
                put("status", "missing")
                put("message", "Modelo no instalado y no se proporcionó URL de descarga")
            }
            return call.resolve(res)
        }

        // Eliminar únicamente versiones antiguas si no hay descarga activa en curso
        if (modelsDir.exists()) {
            modelsDir.listFiles()?.forEach { file ->
                try {
                    file.delete()
                } catch (_: Exception) {}
            }
        }

        try {
            val uri = android.net.Uri.parse(downloadUrl)

            val request = android.app.DownloadManager.Request(uri).apply {
                setTitle("Modelo IA Multimodal Gemma 3")
                setDescription("Descargando pesos neuronales para uso sin internet...")
                setNotificationVisibility(android.app.DownloadManager.Request.VISIBILITY_VISIBLE)
                setDestinationInExternalFilesDir(context, null, "models/$targetFileName")
            }

            val downloadId = downloadManager.enqueue(request)
            activeModelDownloadId = downloadId

            val receiver = object : android.content.BroadcastReceiver() {
                override fun onReceive(recvContext: Context?, intent: Intent?) {
                    if (android.app.DownloadManager.ACTION_DOWNLOAD_COMPLETE == intent?.action) {
                        val id = intent.getLongExtra(android.app.DownloadManager.EXTRA_DOWNLOAD_ID, -1)
                        if (id == downloadId) {
                            activeModelDownloadId = -1L
                            try {
                                if (modelFile.exists() && modelFile.length() > 1024L * 1024L * 100L) {
                                    val meta = org.json.JSONObject().apply {
                                        put("modelId", targetModelId)
                                        put("version", targetVersion)
                                        put("fileName", targetFileName)
                                        put("installedAt", System.currentTimeMillis())
                                    }
                                    versionMetaFile.writeText(meta.toString())
                                    notifyListeners("localModelSyncComplete", JSObject().apply {
                                        put("success", true)
                                        put("modelId", targetModelId)
                                        put("version", targetVersion)
                                    })
                                }
                            } catch (_: Exception) {}
                            finally {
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

            val res = JSObject().apply {
                put("status", "downloading")
                put("downloadId", downloadId)
                put("modelId", targetModelId)
                put("version", targetVersion)
            }
            call.resolve(res)
        } catch (e: Exception) {
            call.reject("Error al iniciar sincronización del modelo: ${e.message}", e)
        }
    }

    /**
     * Pipeline de Visión Multimodal Local en 3 Etapas (On-Device):
     * 1. Escaneo Multi-Escala (Escena completa + Recorte central de alta resolución del objeto en mano)
     * 2. Analizador Cromático HSV real sobre los píxeles del objeto central
     * 3. Reconstructor espacial de texto OCR y síntesis fluida sin deletreo
     */
    @PluginMethod
    fun analyzeImageOffline(call: PluginCall) {
        val rawBase64 = call.getString("imageBase64") ?: return call.reject("imageBase64 requerido")
        val mode = call.getString("mode") ?: "text"

        try {
            val cleanBase64 = rawBase64.substringAfter("base64,", rawBase64)
            val decodedBytes = Base64.decode(cleanBase64, Base64.DEFAULT)
            val fullBitmap = BitmapFactory.decodeByteArray(decodedBytes, 0, decodedBytes.size)
                ?: return call.reject("No se pudo decodificar la imagen capturada")

            val centerBitmap = createCenterCropBitmap(fullBitmap)
            val dominantColorsEs = extractDominantColorsInSpanish(centerBitmap)

            val fullInputImage = InputImage.fromBitmap(fullBitmap, 0)
            val centerInputImage = InputImage.fromBitmap(centerBitmap, 0)

            val textRecognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
            val labelerOptions = ImageLabelerOptions.Builder()
                .setConfidenceThreshold(0.38f)
                .build()
            val imageLabeler = ImageLabeling.getClient(labelerOptions)

            // Etapa 1: Etiquetado en escena completa + recorte central
            imageLabeler.process(fullInputImage)
                .addOnSuccessListener { fullLabels ->
                    imageLabeler.process(centerInputImage)
                        .addOnSuccessListener { centerLabels ->
                            val combinedLabels = mergeAndRankLabels(fullLabels, centerLabels)

                            // Etapa 2: Reconocimiento espacial de texto OCR
                            textRecognizer.process(fullInputImage)
                                .addOnSuccessListener { visionText ->
                                    val fluentOcrText = extractOrderedFluentOcrText(visionText)
                                    val finalResponse = buildNaturalSpanishVisionResponse(
                                        mode = mode,
                                        rankedLabels = combinedLabels,
                                        dominantColorsEs = dominantColorsEs,
                                        fluentOcrText = fluentOcrText
                                    )

                                    val ret = JSObject().apply {
                                        put("success", true)
                                        put("text", finalResponse)
                                        put("modelUsed", "google-multiscale-vlm-on-device")
                                        put("detectedText", fluentOcrText)
                                    }
                                    call.resolve(ret)
                                }
                                .addOnFailureListener { err ->
                                    call.reject("Error en lectura de texto local: ${err.message}", err)
                                }
                        }
                        .addOnFailureListener {
                            textRecognizer.process(fullInputImage)
                                .addOnSuccessListener { visionText ->
                                    val fluentOcrText = extractOrderedFluentOcrText(visionText)
                                    val finalResponse = buildNaturalSpanishVisionResponse(
                                        mode = mode,
                                        rankedLabels = fullLabels,
                                        dominantColorsEs = dominantColorsEs,
                                        fluentOcrText = fluentOcrText
                                    )
                                    val ret = JSObject().apply {
                                        put("success", true)
                                        put("text", finalResponse)
                                        put("modelUsed", "google-multiscale-vlm-on-device")
                                    }
                                    call.resolve(ret)
                                }
                                .addOnFailureListener { innerErr ->
                                    call.reject("Error en modelo local: ${innerErr.message}", innerErr)
                                }
                        }
                }
                .addOnFailureListener {
                    textRecognizer.process(fullInputImage)
                        .addOnSuccessListener { visionText ->
                            val fluentOcrText = extractOrderedFluentOcrText(visionText)
                            val finalResponse = buildNaturalSpanishVisionResponse(
                                mode = mode,
                                rankedLabels = emptyList(),
                                dominantColorsEs = dominantColorsEs,
                                fluentOcrText = fluentOcrText
                            )
                            val ret = JSObject().apply {
                                put("success", true)
                                put("text", finalResponse)
                                put("modelUsed", "google-multiscale-vlm-on-device")
                            }
                            call.resolve(ret)
                        }
                        .addOnFailureListener { innerErr ->
                            call.reject("Error en modelo local: ${innerErr.message}", innerErr)
                        }
                }
        } catch (e: Exception) {
            call.reject("Error procesando imagen en modelo local: ${e.message}", e)
        }
    }

    private fun createCenterCropBitmap(src: Bitmap): Bitmap {
        val w = src.width
        val h = src.height
        if (w < 60 || h < 60) return src
        val cropW = (w * 0.62f).toInt().coerceAtLeast(40)
        val cropH = (h * 0.62f).toInt().coerceAtLeast(40)
        val startX = ((w - cropW) / 2).coerceAtLeast(0)
        val startY = ((h - cropH) / 2).coerceAtLeast(0)
        return try {
            Bitmap.createBitmap(src, startX, startY, cropW, cropH)
        } catch (_: Exception) {
            src
        }
    }

    /**
     * Analiza los píxeles reales del objeto central en espacio HSV para describir sus colores reales en español.
     */
    private fun extractDominantColorsInSpanish(bmp: Bitmap): String {
        val colorBuckets = mutableMapOf<String, Int>()
        val stepX = (bmp.width / 16).coerceAtLeast(1)
        val stepY = (bmp.height / 16).coerceAtLeast(1)
        val hsv = FloatArray(3)

        for (x in 0 until bmp.width step stepX) {
            for (y in 0 until bmp.height step stepY) {
                val pixel = bmp.getPixel(x, y)
                Color.RGBToHSV(Color.red(pixel), Color.green(pixel), Color.blue(pixel), hsv)
                val h = hsv[0]
                val s = hsv[1]
                val v = hsv[2]

                val colorName = when {
                    v < 0.18f -> "negro"
                    s < 0.14f && v > 0.80f -> "blanco"
                    s < 0.18f -> "gris"
                    h < 16f || h >= 342f -> "rojo"
                    h < 42f -> if (v < 0.55f) "café" else "naranja"
                    h < 68f -> "amarillo"
                    h < 165f -> "verde"
                    h < 255f -> "azul"
                    h < 295f -> "morado"
                    else -> "rosado"
                }
                colorBuckets[colorName] = (colorBuckets[colorName] ?: 0) + 1
            }
        }

        val sorted = colorBuckets.entries.sortedByDescending { it.value }
        if (sorted.isEmpty()) return ""
        val totalSamples = sorted.sumOf { it.value }.coerceAtLeast(1)
        val primary = sorted[0].key
        val secondary = sorted.getOrNull(1)?.takeIf { it.value.toFloat() / totalSamples >= 0.22f }?.key

        return if (secondary != null && secondary != primary) {
            "de color $primary con $secondary"
        } else {
            "de color $primary"
        }
    }

    /**
     * Combina las etiquetas de la vista general y del recorte central, dando prioridad a objetos específicos
     * por encima de categorías abstractas.
     */
    private fun mergeAndRankLabels(
        fullLabels: List<ImageLabel>,
        centerLabels: List<ImageLabel>
    ): List<ImageLabel> {
        val scoreMap = mutableMapOf<String, ImageLabel>()
        for (lbl in fullLabels) {
            val key = lbl.text.trim().lowercase(Locale.US)
            scoreMap[key] = lbl
        }
        for (lbl in centerLabels) {
            val key = lbl.text.trim().lowercase(Locale.US)
            val existing = scoreMap[key]
            if (existing == null || lbl.confidence + 0.08f >= existing.confidence) {
                scoreMap[key] = lbl
            }
        }

        val genericTerms = setOf(
            "font", "text", "rectangle", "circle", "pattern", "symmetry", "material property",
            "product", "brand", "logo", "design", "still life photography", "snapshot"
        )

        return scoreMap.values.sortedByDescending { lbl ->
            val key = lbl.text.trim().lowercase(Locale.US)
            val penalty = if (genericTerms.contains(key)) 0.28f else 0f
            lbl.confidence - penalty
        }
    }

    /**
     * Ordena los bloques de texto OCR de arriba hacia abajo, limpia basura de 1 carácter
     * y normaliza mayúsculas/abreviaturas para lectura 100% fluida sin deletreo.
     */
    private fun extractOrderedFluentOcrText(visionText: com.google.mlkit.vision.text.Text): String {
        val sortedBlocks = visionText.textBlocks.sortedWith(
            compareBy(
                { it.boundingBox?.top ?: 0 },
                { it.boundingBox?.left ?: 0 }
            )
        )

        val cleanedLines = mutableListOf<String>()
        for (block in sortedBlocks) {
            for (line in block.lines) {
                val t = line.text.trim()
                // Ignorar ruido aislado de 1 solo carácter no alfanumérico
                if (t.length >= 2 || t.all { it.isDigit() }) {
                    cleanedLines.add(t)
                }
            }
        }

        val joined = cleanedLines.joinToString(". ")
            .replace(Regex("\\.\\s*\\.+"), ".")
            .trim()

        return normalizeTextForFluentSpeech(joined)
    }

    private fun buildNaturalSpanishVisionResponse(
        mode: String,
        rankedLabels: List<ImageLabel>,
        dominantColorsEs: String,
        fluentOcrText: String
    ): String {
        val mappedObjects = mutableListOf<String>()
        val mappedMaterials = mutableListOf<String>()

        for (lbl in rankedLabels) {
            val info = classifyLabelInSpanish(lbl.text)
            if (info.objectEs != null && !mappedObjects.contains(info.objectEs)) {
                mappedObjects.add(info.objectEs)
            }
            if (info.materialEs != null && !mappedMaterials.contains(info.materialEs)) {
                mappedMaterials.add(info.materialEs)
            }
        }

        val primaryObject = mappedObjects.firstOrNull() ?: inferObjectFromOcrText(fluentOcrText)
        val secondaryObject = mappedObjects.getOrNull(1)
        val primaryMaterial = mappedMaterials.firstOrNull()

        if (mode == "text") {
            if (fluentOcrText.isEmpty()) {
                return "No se detectó ningún texto frente a la cámara."
            }
            val surfaceDesc = buildString {
                append(primaryObject ?: "la superficie frente a ti")
                if (dominantColorsEs.isNotEmpty() && primaryObject != null) {
                    append(" ")
                    append(dominantColorsEs)
                }
            }
            val clippedText = if (fluentOcrText.length > 320) {
                fluentOcrText.take(320) + "..."
            } else {
                fluentOcrText
            }
            return "El texto proviene de $surfaceDesc y dice: $clippedText"
        }

        // Modo: Describir objeto
        val objectPhrase = buildString {
            if (primaryObject != null) {
                append("Frente a ti tienes ")
                append(primaryObject)
                if (secondaryObject != null && secondaryObject != primaryObject) {
                    append(" tipo ")
                    append(secondaryObject.removePrefix("un ").removePrefix("una ").removePrefix("unos ").removePrefix("unas "))
                }
            } else {
                append("Frente a ti se percibe un objeto")
            }

            if (primaryMaterial != null && !this.toString().contains(primaryMaterial)) {
                append(" elaborado en ")
                append(primaryMaterial)
            }

            if (dominantColorsEs.isNotEmpty()) {
                append(", ")
                append(dominantColorsEs)
            }
            append(".")
        }

        return if (fluentOcrText.isNotEmpty()) {
            val snippet = if (fluentOcrText.length > 110) fluentOcrText.take(110) + "..." else fluentOcrText
            "$objectPhrase En su superficie o etiqueta se lee: $snippet."
        } else {
            objectPhrase
        }
    }

    private fun inferObjectFromOcrText(fluentText: String): String? {
        if (fluentText.isEmpty()) return null
        val lower = fluentText.lowercase(Locale.getDefault())
        return when {
            lower.contains("miligramos") || lower.contains("tabletas") || lower.contains("cápsulas") || lower.contains("vía oral") || lower.contains("dosis") -> "una caja o envase de medicamento"
            lower.contains("ingredientes") || lower.contains("información nutricional") || lower.contains("mililitros") || lower.contains("gramos") -> "un envase o empaque de producto"
            lower.contains("factura") || lower.contains("ruc") || lower.contains("total") || lower.contains("recibo") -> "un comprobante o documento impreso"
            lower.contains("universidad") || lower.contains("facultad") || lower.contains("página") || lower.contains("capítulo") -> "una hoja o documento de lectura"
            lower.contains("banco") || lower.contains("dólares") || lower.contains("tarjeta") -> "un documento bancario o billete"
            else -> "un objeto con texto impreso"
        }
    }

    private data class SpanishLabelClassification(
        val objectEs: String?,
        val materialEs: String?
    )

    private fun classifyLabelInSpanish(rawLabel: String): SpanishLabelClassification {
        return when (rawLabel.trim().lowercase(Locale.US)) {
            "water bottle" -> SpanishLabelClassification("una botella de agua", "plástico")
            "plastic bottle" -> SpanishLabelClassification("una botella", "plástico")
            "glass bottle", "wine bottle", "beer bottle" -> SpanishLabelClassification("una botella", "vidrio")
            "bottle", "bottled water" -> SpanishLabelClassification("una botella o envase", null)
            "tin can", "aluminum can", "beverage can", "can" -> SpanishLabelClassification("una lata", "metal o aluminio")
            "cup", "mug", "coffee cup", "teacup" -> SpanishLabelClassification("una taza o vaso", "cerámica o vidrio")
            "glass", "drinkware", "wine glass", "tumbler" -> SpanishLabelClassification("un vaso", "vidrio")
            "drink", "beverage", "soft drink", "energy drink", "juice" -> SpanishLabelClassification("un envase de bebida", null)
            "paper", "paper product", "document", "letter", "receipt", "invoice", "form" -> SpanishLabelClassification("una hoja o documento", "papel")
            "book", "publication", "magazine", "notebook", "novel", "comic book" -> SpanishLabelClassification("un libro o cuaderno", "papel y cartón")
            "box", "cardboard", "shipping box", "cardboard box", "carton" -> SpanishLabelClassification("una caja o empaque", "cartón")
            "packaging and labeling", "package", "sachet", "bag" -> SpanishLabelClassification("un empaque o funda", "plástico o cartón")
            "medicine", "pharmaceutical drug", "pill", "prescription drug", "ointment", "first aid" -> SpanishLabelClassification("un envase de medicamento", null)
            "cosmetics", "personal care", "lotion", "cream", "shampoo", "perfume", "deodorant", "toothpaste" -> SpanishLabelClassification("un envase de cuidado personal", "plástico")
            "food", "snack", "fruit", "apple", "banana", "orange", "vegetable", "bread", "baked goods" -> SpanishLabelClassification("un alimento", null)
            "mobile phone", "smartphone", "telephony", "communication device", "portable communications device", "iphone", "gadget" -> SpanishLabelClassification("un teléfono celular", "cristal y metal")
            "remote control" -> SpanishLabelClassification("un control remoto", "plástico")
            "computer", "laptop", "personal computer", "netbook" -> SpanishLabelClassification("una computadora portátil", "componentes electrónicos")
            "computer monitor", "display device", "television", "screen", "flat panel display", "led display" -> SpanishLabelClassification("una pantalla o monitor", "cristal electrónico")
            "computer keyboard", "keyboard", "input device" -> SpanishLabelClassification("un teclado", "plástico")
            "mouse", "computer mouse" -> SpanishLabelClassification("un ratón de computadora", "plástico")
            "headphones", "earphones", "headset", "audio equipment" -> SpanishLabelClassification("unos audífonos", "plástico")
            "charger", "power supply", "cable", "wire", "electrical cable", "adapter" -> SpanishLabelClassification("un cargador o cable eléctrico", "plástico")
            "chair", "office chair", "armchair", "stool" -> SpanishLabelClassification("una silla", null)
            "table", "desk", "coffee table", "dining table", "countertop" -> SpanishLabelClassification("una mesa o escritorio", "madera o superficie sólida")
            "couch", "sofa", "bed", "pillow", "cushion", "mattress" -> SpanishLabelClassification("un sofá o cama", "tela acolchada")
            "door", "doorway", "gate", "handle" -> SpanishLabelClassification("una puerta", "madera o metal")
            "window", "curtain", "window blind" -> SpanishLabelClassification("una ventana", "vidrio")
            "stairs", "step", "handrail" -> SpanishLabelClassification("unas escaleras", null)
            "person", "human", "man", "woman", "face" -> SpanishLabelClassification("una persona", null)
            "hand", "finger", "thumb", "wrist", "arm" -> SpanishLabelClassification("una mano sosteniendo un objeto", null)
            "clothing", "shirt", "t-shirt", "jacket", "coat", "sweater", "hoodie", "trousers", "jeans" -> SpanishLabelClassification("una prenda de vestir", "tela")
            "footwear", "shoe", "sneakers", "boot", "sandal" -> SpanishLabelClassification("un zapato o calzado", "tela o cuero")
            "handbag", "backpack", "luggage and bags", "wallet", "purse", "briefcase" -> SpanishLabelClassification("un bolso, cartera o mochila", "tela o cuero")
            "eyeglasses", "glasses", "sunglasses", "eyewear" -> SpanishLabelClassification("unos lentes o gafas", null)
            "watch", "clock", "wristwatch" -> SpanishLabelClassification("un reloj", null)
            "key", "keychain" -> SpanishLabelClassification("un manojo de llaves", "metal")
            "money", "cash", "banknote", "coin", "currency" -> SpanishLabelClassification("un billete o dinero en efectivo", "papel moneda")
            "pen", "pencil", "marker", "writing implement", "office supplies", "stationery" -> SpanishLabelClassification("un bolígrafo o útil de escritura", "plástico")
            "scissors", "tool", "screwdriver", "hammer", "knife", "spoon", "fork", "cutlery" -> SpanishLabelClassification("un utensilio o herramienta", "metal")
            "plate", "dish", "bowl", "platter" -> SpanishLabelClassification("un plato o recipiente", "cerámica o loza")
            "car", "vehicle", "motor vehicle", "automotive" -> SpanishLabelClassification("un vehículo o automóvil", "metal")
            "bicycle", "motorcycle" -> SpanishLabelClassification("una bicicleta o motocicleta", "metal")
            "plant", "houseplant", "flower", "tree", "leaf", "flowerpot" -> SpanishLabelClassification("una planta o maceta", null)
            "dog", "cat", "pet", "animal" -> SpanishLabelClassification("una mascota o animal", null)
            "sign", "signage", "street sign", "poster", "banner", "placard" -> SpanishLabelClassification("un letrero o cartel", null)
            "plastic" -> SpanishLabelClassification(null, "plástico")
            "glass" -> SpanishLabelClassification(null, "vidrio")
            "metal", "steel", "silver", "aluminum", "iron" -> SpanishLabelClassification(null, "metal")
            "wood", "hardwood", "plywood", "lumber" -> SpanishLabelClassification(null, "madera")
            "paper", "cardboard" -> SpanishLabelClassification(null, "papel o cartón")
            "textile", "fabric", "cotton", "wool", "leather" -> SpanishLabelClassification(null, "tela")
            else -> SpanishLabelClassification(null, null)
        }
    }
}
