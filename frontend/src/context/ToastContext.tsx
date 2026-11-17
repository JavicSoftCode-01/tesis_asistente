import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { AlertTriangle, CheckCircle, Info, AlertCircle, X } from 'lucide-react';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';

export type ToastType = 'success' | 'info' | 'warning' | 'error';

export interface ToastOptions {
  speak?: boolean;
  duration?: number;
}

export interface ToastContextType {
  showToast: (message: string, type?: ToastType, options?: ToastOptions) => void;
  hideToast: () => void;
  /** Un cuadro (modal) avisa que se abrió (+1) o se cerró (-1). Ver useModalToastSpace. */
  setModalOpen: (open: boolean) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toast, setToast] = useState<{ message: string; type: ToastType } | null>(null);
  const timerRef = useRef<any>(null);
  // Cuántos cuadros (modales) hay abiertos; con alguno abierto el toast es compacto
  const [openModals, setOpenModals] = useState(0);
  const compact = openModals > 0;

  const setModalOpen = useCallback((open: boolean) => {
    setOpenModals((n) => Math.max(0, n + (open ? 1 : -1)));
  }, []);

  const hideToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = 'info', options: ToastOptions = {}) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      setToast({ message, type });

      // Háptico diferenciado
      const vibDuration = type === 'error' ? 100 : 50;
      globalVoiceEngine.triggerHapticVibration(vibDuration);

      // Lectura por voz en voz alta obligatoria para toda notificación
      if (options.speak !== false) {
        globalVoiceEngine.speak(message);
      }

      // Auto ocultar después de 4.5 segundos
      const duration = options.duration ?? 4500;
      timerRef.current = setTimeout(() => {
        setToast(null);
      }, duration);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ showToast, hideToast, setModalOpen }}>
      {children}

      {/* Toast Flotante por encima de todo el DOM.
          Con un cuadro abierto se muestra COMPACTO (más bajo, máx. 2 líneas) en la franja
          superior que el cuadro deja libre, para no tapar su título ni el campo activo. */}
      {toast && (
        <div
          role="alert"
          aria-live="assertive"
          className={`fixed ${compact ? 'top-3' : 'top-5'} left-1/2 -translate-x-1/2 z-[9999] w-[92%] max-w-sm pointer-events-auto transition-all animate-in slide-in-from-top-4 fade-in duration-200`}
        >
          <div
            className={`${compact ? 'rounded-xl px-3 py-2 gap-2' : 'rounded-2xl p-4 gap-3'} shadow-2xl border-2 flex items-start justify-between ${
              toast.type === 'error'
                ? 'bg-[#FEF2F2] border-[#EF4444] text-[#991B1B]'
                : toast.type === 'success'
                ? 'bg-[#F0FDF4] border-[#22C55E] text-[#166534]'
                : toast.type === 'warning'
                ? 'bg-[#FFFBEB] border-[#F59E0B] text-[#92400E]'
                : 'bg-[#F0F7FF] border-[#2B5784] text-[#1E3A8A]'
            }`}
          >
            <div className={`flex items-start flex-1 min-w-0 ${compact ? 'gap-2' : 'gap-3'}`}>
              <div className="shrink-0 mt-0.5">
                {toast.type === 'error' && <AlertTriangle className="w-5 h-5 text-[#DC2626]" />}
                {toast.type === 'success' && <CheckCircle className="w-5 h-5 text-[#16A34A]" />}
                {toast.type === 'warning' && <AlertCircle className="w-5 h-5 text-[#D97706]" />}
                {toast.type === 'info' && <Info className="w-5 h-5 text-[#2B5784]" />}
              </div>
              <p className={`text-sm font-bold leading-snug break-words ${compact ? 'line-clamp-2' : ''}`}>
                {toast.message}
              </p>
            </div>

            <button
              onClick={hideToast}
              aria-label="Cerrar notificación"
              className="p-1 rounded-lg opacity-70 hover:opacity-100 hover:bg-black/5 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextType => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast debe ser utilizado dentro de un ToastProvider');
  }
  return context;
};

/** Espacio libre que un cuadro (modal) deja arriba para el toast compacto. */
export const MODAL_TOAST_SPACE_CLASSES = 'pt-[80px] pb-2';
export const MODAL_MAX_HEIGHT_CLASS = 'max-h-[calc(100dvh-88px)]';

/**
 * Usar en cada cuadro (modal): mientras `open` sea true, el toast se muestra compacto
 * en la franja superior que el cuadro deja libre.
 */
export const useModalToastSpace = (open: boolean): void => {
  const { setModalOpen } = useToast();
  useEffect(() => {
    if (!open) return;
    setModalOpen(true);
    return () => setModalOpen(false);
  }, [open, setModalOpen]);
};

