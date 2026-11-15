/**
 * Estado compartido del panel: comentarios (para el badge de la pestaña,
 * el KPI del Resumen y la pantalla Comentarios) y el aviso tipo toast.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type { Comentario } from './adminTypes';
import { marcarRevisado as marcarRevisadoApi, obtenerComentarios } from './adminApi';
import type { EstadoConsulta } from './useConsulta';

interface AdminContextType {
  comentarios: Comentario[];
  estadoComentarios: EstadoConsulta;
  recargarComentarios: () => void;
  nuevos: number;
  revisados: number;
  marcarRevisado: (id: string) => Promise<void>;
  mostrarAviso: (mensaje: string) => void;
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

export const AdminProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [comentarios, setComentarios] = useState<Comentario[]>([]);
  const [estadoComentarios, setEstado] = useState<EstadoConsulta>('cargando');
  const [intento, setIntento] = useState(0);
  const [aviso, setAviso] = useState<{ id: number; texto: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let vigente = true;
    setEstado('cargando');
    obtenerComentarios()
      .then((l) => {
        if (!vigente) return;
        setComentarios(l);
        setEstado('listo');
      })
      .catch(() => vigente && setEstado('error'));
    return () => {
      vigente = false;
    };
  }, [intento]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const mostrarAviso = useCallback((texto: string) => {
    if (timer.current) clearTimeout(timer.current);
    setAviso({ id: Date.now(), texto });
    timer.current = setTimeout(() => setAviso(null), 3500);
  }, []);

  const marcarRevisado = useCallback(
    async (id: string) => {
      try {
        const actualizado = await marcarRevisadoApi(id);
        setComentarios((prev) => prev.map((c) => (c.id === id ? actualizado : c)));
        mostrarAviso('Comentario marcado como revisado');
      } catch {
        mostrarAviso('No se pudo marcar el comentario. Inténtalo otra vez.');
      }
    },
    [mostrarAviso]
  );

  const valor = useMemo<AdminContextType>(() => {
    const nuevos = comentarios.filter((c) => c.estado === 'NUEVO').length;
    return {
      comentarios,
      estadoComentarios,
      recargarComentarios: () => setIntento((i) => i + 1),
      nuevos,
      revisados: comentarios.length - nuevos,
      marcarRevisado,
      mostrarAviso,
    };
  }, [comentarios, estadoComentarios, marcarRevisado, mostrarAviso]);

  return (
    <AdminContext.Provider value={valor}>
      {children}
      {/* Región viva siempre montada para que el lector de pantalla anuncie el aviso */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 lg:bottom-8"
      >
        {aviso && (
          <div
            key={aviso.id}
            className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-[#212A37] px-4 py-3 text-sm font-bold text-white shadow-lg"
          >
            <span
              aria-hidden="true"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-success)]"
            >
              <Check className="h-4 w-4" strokeWidth={3} />
            </span>
            {aviso.texto}
          </div>
        )}
      </div>
    </AdminContext.Provider>
  );
};

export const useAdmin = (): AdminContextType => {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin debe usarse dentro de AdminProvider');
  return ctx;
};
