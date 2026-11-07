import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Phone, ExternalLink, ArrowRight, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const AlertSentScreen: React.FC = () => {
  const navigate = useNavigate();
  const { speakAnnouncement } = useApp();

  const mapsUrl = 'https://maps.google.com/?q=-2.1497,-79.6036';

  useEffect(() => {
    speakAnnouncement(
      'Alerta enviada. Tus contactos recibieron tu ubicación. Quédate donde estás si puedes.'
    );
  }, []);

  return (
    <div className="min-h-screen bg-[#F6F4EC] px-6 py-6 flex flex-col justify-between max-w-md mx-auto">
      <div className="space-y-5">
        {/* Top Header */}
        <div className="border-b border-[#D8D2C2] pb-4">
          <span className="text-xs font-black tracking-widest text-[#2B5784] uppercase">
            ASISTENTE
          </span>
          <div className="flex items-center gap-2 mt-1">
            <CheckCircle2 className="w-7 h-7 text-[#16A34A]" />
            <h1 className="text-2xl font-black text-[#1C2B38]">Alerta enviada</h1>
          </div>
        </div>

        {/* Guidance message */}
        <div className="bg-[#DCFCE7] border-2 border-[#16A34A] rounded-2xl p-4 flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-[#16A34A] shrink-0 mt-0.5" />
          <p className="text-sm font-bold text-[#14532D] leading-relaxed">
            Tus contactos recibieron tu ubicación. Quédate donde estás si puedes.
          </p>
        </div>

        {/* Status of notifications */}
        <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-5 shadow-xs space-y-4">
          <h2 className="text-xs font-black tracking-wider text-[#2B5784] uppercase">
            ESTADO DE LOS AVISOS
          </h2>

          <div className="space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <p className="text-sm font-black text-[#1C2B38]">Rosa Bermeo</p>
                <p className="text-xs font-semibold text-[#586B7B]">WhatsApp · 06:40</p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#16A34A] bg-[#DCFCE7] px-2.5 py-1 rounded-full">
                ✓ Entregado
              </span>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-black text-[#1C2B38]">Carlos Bermeo</p>
                <p className="text-xs font-semibold text-[#586B7B]">Correo · 06:40</p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#16A34A] bg-[#DCFCE7] px-2.5 py-1 rounded-full">
                ✓ Entregado
              </span>
            </div>
          </div>
        </div>

        {/* Data sent details */}
        <div className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-5 shadow-xs space-y-3">
          <h2 className="text-xs font-black tracking-wider text-[#2B5784] uppercase">
            DATOS ENVIADOS
          </h2>

          <div className="space-y-2 text-xs font-semibold text-[#1C2B38]">
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-[#586B7B]">Usuario:</span>
              <span className="font-bold">Melanie Bermeo</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100 items-center">
              <span className="text-[#586B7B]">Ubicación GPS:</span>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[#2B5784] font-bold flex items-center gap-1 hover:underline"
              >
                Ver en Google Maps
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-[#586B7B]">Precisión:</span>
              <span className="font-bold">± 8 m</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[#586B7B]">Fecha y hora:</span>
              <span className="font-bold">Hoy · 06:40</span>
            </div>
          </div>
        </div>
      </div>

      {/* Action buttons */}
      <div className="space-y-3 pt-6">
        <a
          href="tel:0991234567"
          className="w-full bg-white hover:bg-slate-50 border-2 border-[#2B5784] text-[#2B5784] font-bold text-base rounded-2xl py-3.5 flex items-center justify-center gap-2 shadow-xs touch-target cursor-pointer"
        >
          <Phone className="w-5 h-5 text-[#2B5784]" />
          Llamar a Rosa
        </a>

        <button
          onClick={() => navigate('/inicio')}
          className="w-full bg-[#2B5784] hover:bg-[#1E3E5F] text-white font-bold text-base rounded-2xl py-4 shadow-md flex items-center justify-center gap-2 touch-target cursor-pointer active:scale-95 transition-transform"
        >
          Volver al inicio
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
