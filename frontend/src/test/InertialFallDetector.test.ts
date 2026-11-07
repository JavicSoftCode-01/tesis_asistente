import { describe, it, expect, vi } from 'vitest';
import { InertialFallDetector } from '../core/sensors/InertialFallDetector';

describe('InertialFallDetector (L1 Unit Test)', () => {
  it('does not trigger on normal motion (walking)', () => {
    const callback = vi.fn();
    const detector = new InertialFallDetector({
      accelThresholdG: 3.2,
      rotRateThresholdRad: 3.5,
      onFallDetected: callback,
    });

    // 1g gravity only, low rotation
    const triggered = detector.evaluateReading(
      { x: 0, y: 9.8, z: 0 },
      { alpha: 10, beta: 5, gamma: 2 }
    );

    expect(triggered).toBe(false);
    expect(callback).not.toHaveBeenCalled();
  });

  it('triggers when acceleration > 3.2g AND angular velocity > 3.5 rad/s', () => {
    const callback = vi.fn();
    const detector = new InertialFallDetector({
      accelThresholdG: 3.2,
      rotRateThresholdRad: 3.5,
      onFallDetected: callback,
    });

    // 35 m/s^2 ≈ 3.56g (> 3.2g)
    // 250 deg/s ≈ 4.36 rad/s (> 3.5 rad/s)
    const triggered = detector.evaluateReading(
      { x: 25, y: 20, z: 15 },
      { alpha: 150, beta: 150, gamma: 100 }
    );

    expect(triggered).toBe(true);
    expect(callback).toHaveBeenCalledTimes(1);
    const event = callback.mock.calls[0][0];
    expect(event.accelerationG).toBeGreaterThan(3.2);
    expect(event.angularVelocityRad).toBeGreaterThan(3.5);
  });

  it('respects cooldown period between repeated fall triggers', () => {
    const callback = vi.fn();
    const detector = new InertialFallDetector({
      accelThresholdG: 3.2,
      rotRateThresholdRad: 3.5,
      cooldownMs: 5000,
      onFallDetected: callback,
    });

    // Trigger 1: impact
    const firstTrigger = detector.evaluateReading(
      { x: 30, y: 25, z: 10 },
      { alpha: 200, beta: 100, gamma: 100 }
    );
    expect(firstTrigger).toBe(true);
    expect(callback).toHaveBeenCalledTimes(1);

    // Immediate second impact within cooldown -> should NOT trigger
    const secondTrigger = detector.evaluateReading(
      { x: 30, y: 25, z: 10 },
      { alpha: 200, beta: 100, gamma: 100 }
    );
    expect(secondTrigger).toBe(false);
    expect(callback).toHaveBeenCalledTimes(1);
  });
});
