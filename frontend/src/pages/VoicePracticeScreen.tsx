import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Volume2, CheckCircle2, Mic, AlertTriangle, Square, Home, MapPin } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useRegistroSeccion } from '../core/backend/useRegistroSeccion';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';
import { useSessionTracker } from '../core/history/useSessionTracker';
import { getCurrentGpsCoordinates } from '../core/api/sosApi';
import {
  hablar,
  detenerVoz,
  pedirPermisoMicrofono,
  escuchar,
  detenerEscucha,
  coincide,
} from '../services/voz';

interface VoiceCommandItem {
  id: string;
  /** Frase del comando, tal como se muestra y se pide decir. */
  frase: string;
  description: string;
  /** Formas aceptadas al comparar (se normalizan: sin tildes ni signos). */
  variantes: string[];
}

type Fase = 'preparando' | 'hablando' | 'escuchando' | 'resultado';

interface Banner {
  tipo: 'exito' | 'aviso';
  titulo: string;
  texto: string;
}

const LOG = '[PracticaVoz]';

/** Pausa tras terminar de hablar, para que el TTS suelte el audio antes de abrir el micrófono. */
const PAUSA_ANTES_DE_ESCUCHAR_MS = 650;
const TIEMPO_MAX_ESCUCHA_MS = 6000;

const MSG_PERMISO = 'Necesito permiso del micrófono para practicar';
const MSG_OCUPADO = 'El micrófono está ocupado, intenta de nuevo';
const MSG_PROBAR_VOZ = 'Hola, así suena mi voz con la velocidad actual';

const COMANDOS: VoiceCommandItem[] = [
  {
    id: 'deteccion',
    frase: 'Detección de objetos',
    description: 'Identifica obstáculos y objetos frente a ti.',
    variantes: ['detección de objetos', 'detectar objetos', 'detección', 'activar detección'],
  },
  {
    id: 'escaner',
    frase: 'Escáner visual',
    description: 'Lee textos, carteles o documentos con la cámara.',
    variantes: ['escáner visual', 'escáner', 'escanear', 'leer texto'],
  },
  {
    id: 'historial',
    frase: 'Historial',
    description: 'Abre el registro de tus actividades recientes.',
    variantes: ['historial', 'ver historial', 'abrir historial'],
  },
  {
    id: 'ajustes',
    frase: 'Ajustes',
    description: 'Abre la configuración de la app.',
    variantes: ['ajustes', 'ajuste', 'configuración', 'abrir ajustes'],
  },
  {
    id: 'emergencia',
    frase: 'Botón de emergencia',
    description: 'Inicia la alerta SOS a tus contactos.',
    variantes: ['botón de emergencia', 'emergencia', 'auxilio', 'ayuda'],
  },
  {
    id: 'contactos',
    frase: 'Contactos',
    description: 'Abre tu lista de contactos de emergencia.',
    variantes: ['contactos', 'ver contactos', 'abrir contactos'],
  },
  {
    id: 'practica',
    frase: 'Práctica de voz',
    description: 'Abre esta pantalla para practicar los comandos.',
    variantes: ['práctica de voz', 'practicar voz', 'practicar'],
  },
];

const INSTRUCCIONES =
  'Práctica de voz. Prueba la voz y practica los comandos. ' +
  'Toca Probar en un comando, escucha la indicación y, cuando sientas la vibración, di el comando. ' +
  'Es solo práctica: ningún comando se ejecuta de verdad. ' +
  `Comandos disponibles: ${COMANDOS.map((c) => c.frase).join(', ')}. ` +
  'Con el botón Probar voz escuchas cómo suena la voz. La velocidad se cambia en Ajustes.';

const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Práctica de voz: SOLO práctica. Lo que se escucha se compara con el texto del comando
 * y nunca se envía al enrutador de intenciones ni se navega, así que ningún comando ejecuta
 * su acción real (decir "Botón de emergencia" aquí NO activa el SOS).
 */
