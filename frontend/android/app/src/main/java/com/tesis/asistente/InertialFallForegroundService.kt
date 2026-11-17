package com.tesis.asistente

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.location.Location
import android.location.LocationManager
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.media.ToneGenerator
import android.media.VolumeProvider
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.speech.tts.TextToSpeech
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import kotlin.math.acos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt
import org.json.JSONArray
import org.json.JSONObject

class InertialFallForegroundService : Service(), SensorEventListener, TextToSpeech.OnInitListener {

    companion object {
        const val CHANNEL_ID = "asistente_fall_channel"
        const val ALARM_CHANNEL_ID = "asistente_fall_alarm_channel"
        const val NOTIFICATION_ID = 1001
        const val ALARM_NOTIFICATION_ID = 1002
        const val PREFS_NAME = "asistente_sos_prefs"

        const val ACTION_START = "com.tesis.asistente.action.START_FALL_SERVICE"
        const val ACTION_STOP = "com.tesis.asistente.action.STOP_FALL_SERVICE"
        const val ACTION_STOP_ALARM = "com.tesis.asistente.action.STOP_FALL_ALARM"
        const val ACTION_FALL_DETECTED = "com.tesis.asistente.FALL_DETECTED"
        const val EXTRA_FALL_LAUNCH = "com.tesis.asistente.EXTRA_FALL_LAUNCH"

        @Volatile
        var isRunning: Boolean = false
            private set

        @Volatile
        var isAlarmActive: Boolean = false
            private set

        @Volatile
        var activeInstance: InertialFallForegroundService? = null
            private set

        fun stopAlarmFromExternal(context: Context) {
            activeInstance?.stopEmergencyAlarm(cancelledByUser = true) ?: run {
                val stopIntent = Intent(context, InertialFallForegroundService::class.java).apply {
                    action = ACTION_STOP_ALARM
                }
                context.startService(stopIntent)
            }
        }

        fun registerVolumeUpFromActivity(context: Context): Boolean {
            val inst = activeInstance ?: return false
            if (!isAlarmActive) return false
            return inst.handleVolumeUpTap()
        }
    }

    private var sensorManager: SensorManager? = null
    private var accelerometer: Sensor? = null
    private var gyroscope: Sensor? = null
    private var wakeLock: PowerManager.WakeLock? = null

    private val mainHandler = Handler(Looper.getMainLooper())
    private var tts: TextToSpeech? = null
    private var ttsReady: Boolean = false
    private var toneGenerator: ToneGenerator? = null
    private var mediaSession: MediaSession? = null
    private var silentTrack: AudioTrack? = null
    private var previousAlarmVolume: Int? = null

    // Algoritmo biomecánico Apple-style con ventana deslizante giroscópica + ángulo de inclinación:
    // Patrón A (Caída libre + Impacto): <0.45G >=80ms -> Impacto >=2.80G + Gyro pico >=2.50 rad/s
    // Patrón B (Choque/Tropiezo directo): Impacto >=3.60G + Gyro pico >=3.20 rad/s + Giro de eje >=30°
    // Post-impacto: Asentamiento 500ms + Inmovilidad 1500ms (<0.28G lineal, <0.80 rad/s)
    private val freeFallThresholdG = 0.45f
    private val freeFallMinDurationMs = 80L
    private val freeFallMaxDurationMs = 950L
    private val impactThresholdG = 2.80f
    private val directCrashThresholdG = 3.60f
    private val gyroThresholdRad = 2.50f
    private val directCrashGyroRad = 3.20f
    private val impactWindowMs = 450L
    private val gyroPeakWindowMs = 250L
    private val settleDurationMs = 500L
    private val inactivityDurationMs = 1500L
    private val minTiltDeltaDeg = 30f
    private val cooldownMs = 12000L

    private enum class FallPhase { IDLE, FREE_FALL, IMPACT_WAIT, VERIFYING_INACTIVITY }

