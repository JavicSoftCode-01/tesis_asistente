import React, { createContext, useContext, useState, useEffect } from 'react';
import { ensureSinglePrimary } from '../../utils/primaryContact';
import { Capacitor } from '@capacitor/core';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';
import { globalFallDetector } from '../core/sensors/InertialFallDetector';
import { HardwareControls, subscribeToVolumeKeys } from '../core/hardware/HardwareControls';
import { LOCAL_GEMMA3_MODEL_CONFIG } from '../config/api';
import {
  buildContactsFallbackPayload,
  createBackendContact,
  deleteBackendContact,
  fetchBackendContacts,
  getSosApiBaseUrl,
  getStoredJwtToken,
  loginWithGoogleSub,
  setStoredJwtToken,
  syncContactsToBackend,
  updateBackendContact,
} from '../core/api/sosApi';

export interface EmergencyContact {
  id: string;
  backendId?: string;
  name: string;
  relationship: string;
  phone: string;
  email: string;
  notifyBy: 'email' | 'whatsapp' | 'sms';
  isPrimary: boolean;
  isDeleted?: boolean;
}

export interface HistorySession {
  id: string;
  type: 'detection' | 'scanner';
  title: string;
  dateGroup: 'HOY' | 'AYER' | 'ANTERIORES';
  timeRange: string;
  countDetail: string;
  status: 'Finalizada' | 'Sin conexión' | 'En curso';
}

export interface HistoryAlert {
  id: string;
  timestamp: string;
  dateGroup: 'HOY' | 'AYER' | 'ANTERIORES';
  contactsNotifiedCount: number;
  severity: 'Alta' | 'Media';
  location: string;
  coords: { lat: number; lng: number };
}

interface AppContextType {
  // User state
  userName: string;
  userEmail: string;
  isLoggedIn: boolean;
  login: (email: string, name?: string) => void;
  logout: () => void;
  
  // Settings
  speechRate: number;
  setSpeechRate: (rate: number) => void;
  wakeWord: string;
  setWakeWord: (word: string) => void;
  vibrateEnabled: boolean;
  setVibrateEnabled: (v: boolean) => void;
  
  // Contacts CRUD
  contacts: EmergencyContact[];
  addContact: (c: Omit<EmergencyContact, 'id'>) => void;
  updateContact: (id: string, c: Partial<EmergencyContact>) => void;
  deleteContact: (id: string) => void;
  setPrimaryContact: (id: string) => void;

  // History
  sessions: HistorySession[];
  alerts: HistoryAlert[];
  addAlertRecord: (location: string) => void;

  // Global Local Model Sync State (Gemma 4 26B-A4B)
  localModelStatus: 'checking' | 'downloading' | 'ready' | 'missing' | 'unreachable';
  localModelProgress: number;