export const VoicePracticeScreen: React.FC = () => {
  const navigate = useNavigate();
  const { triggerFieldFeedback } = useApp();
  const { contar: contarComando } = useRegistroSeccion('PRACTICA_VOZ', 'comandos'); // CU16
  // Historial: una sesión mientras esta pantalla está abierta; cada "Probar" cuenta como comando
  const { countOperation } = useSessionTracker('PRACTICA_VOZ');

  const [banner, setBanner] = useState<Banner | null>(null);
  const [activeTestingId, setActiveTestingId] = useState<string | null>(null);
  const [fase, setFase] = useState<Fase | null>(null);

  // Cada "Probar" recibe un número; si cambia (Detener, otro intento o salir), el flujo se corta.
  const intentoRef = useRef(0);
  const montadoRef = useRef(true);
  // Candado síncrono: evita dos prácticas a la vez aunque se toque muy rápido (antes de re-render)
  const enCursoRef = useRef(false);

  useEffect(() => {
    montadoRef.current = true;
    // Pausar cualquier escucha global de comandos: podría estar ocupando el micrófono.
    globalVoiceEngine.stopListening();
    console.log(LOG, 'pantalla abierta, escucha global pausada');
    return () => {
      // Al salir de la pantalla: callar la voz y cerrar el micrófono
      montadoRef.current = false;
      intentoRef.current++;
      enCursoRef.current = false;
      void detenerVoz();
      void detenerEscucha();
      console.log(LOG, 'pantalla cerrada, voz y micrófono detenidos');
    };
  }, []);

  const volverAInactivo = () => {
    enCursoRef.current = false;
    setActiveTestingId(null);
    setFase(null);
  };

  const detener = () => {
    console.log(LOG, 'detenido por el usuario');
    intentoRef.current++;
    void detenerVoz();
    void detenerEscucha();
    volverAInactivo();
  };

  const handleTestCommand = async (item: VoiceCommandItem) => {
    if (enCursoRef.current) return;
    enCursoRef.current = true;
    const intento = ++intentoRef.current;
    const vigente = () => montadoRef.current && intentoRef.current === intento;

    setActiveTestingId(item.id);
    setFase('preparando');
    countOperation();
    contarComando();

    try {
      // Reinicio limpio: nada hablando ni escuchando antes de empezar
      await detenerVoz();
      await detenerEscucha();
      if (!vigente()) return;

      // Permiso de micrófono (se pide antes para que el diálogo no corte la práctica)
      const permiso = await pedirPermisoMicrofono();
      if (!vigente()) return;
      if (permiso !== 'concedido') {
        const texto =
          permiso === 'denegado'
            ? MSG_PERMISO
            : 'El reconocimiento de voz no está disponible en este dispositivo';
        console.log(LOG, 'error: permiso', permiso);
        setBanner({
          tipo: 'aviso',
          titulo: permiso === 'denegado' ? 'PERMISO NECESARIO' : 'NO DISPONIBLE',
          texto,
        });
        setFase('resultado');
        await hablar(`${texto}.`);
        return;
      }

      // 1. Indicación en voz alta (velocidad de Ajustes); se espera a que termine de verdad
      console.log(LOG, 'hablando:', item.frase);
      setFase('hablando');
      await hablar(`Di: «${item.frase}»`);
      if (!vigente()) return;

      // 2. Pausa para que el TTS suelte el audio, luego micrófono + vibración corta
      await esperar(PAUSA_ANTES_DE_ESCUCHAR_MS);
      if (!vigente()) return;

      // 3. Escuchar hasta 6 s en español (el servicio reintenta 1 vez si el micrófono falla al abrir)
      const res = await escuchar({
        idioma: 'es-ES',
        maxMs: TIEMPO_MAX_ESCUCHA_MS,
        onEscuchando: () => {
          if (!vigente()) return;
          console.log(LOG, 'escuchando…');
          setFase('escuchando');
          globalVoiceEngine.triggerHapticVibration(60);
        },
      });
      if (res.errores.length) console.log(LOG, 'error al iniciar micrófono (códigos):', res.errores);
      if (!vigente() || res.estado === 'cancelado') return;
      setFase('resultado');

      // 4 y 5. Comparar y responder en el banner y en voz alta
      if (res.estado === 'ok') {
        const acierto = res.alternativas.find((a) => coincide(a, item.variantes));
        console.log(LOG, 'resultado:', { alternativas: res.alternativas, acierto: acierto ?? null });
        if (acierto) {
          setBanner({
            tipo: 'exito',
            titulo: 'RECONOCIMIENTO EXITOSO',
            texto: `Escuché «${acierto}». ¡Comando reconocido!`,
          });
          await hablar(`Te escuché bien. Dijiste ${item.frase}. Comando reconocido.`);
        } else {
          const escuchado = res.alternativas[0];
          setBanner({ tipo: 'aviso', titulo: 'INTENTA DE NUEVO', texto: `Escuché «${escuchado}»` });
          await hablar(`Escuché ${escuchado}. Intenta de nuevo diciendo ${item.frase}.`);
        }
      } else if (res.estado === 'silencio') {
        console.log(LOG, 'resultado: silencio');
        setBanner({ tipo: 'aviso', titulo: 'INTENTA DE NUEVO', texto: 'No te escuché' });
        await hablar('No te escuché. Toca probar e inténtalo de nuevo.');
      } else {
        console.log(LOG, 'resultado: micrófono ocupado', res.errores);
        setBanner({ tipo: 'aviso', titulo: 'MICRÓFONO OCUPADO', texto: MSG_OCUPADO });
        await hablar(`${MSG_OCUPADO}.`);
      }
    } catch (e) {
      console.log(LOG, 'error inesperado:', e);
      if (vigente()) {
        setBanner({ tipo: 'aviso', titulo: 'MICRÓFONO OCUPADO', texto: MSG_OCUPADO });
      }
    } finally {
      // Siempre: micrófono cerrado, sin listeners y estado inactivo.
      // Si el intento ya no es vigente (Detener o salir), eso ya se hizo y no se toca el nuevo.
      if (vigente()) {
        await detenerEscucha();
        volverAInactivo();
        console.log(LOG, 'inactivo');
      }
    }
  };

  const enProceso = activeTestingId !== null;

  /** Botones de la cabecera que hablan: se bloquean durante una práctica. */
  const hablarDesdeCabecera = async (texto: string) => {
    if (enCursoRef.current) return;
    await detenerVoz();
    await hablar(texto);
  };

  const leerUbicacion = async () => {
    if (enCursoRef.current) return;
    await detenerVoz();
    const gps = await getCurrentGpsCoordinates();
    if (enCursoRef.current || !montadoRef.current) return;
    await hablar(
      gps.hasFix
        ? `Tengo tu ubicación GPS, con una precisión de ${gps.precision_gps_m} metros.`
        : 'No pude obtener tu ubicación. Revisa que el GPS esté activado.'
    );
  };

  const botonIcono =
    'w-12 h-12 rounded-xl bg-[#E3EFFB] flex items-center justify-center text-[#2B5784] hover:bg-[#D4E6F8] active:scale-95 transition-all touch-target disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer';

  return (
    <div className="px-5 py-6 space-y-5">
      {/* Barra superior: inicio + ubicación | ASISTENTE | leer instrucciones */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate('/inicio')} className={botonIcono} aria-label="Ir al inicio">
            <Home className="w-6 h-6" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={leerUbicacion}
            disabled={enProceso}
            className={botonIcono}
            aria-label="Ubicación"
          >
            <MapPin className="w-6 h-6" aria-hidden="true" />
          </button>
        </div>
        <span className="text-xs font-black tracking-[0.3em] text-[#1E3E5F] uppercase">ASISTENTE</span>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => hablarDesdeCabecera(INSTRUCCIONES)}
            disabled={enProceso}
            className={`${botonIcono} rounded-full`}
            aria-label="Leer instrucciones"
          >
            <Volume2 className="w-6 h-6" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div>
        <h1 className="text-3xl font-black text-[#1C2B38]">Práctica de voz</h1>
        <p className="text-sm font-semibold text-[#586B7B] mt-1">Prueba la voz y practica los comandos</p>
      </div>

      <div className="space-y-2">
        <button
          type="button"
          onClick={() => hablarDesdeCabecera(MSG_PROBAR_VOZ)}
          disabled={enProceso}
          aria-label="Probar voz con la velocidad actual"
          className="w-full py-4 rounded-2xl bg-[#2B5784] hover:bg-[#1E3E5F] text-white text-base font-black shadow-xs flex items-center justify-center gap-2 active:scale-[0.98] transition-all touch-target cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Volume2 className="w-5 h-5" aria-hidden="true" />
          Probar voz
        </button>
        <p className="text-xs font-semibold text-[#586B7B] text-center">La velocidad se cambia en Ajustes.</p>
      </div>

      {/* Resultado del reconocimiento (región viva siempre presente para TalkBack) */}
      <div aria-live="assertive" aria-atomic="true">
        {banner &&
          (banner.tipo === 'exito' ? (
            <div className="bg-[#DCFCE7] border-2 border-[#16A34A] rounded-2xl p-4 flex items-center gap-3 shadow-xs">
              <CheckCircle2 className="w-6 h-6 text-[#16A34A] shrink-0" aria-hidden="true" />
              <div>
                <span className="text-xs font-black text-[#16A34A] uppercase tracking-wide">
                  {banner.titulo}
                </span>
                <p className="text-sm font-bold text-[#14532D] mt-0.5">{banner.texto}</p>
              </div>
            </div>
          ) : (
            <div className="bg-[#FEF3C7] border-2 border-[#D97706] rounded-2xl p-4 flex items-center gap-3 shadow-xs">
              <AlertTriangle className="w-6 h-6 text-[#B45309] shrink-0" aria-hidden="true" />
              <div>
                <span className="text-xs font-black text-[#B45309] uppercase tracking-wide">
                  {banner.titulo}
                </span>
                <p className="text-sm font-bold text-[#78350F] mt-0.5">{banner.texto}</p>
              </div>
            </div>
          ))}
      </div>

      {/* Lista de comandos con su botón "Probar" */}
      <div className="space-y-3">
        <span className="text-xs font-black tracking-wider text-[#2B5784] uppercase">
          COMANDOS DE VOZ
        </span>

        {COMANDOS.map((item) => {
          const activo = activeTestingId === item.id;
          const bloqueado = enProceso && !activo;
          const escuchando = activo && fase === 'escuchando';
          return (
            <div
              key={item.id}
              className={`bg-white border-2 rounded-2xl p-4 shadow-xs flex items-center justify-between gap-3 transition-colors ${
                activo ? 'border-[#2B5784]' : 'border-[#D8D2C2]'
              }`}
            >
              <div className="flex-1">
                <h2 className="text-base font-black text-[#1C2B38]">«{item.frase}»</h2>
                <p className="text-xs font-semibold text-[#586B7B] mt-0.5">{item.description}</p>
                {escuchando && (
                  <div className="flex items-center gap-2 mt-2 text-[#2B5784]">
                    <span className="relative flex w-7 h-7 items-center justify-center" aria-hidden="true">
                      <span className="absolute inline-flex w-full h-full rounded-full bg-[#2B5784] opacity-30 animate-ping" />
                      <Mic className="relative w-4 h-4 animate-pulse" />
                    </span>
                    <span className="text-xs font-bold">Escuchando… di «{item.frase}»</span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => (activo ? detener() : handleTestCommand(item))}
                onFocus={() => triggerFieldFeedback(`Probar comando ${item.frase}`)}
                disabled={bloqueado}
                aria-label={activo ? `Detener práctica de ${item.frase}` : `Probar comando ${item.frase}`}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold touch-target flex items-center gap-1.5 transition-all ${
                  activo
                    ? 'bg-[#B91C1C] hover:bg-[#991B1B] text-white cursor-pointer active:scale-95'
                    : bloqueado
                      ? 'bg-[#2B5784] text-white opacity-40 cursor-not-allowed'
                      : 'bg-[#2B5784] hover:bg-[#1E3E5F] text-white shadow-xs cursor-pointer active:scale-95'
                }`}
              >
                {activo ? (
                  <>
                    <Square className="w-4 h-4" aria-hidden="true" />
                    Detener
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    Probar
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
