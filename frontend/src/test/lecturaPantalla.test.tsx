import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, act, fireEvent } from '@testing-library/react';
import { useLecturaAutomatica } from '../core/voice/useLecturaAutomatica';
import { globalVoiceEngine, VoiceEngine } from '../core/voice/VoiceEngine';
import {
  getTextoAjustes,
  getTextoContactos,
  getTextoTutorialInicio,
  PREGUNTA_INICIO,
} from '../core/voice/textosPantalla';
import type { EmergencyContact } from '../context/AppContext';

const Pantalla: React.FC<{ texto: string; listo?: boolean; clave?: string }> = ({
  texto,
  listo,
  clave,
}) => {
  useLecturaAutomatica(texto, listo, clave);
  return null;
};

const setUserActivation = (hasBeenActive: boolean | undefined) => {
  Object.defineProperty(navigator, 'userActivation', {
    configurable: true,
    value: hasBeenActive === undefined ? undefined : { hasBeenActive },
  });
};

describe('useLecturaAutomatica', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setUserActivation(true);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    setUserActivation(undefined);
  });

  it('lee una sola vez al montar, también con StrictMode', async () => {
    const spy = vi.spyOn(globalVoiceEngine, 'speakWithResult').mockResolvedValue('ok');
    render(
      <React.StrictMode>
        <Pantalla texto="Hola" />
      </React.StrictMode>
    );
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith('Hola');
  });

  it('espera a que los datos estén listos y lee el texto más reciente', async () => {
    const spy = vi.spyOn(globalVoiceEngine, 'speakWithResult').mockResolvedValue('ok');
    const { rerender } = render(<Pantalla texto="Sin contactos" listo={false} />);
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(spy).not.toHaveBeenCalled();
    rerender(<Pantalla texto="Tienes 2 contactos" listo />);
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith('Tienes 2 contactos');
  });

  it('cancela la lectura al salir de la pantalla', () => {
    const stop = vi.spyOn(globalVoiceEngine, 'stopSpeaking').mockImplementation(() => {});
    const { unmount } = render(<Pantalla texto="Hola" />);
    unmount();
    expect(stop).toHaveBeenCalled();
  });

  it('si el navegador bloquea la voz, lee en la primera interacción del usuario', async () => {
    setUserActivation(false);
    const checked = vi.spyOn(globalVoiceEngine, 'speakWithResult').mockResolvedValue('ok');
    const speak = vi.spyOn(globalVoiceEngine, 'speak').mockResolvedValue();
    render(<Pantalla texto="Ajustes" />);
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(checked).not.toHaveBeenCalled();
    expect(speak).not.toHaveBeenCalled();

    fireEvent.pointerUp(document.body);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenCalledWith('Ajustes');
    fireEvent.pointerUp(document.body);
    expect(speak).toHaveBeenCalledTimes(1);
  });

  it('si speak devuelve "bloqueado", reintenta en la primera interacción', async () => {
    vi.spyOn(globalVoiceEngine, 'speakWithResult').mockResolvedValue('bloqueado');
    const speak = vi.spyOn(globalVoiceEngine, 'speak').mockResolvedValue();
    render(<Pantalla texto="Historial" />);
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(speak).toHaveBeenCalledWith('Historial');
  });
});