    private val gravity = FloatArray(3)
    private val preImpactGravity = FloatArray(3)
    private var gravityInitialized = false
    private var directCrashCandidate = false

    private var phase: FallPhase = FallPhase.IDLE
    private var freeFallStartTime: Long = 0L
    private var freeFallEndTime: Long = 0L
    private var impactTime: Long = 0L
    private var peakImpactG: Float = 0f
    private var peakImpactGyroRad: Float = 0f
    private var inactivityStartTime: Long = 0L
    private var lastTriggerTime: Long = 0L

    private var currentGyroMagnitude: Float = 0f
    private var recentGyroPeak: Float = 0f
    private var recentGyroPeakTime: Long = 0L

    // Estado de alarma activa y conteo 10s + doble toque Volumen Arriba
    private var countdownRemaining: Int = 10
    private var sosAlreadyDispatchedForCurrentFall: Boolean = false
    private var lastVolumeUpTapAt: Long = 0L
    private var volumeUpTapCount: Int = 0

    private val alarmLoopRunnable = object : Runnable {
        override fun run() {
            if (!isAlarmActive) return
            playEmergencyBeepAndSpeak()
            triggerAlertVibration()
            mainHandler.postDelayed(this, 3400L)
        }
    }

    private val countdownTickRunnable = object : Runnable {
        override fun run() {
            if (!isAlarmActive) return
            if (countdownRemaining <= 0) {
                if (!sosAlreadyDispatchedForCurrentFall) {
                    sosAlreadyDispatchedForCurrentFall = true
                    dispatchSosToBackendAsync(peakImpactG, peakImpactGyroRad)
                }
                return
            }
            countdownRemaining -= 1
            MainActivity.notifyFallCountdown(countdownRemaining)
            mainHandler.postDelayed(this, 1000L)
        }
    }

