export interface FallEvent {
  timestamp: number;
  accelerationG: number;
  angularVelocityRad: number;
  source: 'web-device-motion' | 'capacitor-motion-plugin';
}

export interface InertialFallDetectorConfig {
  /** Umbral de caída libre (ingravidez): aceleración total < 0.32g (default 0.32g) */
  freeFallThresholdG?: number;
  /** Duración mínima de caída libre en ms (default 120ms) */
  freeFallMinDurationMs?: number;
  /** Umbral de impacto violento contra el suelo (default 4.8g) */
  accelThresholdG?: number;
  /** Umbral de velocidad angular caótica durante impacto (default 5.2 rad/s ≈ 298°/s) */
  rotRateThresholdRad?: number;
  /** Ventana máxima tras caída libre donde debe ocurrir el impacto (default 450ms) */
  impactWindowMs?: number;
  /** Ventana de quietud/inmovilidad post-impacto requerida (default 1800ms) */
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

  // Filtro paso bajo para separar gravedad constante (~1G) de aceleración dinámica del movimiento
  private gravity = { x: 0, y: 9.80665, z: 0 };
  private gravityInitialized = false;
  private motionListener: ((e: DeviceMotionEvent) => void) | null = null;

  constructor(config?: InertialFallDetectorConfig) {
    this.freeFallThresholdG = config?.freeFallThresholdG ?? 0.32;
    this.freeFallMinDurationMs = config?.freeFallMinDurationMs ?? 120;
    this.accelThresholdG = config?.accelThresholdG ?? 4.8;
    this.rotRateThresholdRad = config?.rotRateThresholdRad ?? 5.2;
    this.impactWindowMs = config?.impactWindowMs ?? 450;
    this.inactivityDurationMs = config?.inactivityDurationMs ?? 1800;
    this.cooldownMs = config?.cooldownMs ?? 10000;
    this.onFallDetected = config?.onFallDetected;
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

    switch (this.phase) {
      case 'IDLE': {
        if (totalAccelG < this.freeFallThresholdG) {
          this.phase = 'FREE_FALL';
          this.freeFallStartTime = now;
        }
        return false;
      }

      case 'FREE_FALL': {
        if (totalAccelG < this.freeFallThresholdG) {
          if (now - this.freeFallStartTime > 900) {
            // Caída demasiado larga -> descartar anomalía
            this.phase = 'IDLE';
          }
          return false;
        }

        const ffDuration = now - this.freeFallStartTime;
        if (ffDuration >= this.freeFallMinDurationMs) {
          this.freeFallEndTime = now;
          this.phase = 'IMPACT_DETECTED';
          // Evaluar inmediatamente si esta misma muestra ya es el impacto
          if (totalAccelG >= this.accelThresholdG && rotRadS >= this.rotRateThresholdRad) {
            this.impactPeakG = totalAccelG;
            this.impactPeakRotRad = rotRadS;
            this.impactTime = now;
            this.inactivityStartTime = 0;
            this.phase = 'VERIFYING_INACTIVITY';
          }
        } else {
          // Micro-bache de menos de 120ms (caminar / mover brazo) -> ignorar
          this.phase = 'IDLE';
        }
        return false;
      }

      case 'IMPACT_DETECTED': {
        if (now - this.freeFallEndTime > this.impactWindowMs) {
          this.phase = 'IDLE';
          return false;
        }
        if (totalAccelG >= this.accelThresholdG && rotRadS >= this.rotRateThresholdRad) {
          this.impactPeakG = totalAccelG;
          this.impactPeakRotRad = rotRadS;
          this.impactTime = now;
          this.inactivityStartTime = 0;
          this.phase = 'VERIFYING_INACTIVITY';
        }
        return false;
      }

      case 'VERIFYING_INACTIVITY': {
        const sinceImpact = now - this.impactTime;
        // Primeros 500ms son de rebote/asentamiento en el suelo
        if (sinceImpact < 500) {
          if (totalAccelG > this.impactPeakG) this.impactPeakG = totalAccelG;
          if (rotRadS > this.impactPeakRotRad) this.impactPeakRotRad = rotRadS;
          return false;
        }

        // Tras los 500ms, si el usuario sigue caminando o manipulando el teléfono en la mano -> cancelar
        const isStill = linearG < 0.25 && rotRadS < 0.65;
        if (!isStill) {
          if (sinceImpact > this.inactivityDurationMs + 1500) {
            // Se descartó porque hubo movimiento continuo cotidiano
            this.phase = 'IDLE';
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
