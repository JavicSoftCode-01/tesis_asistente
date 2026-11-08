import React, { useState, useEffect } from 'react';
import { HardwareControls } from '../core/hardware/HardwareControls';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';
import { Download, RefreshCw, X } from 'lucide-react';

interface VersionInfo {
  version: string;
  apkUrl: string;
  changelog: string;
}

export const UpdateNotificationModal: React.FC<{ currentVersion: string }> = ({ currentVersion }) => {
  const [updateAvailable, setUpdateAvailable] = useState<VersionInfo | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const checkUpdate = async () => {
      try {
        const res = await fetch('http://10.39.207.111:3000/api/app/latest-version');
        if (!res.ok) return;
        const data: VersionInfo = await res.json();
        
        // Comparación simple de versiones semánticas (ej: '1.0.2' > '1.0.1')
        if (data.version && data.version !== currentVersion) {
          setUpdateAvailable(data);
          globalVoiceEngine.speak(
            `Nueva versión ${data.version} disponible. Toca el botón para actualizar.`
          );
        }
      } catch {
        // Modo offline silencioso si el backend no está activo
      }
    };

    // Verificar al arrancar
    const timer = setTimeout(checkUpdate, 2000);
    return () => clearTimeout(timer);
  }, [currentVersion]);

  if (!updateAvailable || dismissed) return null;

  const handleInstall = async () => {
    setIsDownloading(true);
    await globalVoiceEngine.speak('Descargando actualización. El instalador se abrirá en un momento.');

    try {
      await HardwareControls.installApkFromUrl({ url: updateAvailable.apkUrl });
    } catch (err) {
      console.error('Error al descargar APK:', err);
      // Fallback: abrir en navegador
      window.open(updateAvailable.apkUrl, '_blank');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
    >
      <div className="w-full max-w-sm bg-[#FFFFFF] rounded-3xl p-6 shadow-2xl border-2 border-[#2B5784] space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#E7EFF6] flex items-center justify-center text-[#2B5784]">
              <RefreshCw className="w-6 h-6 animate-spin" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-[#D9822B] uppercase tracking-wider">
                Actualización lista
              </span>
              <h3 id="update-title" className="text-xl font-black text-[#1C2B38]">
                Versión {updateAvailable.version}
              </h3>
            </div>
          </div>
          <button
            onClick={() => setDismissed(true)}
            aria-label="Cerrar aviso de actualización"
            className="p-2 text-[#586B7B] hover:text-[#1C2B38] rounded-full hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs font-semibold text-[#586B7B] leading-relaxed">
          {updateAvailable.changelog || 'Hay una nueva versión disponible con mejoras de navegación y rendimiento.'}
        </p>

        <div className="pt-2 flex flex-col gap-2">
          <button
            onClick={handleInstall}
            disabled={isDownloading}
            className="w-full bg-[#2B5784] hover:bg-[#214468] text-white font-bold py-3.5 px-4 rounded-xl shadow-md flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer touch-target"
          >
            <Download className="w-5 h-5" />
            {isDownloading ? 'Descargando...' : 'Descargar e Instalar'}
          </button>

          <button
            onClick={() => setDismissed(true)}
            className="w-full py-2.5 text-xs font-bold text-[#586B7B] hover:text-[#1C2B38]"
          >
            Recordármelo más tarde
          </button>
        </div>
      </div>
    </div>
  );
};

