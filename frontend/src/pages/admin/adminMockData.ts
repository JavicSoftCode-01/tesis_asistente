/**
 * Datos de ejemplo del Panel Administrativo (modo "mock").
 * Se generan relativos a la fecha actual para que "Hoy", "Ayer" y el
 * calendario del mes siempre tengan sentido. El reloj de referencia del
 * modo mock es HOY a las 01:20, así "Última hace 8 min" y "Revisado ·
 * hoy 01:20" coinciden con el diseño.
 */
import type {
  Comentario,
  EstadisticasUsuario,
  EventoAuditoria,
  RegistroError,
  TipoActividad,
  UsuarioResumen,
} from './adminTypes';
import { claveDia } from './adminFormato';

const hoy0 = new Date();
hoy0.setHours(0, 0, 0, 0);

/** Fecha ISO: `diasAtras` días antes de hoy, a la hora indicada */
const en = (diasAtras: number, h: number, m: number, s = 0): string => {
  const d = new Date(hoy0);
  d.setDate(d.getDate() - diasAtras);
  d.setHours(h, m, s, 0);
  return d.toISOString();
};

export const MOCK_AHORA = en(0, 1, 20);

export const COLOR_AVATAR = {
  ambar: '#A8733A',
  oliva: '#6B7A3C',
  marino: '#3A5680',
};

export const USUARIOS: UsuarioResumen[] = [
  { id: 'u1', nombre: 'Ana Torres', correo: 'ana.torres@gmail.com', iniciales: 'AT', color: COLOR_AVATAR.ambar },
  { id: 'u2', nombre: 'Luis Mora', correo: 'luis.mora@gmail.com', iniciales: 'LM', color: COLOR_AVATAR.oliva },
  { id: 'u3', nombre: 'Carlos Pérez', correo: 'carlos.perez@gmail.com', iniciales: 'CP', color: COLOR_AVATAR.marino },
];

const u = (id: string) => USUARIOS.find((x) => x.id === id)!;

let seq = 0;
const ev = (
  idUsuario: string,
  tipo: TipoActividad,
  fecha: string,
  detalle?: string,
  detalleCorto?: string
): EventoAuditoria => ({
  id: `e${++seq}`,
  idUsuario,
  usuario: u(idUsuario).nombre,
  tipo,
  fecha,
  detalle,
  detalleCorto: detalleCorto ?? detalle,
});

