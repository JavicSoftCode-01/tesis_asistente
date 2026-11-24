import { describe, it, expect, vi } from 'vitest';
import { InertialFallDetector } from '../core/sensors/InertialFallDetector';

describe('InertialFallDetector (L1 Unit Test — Calibración 95% Apple Watch)', () => {
  it('NO dispara al girar lentamente el teléfono de vertical a horizontal (90°)', () => {
    const callback = vi.fn();
    const detector = new InertialFallDetector({ onFallDetected: callback });

    const steps = [
      { x: 0, y: 9.8, z: 0, rot: { alpha: 30, beta: 10, gamma: 5 }, t: 1000 },
      { x: 0, y: 6.9, z: 6.9, rot: { alpha: 90, beta: 15, gamma: 10 }, t: 1050 },
      { x: 0, y: 0, z: 9.8, rot: { alpha: 20, beta: 5, gamma: 0 }, t: 1100 },
    ];
    for (const s of steps) {
      expect(detector.evaluateReading({ x: s.x, y: s.y, z: s.z }, s.rot, s.t)).toBe(false);
    }
    expect(callback).not.toHaveBeenCalled();
  });

  it('NO dispara (regresión) al girar bruscamente 90° vertical→horizontal (10–12 rad/s) y quedar quieto 3s viendo video', () => {
    const callback = vi.fn();
    const detector = new InertialFallDetector({ onFallDetected: callback });

    // Estabilidad inicial en vertical
    for (let t = 1000; t <= 1400; t += 50) {
      expect(
        detector.evaluateReading({ x: 0, y: 9.81, z: 0 }, { alpha: 0, beta: 0, gamma: 0 }, t)
      ).toBe(false);
    }

    // Muñecazo rápido 90° vertical -> horizontal (~10–12 rad/s = 573–688 deg/s, 1.2–2.2G)
    const wristFlick = [
      { x: 0, y: 11.2, z: 4.5, rot: { alpha: 420, beta: 180, gamma: 90 }, t: 1440 },
      { x: 0, y: 8.5, z: 12.0, rot: { alpha: 580, beta: 220, gamma: 110 }, t: 1480 },
      { x: 0, y: 4.0, z: 18.0, rot: { alpha: 640, beta: 240, gamma: 100 }, t: 1520 },
      { x: 0, y: 1.5, z: 14.0, rot: { alpha: 460, beta: 150, gamma: 60 }, t: 1560 },
    ];
    for (const s of wristFlick) {
      expect(detector.evaluateReading({ x: s.x, y: s.y, z: s.z }, s.rot, s.t)).toBe(false);
    }

    // 3 segundos completamente quieto en horizontal viendo un video
    for (let t = 1600; t <= 4800; t += 100) {
      expect(
        detector.evaluateReading({ x: 0, y: 0, z: 9.81 }, { alpha: 0, beta: 0, gamma: 0 }, t)
      ).toBe(false);
    }
    expect(callback).not.toHaveBeenCalled();
  });

  it('NO dispara al agitar repetidamente el teléfono en la mano sin impacto real de caída (3–4.5G, 10 rad/s)', () => {
    const callback = vi.fn();
    const detector = new InertialFallDetector({ onFallDetected: callback });

    expect(
      detector.evaluateReading({ x: 0, y: 9.81, z: 0 }, { alpha: 0, beta: 0, gamma: 0 }, 1000)
    ).toBe(false);

    // 5 sacudidas fuertes en la mano seguidas de pausa
    for (let i = 0; i < 5; i++) {
      expect(
        detector.evaluateReading(
          { x: 22, y: 20, z: 16 },
          { alpha: 450, beta: 250, gamma: 180 },
          1150 + i * 180
        )
      ).toBe(false);
    }
    for (let t = 2200; t <= 5000; t += 150) {
      expect(
        detector.evaluateReading({ x: 0, y: 9.81, z: 0 }, { alpha: 0, beta: 0, gamma: 0 }, t)
      ).toBe(false);
    }
    expect(callback).not.toHaveBeenCalled();
  });

  it('NO dispara al caminar, sentarse o dejar el teléfono sobre la mesa (~3.8G)', () => {
    const callback = vi.fn();
    const detector = new InertialFallDetector({ onFallDetected: callback });

    expect(
      detector.evaluateReading({ x: 0, y: 9.81, z: 0 }, { alpha: 0, beta: 0, gamma: 0 }, 1000)
    ).toBe(false);
    // Golpe moderado al dejarlo en la mesa (~3.8G, rotación moderada)
    expect(
      detector.evaluateReading({ x: 10, y: 12, z: 33 }, { alpha: 180, beta: 140, gamma: 90 }, 1060)
    ).toBe(false);
    for (let t = 1600; t <= 4500; t += 150) {
      expect(
        detector.evaluateReading({ x: 0, y: 0, z: 9.81 }, { alpha: 0, beta: 0, gamma: 0 }, t)
      ).toBe(false);
    }
    expect(callback).not.toHaveBeenCalled();
  });

  it('NO dispara si tras un impacto fuerte el usuario recoge o mueve el teléfono antes de 2.2s', () => {
    const callback = vi.fn();
    const detector = new InertialFallDetector({ onFallDetected: callback });

    expect(
      detector.evaluateReading({ x: 0, y: 9.81, z: 0 }, { alpha: 0, beta: 0, gamma: 0 }, 1000)
    ).toBe(false);
    // Caída libre + impacto fuerte (>= 5.2G)
    expect(detector.evaluateReading({ x: 0.2, y: 0.4, z: 0.2 }, { alpha: 10, beta: 5, gamma: 5 }, 1040)).toBe(false);
    expect(detector.evaluateReading({ x: 0.2, y: 0.4, z: 0.2 }, { alpha: 15, beta: 5, gamma: 5 }, 1200)).toBe(false);
    expect(
      detector.evaluateReading({ x: 38, y: 32, z: 26 }, { alpha: 280, beta: 210, gamma: 150 }, 1240)
    ).toBe(false);

    // Pasan 500ms de rebote y comienza quietud hasta 1.0s...
    for (let t = 1800; t <= 2600; t += 150) {
      expect(
        detector.evaluateReading({ x: 0, y: 0, z: 9.81 }, { alpha: 0, beta: 0, gamma: 0 }, t)
      ).toBe(false);
    }
    // ...pero el usuario recoge el teléfono (movimiento voluntario: rot >= 2.2 rad/s y linearG >= 0.65G)
    expect(
      detector.evaluateReading({ x: 8, y: 12, z: 9.8 }, { alpha: 140, beta: 80, gamma: 40 }, 2750)
    ).toBe(false);
    for (let t = 2900; t <= 5500; t += 150) {
      expect(
        detector.evaluateReading({ x: 0, y: 9.81, z: 0 }, { alpha: 0, beta: 0, gamma: 0 }, t)
      ).toBe(false);
    }
    expect(callback).not.toHaveBeenCalled();
  });

  it('SÍ dispara (Patrón A) ante caída libre (<0.28G >=140ms) + impacto (>=5.2G y >=4.8 rad/s) + giro 90° + quietud (2.2s)', () => {
    const callback = vi.fn();
    const detector = new InertialFallDetector({ onFallDetected: callback });

    expect(
      detector.evaluateReading({ x: 0, y: 9.81, z: 0 }, { alpha: 0, beta: 0, gamma: 0 }, 1000)
    ).toBe(false);

    // Fase 1: Caída libre sostenida (>= 140ms, < 0.28G)
    expect(
      detector.evaluateReading({ x: 0.3, y: 0.8, z: 0.3 }, { alpha: 10, beta: 5, gamma: 5 }, 1040)
    ).toBe(false);
    expect(
      detector.evaluateReading({ x: 0.2, y: 0.6, z: 0.2 }, { alpha: 15, beta: 5, gamma: 5 }, 1220)
    ).toBe(false);

    // Fase 2: Impacto fuerte >= 5.2G + giro >= 4.8 rad/s (~340 deg/s)
    expect(
      detector.evaluateReading({ x: 38, y: 32, z: 26 }, { alpha: 280, beta: 200, gamma: 150 }, 1260)
    ).toBe(false);

    // Fase 3 y 4: Rebote (500ms) seguido de inmovilidad estricta >= 2200ms en postura horizontal (90°)
    let triggered = false;
    for (let t = 1850; t <= 4800; t += 150) {
      if (detector.evaluateReading({ x: 0, y: 0, z: 9.81 }, { alpha: 1, beta: 1, gamma: 0 }, t)) {
        triggered = true;
      }
    }

    expect(triggered).toBe(true);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback.mock.calls[0][0].accelerationG).toBeGreaterThanOrEqual(5.2);
  });

  it('SÍ dispara (Patrón B) ante choque severo directo (>=6.5G, lineal >=4.5G, >=5.5 rad/s, >=55°) + quietud (2.2s)', () => {
    const callback = vi.fn();
    const detector = new InertialFallDetector({ onFallDetected: callback });

    expect(
      detector.evaluateReading({ x: 0, y: 9.81, z: 0 }, { alpha: 0, beta: 0, gamma: 0 }, 1000)
    ).toBe(false);

    // Choque directo violento (~7.4G total, lineal > 6G, giro > 6.5 rad/s)
    expect(
      detector.evaluateReading({ x: 45, y: 45, z: 35 }, { alpha: 280, beta: 220, gamma: 150 }, 1040)
    ).toBe(false);

    let triggered = false;
    for (let t = 1600; t <= 4500; t += 150) {
      if (detector.evaluateReading({ x: 0, y: 0, z: 9.81 }, { alpha: 0, beta: 0, gamma: 0 }, t)) {
        triggered = true;
      }
    }
    expect(triggered).toBe(true);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback.mock.calls[0][0].accelerationG).toBeGreaterThanOrEqual(6.5);
  });

  it('respeta cooldown de 10s entre detecciones consecutivas', () => {
    const callback = vi.fn();
    const detector = new InertialFallDetector({ cooldownMs: 10000, onFallDetected: callback });

    detector.evaluateReading({ x: 0, y: 9.81, z: 0 }, null, 1000);
    detector.evaluateReading({ x: 0.2, y: 0.2, z: 0.2 }, null, 1020);
    detector.evaluateReading({ x: 0.2, y: 0.2, z: 0.2 }, null, 1200);
    detector.evaluateReading({ x: 38, y: 32, z: 26 }, { alpha: 280, beta: 220, gamma: 150 }, 1240);

    for (let t = 1800; t <= 4600; t += 150) {
      detector.evaluateReading({ x: 0, y: 0, z: 9.81 }, { alpha: 0, beta: 0, gamma: 0 }, t);
    }
    expect(callback).toHaveBeenCalledTimes(1);

    // Intento dentro de los 10s siguientes -> no dispara
    expect(detector.evaluateReading({ x: 0.1, y: 0.1, z: 0.1 }, null, 7000)).toBe(false);
    expect(callback).toHaveBeenCalledTimes(1);
  });
});
