import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Solo en desarrollo: window.__historialDemo.cargar() / .borrar() (no se incluye en el APK)
if (import.meta.env.DEV) {
  void import('./core/history/historyDemo').then((m) => m.installHistoryDemo());
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
