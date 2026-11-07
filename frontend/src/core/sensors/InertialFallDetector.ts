export interface FallEvent {
  timestamp: number;
  accelerationG: number;
  angularVelocityRad: number;
  source: 'web-device-motion' | 'capacitor-motion-plugin';
}

export interface InertialFallDetectorConfig {
  accelThresholdG?: number; // Default 3.2g
  rotRateThresholdRad?: number; // Default 3.5 rad/s
  cooldownMs?: number; // Default 6000ms
  onFallDetected?: (event: FallEvent) => void;
}

export class InertialFallDetector {
  private accelThresholdG: number;
  private rotRateThresholdRad: number;
  private cooldownMs: number;
  private onFallDetected?: (event: FallEvent) => void;

  private isRunning = false;
  private lastTriggerTime = 0;
  private motionListener: ((e: DeviceMotionEvent) => void) | null = null;

  constructor(config?: InertialFallDetectorConfig) {
    this.accelThresholdG = config?.accelThresholdG ?? 3.2;
    this.rotRateThresholdRad = config?.rotRateThresholdRad ?? 3.5;
    this.cooldownMs = config?.cooldownMs ?? 6000;
    this.onFallDetected = config?.onFallDetected;
  }

  /**
   * Request device sensor permissions (required on modern iOS 13+).
   */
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
    return true; // Granted by default on Android / Desktop browsers
  }

  /**
   * Evaluates acceleration (m/s^2) and angular velocity (deg/s or rad/s)
   */
  public evaluateReading(
    accel: { x: number; y: number; z: number },
    rotationRate?: { alpha: number; beta: number; gamma: number } | null
  ): boolean {
    const totalAccelMss = Math.sqrt(
      accel.x * accel.x + accel.y * accel.y + accel.z * accel.z
    );
    const accelG = totalAccelMss / 9.80665;

    let rotRadS = 0;
    if (rotationRate) {
      const alpha = rotationRate.alpha || 0;
      const beta = rotationRate.beta || 0;
      const gamma = rotationRate.gamma || 0;
      const totalDegS = Math.sqrt(alpha * alpha + beta * beta + gamma * gamma);
      rotRadS = (totalDegS * Math.PI) / 180;
    }

    const isImpact = accelG >= this.accelThresholdG && rotRadS >= this.rotRateThresholdRad;

    if (isImpact) {
      const now = Date.now();
      if (now - this.lastTriggerTime >= this.cooldownMs) {
        this.lastTriggerTime = now;
        if (this.onFallDetected) {
          this.onFallDetected({
            timestamp: now,
            accelerationG: Number(accelG.toFixed(2)),
            angularVelocityRad: Number(rotRadS.toFixed(2)),
            source: 'web-device-motion',
          });
        }
        return true;
      }
    }

    return false;
  }

  public start(): boolean {
    if (this.isRunning) return true;
    if (typeof window === 'undefined') return false;

    // Capacitor Native Bridge check
    if ((window as any).Capacitor?.isPluginAvailable?.('Motion')) {
      // Future Capacitor plugin integration hooks can connect here
      console.info('[InertialFallDetector] Capacitor Motion plugin available.');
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
