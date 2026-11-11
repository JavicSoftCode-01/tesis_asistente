package com.tesis.asistente

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.core.app.NotificationCompat
import kotlin.math.sqrt

class InertialFallForegroundService : Service(), SensorEventListener {

    companion object {
        const val CHANNEL_ID = "asistente_fall_channel"
        const val NOTIFICATION_ID = 1001
        const val ACTION_START = "com.tesis.asistente.action.START_FALL_SERVICE"
        const val ACTION_STOP = "com.tesis.asistente.action.STOP_FALL_SERVICE"
        const val ACTION_FALL_DETECTED = "com.tesis.asistente.FALL_DETECTED"

        @Volatile
        var isRunning: Boolean = false
            private set
    }

    private var sensorManager: SensorManager? = null
    private var accelerometer: Sensor? = null
    private var gyroscope: Sensor? = null
    private var wakeLock: PowerManager.WakeLock? = null

    // Algoritmo biomecánico de 4 fases (estilo iPhone / Apple Watch)
    // 1) Caída libre: < 0.32G por al menos 120ms
    // 2) Impacto fuerte: >= 4.8G + rotación caótica >= 5.2 rad/s dentro de 450ms
    // 3) Rebote y asentamiento: 500ms tras impacto
    // 4) Inmovilidad post-impacto: variación lineal < 0.25G y gyro < 0.65 rad/s durante 1.8s
    private val freeFallThresholdG = 0.32f
    private val freeFallMinDurationMs = 120L
    private val freeFallMaxDurationMs = 900L
    private val impactThresholdG = 4.80f
    private val gyroThresholdRad = 5.20f
    private val impactWindowMs = 450L
    private val settleDurationMs = 500L
    private val inactivityDurationMs = 1800L
    private val cooldownMs = 10000L

    private enum class FallPhase { IDLE, FREE_FALL, IMPACT_WAIT, VERIFYING_INACTIVITY }

    // Filtro paso bajo para gravedad (aísla inclinaciones 90°/360° de la aceleración real)
    private val gravity = FloatArray(3)
    private var gravityInitialized = false

