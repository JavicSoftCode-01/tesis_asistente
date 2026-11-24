export interface FallEvent {
  timestamp: number;
  accelerationG: number;
  angularVelocityRad: number;
  source: 'web-device-motion' | 'capacitor-motion-plugin';
}

export interface InertialFallDetectorConfig {
  /** Umbral de caída libre (ingravidez): aceleración total < 0.28g (default 0.28g) */
  freeFallThresholdG?: number;
  /** Duración mínima de caída libre en ms (default 140ms) */
  freeFallMinDurationMs?: number;
  /** Umbral de impacto tras caída libre (default 5.20g) */
  accelThresholdG?: number;
  /** Umbral de choque directo severo sin ingravidez prolongada (default 6.50g) */
  directCrashThresholdG?: number;
  /** Umbral de velocidad angular caótica durante impacto (default 4.80 rad/s) */
  rotRateThresholdRad?: number;
  /** Ventana máxima tras caída libre donde debe ocurrir el impacto (default 500ms) */
  impactWindowMs?: number;
  /** Ventana de quietud/inmovilidad post-impacto requerida (default 2200ms) */
  inactivityDurationMs?: number;
  /** Cooldown entre alertas (default 10000ms) */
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
  private prevSampleTime = 0;

  // Filtro paso bajo (tau = 0.18s) para separar gravedad constante (~1G) de aceleración dinámica
  private gravity = { x: 0, y: 9.80665, z: 0 };
  private baselineGravity = { x: 0, y: 9.80665, z: 0 };
  private preImpactGravity = { x: 0, y: 9.80665, z: 0 };
  private gravityInitialized = false;
  private motionListener: ((e: DeviceMotionEvent) => void) | null = null;

