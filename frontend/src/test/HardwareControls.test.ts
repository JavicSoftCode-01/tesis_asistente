import { describe, it, expect, vi } from 'vitest';
import { HardwareControls, subscribeToVolumeKeys } from '../core/hardware/HardwareControls';

describe('HardwareControls Native Bridge', () => {
  it('provides safe web fallback for TalkBack detection', async () => {
    const status = await HardwareControls.isTalkBackActive();
    expect(status).toHaveProperty('active');
    expect(status).toHaveProperty('isEnabled');
    expect(status).toHaveProperty('isTouchExplorationEnabled');
    expect(typeof status.active).toBe('boolean');
  });

  it('provides safe web fallback for background fall service management', async () => {
    const startRes = await HardwareControls.startBackgroundFallService();
    expect(startRes).toHaveProperty('success');

    const status = await HardwareControls.getServiceStatus();
    expect(status).toHaveProperty('running');

    const stopRes = await HardwareControls.stopBackgroundFallService();
    expect(stopRes).toHaveProperty('success');
  });

  it('provides safe web fallback for emergency haptics', async () => {
    const hapticRes = await HardwareControls.triggerEmergencyHaptics();
    expect(hapticRes.vibrating).toBe(true);
  });

  it('subscribes and cleans up volume key event listeners correctly', () => {
    const keyPressSpy = vi.fn();
    const unsubscribe = subscribeToVolumeKeys(keyPressSpy);

    // Dispatch synthetic CustomEvent simulating Android MainActivity bridge.eval
    window.dispatchEvent(
      new CustomEvent('volumeKeyPressed', { detail: { key: 'UP' } })
    );
    expect(keyPressSpy).toHaveBeenCalledWith('UP');

    window.dispatchEvent(
      new CustomEvent('volumeKeyPressed', { detail: { key: 'DOWN' } })
    );
    expect(keyPressSpy).toHaveBeenCalledWith('DOWN');

    unsubscribe();

    // After unsubscribe, further events must not trigger callback
    window.dispatchEvent(
      new CustomEvent('volumeKeyPressed', { detail: { key: 'UP' } })
    );
    expect(keyPressSpy).toHaveBeenCalledTimes(2);
  });

  it('executes offline local AI vision fallback for both text and object modes', async () => {
    const textRes = await HardwareControls.analyzeImageOffline({
      imageBase64: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      mode: 'text',
    });
    expect(textRes.success).toBe(true);
    expect(textRes.text).toContain('El texto proviene');

    const objRes = await HardwareControls.analyzeImageOffline({
      imageBase64: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      mode: 'object',
    });
    expect(objRes.success).toBe(true);
    expect(objRes.text).toContain('Frente a la cámara');
  });

  it('validates checkOrSyncLocalModel behavior for Gemma 3 multimodal local model', async () => {
    const syncRes = await HardwareControls.checkOrSyncLocalModel({
      modelId: 'gemma-3-multimodal-int4',
      version: '1.0.0',
      downloadUrl: 'http://localhost:3000/public/models/gemma-3-multimodal-int4.task',
    });
    expect(syncRes).toHaveProperty('status');
    expect(syncRes.status).toBe('ready');
    expect(syncRes.modelId).toBe('gemma-3-multimodal-int4');
    expect(syncRes.version).toBe('1.0.0');
    expect(syncRes.filePath).toContain('.task');
  });
});
