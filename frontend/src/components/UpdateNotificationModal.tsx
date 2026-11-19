import React, { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { HardwareControls } from '../core/hardware/HardwareControls';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';
import { useApp } from '../context/AppContext';
import { Download, RefreshCw, ShieldAlert, X } from 'lucide-react';
import { APP_VERSION } from '../version';
import { fetchWithApiFallback } from '../config/api';

interface VersionInfo {
  version: string;
  apkUrl: string;
  changelog: string;
}

export const CURRENT_APP_VERSION = APP_VERSION;

export const UpdateNotificationModal: React.FC = () => {
  const { logout } = useApp();
  const isNative = Capacitor.isNativePlatform();
  const [updateAvailable, setUpdateAvailable] = useState<VersionInfo | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadReady, setDownloadReady] = useState(false);

  useEffect(() => {
    // addListener devuelve una promesa del "handle": hay que esperarla antes de llamar a remove()
    // (llamar remove() sobre la promesa fallaba en el navegador con "remove is not a function")
    let handle: { remove?: () => unknown } | null = null;
    let desmontado = false;
    const quitar = (h: { remove?: () => unknown } | null) => {
      try {
        void Promise.resolve(h?.remove?.()).catch(() => {});
      } catch {
        // el listener ya no existe
      }
    };
    try {
      Promise.resolve(
        HardwareControls.addListener('apkDownloadComplete', () => {
          setIsDownloading(false);
          setDownloadReady(true);
        })
      )
        .then((h) => {
          if (desmontado) quitar(h as typeof handle);
          else handle = h as typeof handle;
        })
        .catch(() => {});
    } catch {
      // plugin no disponible en esta plataforma
    }

    return () => {
      desmontado = true;
      quitar(handle);
    };
  }, []);

  useEffect(() => {
    const previewInBrowser =
      !isNative &&
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('previewUpdateModal') === '1';

    // En navegador web la actualización es automática (Vite / PWA autoUpdate); no mostrar descarga de APK salvo modo prueba (?previewUpdateModal=1)
    if (!isNative && !previewInBrowser) {
      return;
    }

    const checkUpdate = async () => {
      try {
        console.log('[AutoUpdate] Consultando servidor...');
        const res = await fetchWithApiFallback('/api/app/latest-version');
        if (!res.ok) return;
        const data: VersionInfo = await res.json();
        
        console.log('[AutoUpdate] Versión servidor:', data.version, 'Versión local:', CURRENT_APP_VERSION);
        if (data.version && data.version !== CURRENT_APP_VERSION) {
          setUpdateAvailable(data);
          globalVoiceEngine.speak(
            `Nueva versión ${data.version} disponible. Toca el botón para actualizar.`
          );
        }
      } catch (e) {
        console.log('[AutoUpdate] Modo offline o backend inalcanzable:', e);
      }
    };

    // Verificar al arrancar y periódicamente
    const timer = setTimeout(checkUpdate, 1500);
    return () => clearTimeout(timer);
  }, [isNative]);

  if (!updateAvailable) return null;

  const handleInstall = async () => {
    setIsDownloading(true);
    // Cerrar sesión antes de instalar para que la nueva versión arranque en login
    logout();
    await globalVoiceEngine.speak(
      'Descargando actualización. Al terminar, la sesión se cerrará y deberás volver a iniciar sesión.'
    );

    try {
      await HardwareControls.installApkFromUrl({ url: updateAvailable.apkUrl });
      // Timeout de seguridad para restaurar estado y permitir tocar instalador
      setTimeout(() => {
        setIsDownloading(false);
        setDownloadReady(true);
      }, 5000);
    } catch (err) {
      console.error('Error al descargar APK:', err);
      setIsDownloading(false);
      // Fallback: abrir en navegador
      window.open(updateAvailable.apkUrl, '_blank');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in select-none"
      onClick={(e) => e.stopPropagation()}
    >
      <div
        className="relative w-full max-w-sm bg-[#FFFFFF] rounded-3xl p-6 shadow-2xl border-2 border-[#2B5784] space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {!isNative && (
          <button
            type="button"
            onClick={() => setUpdateAvailable(null)}
            aria-label="Cerrar aviso de actualización"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#F6F4EC] hover:bg-[#E5E0D3] text-[#3A4A5A] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        )}

        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#E7EFF6] flex items-center justify-center text-[#2B5784] shrink-0">
            <RefreshCw className="w-6 h-6 animate-spin" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-[#D9822B] uppercase tracking-wider">
              Actualización requerida
            </span>
            <h3 id="update-title" className="text-xl font-black text-[#1C2B38]">
              Versión {updateAvailable.version}
            </h3>
          </div>
        </div>

        <p className="text-xs font-semibold text-[#586B7B] leading-relaxed">
          {updateAvailable.changelog || 'Hay una nueva versión disponible con mejoras de navegación y rendimiento.'}
        </p>

        {/* Mensaje de cierre de sesión por actualización */}
        <div className="bg-[#FFF8E7] border border-[#F1A68E] rounded-xl p-3 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-[#D9822B] shrink-0 mt-0.5" />
          <p className="text-[11px] text-[#7A3E26] font-medium leading-relaxed">
            Después de descargar la última actualización la sesión se cerrará. Vuelva a iniciar sesión después de la actualización.
          </p>
        </div>

        <div className="pt-2">
          <button
            onClick={handleInstall}
            disabled={isDownloading}
            className="w-full bg-[#2B5784] hover:bg-[#214468] text-white font-bold py-4 px-4 rounded-xl shadow-md flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer touch-target"
          >
            <Download className="w-5 h-5" />
            {isDownloading
              ? 'Descargando...'
              : downloadReady
              ? 'Toca aquí o en la barra para Instalar'
              : 'Descargar e Instalar'}
          </button>
        </div>
      </div>
    </div>
  );
};

