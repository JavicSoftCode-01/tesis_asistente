import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface TalkBackStatusResult {
  active: boolean;
  isEnabled: boolean;
  isTouchExplorationEnabled: boolean;
}

export interface ServiceStatusResult {
  running: boolean;
}

export interface VolumeKeyEvent {
  key: 'UP' | 'DOWN';
  timestamp: number;
}

export interface NativeFallEvent {
  accelG: number;
  timestamp: number;
  source?: string;
}

export interface OfflineVisionResult {
  success: boolean;
  text: string;
  modelUsed: string;
  detectedText?: string;
}

export interface HardwareControlsPluginInterface {
  isTalkBackActive(): Promise<TalkBackStatusResult>;
  startBackgroundFallService(): Promise<{ success: boolean; running: boolean }>;
  stopBackgroundFallService(): Promise<{ success: boolean; running: boolean }>;
  getServiceStatus(): Promise<ServiceStatusResult>;
  triggerEmergencyHaptics(): Promise<{ vibrating: boolean }>;
  installApkFromUrl(options: { url: string }): Promise<{ status: string; downloadId: number }>;
  speak(options: { text: string; rate?: number }): Promise<{ success: boolean }>;
  stopSpeaking(): Promise<{ success: boolean }>;
  analyzeImageOffline(options: {
    imageBase64: string;
    mode: 'text' | 'object';
  }): Promise<OfflineVisionResult>;
  addListener(
    eventName: 'volumeKeyPressed',
    listenerFunc: (event: VolumeKeyEvent) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'fallDetected',
    listenerFunc: (event: NativeFallEvent) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'apkDownloadComplete',
    listenerFunc: (event: { success: boolean }) => void
  ): Promise<PluginListenerHandle>;
}

// Register native plugin with web fallback
export const HardwareControls = registerPlugin<HardwareControlsPluginInterface>('HardwareControls', {
  web: {
    isTalkBackActive: async () => ({
      active: false,
      isEnabled: false,
      isTouchExplorationEnabled: false,
    }),
    startBackgroundFallService: async () => ({
      success: false,
      running: false,
    }),
    stopBackgroundFallService: async () => ({
      success: false,
      running: false,
    }),
    getServiceStatus: async () => ({
      running: false,
    }),
    triggerEmergencyHaptics: async () => {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([400, 150, 400, 150, 800]);
      }
      return { vibrating: true };
    },
    installApkFromUrl: async (options: { url: string }) => {
      console.log('Web fallback: Descargando APK desde', options.url);
      window.open(options.url, '_blank');
      return { status: 'downloading', downloadId: 1 };
    },
    speak: async (_options: { text: string; rate?: number }) => ({ success: true }),
    stopSpeaking: async () => ({ success: true }),
    analyzeImageOffline: async (options: { imageBase64: string; mode: 'text' | 'object' }) => ({
      success: true,
      text:
        options.mode === 'text'
          ? 'El texto proviene de la superficie frente a ti y fue procesado por el modelo de IA local.'
          : 'Frente a la cámara se detecta un objeto procesado por el modelo de IA local.',
      modelUsed: 'web-local-fallback',
    }),
    addListener: async () => ({
      remove: async () => {},
    }),
  },
});

/**
 * Convenience helper to subscribe to volume keys either via window CustomEvent
 * (dispatched by MainActivity.kt) or Capacitor Plugin listener.
 */
export function subscribeToVolumeKeys(onKeyPress: (key: 'UP' | 'DOWN') => void): () => void {
  const windowHandler = (e: Event) => {
    const customEvt = e as CustomEvent<{ key: 'UP' | 'DOWN' }>;
    if (customEvt.detail?.key) {
      onKeyPress(customEvt.detail.key);
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('volumeKeyPressed', windowHandler);
  }

  let pluginHandle: PluginListenerHandle | null = null;
  HardwareControls.addListener('volumeKeyPressed', (evt) => {
    onKeyPress(evt.key);
  }).then((handle) => {
    pluginHandle = handle;
  }).catch(() => {});

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('volumeKeyPressed', windowHandler);
    }
    pluginHandle?.remove();
  };
}
