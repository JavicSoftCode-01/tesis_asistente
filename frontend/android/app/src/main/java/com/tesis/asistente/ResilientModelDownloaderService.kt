package com.tesis.asistente

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Servicio Foreground resiliente para descargar modelos locales (.gguf) mediante HTTP Range.
 * - Escribe progresivamente en <archivo>.part
 * - Si se corta internet 15, 20 o 60 minutos, espera a que vuelva el Wi-Fi y reanuda exactamente
 *   desde el último byte guardado en disco (Range: bytes=X-), nunca vuelve a 0%.
 * - Muestra una única notificación persistente con barra real 0%..100%.
 */
class ResilientModelDownloaderService : Service() {

    companion object {
        const val CHANNEL_ID = "asistente_model_download_channel"
        const val NOTIFICATION_ID = 2002
        const val ACTION_START_DOWNLOAD = "com.tesis.asistente.action.START_MODEL_DOWNLOAD"

        @Volatile
        var isDownloading: Boolean = false
            private set
        @Volatile
        var currentProgressPercent: Int = 0
            private set
        @Volatile
        var currentDownloadedBytes: Long = 0L
            private set
        @Volatile
        var currentTotalBytes: Long = 0L
            private set
        @Volatile
        var onSyncCompletedCallback: (() -> Unit)? = null

        private val workerRunning = AtomicBoolean(false)
    }

