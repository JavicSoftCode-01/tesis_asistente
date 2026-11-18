import { describe, it, expect, vi } from 'vitest';
import { InertialFallDetector } from '../core/sensors/InertialFallDetector';

describe('InertialFallDetector (L1 Unit Test — Algoritmo 4 Fases Estilo iPhone)', () => {
  it('NO dispara al caminar o girar el teléfono de vertical a horizontal (90°/360°)', () => {
    const callback = vi.fn();
    const detector = new InertialFallDetector({ onFallDetected: callback });

    // Girar teléfono suavemente de vertical (y=9.8) a horizontal (z=9.8)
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

  it('NO dispara al meter el teléfono al bolsillo o sacudirlo sin fase de caída libre + quietud', () => {
    const callback = vi.fn();
    const detector = new InertialFallDetector({ onFallDetected: callback });

    // Oscilación de mano / bolsillo (aceleración fuerte pero sin caída libre ni quietud)
    expect(
      detector.evaluateReading({ x: 25, y: 25, z: 25 }, { alpha: 250, beta: 200, gamma: 150 }, 2000)
    ).toBe(false);
    expect(
      detector.evaluateReading({ x: 10, y: 15, z: 8 }, { alpha: 180, beta: 90, gamma: 60 }, 2100)
    ).toBe(false);
    expect(callback).not.toHaveBeenCalled();
  });

  it('SÍ dispara ante caída real de 4 fases: caída libre (<0.32g) + impacto (>=4.8g y >=5.2 rad/s) + quietud (1.8s)', () => {
    const callback = vi.fn();
    const detector = new InertialFallDetector({ onFallDetected: callback });

    // Inicializar gravedad
    expect(detector.evaluateReading({ x: 0, y: 9.8, z: 0 }, { alpha: 0, beta: 0, gamma: 0 }, 1000)).toBe(false);

    // Fase 1: Caída libre sostenida (>= 120ms, < 0.32g)
    expect(detector.evaluateReading({ x: 0.5, y: 1.0, z: 0.5 }, { alpha: 10, beta: 5, gamma: 5 }, 1050)).toBe(false);
    expect(detector.evaluateReading({ x: 0.4, y: 0.8, z: 0.4 }, { alpha: 15, beta: 5, gamma: 5 }, 1220)).toBe(false);

    // Fase 2: Impacto fuerte >= 4.8g (≈ 52 m/s^2) + giro caótico >= 5.2 rad/s (≈ 360 deg/s)
    expect(
      detector.evaluateReading({ x: 35, y: 30, z: 24 }, { alpha: 260, beta: 200, gamma: 150 }, 1260)
    ).toBe(false); // Espera ventana de quietud antes de confirmar

    // Fase 3 y 4: Rebote (500ms) seguido de inmovilidad durante >= 1800ms
    let triggered = false;
    for (let t = 1850; t <= 4200; t += 150) {
      if (detector.evaluateReading({ x: 0, y: 0, z: 9.8 }, { alpha: 1, beta: 1, gamma: 0 }, t)) {
        triggered = true;
      }
    }

    expect(triggered).toBe(true);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback.mock.calls[0][0].accelerationG).toBeGreaterThanOrEqual(4.8);
  });

  it('respeta cooldown entre detecciones consecutivas', () => {
    const callback = vi.fn();
    const detector = new InertialFallDetector({ cooldownMs: 10000, onFallDetected: callback });

    detector.evaluateReading({ x: 0, y: 9.8, z: 0 }, null, 1000);
    detector.evaluateReading({ x: 0.2, y: 0.2, z: 0.2 }, null, 1020);
    detector.evaluateReading({ x: 0.2, y: 0.2, z: 0.2 }, null, 1180);
    detector.evaluateReading({ x: 35, y: 30, z: 25 }, { alpha: 250, beta: 220, gamma: 150 }, 1220);

    for (let t = 1800; t <= 4000; t += 150) {
      detector.evaluateReading({ x: 0, y: 0, z: 9.8 }, { alpha: 0, beta: 0, gamma: 0 }, t);
    }
    expect(callback).toHaveBeenCalledTimes(1);

    // Intento inmediato a los 5000ms (< 10000ms cooldown) -> no dispara
    expect(detector.evaluateReading({ x: 0.1, y: 0.1, z: 0.1 }, null, 5000)).toBe(false);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('SÍ dispara ante choque/tropiezo directo (>=3.6g + giro >=3.2 rad/s + inclinación >=30°) + quietud', () => {
    const callback = vi.fn();
    const detector = new InertialFallDetector({ onFallDetected: callback });

    // Postura vertical estable antes del tropiezo
    expect(detector.evaluateReading({ x: 0, y: 9.8, z: 0 }, { alpha: 0, beta: 0, gamma: 0 }, 1000)).toBe(false);

    // Choque directo fuerte (~4.2g) con rotación brusca sin fase previa de caída libre
    expect(
      detector.evaluateReading({ x: 24, y: 24, z: 24 }, { alpha: 180, beta: 140, gamma: 90 }, 1060)
    ).toBe(false);

    // Asentamiento + inmovilidad en orientación horizontal (~90° de cambio)
    let triggered = false;
    for (let t = 1600; t <= 3800; t += 150) {
      if (detector.evaluateReading({ x: 0, y: 0, z: 9.8 }, { alpha: 0, beta: 0, gamma: 0 }, t)) {
        triggered = true;
      }
    }
    expect(triggered).toBe(true);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('SÍ dispara ante sacudida/rotación violenta repetida (>=3 picos en 1.4s) + pausa breve', () => {
    const callback = vi.fn();
    const detector = new InertialFallDetector({ onFallDetected: callback });

    expect(detector.evaluateReading({ x: 0, y: 9.8, z: 0 }, { alpha: 0, beta: 0, gamma: 0 }, 1000)).toBe(false);
    // 3 picos fuertes separados >=120ms (sacudida/giro rápido en la mano)
    expect(detector.evaluateReading({ x: 18, y: 18, z: 6 }, { alpha: 240, beta: 100, gamma: 80 }, 1150)).toBe(false);
    expect(detector.evaluateReading({ x: 19, y: 17, z: 8 }, { alpha: 250, beta: 120, gamma: 90 }, 1350)).toBe(false);
    expect(detector.evaluateReading({ x: 20, y: 16, z: 7 }, { alpha: 260, beta: 130, gamma: 100 }, 1550)).toBe(false);

    // Pausa breve (~1.3s tolerando leve pulso en la mano)
    let triggered = false;
    for (let t = 2000; t <= 3300; t += 150) {
      if (detector.evaluateReading({ x: 0.4, y: 9.8, z: 0.3 }, { alpha: 5, beta: 3, gamma: 2 }, t)) {
        triggered = true;
      }
    }
    expect(triggered).toBe(true);
    expect(callback).toHaveBeenCalledTimes(1);
  });
});