  constructor(config?: InertialFallDetectorConfig) {
    this.freeFallThresholdG = config?.freeFallThresholdG ?? 0.28;
    this.freeFallMinDurationMs = config?.freeFallMinDurationMs ?? 140;
    this.accelThresholdG = config?.accelThresholdG ?? 5.20;
    this.directCrashThresholdG = config?.directCrashThresholdG ?? 6.50;
    this.rotRateThresholdRad = config?.rotRateThresholdRad ?? 4.80;
    this.impactWindowMs = config?.impactWindowMs ?? 500;
    this.inactivityDurationMs = config?.inactivityDurationMs ?? 2200;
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
   * Máquina de estados biomecánica calibrada (95% rigor real estilo Apple Watch):
   * - Patrón A (Caída libre + Impacto): <0.28G >=140ms -> Impacto >=5.20G + Gyro >=4.80 rad/s
   *   (o caída plana extrema >=7.50G + >=2.50 rad/s)
   * - Patrón B (Choque severo directo): >=6.50G + lineal >=4.50G + Gyro >=5.50 rad/s
   * - Post-impacto: Asentamiento 500ms -> Inmovilidad estricta 2200ms (<0.25G lineal, <0.70 rad/s)
   *   con cancelación inmediata si hay movimiento voluntario (>=0.65G lineal o >=2.20 rad/s)
   *   y validación final de cambio postural (>=50° / >=55°).
   *
   * Sin Patrón C de sacudida/giro puro: rotar 90° vertical↔horizontal o agitar en la mano nunca dispara.
   */
  public evaluateReading(
    accel: { x: number; y: number; z: number },
    rotationRate?: { alpha: number; beta: number; gamma: number } | null,
    timestampMs?: number
  ): boolean {
    const now = timestampMs ?? Date.now();
    if (this.lastTriggerTime > 0 && now - this.lastTriggerTime < this.cooldownMs) {
      return false;
    }

    const rawDtSec = this.prevSampleTime > 0 && now > this.prevSampleTime
      ? (now - this.prevSampleTime) / 1000
      : 0.02;
    this.prevSampleTime = now;
    const dtSec = Math.max(0.004, Math.min(0.25, rawDtSec));

    // Filtro paso bajo independiente de frecuencia de muestreo (tau = 0.18s)
    const alpha = 0.18 / (0.18 + dtSec);
    if (!this.gravityInitialized) {
      this.gravity = { x: accel.x, y: accel.y, z: accel.z };
      this.baselineGravity = { x: accel.x, y: accel.y, z: accel.z };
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

    if (now - this.recentGyroPeakTime > 180 || rotRadS >= this.recentGyroPeak) {
      this.recentGyroPeak = rotRadS;
      this.recentGyroPeakTime = now;
    }
    const effectiveGyroPeak =
      now - this.recentGyroPeakTime <= 180 ? Math.max(rotRadS, this.recentGyroPeak) : rotRadS;

    if (this.phase === 'IDLE' && totalAccelG >= 0.8 && totalAccelG <= 1.25 && rotRadS < 1.5) {
      const baseAlpha = 0.6 / (0.6 + dtSec);
      this.baselineGravity.x = baseAlpha * this.baselineGravity.x + (1 - baseAlpha) * accel.x;
      this.baselineGravity.y = baseAlpha * this.baselineGravity.y + (1 - baseAlpha) * accel.y;
      this.baselineGravity.z = baseAlpha * this.baselineGravity.z + (1 - baseAlpha) * accel.z;
    }

    switch (this.phase) {
      case 'IDLE': {
        if (totalAccelG < this.freeFallThresholdG) {
          this.preImpactGravity = { ...this.baselineGravity };
          this.directCrashCandidate = false;
          this.phase = 'FREE_FALL';
          this.freeFallStartTime = now;
        } else if (
          totalAccelG >= this.directCrashThresholdG &&
          linearG >= 4.5 &&
          effectiveGyroPeak >= Math.max(this.rotRateThresholdRad, 5.5)
        ) {
          this.preImpactGravity = { ...this.baselineGravity };
          this.directCrashCandidate = true;
          this.impactPeakG = totalAccelG;
          this.impactPeakRotRad = effectiveGyroPeak;
          this.impactTime = now;
          this.inactivityStartTime = 0;
          this.phase = 'VERIFYING_INACTIVITY';
        }
        return false;
      }

      case 'FREE_FALL': {
        if (totalAccelG < this.freeFallThresholdG) {
          if (now - this.freeFallStartTime > 1000) {
            this.phase = 'IDLE';
          }
          return false;
        }

        const ffDuration = now - this.freeFallStartTime;
        if (ffDuration >= this.freeFallMinDurationMs) {
          this.freeFallEndTime = now;
          this.phase = 'IMPACT_DETECTED';
          const matchesImpact =
            (totalAccelG >= this.accelThresholdG && effectiveGyroPeak >= this.rotRateThresholdRad) ||
            (totalAccelG >= 7.5 && effectiveGyroPeak >= 2.5);
          if (matchesImpact) {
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
        const matchesImpact =
          (totalAccelG >= this.accelThresholdG && effectiveGyroPeak >= this.rotRateThresholdRad) ||
          (totalAccelG >= 7.5 && effectiveGyroPeak >= 2.5);
        if (matchesImpact) {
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
        if (sinceImpact < 500) {
          if (totalAccelG > this.impactPeakG) this.impactPeakG = totalAccelG;
          if (effectiveGyroPeak > this.impactPeakRotRad) this.impactPeakRotRad = effectiveGyroPeak;
          return false;
        }

        // Aborto inmediato por movimiento voluntario (recogió el teléfono o se levantó)
        // Ignora residuo transitorio del LPF justo tras el impacto si el dispositivo ya está ~1G
        const realAccelDeviation = Math.abs(totalAccelG - 1.0) >= 0.3;
        if (rotRadS >= 2.2 || (linearG >= 0.65 && (realAccelDeviation || sinceImpact >= 1000))) {
          this.phase = 'IDLE';
          this.directCrashCandidate = false;
          this.inactivityStartTime = 0;
          return false;
        }

        const isStill = linearG < 0.25 && rotRadS < 0.7;
        if (!isStill) {
          if (sinceImpact > 500 + this.inactivityDurationMs + 1200) {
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
          const tiltDeg = this.computeTiltDeltaDeg();
          const minTilt = this.directCrashCandidate ? 55 : 50;
          const extremePeak = this.directCrashCandidate ? 8.5 : 7.5;
          if (tiltDeg < minTilt && this.impactPeakG < extremePeak) {
            this.phase = 'IDLE';
            this.directCrashCandidate = false;
            this.inactivityStartTime = 0;
            return false;
          }

          this.lastTriggerTime = now;
          this.phase = 'IDLE';
          this.directCrashCandidate = false;
          this.inactivityStartTime = 0;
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
    this.gravityInitialized = false;
    this.directCrashCandidate = false;
    this.prevSampleTime = 0;
    this.recentGyroPeak = 0;
    this.recentGyroPeakTime = 0;
    this.inactivityStartTime = 0;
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