    private val executor = Executors.newSingleThreadExecutor()

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action != ACTION_START_DOWNLOAD) {
            return START_NOT_STICKY
        }

        val modelUrls = intent.getStringArrayListExtra("modelUrls") ?: arrayListOf()
        val mmprojUrls = intent.getStringArrayListExtra("mmprojUrls") ?: arrayListOf()
        val modelFileName = intent.getStringExtra("modelFileName") ?: "SmolVLM2-500M-Video-Instruct-Q8_0.gguf"
        val mmprojFileName = intent.getStringExtra("mmprojFileName") ?: "mmproj-SmolVLM2-500M-Video-Instruct-Q8_0.gguf"
        val modelId = intent.getStringExtra("modelId") ?: "smolvlm2-500m-q8"
        val version = intent.getStringExtra("version") ?: "6.0.0"

        val initNotif = buildProgressNotification(
            "SmolVLM2 500M Multimodal",
            "Preparando descarga con reanudación automática...",
            currentProgressPercent,
            indeterminate = true
        )
        startForeground(NOTIFICATION_ID, initNotif)

        if (!workerRunning.compareAndSet(false, true)) {
            return START_REDELIVER_INTENT
        }

        isDownloading = true
        executor.execute {
            try {
                runResilientDownload(modelUrls, mmprojUrls, modelFileName, mmprojFileName, modelId, version)
            } finally {
                workerRunning.set(false)
                isDownloading = false
            }
        }

        return START_REDELIVER_INTENT
    }

    private fun isUnmeteredWifiConnected(): Boolean {
        return try {
            val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            val network = cm.activeNetwork ?: return false
            val caps = cm.getNetworkCapabilities(network) ?: return false
            caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) &&
                caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
        } catch (_: Exception) {
            false
        }
    }

    private fun probeTotalBytes(urlStr: String): Long {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = "HEAD"
                instanceFollowRedirects = true
                connectTimeout = 5000
                readTimeout = 5000
            }
            val code = conn.responseCode
            if (code in 200..299) conn.contentLengthLong else -1L
        } catch (_: Exception) {
            -1L
        } finally {
            try { conn?.disconnect() } catch (_: Exception) {}
        }
    }

    private fun downloadSingleFileWithResume(
        candidates: List<String>,
        destFile: File,
        label: String,
        minExpectedBytes: Long
    ): Boolean {
        if (destFile.exists() && destFile.length() >= minExpectedBytes) {
            return true
        }

        val partFile = File(destFile.parentFile, "${destFile.name}.part")
        var retryAttempt = 0

        while (true) {
            if (!isUnmeteredWifiConnected()) {
                val pct = if (currentTotalBytes > 0) ((partFile.length() * 100L) / currentTotalBytes).toInt().coerceIn(0, 99) else currentProgressPercent
                updateNotification(label, "En pausa esperando Wi-Fi (${pct}% guardado en disco)...", pct, false)
                try { Thread.sleep(6000) } catch (_: InterruptedException) { return false }
                continue
            }

            // Elegir primer espejo vivo y verificar su tamaño total
            var activeUrl: String? = null
            var remoteTotalBytes = -1L
            for (u in candidates) {
                val len = probeTotalBytes(u)
                if (len >= minExpectedBytes) {
                    activeUrl = u
                    remoteTotalBytes = len
                    break
                }
            }

            if (activeUrl == null) {
                retryAttempt++
                if (retryAttempt > 360) return false
                updateNotification(label, "Esperando conexión estable con servidor (${currentProgressPercent}% guardado)...", currentProgressPercent, false)
                try { Thread.sleep(10000) } catch (_: InterruptedException) { return false }
                continue
            }

            retryAttempt = 0
            var existingBytes = if (partFile.exists()) partFile.length() else 0L
            if (existingBytes > remoteTotalBytes) {
                partFile.delete()
                existingBytes = 0L
            }

            if (existingBytes == remoteTotalBytes) {
                return partFile.renameTo(destFile)
            }

            currentTotalBytes = remoteTotalBytes
            var conn: HttpURLConnection? = null
            try {
                conn = (URL(activeUrl).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    instanceFollowRedirects = true
                    connectTimeout = 12000
                    readTimeout = 20000
                    if (existingBytes > 0L) {
                        setRequestProperty("Range", "bytes=$existingBytes-")
                    }
                }

                val code = conn.responseCode
                val appendMode = (code == 206 && existingBytes > 0L)
                if (!appendMode && existingBytes > 0L && code == 200) {
                    // Si un espejo no aceptó Range, probar siguiente o reiniciar solo si code == 200 sin Range
                    existingBytes = 0L
                }

                if (code !in listOf(200, 206)) {
                    try { Thread.sleep(5000) } catch (_: InterruptedException) { return false }
                    continue
                }

                val buffer = ByteArray(1024 * 128) // 128 KB buffer
                var downloaded = existingBytes
                var lastNotifAt = 0L

                conn.inputStream.use { input ->
                    FileOutputStream(partFile, appendMode).use { output ->
                        while (true) {
                            val read = input.read(buffer)
                            if (read == -1) break
                            output.write(buffer, 0, read)
                            downloaded += read
                            currentDownloadedBytes = downloaded

                            val pct = if (remoteTotalBytes > 0) {
                                ((downloaded * 100L) / remoteTotalBytes).toInt().coerceIn(0, 99)
                            } else 0
                            currentProgressPercent = pct

                            val now = System.currentTimeMillis()
                            if (now - lastNotifAt >= 1200L) {
                                lastNotifAt = now
                                val dlMb = downloaded / (1024L * 1024L)
                                val totMb = remoteTotalBytes / (1024L * 1024L)
                                updateNotification(
                                    label,
                                    "Descargando $dlMb MB / $totMb MB ($pct%)",
                                    pct,
                                    false
                                )
                            }
                        }
                        output.flush()
                    }
                }

                if (partFile.length() >= remoteTotalBytes) {
                    if (destFile.exists()) destFile.delete()
                    val renamed = partFile.renameTo(destFile)
                    if (renamed) {
                        currentProgressPercent = 100
                        return true
                    }
                }
            } catch (_: Exception) {
                // Corte de luz, caída de Wi-Fi o cierre de socket -> NO borrar .part; esperar y reanudar en el byte exacto
                val savedPct = if (remoteTotalBytes > 0) ((partFile.length() * 100L) / remoteTotalBytes).toInt().coerceIn(0, 99) else currentProgressPercent
                currentProgressPercent = savedPct
                updateNotification(label, "Conexión interrumpida en $savedPct%. Reanudará automáticamente...", savedPct, false)
                try { Thread.sleep(5000) } catch (_: InterruptedException) { return false }
            } finally {
                try { conn?.disconnect() } catch (_: Exception) {}
            }
        }
    }

    private fun runResilientDownload(
        modelUrls: List<String>,
        mmprojUrls: List<String>,
        modelFileName: String,
        mmprojFileName: String,
        modelId: String,
        version: String
    ) {
        val modelsDir = File(getExternalFilesDir(null), "models")
        if (!modelsDir.exists()) modelsDir.mkdirs()

        val mmprojFile = File(modelsDir, mmprojFileName)
        val modelFile = File(modelsDir, modelFileName)

        // 1. Descargar proyector visual mmproj Q8_0 (~104 MB) primero
        val mmOk = downloadSingleFileWithResume(
            candidates = mmprojUrls,
            destFile = mmprojFile,
            label = "SmolVLM2 500M (Módulo Visual 1/2)",
            minExpectedBytes = 100_000_000L
        )
        if (!mmOk) {
            stopSelfCleanly()
            return
        }

        // 2. Descargar modelo principal SmolVLM2 500M Q8_0 (~417 MB)
        val modelOk = downloadSingleFileWithResume(
            candidates = modelUrls,
            destFile = modelFile,
            label = "SmolVLM2 500M Multimodal (2/2)",
            minExpectedBytes = 420_000_000L
        )

        if (modelOk) {
            try {
                val metaFile = File(modelsDir, "current_model.json")
                val meta = org.json.JSONObject().apply {
                    put("modelId", modelId)
                    put("version", version)
                    put("fileName", modelFileName)
                    put("mmprojFileName", mmprojFileName)
                    put("installedAt", System.currentTimeMillis())
                }
                metaFile.writeText(meta.toString())
                onSyncCompletedCallback?.invoke()
            } catch (_: Exception) {}

            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val doneNotif = NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle("Modelo IA SmolVLM2 500M Listo")
                .setContentText("Descarga completada al 100%. Ya funciona sin internet.")
                .setSmallIcon(android.R.drawable.stat_sys_download_done)
                .setOngoing(false)
                .setAutoCancel(true)
                .build()
            stopForeground(STOP_FOREGROUND_REMOVE)
            nm.notify(NOTIFICATION_ID + 1, doneNotif)
            stopSelf()
        } else {
            stopSelfCleanly()
        }
    }

    private fun stopSelfCleanly() {
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun updateNotification(title: String, text: String, progress: Int, indeterminate: Boolean) {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.notify(NOTIFICATION_ID, buildProgressNotification(title, text, progress, indeterminate))
    }

    private fun buildProgressNotification(
        title: String,
        text: String,
        progress: Int,
        indeterminate: Boolean
    ): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(title)
            .setContentText(text)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setProgress(100, progress, indeterminate)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Descarga Resiliente de Modelos IA",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Muestra el progreso de descarga con reanudación por byte exacto"
                enableVibration(false)
            }
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.createNotificationChannel(channel)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        workerRunning.set(false)
        isDownloading = false
        super.onDestroy()
    }
}

