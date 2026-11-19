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
 */
import { Capacitor } from '@capacitor/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';

export type EstadoPermiso = 'concedido' | 'denegado' | 'no-disponible';

export interface OpcionesEscucha {
  /** Idioma del reconocedor. Por defecto "es-ES". */
  idioma?: string;
  /** Tiempo máximo de escucha en milisegundos. Por defecto 6000. */
  maxMs?: number;
}

// ───────────────────────────── Hablar ─────────────────────────────

/** Dice el texto en voz alta con la velocidad de Ajustes. Se resuelve al terminar de hablar. */
export function hablar(texto: string): Promise<void> {
  return globalVoiceEngine.speak(texto);
}

/** Corta cualquier voz en curso. */
export function detenerVoz(): void {
  globalVoiceEngine.stopSpeaking();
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

/** Cancela la escucha en curso (resuelve la promesa de escuchar() con []). */
let cancelarEscuchaActual: (() => void) | null = null;

/**
 * Abre el micrófono y escucha una frase.
 * Devuelve las alternativas reconocidas (la más probable primero) o [] si no escuchó nada,
 * se agotó el tiempo o se canceló con detenerEscucha().
 */
export function escuchar(opciones: OpcionesEscucha = {}): Promise<string[]> {
  const idioma = opciones.idioma ?? 'es-ES';
  const maxMs = opciones.maxMs ?? 6000;

  // Solo una escucha a la vez
  detenerEscucha();

  return new Promise<string[]>((resolve) => {
    let terminado = false;
    let webRec: any = null;

    const terminar = (resultado: string[]) => {
      if (terminado) return;
      terminado = true;
      clearTimeout(temporizador);
      if (cancelarEscuchaActual === cancelar) cancelarEscuchaActual = null;
      resolve(resultado.map((t) => t.trim()).filter(Boolean));
    };

    const cancelar = () => {
      if (Capacitor.isNativePlatform()) {
        SpeechRecognition.stop().catch(() => {});
      } else {
        try {
          webRec?.abort();
        } catch {
          /* ya detenido */
        }
      }
      terminar([]);
    };
    cancelarEscuchaActual = cancelar;

    const temporizador = setTimeout(cancelar, maxMs);

    if (Capacitor.isNativePlatform()) {
      SpeechRecognition.start({
        language: idioma,
        maxResults: 5,
        popup: false,
        partialResults: false,
      })
        .then((r) => terminar(r?.matches ?? []))
        // Android rechaza con "No match" / "Didn't understand" cuando hay silencio
        .catch(() => terminar([]));
      return;
    }

    const Rec = obtenerWebRecognition();
    if (!Rec) {
      terminar([]);
      return;
    }
    try {
      webRec = new Rec();
      webRec.lang = idioma;
      webRec.continuous = false;
      webRec.interimResults = false;
      webRec.maxAlternatives = 5;
      webRec.onresult = (event: any) => {
        const resultado = event.results?.[0];
        const alternativas: string[] = [];
        if (resultado) {
          for (let i = 0; i < resultado.length; i++) alternativas.push(resultado[i].transcript);
        }
        terminar(alternativas);
      };
      webRec.onerror = () => terminar([]);
      webRec.onend = () => terminar([]);
      webRec.start();
    } catch {
      terminar([]);
    }
  });
}

/** Cierra el micrófono si está escuchando. */
export function detenerEscucha(): void {
  if (cancelarEscuchaActual) {
    cancelarEscuchaActual();
  } else if (Capacitor.isNativePlatform()) {
    SpeechRecognition.stop().catch(() => {});
  }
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
