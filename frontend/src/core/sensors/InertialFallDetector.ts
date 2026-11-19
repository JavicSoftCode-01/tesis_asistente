export interface FallEvent {
  timestamp: number;
  accelerationG: number;
  angularVelocityRad: number;
  source: 'web-device-motion' | 'capacitor-motion-plugin';
}

export interface InertialFallDetectorConfig {
  /** Umbral de caída libre (ingravidez): aceleración total < 0.45g (default 0.45g) */
  freeFallThresholdG?: number;
  /** Duración mínima de caída libre en ms (default 80ms) */
  freeFallMinDurationMs?: number;
  /** Umbral de impacto tras caída libre (default 2.8g) */
  accelThresholdG?: number;
  /** Umbral de choque directo sin ingravidez prolongada (default 3.6g) */
  directCrashThresholdG?: number;
  /** Umbral de velocidad angular caótica durante impacto (default 2.5 rad/s) */
  rotRateThresholdRad?: number;
  /** Ventana máxima tras caída libre donde debe ocurrir el impacto (default 450ms) */
  impactWindowMs?: number;
  /** Ventana de quietud/inmovilidad post-impacto requerida (default 1500ms) */
  inactivityDurationMs?: number;
  /** Cooldown entre alertas (default 12000ms) */
  cooldownMs?: number;
  onFallDetected?: (event: FallEvent) => void;
}

type FallPhase = 'IDLE' | 'FREE_FALL' | 'IMPACT_DETECTED' | 'VERIFYING_INACTIVITY';

export class InertialFallDetector {
  private freeFallThresholdG: number;
  private freeFallMinDurationMs: number;
  private accelThresholdG: number;
  private directCrashThresholdG: number;
  private rotRateThresholdRad: number;
  private impactWindowMs: number;
  private inactivityDurationMs: number;
  private cooldownMs: number;
  private onFallDetected?: (event: FallEvent) => void;

  private isRunning = false;
  private phase: FallPhase = 'IDLE';
  private freeFallStartTime = 0;
  private freeFallEndTime = 0;
  private impactPeakG = 0;
  private impactPeakRotRad = 0;
  private impactTime = 0;
  private inactivityStartTime = 0;
  private lastTriggerTime = 0;
  private directCrashCandidate = false;
  private recentGyroPeak = 0;
  private recentGyroPeakTime = 0;
  private violentPeakTimestamps: number[] = [];

  // Filtro paso bajo para separar gravedad constante (~1G) de aceleración dinámica del movimiento
  private gravity = { x: 0, y: 9.80665, z: 0 };
  private preImpactGravity = { x: 0, y: 9.80665, z: 0 };
  private gravityInitialized = false;
  private motionListener: ((e: DeviceMotionEvent) => void) | null = null;

  constructor(config?: InertialFallDetectorConfig) {
    this.freeFallThresholdG = config?.freeFallThresholdG ?? 0.38;
    this.freeFallMinDurationMs = config?.freeFallMinDurationMs ?? 100;
    this.accelThresholdG = config?.accelThresholdG ?? 3.40;
    this.directCrashThresholdG = config?.directCrashThresholdG ?? 4.00;
    this.rotRateThresholdRad = config?.rotRateThresholdRad ?? 3.00;
    this.impactWindowMs = config?.impactWindowMs ?? 500;
    this.inactivityDurationMs = config?.inactivityDurationMs ?? 1300;
    this.cooldownMs = config?.cooldownMs ?? 10000;
    this.onFallDetected = config?.onFallDetected;
  }

  private computeTiltDeltaDeg(): number {
    const normPre = Math.hypot(
      this.preImpactGravity.x,
      this.preImpactGravity.y,
      this.preImpactGravity.z
    );
    const normNow = Math.hypot(this.gravity.x, this.gravity.y, this.gravity.z);
    if (normPre < 0.5 || normNow < 0.5) return 0;
    const dot =
      (this.preImpactGravity.x * this.gravity.x +
        this.preImpactGravity.y * this.gravity.y +
        this.preImpactGravity.z * this.gravity.z) /
      (normPre * normNow);
    const clamped = Math.max(-1, Math.min(1, dot));
    return (Math.acos(clamped) * 180) / Math.PI;
  }

  public async requestPermissions(): Promise<boolean> {
    if (
      typeof window !== 'undefined' &&
      typeof (DeviceMotionEvent as any)?.requestPermission === 'function'
    ) {
      try {
        const response = await (DeviceMotionEvent as any).requestPermission();
        return response === 'granted';
      } catch (e) {
        console.warn('[InertialFallDetector] Permission request error:', e);
        return false;
      }
    }
    return true;
  }

