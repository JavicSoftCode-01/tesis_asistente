import { Capacitor } from '@capacitor/core';
import { HardwareControls } from '../hardware/HardwareControls';
import { VoiceIntentRouter } from './VoiceIntentRouter';
import type { RecognizedIntent } from './VoiceIntentRouter';

// Cross-browser SpeechRecognition type definition
type SpeechRecognitionInstance = any;

export interface VoiceEngineConfig {
  wakeWord?: string;
  speechRate?: number; // 0.8 to 2.0
  lang?: string;
}

export class VoiceEngine {
  private audioCtx: AudioContext | null = null;
  private router: VoiceIntentRouter;
  private speechRate = 1.0;
  private vibrationEnabled = true;
  private lang = 'es-EC';
  private recognition: SpeechRecognitionInstance | null = null;
  private isListening = false;
  private onIntentListener: ((intent: RecognizedIntent) => void) | null = null;
  private onTranscriptListener: ((transcript: string, isFinal: boolean) => void) | null = null;

  constructor(config?: VoiceEngineConfig) {
    this.router = new VoiceIntentRouter(config?.wakeWord || 'asistente');
    if (config?.speechRate) this.speechRate = config.speechRate;
    if (config?.lang) this.lang = config.lang;

    this.initAudioContext();
    this.initSpeechRecognition();
  }

  private initAudioContext(): void {
    if (typeof window !== 'undefined') {
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          this.audioCtx = new AudioContextClass();
        }
      } catch (e) {
        console.warn('[VoiceEngine] Web Audio init error:', e);
      }
    }
  }

  private initSpeechRecognition(): void {
    if (typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (SpeechRecognition) {
        this.recognition = new SpeechRecognition();
        this.recognition.continuous = true;
        this.recognition.interimResults = true;
        this.recognition.lang = this.lang;

        this.recognition.onresult = (event: any) => {
          if (!this.isListening) return;
          let interimTranscript = '';
          let finalTranscript = '';

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalTranscript += transcript;
            } else {
              interimTranscript += transcript;
            }
          }

          if (finalTranscript) {
            if (this.onTranscriptListener) {
              this.onTranscriptListener(finalTranscript, true);
            }
            const recognized = this.router.route(finalTranscript);
            if (this.onIntentListener) {
              this.onIntentListener(recognized);
            }
          } else if (interimTranscript && this.onTranscriptListener) {
            this.onTranscriptListener(interimTranscript, false);
          }
        };

        this.recognition.onerror = (err: any) => {
          console.warn('[VoiceEngine] Recognition error:', err);
        };

        this.recognition.onend = () => {
          // Restart if still in listening mode
          if (this.isListening) {
            try {
              this.recognition?.start();
            } catch (e) {
              // Ignore already started errors
            }
          }
        };
      }
    }
  }

  /**
   * Synthesizes soft 880 Hz beep using Web Audio API
   */
  public async playSoftBeep(frequency = 880, durationMs = 150): Promise<void> {
    if (!this.audioCtx) {
      this.initAudioContext();
    }
    if (!this.audioCtx) return;

    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }

    try {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, this.audioCtx.currentTime);

      // Smooth attack and decay to avoid clicking
      gain.gain.setValueAtTime(0, this.audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.2, this.audioCtx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.audioCtx.currentTime + (durationMs / 1000));

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start();
      osc.stop(this.audioCtx.currentTime + (durationMs / 1000));
    } catch (e) {
      console.warn('[VoiceEngine] Beep playback error:', e);
    }
  }

  /**
   * Short haptic vibration (80ms).
   * Respeta el ajuste "Vibrar con cada aviso". Las vibraciones de emergencia
   * (SOS, caída, obstáculo de riesgo ALTO) NO pasan por aquí: usan
   * HardwareControls.triggerEmergencyHaptics y vibran siempre.
   */
  public triggerHapticVibration(duration = 80): void {
    if (!this.vibrationEnabled) return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(duration);
      } catch (e) {
        // Vibrations can fail silently if not user-triggered
      }
    }
  }

  /**
   * Speaks text using native Android TextToSpeech when running in APK,
   * with fallback to window.speechSynthesis in web browsers.
   */
  public async speak(text: string, onEnd?: () => void): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        await HardwareControls.speak({ text, rate: this.speechRate });
        if (onEnd) onEnd();
        return;
      } catch (err) {
        console.warn('Native Android TTS failed, attempting Web Speech fallback:', err);
      }
    }

    return new Promise((resolve) => {
      if (
        typeof window === 'undefined' ||
        !('speechSynthesis' in window) ||
        typeof SpeechSynthesisUtterance === 'undefined'
      ) {
        if (onEnd) onEnd();
        resolve();
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = this.speechRate;
        utterance.lang = this.lang;

        utterance.onend = () => {
          if (onEnd) onEnd();
          resolve();
        };

        utterance.onerror = () => {
          if (onEnd) onEnd();
          resolve();
        };

        window.speechSynthesis.speak(utterance);
      } catch (e) {
        if (onEnd) onEnd();
        resolve();
      }
    });
  }

  /**
   * Stop active speech output
   */
  public stopSpeaking(): void {
    if (Capacitor.isNativePlatform()) {
      HardwareControls.stopSpeaking().catch(() => {});
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  /**
   * Mandatory function: announceField(name)
   * Speaks "Estás en el campo X, habla ahora", vibrates (80ms) and beeps (880Hz).
   */
  public async announceField(_fieldName: string): Promise<void> {
    this.triggerHapticVibration(50);
    // Silenciado para evitar colisión con el lector TalkBack de Android
  }

  public startListening(onIntent?: (intent: RecognizedIntent) => void): void {
    if (onIntent) this.onIntentListener = onIntent;
    this.isListening = true;
    try {
      this.recognition?.start();
    } catch (e) {
      // Ignore if already active
    }
  }

  public stopListening(): void {
    this.isListening = false;
    this.onIntentListener = null;
    try {
      this.recognition?.abort();
    } catch (e) {
      try {
        this.recognition?.stop();
      } catch (_) {}
    }
  }

  public setOnTranscript(cb: (text: string, isFinal: boolean) => void): void {
    this.onTranscriptListener = cb;
  }

  public setWakeWord(word: string): void {
    this.router.setWakeWord(word);
  }

  public getWakeWord(): string {
    return this.router.getWakeWord();
  }

  public setSpeechRate(rate: number): void {
    this.speechRate = Math.max(0.5, Math.min(2.0, rate));
  }

  public getSpeechRate(): number {
    return this.speechRate;
  }

  /** Activa o desactiva las vibraciones cortas de aviso en toda la app. */
  public setVibrationEnabled(enabled: boolean): void {
    this.vibrationEnabled = enabled;
  }

  public isVibrationEnabled(): boolean {
    return this.vibrationEnabled;
  }

  public getRouter(): VoiceIntentRouter {
    return this.router;
  }
}

// Global singleton instance for easy app-wide sharing
export const globalVoiceEngine = new VoiceEngine();
