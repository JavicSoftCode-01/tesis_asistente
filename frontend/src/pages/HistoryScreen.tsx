import React, { useEffect, useState } from 'react';
import { Compass, ScanText, AlertTriangle, ExternalLink, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useRegistroSeccion } from '../core/backend/useRegistroSeccion';

export const HistoryScreen: React.FC = () => {
  const { sessions, alerts, speakAnnouncement } = useApp();
  // CU16: uso del Historial con el número de sesiones que el usuario tenía para revisar
  const { fijar: fijarSesiones } = useRegistroSeccion('HISTORIAL', 'sesiones');
  useEffect(() => fijarSesiones(sessions.length), [fijarSesiones, sessions.length]);
  const [activeTab, setActiveTab] = useState<'sessions' | 'alerts'>('sessions');

  return (
    <div className="px-5 py-6 space-y-5">
      {/* Top Header */}
      <div className="border-b border-[#D8D2C2] pb-4">
        <h1 className="text-2xl font-black text-[#1C2B38]">Historial</h1>
        <p className="text-xs font-semibold text-[#586B7B] mt-1">
          Registro cronológico de tus actividades y alertas emitidas.
        </p>
      </div>

      {/* Tabs estrictos: Sesiones vs Alertas */}
      <div className="grid grid-cols-2 p-1.5 bg-[#ECE8DD] rounded-2xl border border-[#D8D2C2]">
        <button
          onClick={() => {
            setActiveTab('sessions');
            speakAnnouncement('Pestaña de sesiones');
          }}
          className={`py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 touch-target transition-all cursor-pointer ${
            activeTab === 'sessions'
              ? 'bg-[#2B5784] text-white shadow-xs'
              : 'text-[#586B7B] hover:text-[#1C2B38]'
          }`}
        >
          <Compass className="w-4 h-4" />
          Sesiones
        </button>

        <button
          onClick={() => {
            setActiveTab('alerts');
            speakAnnouncement('Pestaña de alertas');
          }}
          className={`py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 touch-target transition-all cursor-pointer ${
            activeTab === 'alerts'
              ? 'bg-[#2B5784] text-white shadow-xs'
              : 'text-[#586B7B] hover:text-[#1C2B38]'
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          Alertas
        </button>
      </div>

      {/* Content for Tab 1: Sesiones */}
      {activeTab === 'sessions' && (
        <div className="space-y-4">
          {/* Group HOY */}
          <div>
            <span className="text-xs font-black tracking-wider text-[#586B7B] uppercase">
              HOY
            </span>
            <div className="mt-2 space-y-3">
              {sessions
                .filter((s) => s.dateGroup === 'HOY')
                .map((session) => (
                  <div
                    key={session.id}
                    className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-4 shadow-xs flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#E7EFF6] flex items-center justify-center text-[#2B5784] shrink-0">
                        {session.type === 'detection' ? (
                          <Compass className="w-5 h-5" />
                        ) : (
                          <ScanText className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <h2 className="text-sm font-black text-[#1C2B38]">{session.title}</h2>
                        <p className="text-xs font-semibold text-[#586B7B] mt-0.5">
                          {session.timeRange} · {session.countDetail}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-[#16A34A] bg-[#DCFCE7] px-2.5 py-1 rounded-full">
                      {session.status}
                    </span>
                  </div>
                ))}
            </div>
          </div>

          {/* Group AYER */}
          <div>
            <span className="text-xs font-black tracking-wider text-[#586B7B] uppercase">
              AYER
            </span>
            <div className="mt-2 space-y-3">
              {sessions
                .filter((s) => s.dateGroup === 'AYER')
                .map((session) => (
                  <div
                    key={session.id}
                    className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-4 shadow-xs flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#E7EFF6] flex items-center justify-center text-[#2B5784] shrink-0">
                        {session.type === 'detection' ? (
                          <Compass className="w-5 h-5" />
                        ) : (
                          <ScanText className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <h2 className="text-sm font-black text-[#1C2B38]">{session.title}</h2>
                        <p className="text-xs font-semibold text-[#586B7B] mt-0.5">
                          {session.timeRange} · {session.countDetail}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-[#16A34A] bg-[#DCFCE7] px-2.5 py-1 rounded-full">
                      {session.status}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Content for Tab 2: Alertas */}
      {activeTab === 'alerts' && (
        <div className="space-y-4">
          <div>
            <span className="text-xs font-black tracking-wider text-[#586B7B] uppercase">
              HOY
            </span>
            <div className="mt-2 space-y-3">
              {alerts.map((alert) => (
                <div
                  key={alert.id}
                  className="bg-white border-2 border-[#F1A68E] rounded-2xl p-4 shadow-xs space-y-2.5"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#FDE8E1] border border-[#D94834] flex items-center justify-center text-[#D94834]">
                        <ShieldAlert className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-sm font-black text-[#1C2B38]">
                          Alerta SOS enviada
                        </h2>
                        <p className="text-xs font-semibold text-[#586B7B]">
                          {alert.timestamp} · {alert.contactsNotifiedCount} contactos avisados
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-extrabold text-[#D94834] bg-[#FDE8E1] px-2.5 py-0.5 rounded-full border border-[#D94834]">
                      {alert.severity}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-[#586B7B]">{alert.location}</span>
                    <a
                      href={`https://maps.google.com/?q=${alert.coords.lat},${alert.coords.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#2B5784] font-bold flex items-center gap-1 hover:underline"
                    >
                      Ver en mapa
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