  // Global Audio / Feedback triggers
  speakAnnouncement: (text: string) => Promise<void>;
  triggerFieldFeedback: (fieldName?: string) => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // 1. User state con persistencia local real
  const [userName, setUserName] = useState<string>(() => {
    return localStorage.getItem('asistente_user_name') || '';
  });
  const [userEmail, setUserEmail] = useState<string>(() => {
    return localStorage.getItem('asistente_user_email') || '';
  });
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    return localStorage.getItem('asistente_is_logged_in') === 'true';
  });

  // 2. Settings con persistencia
  const [speechRate, setSpeechRateState] = useState<number>(() => {
    const saved = localStorage.getItem('asistente_speech_rate');
    return saved ? parseFloat(saved) : 1.0;
  });
  const [wakeWord, setWakeWordState] = useState<string>(() => {
    return localStorage.getItem('asistente_wake_word') || 'Asistente';
  });
  const [vibrateEnabled, setVibrateEnabledState] = useState<boolean>(() => {
    const saved = localStorage.getItem('asistente_vibrate_enabled');
    return saved !== null ? saved === 'true' : true;
  });

  // 3. Contactos reales (inicialmente vacíos o los que el usuario guarde)
  // Al cargar se corrige la regla de un solo principal (el efecto de abajo guarda la corrección)
  const [contacts, setContacts] = useState<EmergencyContact[]>(() => {
    try {
      const saved = localStorage.getItem('asistente_contacts_v1');
      return saved ? ensureSinglePrimary(JSON.parse(saved) as EmergencyContact[]) : [];
    } catch {
      return [];
    }
  });

  // 4. Historial real (inicialmente vacío o el que el usuario genere)
  const [sessions] = useState<HistorySession[]>(() => {
    try {
      const saved = localStorage.getItem('asistente_sessions_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [alerts, setAlerts] = useState<HistoryAlert[]>(() => {
    try {
      const saved = localStorage.getItem('asistente_alerts_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [localModelStatus, setLocalModelStatus] = useState<
    'checking' | 'downloading' | 'ready' | 'missing' | 'unreachable'
  >('checking');
  const [localModelProgress, setLocalModelProgress] = useState<number>(0);

  // Guardar en almacenamiento del teléfono automáticamente
  // Aplicar la velocidad de voz y la vibración guardadas al motor global al iniciar la app
  useEffect(() => {
    globalVoiceEngine.setSpeechRate(speechRate);
    globalVoiceEngine.setVibrationEnabled(vibrateEnabled);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    localStorage.setItem('asistente_contacts_v1', JSON.stringify(contacts));
  }, [contacts]);

  useEffect(() => {
    localStorage.setItem('asistente_sessions_v1', JSON.stringify(sessions));
  }, [sessions]);

  useEffect(() => {
    localStorage.setItem('asistente_alerts_v1', JSON.stringify(alerts));
  }, [alerts]);

  const setVibrateEnabled = (v: boolean) => {
    setVibrateEnabledState(v);
    localStorage.setItem('asistente_vibrate_enabled', String(v));
    globalVoiceEngine.setVibrationEnabled(v);
  };

  // Sync settings with voice engine
  const setSpeechRate = (rate: number) => {
    setSpeechRateState(rate);
    localStorage.setItem('asistente_speech_rate', String(rate));
    globalVoiceEngine.setSpeechRate(rate);
  };

  const setWakeWord = (word: string) => {
    setWakeWordState(word);
    localStorage.setItem('asistente_wake_word', word);
    globalVoiceEngine.setWakeWord(word);
  };

  // 5. Inicialización global al abrir la app (desde Login / Registro / Inicio):
  // - Solicita permisos nativos (Notificaciones, Cámara, Sensores)
  // - Limpia modelos viejos (Gemma 3 / antiguos) y descarga Gemma 4 26B-A4B globalmente
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      setLocalModelStatus('ready');
      setLocalModelProgress(100);
      return;
    }

    let progressInterval: ReturnType<typeof setInterval> | null = null;
    let syncSub: any = null;

    const bootstrapStartupModelAndPermissions = async () => {
      try {
        await HardwareControls.requestStartupPermissions().catch(() => {});

        syncSub = await HardwareControls.addListener('localModelSyncComplete', (evt) => {
          if (evt.success) {
            setLocalModelStatus('ready');
            setLocalModelProgress(100);
          }
        });

        const syncRes = await HardwareControls.checkOrSyncLocalModel({
          modelId: LOCAL_GEMMA3_MODEL_CONFIG.modelId,
          version: LOCAL_GEMMA3_MODEL_CONFIG.version,
          fileName: LOCAL_GEMMA3_MODEL_CONFIG.fileName,
          mmprojFileName: LOCAL_GEMMA3_MODEL_CONFIG.mmprojFileName,
          downloadUrls: LOCAL_GEMMA3_MODEL_CONFIG.downloadUrls,
          mmprojUrls: LOCAL_GEMMA3_MODEL_CONFIG.mmprojUrls,
        });

        setLocalModelStatus(syncRes.status);
        if (syncRes.status === 'ready') {
          setLocalModelProgress(100);
        } else if (syncRes.status === 'downloading') {
          setLocalModelProgress(syncRes.progressPercent || 1);
          progressInterval = setInterval(async () => {
            try {
              const prog = await HardwareControls.getLocalModelDownloadProgress();
              setLocalModelProgress(prog.progressPercent || 0);
              if (prog.status === 'ready') {
                setLocalModelStatus('ready');
                setLocalModelProgress(100);
                if (progressInterval) clearInterval(progressInterval);
              } else if (prog.status === 'missing') {
                setLocalModelStatus('missing');
                if (progressInterval) clearInterval(progressInterval);
              }
            } catch {}
          }, 3000);
        }
      } catch (err) {
        console.warn('[Startup Model Sync] Error verificando modelo local:', err);
      }
    };

    const startupTimer = setTimeout(bootstrapStartupModelAndPermissions, 1200);
    const handleOnlineRetry = () => {
      bootstrapStartupModelAndPermissions();
    };
    window.addEventListener('online', handleOnlineRetry);

    return () => {
      clearTimeout(startupTimer);
      window.removeEventListener('online', handleOnlineRetry);
      if (progressInterval) clearInterval(progressInterval);
      if (syncSub && syncSub.remove) syncSub.remove();
    };
  }, []);

  // Start fall detector and native background service whenever user is logged in (con o sin contactos)
  useEffect(() => {
    if (!isLoggedIn) {
      globalFallDetector.stop();
      if (Capacitor.isNativePlatform()) {
        HardwareControls.stopBackgroundFallService().catch(() => {});
        HardwareControls.syncSosNativeConfig({
          apiBaseUrl: getSosApiBaseUrl(),
          jwtToken: '',
          contactsJson: '[]',
        }).catch(() => {});
      }
      return;
    }

    const token = getStoredJwtToken();
    if (!token && userEmail) {
      const savedGoogleSub = localStorage.getItem('asistente_google_sub');
      if (savedGoogleSub) {
        void loginWithGoogleSub(
          savedGoogleSub,
          userEmail,
          userName || userEmail.split('@')[0]
        ).then((res) => {
          if (res.ok && res.token) {
            void fetchBackendContacts(res.token).then((dbList) => {
              if (dbList && dbList.length > 0) {
                setContacts(ensureSinglePrimary(dbList));
              } else if (contacts.length > 0) {
                void syncContactsToBackend(contacts, res.token);
              }
            });
          }
        });
      }
    } else if (token && contacts.length === 0) {
      void fetchBackendContacts(token).then((dbList) => {
        if (dbList && dbList.length > 0) {
          setContacts(ensureSinglePrimary(dbList));
        }
      });
    }
    const contactsPayload = buildContactsFallbackPayload(contacts);
    if (Capacitor.isNativePlatform()) {
      HardwareControls.syncSosNativeConfig({
        apiBaseUrl: getSosApiBaseUrl(),
        jwtToken: token,
        userEmail,
        userName,
        contactsJson: JSON.stringify(contactsPayload),
      }).catch(() => {});
    }
    if (token && contactsPayload.length > 0) {
      void syncContactsToBackend(contacts, token);
    }

    globalFallDetector.setCallback((evt) => {
      addAlertRecord(`Caída real detectada (${evt.accelerationG.toFixed(1)}G)`);
      window.dispatchEvent(
        new CustomEvent('webFallDetected', {
          detail: { accelG: evt.accelerationG, gyroRad: evt.angularVelocityRad },
        })
      );
    });
    globalFallDetector.start();

    if (Capacitor.isNativePlatform()) {
      HardwareControls.startBackgroundFallService().catch((e) =>
        console.warn('Could not start native fall service:', e)
      );
    }

    const unsubKeys = subscribeToVolumeKeys((key) => {
      console.log('[Native Hardware] Volume key pressed:', key);
      if (key === 'DOWN') {
        globalVoiceEngine.triggerHapticVibration(100);
      } else if (key === 'UP') {
        globalVoiceEngine.triggerHapticVibration(50);
      }
    });

    const handleNativeFall = (e: Event) => {
      const customEvt = e as CustomEvent<{ accelG: number }>;
      console.warn('[Native Hardware] Fall detected by background service:', customEvt.detail);
      addAlertRecord(`Caída real detectada (${customEvt.detail?.accelG?.toFixed(1) ?? '3.5'}G)`);
    };

    window.addEventListener('nativeFallDetected', handleNativeFall);

    return () => {
      globalFallDetector.stop();
      unsubKeys();
      window.removeEventListener('nativeFallDetected', handleNativeFall);
    };
  }, [isLoggedIn, contacts]);

  const login = (email: string, name?: string) => {
    const finalName = name || email.split('@')[0] || 'Usuario';
    setUserEmail(email);
    setUserName(finalName);
    setIsLoggedIn(true);
    localStorage.setItem('asistente_user_email', email);
    localStorage.setItem('asistente_user_name', finalName);
    localStorage.setItem('asistente_is_logged_in', 'true');

    const token = getStoredJwtToken();
    if (token) {
      void fetchBackendContacts(token).then((dbList) => {
        if (dbList) {
          setContacts(ensureSinglePrimary(dbList));
        }
      });
    }
  };

  const logout = () => {
    setIsLoggedIn(false);
    setContacts([]);
    localStorage.setItem('asistente_is_logged_in', 'false');
    localStorage.removeItem('asistente_contacts_v1');
    localStorage.removeItem('asistente_google_sub');
    setStoredJwtToken('');
    if (Capacitor.isNativePlatform()) {
      HardwareControls.stopFallAlarm().catch(() => {});
      HardwareControls.syncSosNativeConfig({
        apiBaseUrl: getSosApiBaseUrl(),
        jwtToken: '',
        userEmail: '',
        userName: '',
        contactsJson: '[]',
      }).catch(() => {});
    }
  };

  // Regla en todas las operaciones: siempre exactamente un contacto principal (ensureSinglePrimary).
  // - Agregar con isPrimary: true → pasa a ser EL principal; con false → principal solo si no hay otro.
  const addContact = (c: Omit<EmergencyContact, 'id'>) => {
    const newId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setContacts((prev) =>
      ensureSinglePrimary(
        [...prev, { ...c, id: newId, isPrimary: false, isDeleted: false }],
        c.isPrimary ? newId : undefined
      )
    );
    void createBackendContact(c).then((backendId) => {
      if (backendId) {
        setContacts((prev) =>
          prev.map((item) => (item.id === newId ? { ...item, backendId } : item))
        );
      }
    });
  };

  const updateContact = (id: string, updated: Partial<EmergencyContact>) => {
    const target = contacts.find((item) => item.id === id);
    setContacts((prev) =>
      ensureSinglePrimary(
        prev.map((item) => (item.id === id ? { ...item, ...updated } : item)),
        updated.isPrimary ? id : undefined
      )
    );
    if (target?.backendId) {
      void updateBackendContact(target.backendId, updated);
    }
  };

  // Soft delete; si era el principal, el primer alternativo pasa a principal
  const deleteContact = (id: string) => {
    const target = contacts.find((item) => item.id === id);
    setContacts((prev) =>
      ensureSinglePrimary(
        prev.map((item) => (item.id === id ? { ...item, isDeleted: true, isPrimary: false } : item))
      )
    );
    if (target?.backendId) {
      void deleteBackendContact(target.backendId);
    }
  };

  const setPrimaryContact = (id: string) => {
    const target = contacts.find((item) => item.id === id);
    setContacts((prev) => ensureSinglePrimary(prev, id));
    if (target?.backendId) {
      void updateBackendContact(target.backendId, { isPrimary: true });
    }
  };

  const addAlertRecord = (location: string) => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    const newAlert: HistoryAlert = {
      id: 'a_' + Date.now(),
      timestamp: timeStr,
      dateGroup: 'HOY',
      contactsNotifiedCount: contacts.filter((c) => !c.isDeleted).length,
      severity: 'Alta',
      location,
      coords: { lat: -2.1497, lng: -79.6036 },
    };
    setAlerts((prev) => [newAlert, ...prev]);
  };

  const speakAnnouncement = async (text: string) => {
    if (vibrateEnabled) {
      globalVoiceEngine.triggerHapticVibration(80);
    }
    await globalVoiceEngine.playSoftBeep(880, 150);
    await globalVoiceEngine.speak(text);
  };

  const triggerFieldFeedback = async (_fieldName?: string) => {
    if (vibrateEnabled) {
      globalVoiceEngine.triggerHapticVibration(50);
    }
    // No hablar por voz al enfocar; TalkBack se encarga de la lectura nativa accesible
  };

  return (
    <AppContext.Provider
      value={{
        userName,
        userEmail,
        isLoggedIn,
        login,
        logout,
        speechRate,
        setSpeechRate,
        wakeWord,
        setWakeWord,
        vibrateEnabled,
        setVibrateEnabled,
        contacts,
        addContact,
        updateContact,
        deleteContact,
        setPrimaryContact,
        sessions,
        alerts,
        addAlertRecord,
        localModelStatus,
        localModelProgress,
        speakAnnouncement,
        triggerFieldFeedback,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
