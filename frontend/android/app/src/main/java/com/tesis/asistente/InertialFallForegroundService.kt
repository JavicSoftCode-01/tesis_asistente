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

    // Fall detection parameters
    private val freeFallThresholdG = 0.45f // Free fall: total accel < 0.45g (~4.4 m/s^2)
    private val impactThresholdG = 2.80f   // Impact: total accel > 2.8g (~27.5 m/s^2)
    private val gyroThresholdRad = 2.50f   // Angular rate > 2.5 rad/s during rotation
    private val freeFallMaxDurationMs = 700L
    private val impactWindowMs = 600L
    private val cooldownMs = 6000L

    // State machine
    private var freeFallStartTime: Long = 0L
    private var isInFreeFall: Boolean = false
    private var lastImpactTime: Long = 0L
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
                val totalAccelMss = sqrt((ax * ax + ay * ay + az * az).toDouble()).toFloat()
                val totalAccelG = totalAccelMss / 9.80665f

                evaluateFallSample(totalAccelG, currentGyroMagnitude)
            }
        }
    }

    private fun evaluateFallSample(accelG: Float, gyroRad: Float) {
        val now = System.currentTimeMillis()

        // Cooldown check
        if (now - lastTriggerTime < cooldownMs) {
            return
        }

        // 1. Detect Free Fall (acceleration drops near zero)
        if (accelG < freeFallThresholdG) {
            if (!isInFreeFall) {
                isInFreeFall = true
                freeFallStartTime = now
            }
            return
        }

        // 2. Detect Impact following Free Fall
        if (isInFreeFall) {
            val freeFallDuration = now - freeFallStartTime
            if (freeFallDuration in 60..freeFallMaxDurationMs) {
                // Free fall was followed by a sharp acceleration spike and/or angular rotation
                if (accelG > impactThresholdG || (accelG > 2.2f && gyroRad > gyroThresholdRad)) {
                    triggerFallAlarm(accelG, gyroRad)
                    isInFreeFall = false
                    lastImpactTime = now
                    return
                }
            } else if (freeFallDuration > freeFallMaxDurationMs) {
                // Too long, likely elevator or sensor anomaly
                isInFreeFall = false
            }
        }

        // Standalone heavy impact with sharp angular spin (e.g. abrupt trip/slip)
        if (accelG > 3.6f && gyroRad > 3.0f && (now - lastImpactTime > cooldownMs)) {
            triggerFallAlarm(accelG, gyroRad)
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
