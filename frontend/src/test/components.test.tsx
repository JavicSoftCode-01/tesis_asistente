import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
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

  it('renders SettingsScreen with speech rate and editable wake word', () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <SettingsScreen />
        </MemoryRouter>
      </AppProvider>
    );

    expect(screen.getByText(/Ajustes/i)).toBeInTheDocument();
    expect(screen.getByText(/Velocidad de voz/i)).toBeInTheDocument();
    expect(screen.getByText(/Palabra de activación/i)).toBeInTheDocument();
    expect(screen.getByText(/Vibrar con cada aviso/i)).toBeInTheDocument();
    expect(screen.getByText(/Cerrar sesión/i)).toBeInTheDocument();
  });
});
