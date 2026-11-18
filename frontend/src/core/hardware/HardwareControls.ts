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
  gyroRad?: number;
  timestamp: number;
  source?: string;
}

export interface OfflineVisionResult {
  success: boolean;
  text: string;
  modelUsed: string;
  detectedText?: string;
}

export interface InternetStatusResult {
  online: boolean;
  hasWifi: boolean;
  hasCellular: boolean;
}

export interface LocalModelSyncResult {
  status: 'ready' | 'downloading' | 'missing' | 'unreachable';
  modelId?: string;
  version?: string;
  filePath?: string;
  mmprojPath?: string;
  fileSizeBytes?: number;
  downloadId?: number;
  progressPercent?: number;
  message?: string;
}

export interface FallSensorDiagnostics {
  serviceRunning: boolean;
  hasAccelerometer: boolean;
  hasGyroscope: boolean;
  ignoringBattery: boolean;
  canDrawOverlays: boolean;
  hasSosToken: boolean;
}

export interface HardwareControlsPluginInterface {
  isTalkBackActive(): Promise<TalkBackStatusResult>;
  requestStartupPermissions(): Promise<{ granted: boolean }>;
  startBackgroundFallService(): Promise<{ success: boolean; running: boolean }>;
  stopBackgroundFallService(): Promise<{ success: boolean; running: boolean }>;
  syncSosNativeConfig(options: {
    apiBaseUrl?: string;
    jwtToken?: string;
    userEmail?: string;
    userName?: string;
    contactsJson?: string;
  }): Promise<{ synced: boolean }>;
  stopFallAlarm(): Promise<{ stopped: boolean }>;
  triggerTestFallAlarm(): Promise<{ triggered: boolean }>;
  getFallSensorDiagnostics(): Promise<FallSensorDiagnostics>;
  getServiceStatus(): Promise<ServiceStatusResult>;
  triggerEmergencyHaptics(): Promise<{ vibrating: boolean }>;
  installApkFromUrl(options: { url: string }): Promise<{ status: string; downloadId: number }>;
  checkOrSyncLocalModel(options: {
    modelId?: string;
    version?: string;
    downloadUrls?: string[];
    mmprojUrls?: string[];
    fileName?: string;
    mmprojFileName?: string;
    downloadUrl?: string;
  }): Promise<LocalModelSyncResult>;
  getLocalModelDownloadProgress(): Promise<{
    status: 'ready' | 'downloading' | 'missing' | 'paused';
    progressPercent: number;
    downloadedBytes: number;
    totalBytes: number;
  }>;
  speak(options: { text: string; rate?: number }): Promise<{ success: boolean }>;
  stopSpeaking(): Promise<{ success: boolean }>;
  checkInternetStatus(): Promise<InternetStatusResult>;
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
  addListener(
    eventName: 'localModelSyncComplete',
    listenerFunc: (event: { success: boolean; modelId: string; version: string }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'fallDispatched',
    listenerFunc: (event: { payload: string }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'fallAlarmStopped',
    listenerFunc: (event: { alreadyDispatched: boolean }) => void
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
    requestStartupPermissions: async () => ({ granted: true }),
    startBackgroundFallService: async () => ({
      success: false,
      running: false,
    }),
    stopBackgroundFallService: async () => ({
      success: false,
      running: false,
    }),
    syncSosNativeConfig: async () => ({ synced: true }),
    stopFallAlarm: async () => ({ stopped: true }),
    triggerTestFallAlarm: async () => ({ triggered: true }),
    getFallSensorDiagnostics: async () => ({
      serviceRunning: false,
      hasAccelerometer: typeof window !== 'undefined' && 'DeviceMotionEvent' in window,
      hasGyroscope: typeof window !== 'undefined' && 'DeviceMotionEvent' in window,
      ignoringBattery: true,
      canDrawOverlays: true,
      hasSosToken: Boolean(typeof localStorage !== 'undefined' && localStorage.getItem('asistente_jwt_token')),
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
    checkOrSyncLocalModel: async (options: {
      modelId?: string;
      version?: string;
      downloadUrls?: string[];
      mmprojUrls?: string[];
      fileName?: string;
      mmprojFileName?: string;
      downloadUrl?: string;
    }) => ({
      status: 'ready' as const,
      modelId: options.modelId || 'smolvlm2-500m-q8',
      version: options.version || '6.0.0',
      filePath: '/storage/emulated/0/Android/data/com.tesis.asistente/files/models/SmolVLM2-500M-Video-Instruct-Q8_0.gguf',
      mmprojPath: '/storage/emulated/0/Android/data/com.tesis.asistente/files/models/mmproj-SmolVLM2-500M-Video-Instruct-Q8_0.gguf',
      fileSizeBytes: 436808704,
      progressPercent: 100,
    }),
    getLocalModelDownloadProgress: async () => ({
      status: 'ready' as const,
      progressPercent: 100,
      downloadedBytes: 436808704,
      totalBytes: 436808704,
    }),
    speak: async (_options: { text: string; rate?: number }) => ({ success: true }),
    stopSpeaking: async () => ({ success: true }),
    checkInternetStatus: async () => ({
      online: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
      hasWifi: true,
      hasCellular: false,
    }),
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
 * Includes deduplication so a single physical press never triggers twice.
 */
export function subscribeToVolumeKeys(onKeyPress: (key: 'UP' | 'DOWN') => void): () => void {
  let lastKey: 'UP' | 'DOWN' | null = null;
  let lastDispatchedAt = 0;

  const emitOnce = (key: 'UP' | 'DOWN') => {
    const now = Date.now();
    // 90ms deduplica el eco simultáneo window+plugin de una misma pulsación sin bloquear doble toque rápido
    if (lastKey === key && now - lastDispatchedAt < 90) {
      return;
    }
    lastKey = key;
    lastDispatchedAt = now;
    onKeyPress(key);
  };

  const windowHandler = (e: Event) => {
    const customEvt = e as CustomEvent<{ key: 'UP' | 'DOWN' }>;
    if (customEvt.detail?.key) {
      emitOnce(customEvt.detail.key);
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('volumeKeyPressed', windowHandler);
  }

  let pluginHandle: PluginListenerHandle | null = null;
  HardwareControls.addListener('volumeKeyPressed', (evt) => {
    emitOnce(evt.key);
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
