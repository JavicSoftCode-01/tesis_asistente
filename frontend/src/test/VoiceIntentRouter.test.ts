import { describe, it, expect } from 'vitest';
import { VoiceIntentRouter } from '../core/voice/VoiceIntentRouter';

describe('VoiceIntentRouter (L1 Unit Test)', () => {
  const router = new VoiceIntentRouter('asistente');

  it('routes emergency command synonyms correctly', () => {
    expect(router.route('emergencia').intent).toBe('EMERGENCIA');
    expect(router.route('ayuda').intent).toBe('EMERGENCIA');
    expect(router.route('auxilio').intent).toBe('EMERGENCIA');
    expect(router.route('sos').intent).toBe('EMERGENCIA');
  });

  it('routes cancellation command', () => {
    expect(router.route('cancelar').intent).toBe('CANCELAR');
    expect(router.route('no enviar').intent).toBe('CANCELAR');
  });

  it('routes text reading and repetition', () => {
    expect(router.route('leer texto').intent).toBe('LEER_TEXTO');
    expect(router.route('repetir').intent).toBe('REPETIR');
    expect(router.route('otra vez').intent).toBe('REPETIR');
  });

  it('routes obstacle query "¿qué hay frente a mí?"', () => {
    expect(router.route('¿qué hay frente a mí?').intent).toBe('QUE_HAY_FRENTE');
    expect(router.route('que hay frente a mi').intent).toBe('QUE_HAY_FRENTE');
  });

  it('detects wake word and routes prefixed spoken command', () => {
    const res = router.route('Asistente, leer texto');
    expect(res.wakeWordDetected).toBe(true);
    expect(res.intent).toBe('LEER_TEXTO');
  });

  it('handles navigation intents', () => {
    expect(router.route('ir a inicio').intent).toBe('NAV_INICIO');
    expect(router.route('ir a contactos').intent).toBe('NAV_CONTACTOS');
    expect(router.route('ir a historial').intent).toBe('NAV_HISTORIAL');
    expect(router.route('ir a ajustes').intent).toBe('NAV_AJUSTES');
  });

  it('returns UNKNOWN for unrecognizable phrase', () => {
    const res = router.route('hablar de fútbol');
    expect(res.intent).toBe('UNKNOWN');
  });
});
