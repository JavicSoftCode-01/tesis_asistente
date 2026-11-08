import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { AppLayout } from './components/AppLayout';
import { UpdateNotificationModal } from './components/UpdateNotificationModal';

import { LoginScreen } from './pages/LoginScreen';
import { RegisterStep1Screen } from './pages/RegisterStep1Screen';
import { RegisterStep2EmergencyScreen } from './pages/RegisterStep2EmergencyScreen';
import { HomeScreen } from './pages/HomeScreen';
import { ObjectDetectionScreen } from './pages/ObjectDetectionScreen';
import { VisualScannerScreen } from './pages/VisualScannerScreen';
import { SendingAlertScreen } from './pages/SendingAlertScreen';
import { AlertSentScreen } from './pages/AlertSentScreen';
import { ContactsCrudScreen } from './pages/ContactsCrudScreen';
import { SettingsScreen } from './pages/SettingsScreen';
import { VoicePracticeScreen } from './pages/VoicePracticeScreen';
import { HistoryScreen } from './pages/HistoryScreen';

export const App: React.FC = () => {
  return (
    <AppProvider>
      {/* Auto-Update Modal activo en toda la app */}
      <UpdateNotificationModal />
      <BrowserRouter>
        <Routes>
          {/* Public / Auth routes */}
          <Route path="/" element={<Navigate to="/inicio" replace />} />
          <Route path="/login" element={<LoginScreen />} />
          <Route path="/registro" element={<RegisterStep1Screen />} />
          <Route path="/registro-contacto" element={<RegisterStep2EmergencyScreen />} />

          {/* Emergency full-screen flows */}
          <Route path="/sos" element={<SendingAlertScreen />} />
          <Route path="/alerta-enviada" element={<AlertSentScreen />} />

          {/* Main App with persistent navigation layout */}
          <Route element={<AppLayout />}>
            <Route path="/inicio" element={<HomeScreen />} />
            <Route path="/deteccion" element={<ObjectDetectionScreen />} />
            <Route path="/escaner" element={<VisualScannerScreen />} />
            <Route path="/contactos" element={<ContactsCrudScreen />} />
            <Route path="/ajustes" element={<SettingsScreen />} />
            <Route path="/practica-voz" element={<VoicePracticeScreen />} />
            <Route path="/historial" element={<HistoryScreen />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/inicio" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
};

export default App;
