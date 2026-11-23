import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { loadAlerts, saveAlerts, migrateLegacyAlerts } from '../core/history/alertHistory';
import { recoverOrphanSession } from '../core/history/sessionHistory';
import { ensureSinglePrimary } from '../../utils/primaryContact';
import { Capacitor } from '@capacitor/core';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';
import { globalFallDetector } from '../core/sensors/InertialFallDetector';
import { HardwareControls, subscribeToVolumeKeys } from '../core/hardware/HardwareControls';
import { LOCAL_VISION_MODEL_CONFIG } from '../config/api';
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
import {
  activarReporteDeErrores,
  cerrarSesionApp,
  guardarCredenciales,
  iniciarSesionApp,
  leerRol,
  leerToken,
  registrarSos,
  ubicacionDisponible,
} from '../core/backend/sesionBackend';

/** Credenciales del backend obtenidas en el login (ausentes en modo sin conexión). */
export interface CredencialesBackend {
  token: string;
  rol: string | null;
}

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

export interface HistoryAlert {
  id: string;
  /** Fecha y hora completas (ISO 8601). Las alertas viejas no la tienen → grupo "Anteriores". */
  fecha?: string;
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
  /** Rol devuelto por el backend (null si se entró sin conexión) */
  userRole: string | null;
  login: (email: string, name?: string, credenciales?: CredencialesBackend) => void;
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
  /** true mientras se descargan los contactos del backend (para no leer una lista vacía). */
  contactsLoading: boolean;

  // History (las sesiones viven en core/history/sessionHistory.ts)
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
  const [userRole, setUserRole] = useState<string | null>(() => (leerToken() ? leerRol() : null));

  // Registro de errores de la app y sesión en el backend al abrir la app (en segundo plano)
  useEffect(() => {
    activarReporteDeErrores();
    if (localStorage.getItem('asistente_is_logged_in') === 'true') void iniciarSesionApp();
  }, []);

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

  // 4. Alertas del historial, separadas por usuario (asistente_alerts_v2::<correo>).
  // Las sesiones se registran aparte en core/history/sessionHistory.ts.
  const [alerts, setAlerts] = useState<HistoryAlert[]>(() => {
    if (localStorage.getItem('asistente_is_logged_in') !== 'true') return [];
    const email = localStorage.getItem('asistente_user_email') || '';
    migrateLegacyAlerts<HistoryAlert>(email);
    return loadAlerts<HistoryAlert>(email);
  });
  const userEmailRef = useRef(userEmail);
  userEmailRef.current = userEmail;

  // Descargas de contactos del backend en curso (puede haber más de una a la vez)
  const [contactsLoading, setContactsLoading] = useState(false);
  const contactsFetchesRef = useRef(0);
  const trackContactsFetch = <T,>(p: Promise<T>): Promise<T> => {
    contactsFetchesRef.current++;
    setContactsLoading(true);
    return p.finally(() => {
      contactsFetchesRef.current = Math.max(0, contactsFetchesRef.current - 1);
      if (contactsFetchesRef.current === 0) setContactsLoading(false);
    });
  };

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

  // Al iniciar sesión (o al abrir la app ya con sesión): migrar alertas viejas a la clave del
  // usuario, cargar SOLO sus alertas y cerrar como "Interrumpida" una sesión que quedó abierta.
  useEffect(() => {
    if (!isLoggedIn || !userEmail) {
      setAlerts([]);
      return;
    }
    migrateLegacyAlerts<HistoryAlert>(userEmail);
    recoverOrphanSession(userEmail);
    setAlerts(loadAlerts<HistoryAlert>(userEmail));
  }, [isLoggedIn, userEmail]);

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
  // - Limpia residuos .gguf heredados y confirma disponibilidad del motor ML Kit embebido
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      setLocalModelStatus('ready');
      setLocalModelProgress(100);
      return;
    }

    const bootstrapStartupModelAndPermissions = async () => {
      try {
        await HardwareControls.requestStartupPermissions().catch(() => {});

        const syncRes = await HardwareControls.checkOrSyncLocalModel({
          modelId: LOCAL_VISION_MODEL_CONFIG.modelId,
          version: LOCAL_VISION_MODEL_CONFIG.version,
        });

        setLocalModelStatus(syncRes.status);
        setLocalModelProgress(syncRes.status === 'ready' ? 100 : syncRes.progressPercent || 0);
      } catch (err) {
        console.warn('[Startup Model Sync] Error verificando motor local:', err);
      }
    };

    const startupTimer = setTimeout(bootstrapStartupModelAndPermissions, 1200);
    return () => {
      clearTimeout(startupTimer);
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
        void trackContactsFetch(
          loginWithGoogleSub(savedGoogleSub, userEmail, userName || userEmail.split('@')[0])
        ).then((res) => {
          if (res.ok && res.token) {
            void trackContactsFetch(fetchBackendContacts(res.token)).then((dbList) => {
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
      void trackContactsFetch(fetchBackendContacts(token)).then((dbList) => {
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

  const login = (email: string, name?: string, credenciales?: CredencialesBackend) => {
    const finalName = name || email.split('@')[0] || 'Usuario';
    const effectiveToken = credenciales?.token || getStoredJwtToken() || null;
    guardarCredenciales(effectiveToken, credenciales?.rol ?? null);
    setUserRole(credenciales?.rol ?? null);
    setUserEmail(email);
    setUserName(finalName);
    setIsLoggedIn(true);
    localStorage.setItem('asistente_user_email', email);
    localStorage.setItem('asistente_user_name', finalName);
    localStorage.setItem('asistente_is_logged_in', 'true');
    const token = getStoredJwtToken();
    if (token) {
      void trackContactsFetch(fetchBackendContacts(token)).then((dbList) => {
        if (dbList) {
          setContacts(ensureSinglePrimary(dbList));
        }
      });
    }
    void iniciarSesionApp();
  };

  const logout = () => {
    cerrarSesionApp();
    guardarCredenciales(null, null);
    setUserRole(null);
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
      fecha: now.toISOString(),
      timestamp: timeStr,
      dateGroup: 'HOY',
      contactsNotifiedCount: contacts.filter((c) => !c.isDeleted).length,
      severity: 'Alta',
      location,
      coords: { lat: -2.1497, lng: -79.6036 },
    };
    // Se guarda directo en la clave del usuario actual (nunca en la de otro usuario)
    const email = userEmailRef.current;
    const next = [newAlert, ...loadAlerts<HistoryAlert>(email)];
    saveAlerts(email, next);
    setAlerts(next);
    // CU16: registro de la alerta en el backend (sin coordenadas; no bloquea la alerta)
    void ubicacionDisponible()
      .then((gps) => registrarSos(gps, newAlert.contactsNotifiedCount))
      .catch(() => {});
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
        userRole,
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
        contactsLoading,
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