describe('useLecturaAutomatica con clave (pestañas)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setUserActivation(true);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    setUserActivation(undefined);
  });

  it('al cambiar la clave corta la voz y lee el texto nuevo; sin cambio no repite', async () => {
    const spy = vi.spyOn(globalVoiceEngine, 'speakWithResult').mockResolvedValue('ok');
    const stop = vi.spyOn(globalVoiceEngine, 'stopSpeaking').mockImplementation(() => {});
    const { rerender } = render(<Pantalla texto="Leer texto" clave="text" />);
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(spy).toHaveBeenLastCalledWith('Leer texto');

    // Mismo texto/clave en un re-render: no vuelve a leer
    rerender(<Pantalla texto="Leer texto" clave="text" />);
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(spy).toHaveBeenCalledTimes(1);

    rerender(<Pantalla texto="Describir objeto" clave="object" />);
    expect(stop).toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenLastCalledWith('Describir objeto');
  });

  it('no lee un texto vacío', async () => {
    const spy = vi.spyOn(globalVoiceEngine, 'speakWithResult').mockResolvedValue('ok');
    render(<Pantalla texto="" />);
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('VoiceEngine: la escucha se pausa mientras la app habla', () => {
  it('detiene el reconocimiento al hablar y lo reanuda al terminar', async () => {
    const engine = new VoiceEngine();
    const rec = { start: vi.fn(), abort: vi.fn(), stop: vi.fn() };
    (engine as any).recognition = rec;
    engine.startListening(() => {});
    expect(rec.start).toHaveBeenCalledTimes(1);

    const done = engine.speakWithResult('Hola');
    expect(rec.abort).toHaveBeenCalledTimes(1);
    expect((engine as any).isListening).toBe(false);
    await new Promise((r) => setTimeout(r, 30));
    await done;
    expect(rec.start).toHaveBeenCalledTimes(2);
    expect((engine as any).isListening).toBe(true);
    engine.stopListening();
  });

  it('no reanuda si se llamó stopListening mientras hablaba', async () => {
    const engine = new VoiceEngine();
    const rec = { start: vi.fn(), abort: vi.fn(), stop: vi.fn() };
    (engine as any).recognition = rec;
    engine.startListening(() => {});
    const done = engine.speakWithResult('Hola');
    engine.stopListening();
    await new Promise((r) => setTimeout(r, 30));
    await done;
    expect(rec.start).toHaveBeenCalledTimes(1);
    expect((engine as any).isListening).toBe(false);
  });
});

describe('Textos de pantalla', () => {
  it('Tutorial de Inicio: saludo, opciones y menú inferior, sin "En línea"', () => {
    const t = getTextoTutorialInicio({ userName: 'Ana' });
    expect(t).toContain('Hola, Ana');
    expect(t).toContain(PREGUNTA_INICIO);
    expect(t.toLowerCase()).not.toContain('en línea');
    expect(t).not.toContain('Di «');
    expect(t).not.toContain('activación');
    for (const o of ['Detección de objetos', 'Escáner visual', 'Práctica de voz', 'SOS']) {
      expect(t).toContain(o);
    }
    for (const s of ['Inicio:', 'Historial:', 'Contactos:', 'Ajustes:']) {
      expect(t).toContain(s);
    }
  });

  it('Contactos: detalle de cada contacto y opción de agregar', () => {
    const c: EmergencyContact = {
      id: '1',
      name: 'Rosa',
      relationship: 'Madre',
      phone: '0991234567',
      email: 'r@x.com',
      notifyBy: 'email',
      isPrimary: true,
    };
    const t = getTextoContactos([c]);
    expect(t).toContain('Rosa');
    expect(t).toContain('contacto principal');
    expect(t).toContain('Madre');
    expect(t).toContain('0 9 9 1 2 3 4 5 6 7');
    expect(t).toContain('aviso por correo electrónico');
    expect(t).toContain('Agregar contacto');
    expect(getTextoContactos([])).toContain('Todavía no tienes contactos');
  });

  it('Ajustes: incluye Comentarios y Cerrar sesión', () => {
    const t = getTextoAjustes({
      velocidad: '1.2x',
      vibrateEnabled: true,
      maxCaracteresComentario: 1000,
    });
    // Comentarios: texto fijo, sin mencionar secciones
    expect(t).toContain(
      'Enviar comentario. Puedes escribirnos tu opinión sobre cualquier parte de la app, lo que podemos mejorar o lo que te funciona bien. Escribe tu comentario de hasta 1000 caracteres y presiona Enviar comentario.'
    );
    expect(t).not.toMatch(/sección|General|seleccionada/i);
    expect(t).toContain('Velocidad de voz en 1.2x');
    expect(t).not.toContain('activación');
    expect(t).toContain('Vibración activada');
    expect(t).toContain('Enviar comentario');
    expect(t).toContain('Cerrar sesión');
  });
});
