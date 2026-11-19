/**
 * Servicio de voz reutilizable: hablar (TTS) y escuchar (reconocimiento de voz).
 *
 * - Hablar: reutiliza globalVoiceEngine.speak(), que en el APK usa el TTS nativo
 *   (plugin HardwareControls en Kotlin) y en el navegador speechSynthesis. Ya aplica
 *   la velocidad configurada en Ajustes y la promesa se resuelve cuando termina de hablar.
 * - Escuchar: en Android usa @capacitor-community/speech-recognition (sin popup);
 *   en el navegador usa la Web Speech API como respaldo para probar en PC.
 *
 * Este servicio SOLO devuelve texto: no ejecuta comandos ni dispara acciones (SOS, etc.).
 *
 * Notas del plugin de Android (@capacitor-community/speech-recognition 7.0.1):
 * - stop() nunca resuelve su promesa en Android: por eso siempre se espera con límite de tiempo.
 * - Cada start() destruye y vuelve a crear el SpeechRecognizer. Si el anterior aún no se
 *   liberó, el nuevo falla al instante con "Client side error" o "RecognitionService busy".
 *   Por eso se hace un reinicio limpio antes de cada intento y se reintenta una vez.
 * - El evento listeningState "started" llega cuando la persona EMPIEZA A HABLAR
 *   (onBeginningOfSpeech), no cuando se abre el micrófono; no hay evento de "micrófono listo".
 */
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';
import { HardwareControls } from '../core/hardware/HardwareControls';

export type EstadoPermiso = 'concedido' | 'denegado' | 'no-disponible';

export interface OpcionesEscucha {
  /** Idioma del reconocedor. Por defecto "es-ES". */
  idioma?: string;
  /** Tiempo máximo de escucha (ms) contado desde que se abre el micrófono. Por defecto 6000. */
  maxMs?: number;
  /** Se llama cuando el micrófono queda abierto (para mostrar "Escuchando…" y vibrar). */
  onEscuchando?: () => void;
}

export type ResultadoEscucha =
  /** Se reconoció algo: alternativas, la más probable primero. */
  | { estado: 'ok'; alternativas: string[]; errores: string[] }
  /** El micrófono estuvo abierto pero no se escuchó nada ("No match" / "No speech" / tiempo). */
  | { estado: 'silencio'; errores: string[] }
  /** No se pudo abrir el micrófono ni con el reintento (busy, client side, etc.). */
  | { estado: 'ocupado'; errores: string[] }
  /** Se canceló con detenerEscucha(). */
  | { estado: 'cancelado'; errores: string[] };

const LOG = '[Voz]';

/** Margen estimado para que Android abra el micrófono tras start() (no hay evento "listo"). */
const ARRANQUE_MIC_MS = 1000;
/** Espera antes del reintento automático tras un error al iniciar. */
const ESPERA_REINTENTO_MS = 800;
/** Tras agotar el tiempo, cuánto esperar a que Android entregue lo que alcanzó a oír. */
const ESPERA_RESULTADO_TRAS_PARAR_MS = 1500;

const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Espera la promesa como máximo `ms`; nunca rechaza. */
async function conLimite<T>(promesa: Promise<T>, ms: number): Promise<T | undefined> {
  let t: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promesa.catch(() => undefined),
      new Promise<undefined>((r) => {
        t = setTimeout(() => r(undefined), ms);
      }),
    ]);
  } finally {
    clearTimeout(t);
  }
}

// ───────────────────────────── Hablar ─────────────────────────────

/** Dice el texto en voz alta con la velocidad de Ajustes. Se resuelve al terminar de hablar. */
export function hablar(texto: string): Promise<void> {
  return globalVoiceEngine.speak(texto);
}

/** Corta cualquier voz en curso y espera (máx. 500 ms) a que el TTS nativo confirme. */
export async function detenerVoz(): Promise<void> {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* nada que cortar */
    }
  }
  if (Capacitor.isNativePlatform()) {
    await conLimite(HardwareControls.stopSpeaking(), 500);
  }
}

// ──────────────────────────── Permisos ────────────────────────────

function obtenerWebRecognition(): any {
  if (typeof window === 'undefined') return null;
  return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;
}

/** Pide (si hace falta) el permiso de micrófono para reconocimiento de voz. */
export async function pedirPermisoMicrofono(): Promise<EstadoPermiso> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { available } = await SpeechRecognition.available();
      if (!available) return 'no-disponible';
      let estado = await SpeechRecognition.checkPermissions();
      if (estado.speechRecognition !== 'granted') {
        estado = await SpeechRecognition.requestPermissions();
      }
      return estado.speechRecognition === 'granted' ? 'concedido' : 'denegado';
    } catch {
      return 'denegado';
    }
  }

  if (!obtenerWebRecognition()) return 'no-disponible';
  // En el navegador, getUserMedia muestra el diálogo de permiso del micrófono
  if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      return 'concedido';
    } catch {
      return 'denegado';
    }
  }
  return 'concedido';
}

// ──────────────────────────── Escuchar ────────────────────────────