    private var phase: FallPhase = FallPhase.IDLE
    private var freeFallStartTime: Long = 0L
    private var freeFallEndTime: Long = 0L
    private var impactTime: Long = 0L
    private var peakImpactG: Float = 0f
    private var inactivityStartTime: Long = 0L
    private var lastTriggerTime: Long = 0L
    private var currentGyroMagnitude: Float = 0f

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()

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
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopForegroundService()
            return START_NOT_STICKY
        }

        startForegroundService()
        return START_STICKY
    }

    private fun startForegroundService() {
        if (isRunning) return

        val notification = buildNotification("Asistente Visual Activo", "Protección contra caídas activa en segundo plano")
        startForeground(NOTIFICATION_ID, notification)

        wakeLock?.acquire(24 * 60 * 60 * 1000L) // 24 hours max safety timeout

        // Register sensors (50Hz / 20ms period for low-power continuous monitoring)
        accelerometer?.let {
            sensorManager?.registerListener(this, it, 20000)
        }
        gyroscope?.let {
            sensorManager?.registerListener(this, it, 20000)
        }

        isRunning = true
    }

    private fun stopForegroundService() {
        isRunning = false

        sensorManager?.unregisterListener(this)
        if (wakeLock?.isHeld == true) {
            wakeLock?.release()
        }

        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    override fun onSensorChanged(event: SensorEvent?) {
        event ?: return

        when (event.sensor.type) {
            Sensor.TYPE_GYROSCOPE -> {
                val gx = event.values[0]
                val gy = event.values[1]
                val gz = event.values[2]
                currentGyroMagnitude = sqrt((gx * gx + gy * gy + gz * gz).toDouble()).toFloat()
            }
            Sensor.TYPE_ACCELEROMETER -> {
                val ax = event.values[0]
                val ay = event.values[1]
                val az = event.values[2]

                // Filtro paso bajo para aislar rotación estática / inclinación del teléfono
                val alpha = 0.8f
                if (!gravityInitialized) {
                    gravity[0] = ax
                    gravity[1] = ay
                    gravity[2] = az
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

                val totalAccelMss = sqrt((ax * ax + ay * ay + az * az).toDouble()).toFloat()
                val totalAccelG = totalAccelMss / 9.80665f

                evaluateFallSample(totalAccelG, linearG, currentGyroMagnitude)
            }
        }
    }

    private fun evaluateFallSample(accelG: Float, linearG: Float, gyroRad: Float) {
        val now = System.currentTimeMillis()

        if (now - lastTriggerTime < cooldownMs) {
            return
        }

        when (phase) {
            FallPhase.IDLE -> {
                if (accelG < freeFallThresholdG) {
                    phase = FallPhase.FREE_FALL
                    freeFallStartTime = now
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
                    if (accelG >= impactThresholdG && gyroRad >= gyroThresholdRad) {
                        peakImpactG = accelG
                        impactTime = now
                        inactivityStartTime = 0L
                        phase = FallPhase.VERIFYING_INACTIVITY
                    }
                } else {
                    // Movimiento rápido de mano / bolsillo < 120ms -> descartar
                    phase = FallPhase.IDLE
                }
            }

            FallPhase.IMPACT_WAIT -> {
                if (now - freeFallEndTime > impactWindowMs) {
                    phase = FallPhase.IDLE
                    return
                }
                if (accelG >= impactThresholdG && gyroRad >= gyroThresholdRad) {
                    peakImpactG = accelG
                    impactTime = now
                    inactivityStartTime = 0L
                    phase = FallPhase.VERIFYING_INACTIVITY
                }
            }

            FallPhase.VERIFYING_INACTIVITY -> {
                val sinceImpact = now - impactTime
                if (sinceImpact < settleDurationMs) {
                    if (accelG > peakImpactG) peakImpactG = accelG
                    return
                }

                val isStill = linearG < 0.25f && gyroRad < 0.65f
                if (!isStill) {
                    if (sinceImpact > inactivityDurationMs + 1500L) {
                        // El usuario sigue moviéndose / caminando -> descartar
                        phase = FallPhase.IDLE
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
                    triggerFallAlarm(peakImpactG, gyroRad)
                }
            }
        }
    }

    private fun triggerFallAlarm(accelG: Float, gyroRad: Float) {
        lastTriggerTime = System.currentTimeMillis()

        // 1. Haptic Emergency Vibration
        triggerAlertVibration()

        // 2. Update Foreground Notification
        val updateNotif = buildNotification(
            "¡Alerta de Caída Detectada!",
            "Se detectó un impacto fuerte (${String.format("%.1f", accelG)}G). Pulsa para abrir."
        )
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.notify(NOTIFICATION_ID, updateNotif)

        // 3. Broadcast to Application / Native Plugin
        HardwareControlsPlugin.notifyFallDetected(accelG)
        MainActivity.notifyFallDetected(accelG)

        val intent = Intent(ACTION_FALL_DETECTED).apply {
            putExtra("accelG", accelG)
            putExtra("gyroRad", gyroRad)
            putExtra("timestamp", lastTriggerTime)
            setPackage(packageName)
        }
        sendBroadcast(intent)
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

            val pattern = longArrayOf(0, 400, 150, 400, 150, 800)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val effect = VibrationEffect.createWaveform(pattern, -1)
                vibrator.vibrate(effect)
            } else {
                @Suppress("DEPRECATION")
                vibrator.vibrate(pattern, -1)
            }
        } catch (_: Exception) {}
    }

    private fun buildNotification(title: String, content: String): Notification {
        val launchIntent = packageManager.getLaunchIntentForPackage(packageName)?.apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            this,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0)
        )

        val builder = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(title)
            .setContentText(content)
            .setSmallIcon(android.R.drawable.ic_dialog_alert)
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)

        return builder.build()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Monitoreo Inercial Anticaídas",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Notificación persistente para monitorear sensores en segundo plano"
                enableVibration(false)
            }
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.createNotificationChannel(channel)
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        stopForegroundService()
        super.onDestroy()
    }
}
