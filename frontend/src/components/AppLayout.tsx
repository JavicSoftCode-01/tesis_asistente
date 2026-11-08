import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Home, History, Users, Settings, AlertTriangle } from 'lucide-react';
import { UpdateNotificationModal } from './UpdateNotificationModal';

export const AppLayout: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#F6F4EC] text-[#1C2B38] flex flex-col justify-between max-w-md mx-auto shadow-xl relative border-x border-[#D8D2C2]">
      {/* Auto-Update In-App Checker */}
      <UpdateNotificationModal currentVersion="1.0.1" />

      {/* Top Main Content Area */}
      <main className="flex-1 pb-24 overflow-y-auto">
        <Outlet />
      </main>

      {/* Floating Emergency Shortcut for visual & quick accessibility */}
      <div className="fixed bottom-20 right-4 z-40 max-w-md">
        <button
          onClick={() => navigate('/sos')}
          aria-label="Botón de emergencia SOS"
          className="touch-target px-4 py-3 bg-[#F1A68E] hover:bg-[#E59379] text-[#1C2B38] font-bold rounded-full shadow-lg border-2 border-[#D94834] flex items-center gap-2 active:scale-95 transition-transform"
        >
          <AlertTriangle className="w-6 h-6 text-[#D94834]" />
          <span className="text-sm font-extrabold tracking-wide">SOS</span>
        </button>
      </div>

      {/* Persistent Accessible Bottom Navigation Bar */}
      <nav
        aria-label="Navegación principal"
        className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white border-t border-[#D8D2C2] z-30 shadow-md flex justify-around items-center h-18 px-2"
      >
        <NavLink
          to="/inicio"
          className={({ isActive }) =>
            `touch-target flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-colors ${
              isActive
                ? 'text-[#2B5784] font-extrabold bg-[#E7EFF6]'
                : 'text-[#586B7B] hover:text-[#2B5784]'
            }`
          }
        >
          <Home className="w-6 h-6" />
          <span className="text-xs mt-1">Inicio</span>
        </NavLink>

        <NavLink
          to="/historial"
          className={({ isActive }) =>
            `touch-target flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-colors ${
              isActive
                ? 'text-[#2B5784] font-extrabold bg-[#E7EFF6]'
                : 'text-[#586B7B] hover:text-[#2B5784]'
            }`
          }
        >
          <History className="w-6 h-6" />
          <span className="text-xs mt-1">Historial</span>
        </NavLink>

        <NavLink
          to="/contactos"
          className={({ isActive }) =>
            `touch-target flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-colors ${
              isActive
                ? 'text-[#2B5784] font-extrabold bg-[#E7EFF6]'
                : 'text-[#586B7B] hover:text-[#2B5784]'
            }`
          }
        >
          <Users className="w-6 h-6" />
          <span className="text-xs mt-1">Contactos</span>
        </NavLink>

        <NavLink
          to="/ajustes"
          className={({ isActive }) =>
            `touch-target flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-colors ${
              isActive
                ? 'text-[#2B5784] font-extrabold bg-[#E7EFF6]'
                : 'text-[#586B7B] hover:text-[#2B5784]'
            }`
          }
        >
          <Settings className="w-6 h-6" />
          <span className="text-xs mt-1">Ajustes</span>
        </NavLink>
      </nav>
    </div>
  );
};