/** Cancela la escucha en curso (si la hay). */
let cancelarEscuchaActual: (() => void) | null = null;
/** Reconocedor web en uso (solo navegador). */
let webRecActual: any = null;
/** Marca de cancelación para la espera entre intentos. */
let cancelado = false;
/** Número de la escucha más reciente (para que una vieja no limpie a una nueva). */
let generacion = 0;

/**
 * Deja el reconocedor libre: stop() con límite de tiempo (en Android no resuelve),
 * quita los listeners y confirma con isListening() que ya no está escuchando.
 */
export async function reiniciarReconocedor(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await conLimite(SpeechRecognition.stop(), 300);
    await conLimite(SpeechRecognition.removeAllListeners(), 300);
    for (let i = 0; i < 10; i++) {
      const r = await conLimite(SpeechRecognition.isListening(), 300);
      if (!r?.listening) return;
      console.log(LOG, 'el reconocedor sigue escuchando, esperando a que se libere…');
      await conLimite(SpeechRecognition.stop(), 300);
      await esperar(100);
    }
    return;
  }
  if (webRecActual) {
    try {
      webRecActual.abort();
    } catch {
      /* ya detenido */
    }
    webRecActual = null;
  }
}

/** ¿El error significa que el micrófono estuvo abierto pero no hubo voz? */
function esSilencio(codigo: string): boolean {
  const c = codigo.toLowerCase();
  return c.includes('no match') || c.includes('no speech') || c.includes('no-speech');
}

type Intento =
  | { tipo: 'ok'; alternativas: string[] }
  | { tipo: 'silencio' }
  | { tipo: 'error'; codigo: string }
  | { tipo: 'cancelado' };

/** Un intento de escucha nativo (Android). */
function intentoNativo(idioma: string, maxMs: number, onEscuchando?: () => void): Promise<Intento> {
  return new Promise<Intento>((resolve) => {
    let terminado = false;
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    let handle: PluginListenerHandle | undefined;

    const terminar = (r: Intento) => {
      if (terminado) return;
      terminado = true;
      clearTimeout(temporizador);
      handle?.remove().catch(() => {});
      if (cancelarEscuchaActual === cancelar) cancelarEscuchaActual = null;
      resolve(r);
    };

    const cancelar = () => {
      SpeechRecognition.stop().catch(() => {});
      terminar({ tipo: 'cancelado' });
    };
    cancelarEscuchaActual = cancelar;

    /** Tiempo agotado: se para el micrófono y se espera lo que Android alcanzó a oír. */
    const agotado = () => {
      console.log(LOG, 'tiempo de escucha agotado, cerrando micrófono');
      SpeechRecognition.stop().catch(() => {});
      temporizador = setTimeout(() => terminar({ tipo: 'silencio' }), ESPERA_RESULTADO_TRAS_PARAR_MS);
    };
    const programar = (ms: number) => {
      clearTimeout(temporizador);
      temporizador = setTimeout(agotado, ms);
    };

    // Cuando empieza a hablar, se dan de nuevo los 6 s completos para no cortar la frase.
    SpeechRecognition.addListener('listeningState', (data) => {
      console.log(LOG, 'listeningState', data.status);
      if (!terminado && data.status === 'started') programar(maxMs);
    })
      .then((h) => {
        if (terminado) h.remove().catch(() => {});
        else handle = h;
      })
      .catch(() => {});

    SpeechRecognition.start({ language: idioma, maxResults: 5, popup: false, partialResults: false })
      .then((r) => {
        const alternativas = (r?.matches ?? []).map((t) => t.trim()).filter(Boolean);
        terminar(alternativas.length ? { tipo: 'ok', alternativas } : { tipo: 'silencio' });
      })
      .catch((e: unknown) => {
        const codigo = String((e as any)?.message ?? e ?? 'desconocido');
        terminar(esSilencio(codigo) ? { tipo: 'silencio' } : { tipo: 'error', codigo });
      });

    // Android no avisa cuándo abre el micrófono: se cuenta desde start() + margen de arranque.
    programar(ARRANQUE_MIC_MS + maxMs);
    onEscuchando?.();
  });
}