function construirEventos(): EventoAuditoria[] {
  const lista: EventoAuditoria[] = [
    // Hoy (datos del diseño)
    ev('u1', 'SOS', en(0, 1, 12), 'ubicación GPS compartida', 'GPS compartido'),
    ev('u3', 'DETECCION', en(0, 1, 5), '6 min de uso'),
    ev('u3', 'SESION_INICIO', en(0, 0, 58), 'Android'),
    ev('u1', 'ESCANER', en(0, 0, 47), 'leyó 2 documentos', '2 documentos'),
    ev('u2', 'SESION_CIERRE', en(0, 0, 30)),
    // Ayer
    ev('u2', 'PRACTICA_VOZ', en(1, 23, 10), '4 comandos'),
    ev('u2', 'SESION_INICIO', en(1, 22, 58), 'Android'),
    ev('u3', 'SESION_CIERRE', en(1, 20, 30)),
    ev('u3', 'ESCANER', en(1, 20, 5), 'leyó 1 documento', '1 documento'),
    ev('u2', 'HISTORIAL', en(1, 18, 12), 'revisó 3 sesiones', '3 sesiones'),
    ev('u1', 'DETECCION', en(1, 10, 20), '12 min de uso'),
    ev('u1', 'SESION_INICIO', en(1, 10, 2), 'Android'),
  ];

  // Sesiones de Carlos Pérez en el mes actual (mapa de calor: 18 al día 15)
  const patron = [1, 0, 2, 1, 3, 0, 1, 2, 0, 1, 2, 0, 1, 3, 1];
  const diaHoy = hoy0.getDate();
  for (let dia = 1; dia < diaHoy; dia++) {
    const atras = diaHoy - dia;
    const n = patron[(dia - 1) % patron.length];
    for (let k = 0; k < n; k++) {
      lista.push(ev('u3', 'SESION_INICIO', en(atras, 8 + k * 4, 15), 'Android'));
      lista.push(ev('u3', 'DETECCION', en(atras, 8 + k * 4, 25), `${10 + ((dia + k) % 15)} min de uso`));
    }
  }

  // Actividad de días anteriores de Ana y Luis
  for (let atras = 2; atras <= 20; atras++) {
    if (atras % 2 === 0) {
      lista.push(ev('u1', 'SESION_INICIO', en(atras, 9, 40), 'Android'));
      lista.push(ev('u1', 'ESCANER', en(atras, 9, 52), `leyó ${1 + (atras % 3)} documentos`, `${1 + (atras % 3)} documentos`));
    }
    if (atras % 3 === 0) {
      lista.push(ev('u2', 'SESION_INICIO', en(atras, 19, 0), 'Android'));
      lista.push(ev('u2', 'PRACTICA_VOZ', en(atras, 19, 10), `${2 + (atras % 4)} comandos`));
    }
  }

  // Otras dos alertas SOS (total del mes = 3 cuando hoy es 15)
  lista.push(ev('u1', 'SOS', en(4, 17, 33), 'ubicación GPS compartida', 'GPS compartido'));
  lista.push(ev('u2', 'SOS', en(9, 12, 8), 'ubicación GPS compartida', 'GPS compartido'));

  return lista.sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export const EVENTOS: EventoAuditoria[] = construirEventos();

const SECCIONES_POR_USUARIO: Record<string, EstadisticasUsuario['secciones']> = {
  u1: [
    { nombre: 'Escáner visual', porcentaje: 48, color: 'var(--color-warning)' },
    { nombre: 'Detección de objetos', porcentaje: 30, color: 'var(--color-primary)' },
    { nombre: 'Práctica de voz', porcentaje: 8, color: 'var(--color-slate)' },
  ],
  u2: [
    { nombre: 'Práctica de voz', porcentaje: 46, color: 'var(--color-slate)' },
    { nombre: 'Detección de objetos', porcentaje: 28, color: 'var(--color-primary)' },
    { nombre: 'Escáner visual', porcentaje: 14, color: 'var(--color-warning)' },
  ],
  u3: [
    { nombre: 'Detección de objetos', porcentaje: 42, color: 'var(--color-primary)' },
    { nombre: 'Escáner visual', porcentaje: 31, color: 'var(--color-warning)' },
    { nombre: 'Práctica de voz', porcentaje: 15, color: 'var(--color-slate)' },
  ],
};

export function estadisticasDe(idUsuario: string, anio: number, mes: number): EstadisticasUsuario {
  const sesiones = EVENTOS.filter((e) => {
    if (e.idUsuario !== idUsuario || e.tipo !== 'SESION_INICIO') return false;
    const d = new Date(e.fecha);
    return d.getFullYear() === anio && d.getMonth() === mes;
  });
  const porDia: Record<string, number> = {};
  for (const s of sesiones) {
    const k = claveDia(new Date(s.fecha));
    porDia[k] = (porDia[k] ?? 0) + 1;
  }
  return {
    sesionesMes: sesiones.length,
    promedioMin: 22,
    ultimaSesion: sesiones[0]?.fecha ?? null,
    sesionesPorDia: porDia,
    secciones: SECCIONES_POR_USUARIO[idUsuario] ?? [],
  };
}

// ---------------------------------------------------------------
// Comentarios: 5 nuevos + 12 revisados = 17
// ---------------------------------------------------------------
const com = (
  id: string,
  idUsuario: string,
  fecha: string,
  texto: string,
  seccion?: string,
  revisadoEn?: string
): Comentario => ({
  id,
  idUsuario,
  usuario: u(idUsuario).nombre,
  iniciales: u(idUsuario).iniciales,
  color: u(idUsuario).color,
  texto,
  seccion,
  fecha,
  estado: revisadoEn ? 'REVISADO' : 'NUEVO',
  revisadoPor: revisadoEn ? 'Administrador' : undefined,
  revisadoEn,
});

export const COMENTARIOS: Comentario[] = [
  com('c1', 'u1', en(0, 23, 40), 'La detección de objetos me avisa muy bien de las sillas, pero cuando hay muchas cosas habla demasiado rápido.', 'Detección de objetos'),
  com('c2', 'u2', en(1, 18, 12), 'Me gustaría que el botón SOS también avise por llamada a mi hija y no solo por correo.', 'Botón de emergencia'),
  com('c3', 'u3', en(3, 9, 3), 'El escáner leyó perfecto la etiqueta de mis medicinas.', 'Escáner visual'),
  com('c4', 'u1', en(4, 16, 45), 'Sería útil poder elegir una voz más grave para el asistente.', 'Ajustes'),
  com('c5', 'u2', en(5, 11, 20), 'La práctica de voz me ayudó a aprender los comandos en un día.', 'Práctica de voz'),
  // Revisados
  com('c6', 'u3', en(6, 10, 15), 'A veces la cámara tarda en abrir la primera vez.', 'Detección de objetos', en(4, 9, 30)),
  com('c7', 'u1', en(6, 20, 5), 'El historial me ayuda a recordar qué documentos leí.', 'Historial', en(4, 9, 32)),
  com('c8', 'u2', en(7, 8, 40), 'Quisiera que la vibración sea más fuerte al detectar escaleras.', 'Detección de objetos', en(5, 18, 10)),
  com('c9', 'u3', en(8, 13, 22), 'Muy fácil agregar a mi esposa como contacto de emergencia.', 'Contactos', en(6, 12, 0)),
  com('c10', 'u1', en(9, 17, 50), 'La alerta SOS llegó rápido al correo de mi hermano.', 'Botón de emergencia', en(7, 10, 45)),
  com('c11', 'u2', en(10, 9, 5), 'No encontraba el ajuste de velocidad de voz al principio.', 'Ajustes', en(8, 15, 20)),
  com('c12', 'u3', en(10, 19, 30), 'El escáner confundió un 8 con un 3 en una factura.', 'Escáner visual', en(8, 15, 25)),
  com('c13', 'u1', en(11, 7, 55), 'Me encanta que me diga por dónde hay camino libre.', 'Detección de objetos', en(9, 11, 0)),
  com('c14', 'u2', en(12, 14, 10), 'El registro fue sencillo con ayuda de la voz.', 'Registro', en(10, 9, 15)),
  com('c15', 'u3', en(13, 18, 40), 'Pido que el botón SOS tenga confirmación por vibración.', 'Botón de emergencia', en(11, 16, 5)),
  com('c16', 'u1', en(14, 12, 0), 'Leer el menú del restaurante fue genial.', 'Escáner visual', en(12, 10, 30)),
  com('c17', 'u2', en(15, 10, 25), 'La práctica de voz entiende bien mi acento.', 'Práctica de voz', en(4, 9, 30)),
];

// ---------------------------------------------------------------
// Registro de errores: en las últimas 24 h → 3 errores, 4 advert., 9 info
// ---------------------------------------------------------------
let rseq = 0;
const reg = (r: Omit<RegistroError, 'id'>): RegistroError => ({ id: `r${++rseq}`, ...r });

export const REGISTROS: RegistroError[] = [
  reg({
    nivel: 'ERROR', origen: 'SERVIDOR', fecha: en(0, 1, 5, 12),
    mensaje: 'Tiempo de espera agotado al llamar a Gemini',
    idUsuario: 'u3', usuario: 'Carlos Pérez', metodo: 'POST', ruta: '/api/vision/describir',
    modelo: 'gemini-3.1-flash-lite', codigo: 'ETIMEDOUT', dispositivo: 'Android 14 · app v1.4.0',
    stack:
      'Error: Request timed out (10000 ms)\n  at GeminiClient.describir\n    (services/vision.ts:88:15)\n  at fallbackChain.next\n    (services/modelos.ts:41:9)\n  at routes/vision.ts:27:22',
  }),
  reg({
    nivel: 'ADVERTENCIA', origen: 'SERVIDOR', fecha: en(0, 0, 52, 40),
    mensaje: 'Cuota agotada: se usó el modelo de respaldo #2',
    idUsuario: 'u1', usuario: 'Ana Torres', metodo: 'POST', ruta: '/api/vision/describir',
    modelo: 'gemini-3.1-flash-lite', codigo: '429',
    stack: 'Warning: RESOURCE_EXHAUSTED (429)\n  at fallbackChain.next\n    (services/modelos.ts:41:9)',
  }),
  reg({
    nivel: 'ERROR', origen: 'APP', fecha: en(0, 0, 31, 8),
    mensaje: 'Permiso de cámara denegado en Detección de objetos',
    idUsuario: 'u2', usuario: 'Luis Mora', dispositivo: 'Android 14', codigo: 'CAMERA_PERMISSION_DENIED',
    stack: 'Error: Permission denied: android.permission.CAMERA\n  at CameraPlugin.requestPermissions\n  at ObjectDetectionScreen.iniciar',
  }),
  reg({
    nivel: 'INFO', origen: 'SERVIDOR', fecha: en(0, 0, 10, 3),
    mensaje: 'Correo SOS enviado a 2 contactos', metodo: 'POST', ruta: '/api/sos/dispatch',
  }),
  reg({
    nivel: 'INFO', origen: 'SERVIDOR', fecha: en(1, 23, 55),
    mensaje: 'Copia de seguridad diaria completada',
  }),
  reg({
    nivel: 'ERROR', origen: 'APP', fecha: en(1, 21, 40, 17),
    mensaje: 'Fallo al iniciar la cámara en Escáner visual',
    idUsuario: 'u1', usuario: 'Ana Torres', dispositivo: 'Android 13 · app v1.4.0', codigo: 'CAMERA_IN_USE',
    stack: 'Error: Camera is in use by another application\n  at CameraPlugin.start\n  at VisualScannerScreen.abrirCamara',
  }),
  reg({
    nivel: 'INFO', origen: 'SERVIDOR', fecha: en(1, 20, 0),
    mensaje: 'Motor local ML Kit + EfficientNet-Lite2 inicializado (v7.0.0)', modelo: 'mlkit-dual-bundled-v2',
  }),
  reg({
    nivel: 'ADVERTENCIA', origen: 'SERVIDOR', fecha: en(1, 19, 20, 44),
    mensaje: 'Sin conexión: Escáner visual procesado localmente (<180 ms)', modelo: 'mlkit-dual-bundled-v2',
    metodo: 'POST', ruta: '/api/vision/ocr-scan',
  }),
  reg({
    nivel: 'INFO', origen: 'APP', fecha: en(1, 18, 45),
    mensaje: 'Aplicación actualizada a v1.4.0', idUsuario: 'u2', usuario: 'Luis Mora', dispositivo: 'Android 14',
  }),
  reg({
    nivel: 'ADVERTENCIA', origen: 'APP', fecha: en(1, 16, 5, 9),
    mensaje: 'GPS con baja precisión al enviar alerta (35 m)',
    idUsuario: 'u1', usuario: 'Ana Torres', dispositivo: 'Android 13 · app v1.4.0',
  }),
  reg({
    nivel: 'INFO', origen: 'SERVIDOR', fecha: en(1, 14, 10),
    mensaje: 'Correo SOS de prueba enviado', metodo: 'POST', ruta: '/api/sos/dispatch',
  }),
  reg({
    nivel: 'ADVERTENCIA', origen: 'SERVIDOR', fecha: en(1, 11, 30, 2),
    mensaje: 'Reintento de conexión con Gemini (1 de 3)',
    idUsuario: 'u3', usuario: 'Carlos Pérez', metodo: 'POST', ruta: '/api/vision/describir', modelo: 'gemini-3.1-flash-lite',
  }),
  reg({ nivel: 'INFO', origen: 'SERVIDOR', fecha: en(1, 9, 0), mensaje: 'Servidor reiniciado correctamente' }),
  reg({
    nivel: 'INFO', origen: 'APP', fecha: en(1, 7, 30),
    mensaje: 'Permiso de ubicación concedido', idUsuario: 'u3', usuario: 'Carlos Pérez', dispositivo: 'Android 14',
  }),
  reg({ nivel: 'INFO', origen: 'SERVIDOR', fecha: en(1, 4, 15), mensaje: 'Limpieza de sesiones expiradas (14 sesiones)' }),
  reg({ nivel: 'INFO', origen: 'SERVIDOR', fecha: en(1, 2, 0), mensaje: 'Cuota diaria de Gemini restablecida' }),
  // Más antiguos (visibles con "7 días" / "Este mes")
  reg({
    nivel: 'ERROR', origen: 'SERVIDOR', fecha: en(3, 15, 42, 51),
    mensaje: 'Error al enviar correo SOS: SMTP no disponible',
    idUsuario: 'u2', usuario: 'Luis Mora', metodo: 'POST', ruta: '/api/sos/dispatch', codigo: 'ECONNREFUSED',
    // Contiene un token a propósito: el detalle debe mostrarlo saneado.
    stack:
      'Error: connect ECONNREFUSED 127.0.0.1:587\n  at Mailer.enviar (sos/mailer.service.ts:52:11)\n  headers: { Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJpZCI6IjEifQ.abc123 }',
  }),
  reg({ nivel: 'INFO', origen: 'SERVIDOR', fecha: en(4, 10, 0), mensaje: 'Copia de seguridad diaria completada' }),
  reg({
    nivel: 'ADVERTENCIA', origen: 'APP', fecha: en(6, 13, 25),
    mensaje: 'Batería baja: detección de caídas en modo ahorro', idUsuario: 'u1', usuario: 'Ana Torres', dispositivo: 'Android 13',
  }),
];

export const SESION_ADMIN = {
  inicio: en(0, 1, 2),
  ultimaVez: en(1, 22, 15),
};

export const RESUMEN_BASE = {
  usuariosActivosHoy: 12,
  diferenciaAyer: 3,
  sesionesMes: 248,
  promedioMin: 22,
};
