import React, { useEffect, useRef } from 'react';

interface ConfirmDialogProps {
  open: boolean;
  /** Pregunta principal (p. ej. "¿Eliminar a José de tus contactos?"). */
  title: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** true: botón de confirmar en rojo (acciones destructivas). */
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Diálogo de confirmación propio de la app (en lugar de window.confirm).
 * Accesible: role="alertdialog" (el lector lo anuncia al abrir), el foco entra al diálogo
 * (en "Cancelar", la opción segura), Tab no sale de él, Escape lo cierra y al cerrar
 * el foco vuelve al botón que lo abrió.
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  confirmLabel,
  cancelLabel = 'Cancelar',
  danger = false,
  onConfirm,
  onCancel,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  // Última versión de onCancel sin reiniciar el efecto en cada render (evita saltos de foco)
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancelRef.current();
        return;
      }
      // Mantener el foco dentro del diálogo
      if (e.key === 'Tab' && dialogRef.current) {
        const buttons = dialogRef.current.querySelectorAll<HTMLButtonElement>('button');
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4">
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border-2 border-[#D8D2C2] space-y-5"
      >
        <h2 id="confirm-dialog-title" className="text-lg font-black text-[#1C2B38]">
          {title}
        </h2>
        <div className="flex gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="flex-1 min-h-[48px] bg-gray-100 hover:bg-gray-200 text-[#1C2B38] font-bold rounded-2xl touch-target cursor-pointer active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B5784] focus-visible:ring-offset-2"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`flex-1 min-h-[48px] text-white font-bold rounded-2xl touch-target cursor-pointer active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
              danger
                ? 'bg-[#D94834] hover:bg-[#B93A28] focus-visible:ring-[#D94834]'
                : 'bg-[#2B5784] hover:bg-[#1E3E5F] focus-visible:ring-[#2B5784]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
