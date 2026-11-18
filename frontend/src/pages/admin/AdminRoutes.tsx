/** Rutas y guardas por rol del Panel Administrativo (CU02, CU17). */
import React from 'react';
import { Navigate, Route } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { esAdmin } from './esAdmin';
import { AdminLayout } from './AdminLayout';
import { ResumenScreen } from './ResumenScreen';
import { AuditoriaScreen } from './AuditoriaScreen';
import { ComentariosScreen } from './ComentariosScreen';
import { ErroresScreen } from './ErroresScreen';
import { ErrorDetalleScreen } from './ErrorDetalleScreen';
import { CuentaScreen } from './CuentaScreen';

/** Solo el administrador; un usuario normal vuelve a /inicio. */
export const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isLoggedIn, userEmail, userRole } = useApp();
  if (!isLoggedIn) return <Navigate to="/login" replace />;
  if (!esAdmin({ correo: userEmail, rol: userRole })) return <Navigate to="/inicio" replace />;
  return <>{children}</>;
};

/** Solo usuarios normales; el administrador vuelve a /admin (Resumen). */
export const SoloUsuarioRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { userEmail, userRole } = useApp();
  if (esAdmin({ correo: userEmail, rol: userRole })) return <Navigate to="/admin" replace />;
  return <>{children}</>;
};

export const rutasAdmin = (
  <Route
    path="/admin"
    element={
      <AdminRoute>
        <AdminLayout />
      </AdminRoute>
    }
  >
    <Route index element={<ResumenScreen />} />
    <Route path="auditoria" element={<AuditoriaScreen />} />
    <Route path="comentarios" element={<ComentariosScreen />} />
    <Route path="errores" element={<ErroresScreen />} />
    <Route path="errores/:id" element={<ErrorDetalleScreen />} />
    <Route path="cuenta" element={<CuentaScreen />} />
    <Route path="*" element={<Navigate to="/admin" replace />} />
  </Route>
);