    override fun onCreate() {
        super.onCreate()
        activeInstance = this
        createNotificationChannels()

        val powerManager = getSystemService(Context.POWER_SERVICE) as PowerManager
        wakeLock = powerManager.newWakeLock(
            PowerManager.PARTIAL_WAKE_LOCK,
            "AsistenteVisual:InertialFallWakeLock"
        ).apply {
            setReferenceCounted(false)
        }

        sensorManager = getSystemService(Context.SENSOR_SERVICE) as SensorManager
        accelerometer = sensorManager?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        gyroscope = sensorManager?.getDefaultSensor(Sensor.TYPE_GYROSCOPE)

        try {
            tts = TextToSpeech(applicationContext, this)
        } catch (_: Exception) {}
    }

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            tts?.let { engine ->
                val locales = listOf(Locale("es", "EC"), Locale("es", "US"), Locale("es", "ES"), Locale.getDefault())
                for (loc in locales) {
                    val res = engine.setLanguage(loc)
                    if (res != TextToSpeech.LANG_MISSING_DATA && res != TextToSpeech.LANG_NOT_SUPPORTED) {
                        break
                    }
                }
                engine.setPitch(1.05f)
                engine.setSpeechRate(1.05f)
                ttsReady = true
            }
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                stopEmergencyAlarm(cancelledByUser = true)
                stopForegroundService()
                return START_NOT_STICKY
            }
            ACTION_STOP_ALARM -> {
                stopEmergencyAlarm(cancelledByUser = true)
                return START_STICKY
            }
        }

        startForegroundService()
        return START_STICKY
    }

    private fun startForegroundService() {
        if (isRunning) return

        val notification = buildMonitoringNotification(
            "Asistente Visual Activo",
            "Protección contra caídas activa en segundo plano"
        )
        startForeground(NOTIFICATION_ID, notification)

        wakeLock?.acquire(24 * 60 * 60 * 1000L)

        accelerometer?.let {
            sensorManager?.registerListener(this, it, SensorManager.SENSOR_DELAY_GAME)
        }
        gyroscope?.let {
            sensorManager?.registerListener(this, it, SensorManager.SENSOR_DELAY_GAME)
        }

        isRunning = true
    }

    private fun stopForegroundService() {
        isRunning = false
        stopEmergencyAlarm(cancelledByUser = false)

        sensorManager?.unregisterListener(this)
        if (wakeLock?.isHeld == true) {
            wakeLock?.release()
        }

        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    override fun onSensorChanged(event: SensorEvent?) {
        event ?: return
        val now = System.currentTimeMillis()

        when (event.sensor.type) {
            Sensor.TYPE_GYROSCOPE -> {
                val gx = event.values[0]
                val gy = event.values[1]
                val gz = event.values[2]
                currentGyroMagnitude = sqrt((gx * gx + gy * gy + gz * gz).toDouble()).toFloat()
                if (now - recentGyroPeakTime > gyroPeakWindowMs || currentGyroMagnitude >= recentGyroPeak) {
                    recentGyroPeak = currentGyroMagnitude
                    recentGyroPeakTime = now
                }
            }
            Sensor.TYPE_ACCELEROMETER -> {
                val ax = event.values[0]
                val ay = event.values[1]
                val az = event.values[2]

                val alpha = 0.8f
                if (!gravityInitialized) {
                    gravity[0] = ax
                    gravity[1] = ay
                    gravity[2] = az
                    preImpactGravity[0] = ax
                    preImpactGravity[1] = ay
                    preImpactGravity[2] = az
                    gravityInitialized = true
                } else {
                    gravity[0] = alpha * gravity[0] + (1 - alpha) * ax
                    gravity[1] = alpha * gravity[1] + (1 - alpha) * ay
                    gravity[2] = alpha * gravity[2] + (1 - alpha) * az
                }

                val lx = ax - gravity[0]
                val ly = ay - gravity[1]
                val lz = az - gravity[2]
                val linearG = sqrt((lx * lx + ly * ly + lz * lz).toDouble()).toFloat() / 9.80665f
                val totalAccelG = sqrt((ax * ax + ay * ay + az * az).toDouble()).toFloat() / 9.80665f

                val effectiveGyroPeak = if (now - recentGyroPeakTime <= gyroPeakWindowMs) {
                    max(currentGyroMagnitude, recentGyroPeak)
                } else {
                    currentGyroMagnitude
                }

                evaluateFallSample(totalAccelG, linearG, currentGyroMagnitude, effectiveGyroPeak, now)
            }
        }
    }

    private fun computeTiltDeltaDeg(): Float {
        val normPre = sqrt(
            (preImpactGravity[0] * preImpactGravity[0] +
                preImpactGravity[1] * preImpactGravity[1] +
                preImpactGravity[2] * preImpactGravity[2]).toDouble()
        ).toFloat()
        val normNow = sqrt(
            (gravity[0] * gravity[0] +
                gravity[1] * gravity[1] +
                gravity[2] * gravity[2]).toDouble()
        ).toFloat()
        if (normPre < 0.5f || normNow < 0.5f) return 0f
        val dot = (preImpactGravity[0] * gravity[0] +
            preImpactGravity[1] * gravity[1] +
            preImpactGravity[2] * gravity[2]) / (normPre * normNow)
        val clamped = max(-1f, min(1f, dot))
        return Math.toDegrees(acos(clamped.toDouble())).toFloat()
    }

    private fun snapshotPreImpactGravity() {
        preImpactGravity[0] = gravity[0]
        preImpactGravity[1] = gravity[1]
        preImpactGravity[2] = gravity[2]
    }

    private fun evaluateFallSample(
        accelG: Float,
        linearG: Float,
        gyroInstant: Float,
        gyroPeak: Float,
        now: Long
    ) {
        if (isAlarmActive || now - lastTriggerTime < cooldownMs) {
            return
        }

        when (phase) {
            FallPhase.IDLE -> {
                if (accelG in 0.65f..1.55f) {
                    snapshotPreImpactGravity()
                }
                if (accelG < freeFallThresholdG) {
                    directCrashCandidate = false
                    phase = FallPhase.FREE_FALL
                    freeFallStartTime = now
                } else if (accelG >= directCrashThresholdG && gyroPeak >= directCrashGyroRad) {
                    directCrashCandidate = true
                    peakImpactG = accelG
                    peakImpactGyroRad = gyroPeak
                    impactTime = now
                    inactivityStartTime = 0L
                    phase = FallPhase.VERIFYING_INACTIVITY
                }
            }

            FallPhase.FREE_FALL -> {
                if (accelG < freeFallThresholdG) {
                    if (now - freeFallStartTime > freeFallMaxDurationMs) {
                        phase = FallPhase.IDLE
                    }
                    return
                }
                val ffDuration = now - freeFallStartTime
                if (ffDuration >= freeFallMinDurationMs) {
                    freeFallEndTime = now
                    phase = FallPhase.IMPACT_WAIT
                    if (accelG >= impactThresholdG && gyroPeak >= gyroThresholdRad) {
                        peakImpactG = accelG
                        peakImpactGyroRad = gyroPeak
                        impactTime = now
                        inactivityStartTime = 0L
                        phase = FallPhase.VERIFYING_INACTIVITY
                    }
                } else {
                    phase = FallPhase.IDLE
                }
            }

            FallPhase.IMPACT_WAIT -> {
                if (now - freeFallEndTime > impactWindowMs) {
                    phase = FallPhase.IDLE
                    return
                }
                if (accelG >= impactThresholdG && gyroPeak >= gyroThresholdRad) {
                    peakImpactG = accelG
                    peakImpactGyroRad = gyroPeak
                    impactTime = now
                    inactivityStartTime = 0L
                    phase = FallPhase.VERIFYING_INACTIVITY
                }
            }

            FallPhase.VERIFYING_INACTIVITY -> {
                val sinceImpact = now - impactTime
                if (sinceImpact < settleDurationMs) {
                    if (accelG > peakImpactG) peakImpactG = accelG
                    if (gyroPeak > peakImpactGyroRad) peakImpactGyroRad = gyroPeak
                    return
                }

                if (directCrashCandidate) {
                    val tiltDeg = computeTiltDeltaDeg()
                    if (tiltDeg < minTiltDeltaDeg && peakImpactG < 4.4f) {
                        phase = FallPhase.IDLE
                        directCrashCandidate = false
                        return
                    }
                }

                val isStill = linearG < 0.28f && gyroInstant < 0.80f
                if (!isStill) {
                    if (sinceImpact > inactivityDurationMs + 1500L) {
                        phase = FallPhase.IDLE
                        directCrashCandidate = false
                    } else {
                        inactivityStartTime = 0L
                    }
                    return
                }

                if (inactivityStartTime == 0L) {
                    inactivityStartTime = now
                }

                if (now - inactivityStartTime >= inactivityDurationMs) {
                    phase = FallPhase.IDLE
                    directCrashCandidate = false
                    triggerFallAlarm(peakImpactG, peakImpactGyroRad)
                }
            }
        }
    }

    private fun triggerFallAlarm(accelG: Float, gyroRad: Float) {
        lastTriggerTime = System.currentTimeMillis()
        isAlarmActive = true
        countdownRemaining = 10
        sosAlreadyDispatchedForCurrentFall = false
        volumeUpTapCount = 0
        lastVolumeUpTapAt = 0L

        boostAlarmVolume()
        startBackgroundVolumeSession()
        showEmergencyFullScreenNotification(accelG)
        triggerAlertVibration()

        // Lanzar o traer al frente MainActivity hacia /sos incluso desde otra app o bloqueo
        try {
            val launchIntent = Intent(this, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra(EXTRA_FALL_LAUNCH, true)
                putExtra("accelG", accelG)
                putExtra("gyroRad", gyroRad)
            }
            startActivity(launchIntent)
        } catch (_: Exception) {}

        HardwareControlsPlugin.notifyFallDetected(accelG, gyroRad)
        MainActivity.notifyFallDetected(accelG, gyroRad)

        val intent = Intent(ACTION_FALL_DETECTED).apply {
            putExtra("accelG", accelG)
            putExtra("gyroRad", gyroRad)
            putExtra("timestamp", lastTriggerTime)
            setPackage(packageName)
        }
        sendBroadcast(intent)

        mainHandler.removeCallbacks(alarmLoopRunnable)
        mainHandler.removeCallbacks(countdownTickRunnable)
        mainHandler.post(alarmLoopRunnable)
        mainHandler.postDelayed(countdownTickRunnable, 1000L)
    }

    fun handleVolumeUpTap(): Boolean {
        if (!isAlarmActive) return false
        val now = System.currentTimeMillis()
        val delta = now - lastVolumeUpTapAt
        // Debounce mínimo de 120ms y ventana máxima de 1800ms para doble toque
        if (delta < 120L) return true
        if (delta <= 1800L) {
            volumeUpTapCount += 1
        } else {
            volumeUpTapCount = 1
        }
        lastVolumeUpTapAt = now

        if (volumeUpTapCount >= 2) {
            stopEmergencyAlarm(cancelledByUser = true)
            return true
        }
        return false
    }

    fun stopEmergencyAlarm(cancelledByUser: Boolean) {
        val wasActive = isAlarmActive
        isAlarmActive = false
        volumeUpTapCount = 0
        lastVolumeUpTapAt = 0L

        mainHandler.removeCallbacks(alarmLoopRunnable)
        mainHandler.removeCallbacks(countdownTickRunnable)

        try { tts?.stop() } catch (_: Exception) {}
        try { toneGenerator?.stopTone(); toneGenerator?.release(); toneGenerator = null } catch (_: Exception) {}
        stopBackgroundVolumeSession()
        restoreAlarmVolume()

        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.cancel(ALARM_NOTIFICATION_ID)

        if (wasActive && cancelledByUser) {
            MainActivity.notifyFallAlarmStopped(sosAlreadyDispatchedForCurrentFall)
            HardwareControlsPlugin.notifyFallAlarmStopped(sosAlreadyDispatchedForCurrentFall)
            if (ttsReady) {
                val params = Bundle().apply {
                    putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_ALARM)
                }
                val msg = if (sosAlreadyDispatchedForCurrentFall) {
                    "Alarma detenida."
                } else {
                    "Alerta de caída cancelada."
                }
                tts?.speak(msg, TextToSpeech.QUEUE_FLUSH, params, "fall_stop_${System.currentTimeMillis()}")
            }
        }
    }

    private fun playEmergencyBeepAndSpeak() {
        try {
            if (toneGenerator == null) {
                toneGenerator = ToneGenerator(AudioManager.STREAM_ALARM, 100)
            }
            toneGenerator?.startTone(ToneGenerator.TONE_CDMA_EMERGENCY_RINGBACK, 450)
        } catch (_: Exception) {}

        mainHandler.postDelayed({
            if (!isAlarmActive || !ttsReady) return@postDelayed
            val msg = if (!sosAlreadyDispatchedForCurrentFall && countdownRemaining > 0) {
                "¡Ayuda, me caí! Presiona dos veces subir volumen para detener."
            } else {
                "¡Ayuda, me caí! Por favor ayúdenme. Presiona dos veces subir volumen para detener."
            }
            val params = Bundle().apply {
                putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_ALARM)
            }
            try {
                tts?.speak(msg, TextToSpeech.QUEUE_FLUSH, params, "fall_loop_${System.currentTimeMillis()}")
            } catch (_: Exception) {}
        }, 480L)
    }

    private fun boostAlarmVolume() {
        try {
            val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
            if (previousAlarmVolume == null) {
                previousAlarmVolume = am.getStreamVolume(AudioManager.STREAM_ALARM)
            }
            val maxVol = am.getStreamMaxVolume(AudioManager.STREAM_ALARM)
            val targetVol = max(1, (maxVol * 0.90f).toInt())
            am.setStreamVolume(AudioManager.STREAM_ALARM, targetVol, 0)
        } catch (_: Exception) {}
    }

    private fun restoreAlarmVolume() {
        try {
            previousAlarmVolume?.let { orig ->
                val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
                am.setStreamVolume(AudioManager.STREAM_ALARM, orig, 0)
                previousAlarmVolume = null
            }
        } catch (_: Exception) {}
    }

    /**
     * Activa una MediaSession con AudioTrack silencioso mientras dura la alarma para que Android
     * enrute pulsaciones físicas de Volumen Arriba a nuestro servicio incluso fuera de la app.
     */
    private fun startBackgroundVolumeSession() {
        stopBackgroundVolumeSession()
        try {
            val sampleRate = 8000
            val minBuf = AudioTrack.getMinBufferSize(
                sampleRate,
                AudioFormat.CHANNEL_OUT_MONO,
                AudioFormat.ENCODING_PCM_16BIT
            )
            val bufferSize = max(minBuf, 1024)
            val silence = ShortArray(bufferSize / 2)
            silentTrack = AudioTrack.Builder()
                .setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build()
                )
                .setAudioFormat(
                    AudioFormat.Builder()
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                        .setSampleRate(sampleRate)
                        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                        .build()
                )
                .setBufferSizeInBytes(bufferSize)
                .setTransferMode(AudioTrack.MODE_STATIC)
                .build().apply {
                    write(silence, 0, silence.size)
                    setLoopPoints(0, silence.size, -1)
                    play()
                }

            val volumeProvider = object : VolumeProvider(VOLUME_CONTROL_RELATIVE, 100, 50) {
                override fun onAdjustVolume(direction: Int) {
                    if (direction > 0) {
                        mainHandler.post { handleVolumeUpTap() }
                    }
                }
            }

            mediaSession = MediaSession(this, "AsistenteFallAlarmSession").apply {
                setPlaybackToRemote(volumeProvider)
                setPlaybackState(
                    PlaybackState.Builder()
                        .setState(PlaybackState.STATE_PLAYING, 0L, 1.0f)
                        .build()
                )
                isActive = true
            }
        } catch (_: Exception) {}
    }

    private fun stopBackgroundVolumeSession() {
        try { mediaSession?.isActive = false; mediaSession?.release(); mediaSession = null } catch (_: Exception) {}
        try { silentTrack?.stop(); silentTrack?.release(); silentTrack = null } catch (_: Exception) {}
    }

    private fun dispatchSosToBackendAsync(accelG: Float, gyroRad: Float) {
        val appCtx = applicationContext
        Thread {
            try {
                val prefs = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                val apiUrl = prefs.getString("apiBaseUrl", "")?.trimEnd('/') ?: ""
                val jwtToken = prefs.getString("jwtToken", "") ?: ""
                val contactsJson = prefs.getString("contactsJson", "[]") ?: "[]"

                if (apiUrl.isBlank() || jwtToken.isBlank()) {
                    val noAuthResult = JSONObject().apply {
                        put("success", false)
                        put("reason", "NO_SESSION_OR_API")
                        put("total_contactos_notificados", 0)
                    }.toString()
                    MainActivity.notifyFallDispatched(noAuthResult)
                    return@Thread
                }

                val loc = getBestLastLocation(appCtx)
                val lat = loc?.latitude ?: 0.0
                val lng = loc?.longitude ?: 0.0
                val accuracy = loc?.accuracy?.toDouble() ?: 25.0

                val bodyJson = JSONObject().apply {
                    put("latitud", lat)
                    put("longitud", lng)
                    put("precision_gps_m", accuracy)
                    put("motivo", "CAIDA_GIROSCOPIO")
                    put("pico_aceleracion_g", accelG.toDouble())
                    put("pico_giroscopio_rad_s", gyroRad.toDouble())
                    try {
                        val arr = JSONArray(contactsJson)
                        if (arr.length() > 0) {
                            put("contactos_respaldo", arr)
                        }
                    } catch (_: Exception) {}
                }

                val conn = (URL("$apiUrl/api/sos/dispatch").openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 10000
                    readTimeout = 12000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("Authorization", "Bearer $jwtToken")
                }

                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                    writer.write(bodyJson.toString())
                    writer.flush()
                }

                val status = conn.responseCode
                val respText = (if (status in 200..299) conn.inputStream else conn.errorStream)
                    ?.bufferedReader()?.readText() ?: "{}"
                conn.disconnect()

                MainActivity.notifyFallDispatched(respText)
                HardwareControlsPlugin.notifyFallDispatched(respText)
            } catch (e: Exception) {
                val errJson = JSONObject().apply {
                    put("success", false)
                    put("error", e.message ?: "Error de red")
                }.toString()
                MainActivity.notifyFallDispatched(errJson)
            }
        }.start()
    }

    private fun getBestLastLocation(ctx: Context): Location? {
        val hasFine = ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        val hasCoarse = ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
        if (!hasFine && !hasCoarse) return null

        val lm = ctx.getSystemService(Context.LOCATION_SERVICE) as LocationManager
        val providers = listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER, LocationManager.PASSIVE_PROVIDER)
        var best: Location? = null
        for (p in providers) {
            try {
                val l = lm.getLastKnownLocation(p) ?: continue
                if (best == null || l.time > best.time) {
                    best = l
                }
            } catch (_: Exception) {}
        }
        return best
    }

    private fun triggerAlertVibration() {
        try {
            val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
                vm.defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
            }

            val pattern = longArrayOf(0, 450, 150, 450, 150, 700)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1))
            } else {
                @Suppress("DEPRECATION")
                vibrator.vibrate(pattern, -1)
            }
        } catch (_: Exception) {}
    }

    private fun buildMonitoringNotification(title: String, content: String): Notification {
        val launchIntent = packageManager.getLaunchIntentForPackage(packageName)?.apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            this,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(title)
            .setContentText(content)
            .setSmallIcon(android.R.drawable.ic_dialog_alert)
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .build()
    }

    private fun showEmergencyFullScreenNotification(accelG: Float) {
        val fullScreenIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(EXTRA_FALL_LAUNCH, true)
            putExtra("accelG", accelG)
        }
        val fullScreenPending = PendingIntent.getActivity(
            this,
            201,
            fullScreenIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val stopIntent = Intent(this, InertialFallForegroundService::class.java).apply {
            action = ACTION_STOP_ALARM
        }
        val stopPending = PendingIntent.getService(
            this,
            202,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notif = NotificationCompat.Builder(this, ALARM_CHANNEL_ID)
            .setContentTitle("¡CAÍDA DETECTADA! (${String.format("%.1f", accelG)}G)")
            .setContentText("Enviando SOS en 10s. Presiona 2x Subir Volumen o pulsa Detener.")
            .setSmallIcon(android.R.drawable.ic_dialog_alert)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setFullScreenIntent(fullScreenPending, true)
            .setContentIntent(fullScreenPending)
            .addAction(android.R.drawable.ic_media_pause, "DETENER ALARMA", stopPending)
            .build()

        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.notify(ALARM_NOTIFICATION_ID, notif)
    }

    private fun createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

            val monitorChannel = NotificationChannel(
                CHANNEL_ID,
                "Monitoreo Inercial Anticaídas",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Notificación persistente para monitorear sensores en segundo plano"
                enableVibration(false)
            }
            nm.createNotificationChannel(monitorChannel)

            val alarmChannel = NotificationChannel(
                ALARM_CHANNEL_ID,
                "Alerta Crítica de Caída SOS",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Avisos de caída detectada con pantalla completa"
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                enableVibration(true)
            }
            nm.createNotificationChannel(alarmChannel)
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        stopEmergencyAlarm(cancelledByUser = false)
        if (activeInstance == this) {
            activeInstance = null
        }
        try { tts?.shutdown() } catch (_: Exception) {}
        super.onDestroy()
    }
}
