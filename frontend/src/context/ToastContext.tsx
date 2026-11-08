import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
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
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toast, setToast] = useState<{ message: string; type: ToastType } | null>(null);
  const timerRef = useRef<any>(null);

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
    <ToastContext.Provider value={{ showToast, hideToast }}>
      {children}

      {/* Toast Flotante por encima de todo el DOM */}
      {toast && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed top-5 left-1/2 -translate-x-1/2 z-[9999] w-[92%] max-w-sm pointer-events-auto transition-all animate-in slide-in-from-top-4 fade-in duration-200"
        >
          <div
            className={`rounded-2xl p-4 shadow-2xl border-2 flex items-start justify-between gap-3 ${
              toast.type === 'error'
                ? 'bg-[#FEF2F2] border-[#EF4444] text-[#991B1B]'
                : toast.type === 'success'
                ? 'bg-[#F0FDF4] border-[#22C55E] text-[#166534]'
                : toast.type === 'warning'
                ? 'bg-[#FFFBEB] border-[#F59E0B] text-[#92400E]'
                : 'bg-[#F0F7FF] border-[#2B5784] text-[#1E3A8A]'
            }`}
          >
            <div className="flex items-start gap-3 flex-1">
              <div className="shrink-0 mt-0.5">
                {toast.type === 'error' && <AlertTriangle className="w-5 h-5 text-[#DC2626]" />}
                {toast.type === 'success' && <CheckCircle className="w-5 h-5 text-[#16A34A]" />}
                {toast.type === 'warning' && <AlertCircle className="w-5 h-5 text-[#D97706]" />}
                {toast.type === 'info' && <Info className="w-5 h-5 text-[#2B5784]" />}
              </div>
              <p className="text-sm font-bold leading-snug break-words">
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

