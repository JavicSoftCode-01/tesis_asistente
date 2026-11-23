import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { globalVoiceEngine } from '../core/voice/VoiceEngine';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider } from '../context/AppContext';
import { HomeScreen } from '../pages/HomeScreen';
import { SendingAlertScreen } from '../pages/SendingAlertScreen';
import { SettingsScreen } from '../pages/SettingsScreen';

describe('Frontend UI Components (L2 Tests)', () => {
  it('renders HomeScreen with title, cards, and SOS emergency button', () => {
    localStorage.setItem('asistente_user_name', 'Melanie');
    render(
      <AppProvider>
        <MemoryRouter>
          <HomeScreen />
        </MemoryRouter>
      </AppProvider>
    );

    expect(screen.getAllByText(/ASISTENTE/i)[0]).toBeInTheDocument();
    expect(screen.getByText(/Hola, Melanie/i)).toBeInTheDocument();
    expect(screen.getByText(/Detección de objetos/i)).toBeInTheDocument();
    expect(screen.getByText(/Escáner visual/i)).toBeInTheDocument();
    expect(screen.getByText(/Botón de emergencia/i)).toBeInTheDocument();
  });

  it('renders SendingAlertScreen with 10s countdown and cancellation button', () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <SendingAlertScreen />
        </MemoryRouter>
      </AppProvider>
    );

    expect(screen.getByText(/Enviando alerta.../i)).toBeInTheDocument();
    expect(screen.getByText(/10s/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Cancelar envío de alerta de emergencia/i })
    ).toBeInTheDocument();
  });

  it('HomeScreen: botón "Tutorial" con nombre accesible exacto, único, y sin «Di Asistente»', () => {
    const speak = vi.spyOn(globalVoiceEngine, 'speak').mockResolvedValue();
    const stop = vi.spyOn(globalVoiceEngine, 'stopSpeaking').mockImplementation(() => {});
    localStorage.setItem('asistente_user_name', 'Melanie');
    render(
      <AppProvider>
        <MemoryRouter>
          <HomeScreen />
        </MemoryRouter>
      </AppProvider>
    );

    const tutorial = screen.getByRole('button', { name: 'Tutorial' });
    expect(tutorial.tagName).toBe('BUTTON');
    expect(screen.getAllByText(/Tutorial/i)).toHaveLength(1);
    expect(screen.queryByText(/Di «/)).not.toBeInTheDocument();

    fireEvent.click(tutorial);
    expect(speak).toHaveBeenCalledWith(expect.stringContaining('Hola, Melanie'));
    fireEvent.click(tutorial);
    expect(stop).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('renders SettingsScreen with speech rate and without wake word', () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <SettingsScreen />
        </MemoryRouter>
      </AppProvider>
    );

    expect(screen.getByText(/Ajustes/i)).toBeInTheDocument();
    expect(screen.getByText(/Velocidad de voz/i)).toBeInTheDocument();
    expect(screen.queryByText(/Palabra de activación/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument();
    expect(screen.getByText(/Vibrar con cada aviso/i)).toBeInTheDocument();
    expect(screen.getByText(/Cerrar sesión/i)).toBeInTheDocument();
  });
});