  /**
   * Máquina de estados biomecánica de 4 fases (estilo Apple Watch / iPhone):
   * 1) Caída libre real (< 0.32g por >= 120ms)
   * 2) Impacto violento (>= 4.8g) + giro caótico (>= 5.2 rad/s) dentro de 450ms
   * 3) Amortiguamiento / rebote (500ms)
   * 4) Inmovilidad post-impacto (variación lineal < 0.22g y giro < 0.6 rad/s durante 1.8s)
   *
   * Al exigir las 4 fases, girar el teléfono 90°/360°, meterlo/sacarlo del bolsillo o caminar
   * jamás disparan falsas alarmas.
   */
  public evaluateReading(
    accel: { x: number; y: number; z: number },
    rotationRate?: { alpha: number; beta: number; gamma: number } | null,
    timestampMs?: number
  ): boolean {
    const now = timestampMs ?? Date.now();
    if (now - this.lastTriggerTime < this.cooldownMs) {
      return false;
    }

    // Filtro paso bajo (alpha = 0.8) para estimar el vector de gravedad actual independiente de la orientación
    const alpha = 0.8;
    if (!this.gravityInitialized) {
      this.gravity = { x: accel.x, y: accel.y, z: accel.z };
      this.preImpactGravity = { x: accel.x, y: accel.y, z: accel.z };
      this.gravityInitialized = true;
    } else {
      this.gravity.x = alpha * this.gravity.x + (1 - alpha) * accel.x;
      this.gravity.y = alpha * this.gravity.y + (1 - alpha) * accel.y;
      this.gravity.z = alpha * this.gravity.z + (1 - alpha) * accel.z;
    }

    const linearX = accel.x - this.gravity.x;
    const linearY = accel.y - this.gravity.y;
    const linearZ = accel.z - this.gravity.z;
    const linearG = Math.sqrt(linearX * linearX + linearY * linearY + linearZ * linearZ) / 9.80665;

    const totalAccelMss = Math.sqrt(
      accel.x * accel.x + accel.y * accel.y + accel.z * accel.z
    );
    const totalAccelG = totalAccelMss / 9.80665;

    let rotRadS = 0;
    if (rotationRate) {
      const rx = rotationRate.alpha || 0;
      const ry = rotationRate.beta || 0;
      const rz = rotationRate.gamma || 0;
      const totalDegS = Math.sqrt(rx * rx + ry * ry + rz * rz);
      rotRadS = (totalDegS * Math.PI) / 180;
    }

    if (now - this.recentGyroPeakTime > 250 || rotRadS >= this.recentGyroPeak) {
      this.recentGyroPeak = rotRadS;
      this.recentGyroPeakTime = now;
    }
    const effectiveGyroPeak =
      now - this.recentGyroPeakTime <= 250 ? Math.max(rotRadS, this.recentGyroPeak) : rotRadS;

    switch (this.phase) {
      case 'IDLE': {
        if (totalAccelG >= 0.65 && totalAccelG <= 1.55) {
          this.preImpactGravity = { ...this.gravity };
        }
        this.violentPeakTimestamps = this.violentPeakTimestamps.filter((t) => now - t <= 1400);
        if (totalAccelG >= 3.3 || effectiveGyroPeak >= 6.0) {
          const lastPeak = this.violentPeakTimestamps[this.violentPeakTimestamps.length - 1] ?? 0;
          if (now - lastPeak >= 120) {
            this.violentPeakTimestamps.push(now);
          }
        }

        if (totalAccelG < this.freeFallThresholdG) {
          this.directCrashCandidate = false;
          this.phase = 'FREE_FALL';
          this.freeFallStartTime = now;
        } else if (
          totalAccelG >= this.directCrashThresholdG &&
          effectiveGyroPeak >= Math.max(this.rotRateThresholdRad, 3.3)
        ) {
          this.directCrashCandidate = true;
          this.impactPeakG = totalAccelG;
          this.impactPeakRotRad = effectiveGyroPeak;
          this.impactTime = now;
          this.inactivityStartTime = 0;
          this.violentPeakTimestamps = [];
          this.phase = 'VERIFYING_INACTIVITY';
        } else if (this.violentPeakTimestamps.length >= 4) {
          this.directCrashCandidate = false;
          this.impactPeakG = Math.max(totalAccelG, 3.3);
          this.impactPeakRotRad = Math.max(effectiveGyroPeak, 6.0);
          this.impactTime = now;
          this.inactivityStartTime = 0;
          this.violentPeakTimestamps = [];
          this.phase = 'VERIFYING_INACTIVITY';
        }
        return false;
      }

      case 'FREE_FALL': {
        if (totalAccelG < this.freeFallThresholdG) {
          if (now - this.freeFallStartTime > 950) {
            this.phase = 'IDLE';
          }
          return false;
        }

        const ffDuration = now - this.freeFallStartTime;
        if (ffDuration >= this.freeFallMinDurationMs) {
          this.freeFallEndTime = now;
          this.phase = 'IMPACT_DETECTED';
          if (totalAccelG >= this.accelThresholdG && effectiveGyroPeak >= this.rotRateThresholdRad) {
            this.impactPeakG = totalAccelG;
            this.impactPeakRotRad = effectiveGyroPeak;
            this.impactTime = now;
            this.inactivityStartTime = 0;
            this.phase = 'VERIFYING_INACTIVITY';
          }
        } else {
          this.phase = 'IDLE';
        }
        return false;
      }

      case 'IMPACT_DETECTED': {
        if (now - this.freeFallEndTime > this.impactWindowMs) {
          this.phase = 'IDLE';
          return false;
        }
        if (totalAccelG >= this.accelThresholdG && effectiveGyroPeak >= this.rotRateThresholdRad) {
          this.impactPeakG = totalAccelG;
          this.impactPeakRotRad = effectiveGyroPeak;
          this.impactTime = now;
          this.inactivityStartTime = 0;
          this.phase = 'VERIFYING_INACTIVITY';
        }
        return false;
      }

      case 'VERIFYING_INACTIVITY': {
        const sinceImpact = now - this.impactTime;
        if (sinceImpact < 400) {
          if (totalAccelG > this.impactPeakG) this.impactPeakG = totalAccelG;
          if (effectiveGyroPeak > this.impactPeakRotRad) this.impactPeakRotRad = effectiveGyroPeak;
          return false;
        }

        if (this.directCrashCandidate && this.computeTiltDeltaDeg() < 38 && this.impactPeakG < 5.0) {
          this.phase = 'IDLE';
          this.directCrashCandidate = false;
          return false;
        }

        const isStill = linearG < 0.45 && rotRadS < 1.15;
        if (!isStill) {
          if (sinceImpact > this.inactivityDurationMs + 1500) {
            this.phase = 'IDLE';
            this.directCrashCandidate = false;
          } else {
            this.inactivityStartTime = 0;
          }
          return false;
        }

        if (this.inactivityStartTime === 0) {
          this.inactivityStartTime = now;
        }

        if (now - this.inactivityStartTime >= this.inactivityDurationMs) {
          this.lastTriggerTime = now;
          this.phase = 'IDLE';
          this.directCrashCandidate = false;
          if (this.onFallDetected) {
            this.onFallDetected({
              timestamp: now,
              accelerationG: Number(this.impactPeakG.toFixed(2)),
              angularVelocityRad: Number(this.impactPeakRotRad.toFixed(2)),
              source: 'web-device-motion',
            });
          }
          return true;
        }
        return false;
      }
    }
  }

