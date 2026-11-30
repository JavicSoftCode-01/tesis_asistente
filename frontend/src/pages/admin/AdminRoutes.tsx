/** Rutas y guardas por rol del Panel Administrativo (CU02, CU17). */
import React, { Suspense, lazy } from 'react';
import { Navigate, Route } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { esAdmin } from './esAdmin';

// El panel solo lo abre el administrador: se carga aparte (chunk propio) para que no pese en
// el arranque de la app de los usuarios. Dentro del APK los archivos son locales: carga inmediata.
const AdminLayout = lazy(() => import('./AdminLayout').then((m) => ({ default: m.AdminLayout })));
const ResumenScreen = lazy(() => import('./ResumenScreen').then((m) => ({ default: m.ResumenScreen })));
const AuditoriaScreen = lazy(() =>
  import('./AuditoriaScreen').then((m) => ({ default: m.AuditoriaScreen }))
);
const ComentariosScreen = lazy(() =>
  import('./ComentariosScreen').then((m) => ({ default: m.ComentariosScreen }))
);
const ErroresScreen = lazy(() => import('./ErroresScreen').then((m) => ({ default: m.ErroresScreen })));
const ErrorDetalleScreen = lazy(() =>
  import('./ErrorDetalleScreen').then((m) => ({ default: m.ErrorDetalleScreen }))
);
const CuentaScreen = lazy(() => import('./CuentaScreen').then((m) => ({ default: m.CuentaScreen })));

/** Mientras se carga una pantalla del panel. */
const CargandoPanel: React.FC = () => (
  <p role="status" className="p-6 text-sm font-semibold text-[#586B7B]">
    Cargando panel…
  </p>
);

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
        <Suspense fallback={<CargandoPanel />}>
          <AdminLayout />
        </Suspense>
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
