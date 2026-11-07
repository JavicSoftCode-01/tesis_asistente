import React, { createContext, useContext, useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';
import { globalFallDetector } from '../core/sensors/InertialFallDetector';
import { HardwareControls, subscribeToVolumeKeys } from '../core/hardware/HardwareControls';

export interface EmergencyContact {
  id: string;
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
  login: (email: string) => void;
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

  // Global Audio / Feedback triggers
  speakAnnouncement: (text: string) => Promise<void>;
  triggerFieldFeedback: (fieldName: string) => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [userName] = useState('Melanie');
  const [userEmail, setUserEmail] = useState('melanie.bermeo@gmail.com');
  const [isLoggedIn, setIsLoggedIn] = useState(true);

  // Settings
  const [speechRate, setSpeechRateState] = useState(1.0);
  const [wakeWord, setWakeWordState] = useState('Asistente');
  const [vibrateEnabled, setVibrateEnabled] = useState(true);

  // Initial contacts based on prototype
  const [contacts, setContacts] = useState<EmergencyContact[]>([
    {
      id: 'c1',
      name: 'Rosa Bermeo',
      relationship: 'Madre',
      phone: '0991234567',
      email: 'rosa.bermeo@gmail.com',
      notifyBy: 'email',
      isPrimary: true,
      isDeleted: false,
    },
    {
      id: 'c2',
      name: 'Carlos Bermeo',
      relationship: 'Hermano',
      phone: '0987654321',
      email: 'carlos@gmail.com',
      notifyBy: 'email',
      isPrimary: false,
      isDeleted: false,
    },
  ]);

  // Initial sessions & alerts history
  const [sessions] = useState<HistorySession[]>([
    {
      id: 's1',
      type: 'detection',
      title: 'Detección de objetos',
      dateGroup: 'HOY',
      timeRange: '18:05 – 18:31',
      countDetail: '32 detecciones',
      status: 'Finalizada',
    },
    {
      id: 's2',
      type: 'scanner',
      title: 'Escáner visual',
      dateGroup: 'HOY',
      timeRange: '11:20 – 11:22',
      countDetail: '1 lectura',
      status: 'Finalizada',
    },
    {
      id: 's3',
      type: 'detection',
      title: 'Detección de objetos',
      dateGroup: 'AYER',
      timeRange: '06:30 – 06:42',
      countDetail: '14 detecciones',
      status: 'Finalizada',
    },
    {
      id: 's4',
      type: 'scanner',
      title: 'Escáner visual',
      dateGroup: 'AYER',
      timeRange: '06:15 – 06:18',
      countDetail: '3 lecturas',
      status: 'Finalizada',
    },
  ]);

  const [alerts, setAlerts] = useState<HistoryAlert[]>([
    {
      id: 'a1',
      timestamp: '06:40',
      dateGroup: 'HOY',
      contactsNotifiedCount: 2,
      severity: 'Alta',
      location: 'Milagro, Guayas (-2.1497, -79.6036)',
      coords: { lat: -2.1497, lng: -79.6036 },
    },
  ]);

  // Sync settings with voice engine
  const setSpeechRate = (rate: number) => {
    setSpeechRateState(rate);
    globalVoiceEngine.setSpeechRate(rate);
  };

  const setWakeWord = (word: string) => {
    setWakeWordState(word);
    globalVoiceEngine.setWakeWord(word);
  };

  // Start fall detector and native background service on mount
  useEffect(() => {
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
      addAlertRecord(`Impacto detectado (${customEvt.detail?.accelG?.toFixed(1) ?? '3.5'}G)`);
      speakAnnouncement('¡Alerta! Caída detectada.');
    };

    window.addEventListener('nativeFallDetected', handleNativeFall);

    return () => {
      globalFallDetector.stop();
      unsubKeys();
      window.removeEventListener('nativeFallDetected', handleNativeFall);
    };
  }, []);

  const login = (email: string) => {
    setUserEmail(email);
    setIsLoggedIn(true);
  };

  const logout = () => {
    setIsLoggedIn(false);
  };

  const addContact = (c: Omit<EmergencyContact, 'id'>) => {
    const newId = 'c_' + Date.now();
    setContacts((prev) => [...prev, { ...c, id: newId, isDeleted: false }]);
  };

  const updateContact = (id: string, updated: Partial<EmergencyContact>) => {
    setContacts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updated } : item))
    );
  };

  const deleteContact = (id: string) => {
    // Soft delete
    setContacts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isDeleted: true } : item))
    );
  };

  const setPrimaryContact = (id: string) => {
    setContacts((prev) =>
      prev.map((item) => ({
        ...item,
        isPrimary: item.id === id,
      }))
    );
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

  const triggerFieldFeedback = async (fieldName: string) => {
    if (vibrateEnabled) {
      globalVoiceEngine.triggerHapticVibration(80);
    }
    await globalVoiceEngine.announceField(fieldName);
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
