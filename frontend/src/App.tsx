import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { ToastProvider } from './context/ToastContext';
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
import { rutasAdmin, SoloUsuarioRoute } from './pages/admin/AdminRoutes';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isLoggedIn } = useApp();
  if (!isLoggedIn) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isLoggedIn } = useApp();
  if (isLoggedIn) {
    return <Navigate to="/inicio" replace />;
  }
  return <>{children}</>;
};

const RootRedirect: React.FC = () => {
  const { isLoggedIn } = useApp();
  return <Navigate to={isLoggedIn ? '/inicio' : '/login'} replace />;
};

const FallEventNavigator: React.FC = () => {
  const navigate = useNavigate();
  const { isLoggedIn } = useApp();

  useEffect(() => {
    if (!isLoggedIn) return;
    const onNativeFall = (e: Event) => {
      const detail = (e as CustomEvent<{ accelG?: number; gyroRad?: number }>).detail;
      const params = new URLSearchParams({
        motivo: 'CAIDA_GIROSCOPIO',
        nativeAlarm: '1',
        accelG: String(detail?.accelG ?? 3.5),
        gyroRad: String(detail?.gyroRad ?? 3.0),
      });
      navigate(`/sos?${params.toString()}`);
    };
    const onWebFall = (e: Event) => {
      const detail = (e as CustomEvent<{ accelG?: number; gyroRad?: number }>).detail;
      const params = new URLSearchParams({
        motivo: 'CAIDA_GIROSCOPIO',
        accelG: String(detail?.accelG ?? 3.5),
        gyroRad: String(detail?.gyroRad ?? 3.0),
      });
      navigate(`/sos?${params.toString()}`);
    };
    window.addEventListener('nativeFallDetected', onNativeFall);
    window.addEventListener('webFallDetected', onWebFall);
    return () => {
      window.removeEventListener('nativeFallDetected', onNativeFall);
      window.removeEventListener('webFallDetected', onWebFall);
    };
  }, [isLoggedIn, navigate]);

  return null;
};

const AppRoutes: React.FC = () => {
  return (
    <BrowserRouter>
      <FallEventNavigator />
      <Routes>
        {/* Raíz redirige según estado de sesión */}
        <Route path="/" element={<RootRedirect />} />

        {/* Rutas de autenticación públicas */}
        <Route
          path="/login"
          element={
            <PublicRoute>
              <LoginScreen />
            </PublicRoute>
          }
        />
        <Route
          path="/registro"
          element={
            <PublicRoute>
              <RegisterStep1Screen />
            </PublicRoute>
          }
        />
        <Route
          path="/registro-contacto"
          element={
            <PublicRoute>
              <RegisterStep2EmergencyScreen />
            </PublicRoute>
          }
        />

        {/* Flujos de emergencia (siempre accesibles) */}
        <Route path="/sos" element={<SendingAlertScreen />} />
        <Route path="/alerta-enviada" element={<AlertSentScreen />} />

        {/* Aplicación principal protegida (requiere login) */}
        <Route
          element={
            <ProtectedRoute>
              <SoloUsuarioRoute>
                <AppLayout />
              </SoloUsuarioRoute>
            </ProtectedRoute>
          }
        >
          <Route path="/inicio" element={<HomeScreen />} />
          <Route path="/deteccion" element={<ObjectDetectionScreen />} />
          <Route path="/escaner" element={<VisualScannerScreen />} />
          <Route path="/contactos" element={<ContactsCrudScreen />} />
          <Route path="/ajustes" element={<SettingsScreen />} />
          <Route path="/practica-voz" element={<VoicePracticeScreen />} />
          <Route path="/historial" element={<HistoryScreen />} />
        </Route>

        {/* Panel administrativo (solo rol ADMIN) */}
        {rutasAdmin}

        {/* Fallback */}
        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </BrowserRouter>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <ToastProvider>
        {/* Auto-Update Modal activo en toda la app */}
        <UpdateNotificationModal />
        <AppRoutes />
      </ToastProvider>
    </AppProvider>
  );
};

export default App;