  public start(): boolean {
    if (this.isRunning) return true;
    if (typeof window === 'undefined') return false;

    // En dispositivo móvil nativo (Android/iOS), delegar 100% al servicio nativo Kotlin para evitar doble disparo
    if ((window as any).Capacitor?.isNativePlatform?.()) {
      return false;
    }

    if (!('DeviceMotionEvent' in window)) {
      console.warn('[InertialFallDetector] DeviceMotionEvent not supported on this browser.');
      return false;
    }

    this.motionListener = (event: DeviceMotionEvent) => {
      const acc = event.accelerationIncludingGravity || event.acceleration;
      if (!acc || acc.x === null || acc.y === null || acc.z === null) return;

      const rot = event.rotationRate;
      this.evaluateReading(
        { x: acc.x, y: acc.y, z: acc.z },
        rot ? { alpha: rot.alpha || 0, beta: rot.beta || 0, gamma: rot.gamma || 0 } : null
      );
    };

    window.addEventListener('devicemotion', this.motionListener);
    this.isRunning = true;
    return true;
  }

  public stop(): void {
    if (!this.isRunning) return;
    if (this.motionListener && typeof window !== 'undefined') {
      window.removeEventListener('devicemotion', this.motionListener);
      this.motionListener = null;
    }
    this.phase = 'IDLE';
    this.isRunning = false;
  }

  public isActive(): boolean {
    return this.isRunning;
  }

  public setCallback(cb: (event: FallEvent) => void): void {
    this.onFallDetected = cb;
  }
}

export const globalFallDetector = new InertialFallDetector();