/** Un intento de escucha con la Web Speech API (navegador). */
function intentoWeb(idioma: string, maxMs: number, onEscuchando?: () => void): Promise<Intento> {
  return new Promise<Intento>((resolve) => {
    const Rec = obtenerWebRecognition();
    if (!Rec) {
      resolve({ tipo: 'error', codigo: 'no-disponible' });
      return;
    }
    let terminado = false;
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    const rec = new Rec();
    webRecActual = rec;

    const terminar = (r: Intento) => {
      if (terminado) return;
      terminado = true;
      clearTimeout(temporizador);
      if (cancelarEscuchaActual === cancelar) cancelarEscuchaActual = null;
      if (webRecActual === rec) webRecActual = null;
      resolve(r);
    };
    const cancelar = () => {
      try {
        rec.abort();
      } catch {
        /* ya detenido */
      }
      terminar({ tipo: 'cancelado' });
    };
    cancelarEscuchaActual = cancelar;

    rec.lang = idioma;
    rec.continuous = false;
    rec.interimResults = false;
    rec.maxAlternatives = 5;
    // En el navegador sí hay evento real de micrófono abierto: ahí empiezan los 6 s
    rec.onaudiostart = () => {
      onEscuchando?.();
      clearTimeout(temporizador);
      temporizador = setTimeout(() => {
        try {
          rec.stop(); // entrega lo que haya oído (onresult) o termina en onend
        } catch {
          terminar({ tipo: 'silencio' });
        }
      }, maxMs);
    };
    rec.onresult = (event: any) => {
      const resultado = event.results?.[0];
      const alternativas: string[] = [];
      if (resultado) {
        for (let i = 0; i < resultado.length; i++) alternativas.push(String(resultado[i].transcript).trim());
      }
      const limpias = alternativas.filter(Boolean);
      terminar(limpias.length ? { tipo: 'ok', alternativas: limpias } : { tipo: 'silencio' });
    };
    rec.onerror = (ev: any) => {
      const codigo = String(ev?.error ?? 'desconocido');
      if (codigo === 'aborted') terminar({ tipo: 'cancelado' });
      else terminar(esSilencio(codigo) ? { tipo: 'silencio' } : { tipo: 'error', codigo });
    };
    rec.onend = () => terminar({ tipo: 'silencio' });
    try {
      rec.start();
      // Si el navegador nunca abre el micrófono, no quedarse esperando para siempre
      temporizador = setTimeout(() => cancelar(), ARRANQUE_MIC_MS * 3 + maxMs);
    } catch (e) {
      terminar({ tipo: 'error', codigo: String((e as any)?.message ?? e) });
    }
  });
}

/**
 * Abre el micrófono y escucha una frase.
 * - Hace un reinicio limpio del reconocedor antes de empezar.
 * - Si falla al iniciar (busy, client side, etc.), espera 800 ms y reintenta UNA vez sin avisar.
 * - Siempre deja el reconocedor detenido y sin listeners al terminar.
 */
export async function escuchar(opciones: OpcionesEscucha = {}): Promise<ResultadoEscucha> {
  const idioma = opciones.idioma ?? 'es-ES';
  const maxMs = opciones.maxMs ?? 6000;
  const intentar = Capacitor.isNativePlatform() ? intentoNativo : intentoWeb;
  const errores: string[] = [];

  // Solo una escucha a la vez
  cancelarEscuchaActual?.();
  cancelado = false;
  const mia = ++generacion;

  try {
    for (let n = 1; n <= 2; n++) {
      await reiniciarReconocedor();
      console.log(LOG, `intento ${n}: abriendo micrófono (${idioma})`);
      const r = await intentar(idioma, maxMs, opciones.onEscuchando);
      if (r.tipo === 'ok') return { estado: 'ok', alternativas: r.alternativas, errores };
      if (r.tipo === 'silencio') return { estado: 'silencio', errores };
      if (r.tipo === 'cancelado') return { estado: 'cancelado', errores };

      errores.push(r.codigo);
      console.log(LOG, `intento ${n} falló al iniciar:`, r.codigo);
      if (n === 1) {
        await esperar(ESPERA_REINTENTO_MS);
        // Si cancelaron durante la espera, no reintentar
        if (cancelado) return { estado: 'cancelado', errores };
      }
    }
    return { estado: 'ocupado', errores };
  } finally {
    // Siempre: reconocedor detenido y sin listeners (salvo que ya empezó otra escucha)
    if (mia === generacion) await reiniciarReconocedor();
  }
}

/** Cierra el micrófono si está escuchando (también corta un reintento pendiente). */
export async function detenerEscucha(): Promise<void> {
  cancelado = true;
  cancelarEscuchaActual?.();
  await reiniciarReconocedor();
}

// ─────────────────────────── Comparación ──────────────────────────

/** Minúsculas, sin tildes, sin signos y con espacios simples. */
export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let previa = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const actual = [i];
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      actual[j] = Math.min(previa[j] + 1, actual[j - 1] + 1, previa[j - 1] + costo);
    }
    previa = actual;
  }
  return previa[b.length];
}

/** Similitud entre 0 y 1 basada en la distancia de Levenshtein. */
export function similitud(a: string, b: string): number {
  const largo = Math.max(a.length, b.length);
  return largo === 0 ? 1 : 1 - levenshtein(a, b) / largo;
}

export const UMBRAL_SIMILITUD = 0.75;

/**
 * ¿Lo escuchado corresponde a alguna de las frases aceptadas?
 * Coincide si, ya normalizados, el texto contiene la frase o la similitud es >= 0.75.
 */
export function coincide(escuchado: string, frases: string | string[]): boolean {
  const texto = normalizar(escuchado);
  if (!texto) return false;
  const lista = Array.isArray(frases) ? frases : [frases];
  return lista.some((frase) => {
    const objetivo = normalizar(frase);
    if (!objetivo) return false;
    return texto.includes(objetivo) || similitud(texto, objetivo) >= UMBRAL_SIMILITUD;
  });
}
