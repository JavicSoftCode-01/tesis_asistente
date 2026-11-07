export type VoiceIntentType =
  | 'REPETIR'
  | 'LEER_TEXTO'
  | 'DESCRIBIR_OBJETO'
  | 'EMERGENCIA'
  | 'CANCELAR'
  | 'ACTIVAR_DETECCION'
  | 'PAUSAR_GUIA'
  | 'QUE_HAY_FRENTE'
  | 'NAV_INICIO'
  | 'NAV_CONTACTOS'
  | 'NAV_HISTORIAL'
  | 'NAV_AJUSTES'
  | 'UNKNOWN';

export interface RecognizedIntent {
  intent: VoiceIntentType;
  rawText: string;
  confidence: number;
  wakeWordDetected: boolean;
}

const INTENT_RULES: Array<{ intent: VoiceIntentType; keywords: string[] }> = [
  {
    intent: 'CANCELAR',
    keywords: ['cancelar', 'anular', 'detener alerta', 'no enviar', 'no envíes', 'detente', 'alto'],
  },
  {
    intent: 'EMERGENCIA',
    keywords: ['emergencia', 'auxilio', 'ayuda', 'socorro', 'sos', 'botón de emergencia'],
  },
  {
    intent: 'REPETIR',
    keywords: ['repetir', 'repite', 'otra vez', 'repite indicación', 'repíteme'],
  },
  {
    intent: 'LEER_TEXTO',
    keywords: ['leer texto', 'lee texto', 'leer letrero', 'lee el letrero', 'leer cartel', 'leer'],
  },
  {
    intent: 'DESCRIBIR_OBJETO',
    keywords: ['describir objeto', 'describe objeto', 'describir', 'describe', 'qué veo', 'describir lo que hay'],
  },
  {
    intent: 'QUE_HAY_FRENTE',
    keywords: ['qué hay frente a mí', 'que hay frente a mi', 'qué tengo al frente', 'que tengo al frente', 'frente a mí', 'frente a mi', 'al frente'],
  },
  {
    intent: 'ACTIVAR_DETECCION',
    keywords: ['activar detección', 'activar deteccion', 'iniciar guía', 'iniciar guia', 'guía del camino', 'guia del camino', 'detección de objetos', 'guíame'],
  },
  {
    intent: 'PAUSAR_GUIA',
    keywords: ['pausar guía', 'pausar guia', 'pausar', 'pausa', 'detener guía', 'detener deteccion'],
  },
  {
    intent: 'NAV_INICIO',
    keywords: ['ir a inicio', 'volver al inicio', 'ir al inicio', 'inicio', 'pantalla de inicio'],
  },
  {
    intent: 'NAV_CONTACTOS',
    keywords: ['ir a contactos', 'contactos', 'mis contactos', 'agenda'],
  },
  {
    intent: 'NAV_HISTORIAL',
    keywords: ['ir a historial', 'historial', 'ver historial', 'registro de sesiones'],
  },
  {
    intent: 'NAV_AJUSTES',
    keywords: ['ir a ajustes', 'ajustes', 'configuración', 'preferencias'],
  },
];

export class VoiceIntentRouter {
  private wakeWord: string;

  constructor(wakeWord = 'asistente') {
    this.wakeWord = wakeWord.toLowerCase().trim();
  }

  public setWakeWord(newWord: string): void {
    this.wakeWord = newWord.toLowerCase().trim();
  }

  public getWakeWord(): string {
    return this.wakeWord;
  }

  /**
   * Process spoken phrase, stripping wake word if present and classifying intent.
   */
  public route(spokenPhrase: string): RecognizedIntent {
    let clean = spokenPhrase.toLowerCase().trim();
    // Normalize punctuation
    clean = clean.replace(/[.,/#!$%^&*;:{}=\-_`~()?¿!¡]/g, '');

    let wakeWordDetected = false;

    // Check if phrase starts with or includes the wake word
    if (this.wakeWord && clean.includes(this.wakeWord)) {
      wakeWordDetected = true;
      // Strip wake word for intent parsing
      clean = clean.replace(new RegExp(`\\b${this.wakeWord}\\b`, 'g'), '').trim();
    }

    for (const rule of INTENT_RULES) {
      for (const kw of rule.keywords) {
        if (clean === kw || clean.startsWith(kw) || clean.includes(kw)) {
          return {
            intent: rule.intent,
            rawText: spokenPhrase,
            confidence: 0.95,
            wakeWordDetected,
          };
        }
      }
    }

    return {
      intent: 'UNKNOWN',
      rawText: spokenPhrase,
      confidence: 0.2,
      wakeWordDetected,
    };
  }
}
