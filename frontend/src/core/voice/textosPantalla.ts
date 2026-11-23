/**
 * Texto que se lee en voz alta en cada pantalla principal.
 *
 * Una sola fuente por pantalla: lo usan tanto la lectura automática al entrar
 * (useLecturaAutomatica) como el botón de parlante del encabezado.
 * El texto del Historial está en HistoryScreen (getTextoHistorial) porque usa sus
 * catálogos de módulos y estados.
 */
import type { EmergencyContact } from '../../context/AppContext';

/** "A", "A y B", "A, B y C" */
export function unirEnEspanol(partes: string[]): string {
  if (partes.length <= 1) return partes.join('');
  return `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`;
}

/** Dígitos separados para que el lector los diga uno por uno ("0 9 9 …"). */
export function deletrearTelefono(telefono: string): string {
  return telefono.replace(/\D/g, '').split('').join(' ') || telefono;
}

// ───────────────────────────── Menú inferior ─────────────────────────────

/** Secciones del menú inferior, en el orden de la barra, con qué hay en cada una. */
export const MENU_INFERIOR = [
  { nombre: 'Inicio', descripcion: 'el menú principal con todas las opciones' },
  { nombre: 'Historial', descripcion: 'el registro de tus actividades y alertas' },
  { nombre: 'Contactos', descripcion: 'las personas que reciben tus alertas de emergencia' },
  { nombre: 'Ajustes', descripcion: 'la velocidad de voz, la vibración y los comentarios' },
] as const;

export function getTextoMenuNavegacion(): string {
  const secciones = MENU_INFERIOR.map((s) => `${s.nombre}: ${s.descripcion}`);
  return `Menú inferior de navegación con cuatro opciones. ${unirEnEspanol(secciones)}.`;
}

// ───────────────────────────────── Inicio ─────────────────────────────────

/** Pregunta de Inicio: es el subtítulo visible y lo único que se lee al entrar. */
export const PREGUNTA_INICIO = '¿Qué quieres hacer?';

/** Opciones de la pantalla de Inicio (mismos títulos y descripciones que las tarjetas). */
export const OPCIONES_INICIO = [
  {
    nombre: 'Detección de objetos',
    descripcion: 'Te guía el camino y te dice qué obstáculos u objetos hay a tu alrededor.',
  },
  {
    nombre: 'Escáner visual',
    descripcion: 'Lee textos de carteles y documentos, y describe objetos detallados.',
  },
  {
    nombre: 'Práctica de voz',
    descripcion: 'Prueba la voz y aprende los comandos disponibles paso a paso.',
  },
  {
    nombre: 'Botón de emergencia, SOS',
    descripcion: 'Alerta a tus contactos con tu ubicación GPS exacta en segundos.',
  },
] as const;

/** Tutorial de Inicio (botón "Tutorial"): saludo, opciones y menú inferior. "En línea" no se lee. */
export function getTextoTutorialInicio({ userName }: { userName: string }): string {
  const opciones = OPCIONES_INICIO.map((o, i) => `Opción ${i + 1}: ${o.nombre}. ${o.descripcion}`);
  return [
    `Hola, ${userName || 'usuario'}.`,
    `${PREGUNTA_INICIO} Tienes ${OPCIONES_INICIO.length} opciones.`,
    ...opciones,
    getTextoMenuNavegacion(),
  ].join(' ');
}

// ──────────────────────────────── Contactos ───────────────────────────────

const MEDIO_AVISO: Record<EmergencyContact['notifyBy'], string> = {
  email: 'correo electrónico',
  whatsapp: 'WhatsApp',
  sms: 'mensaje de texto',
};

/** `activos`: contactos no eliminados, con el principal primero (como se muestran). */
export function getTextoContactos(activos: EmergencyContact[]): string {
  const base = 'Contactos. Aquí están las personas que reciben tus alertas de emergencia.';
  const agregar = 'Al final está el botón «Agregar contacto» para añadir uno nuevo.';
  const n = activos.length;
  if (n === 0) return `${base} Todavía no tienes contactos. ${agregar}`;

  const principal = activos.find((c) => c.isPrimary);
  const resumen =
    `Tienes ${n} ${n === 1 ? 'contacto' : 'contactos'}` +
    (principal ? `; tu contacto principal es ${principal.name}.` : '.');

  const detalle = activos.map((c, i) =>
    [
      `Contacto ${i + 1}: ${c.name}`,
      c.isPrimary ? 'contacto principal' : 'contacto alternativo',
      c.relationship ? `relación: ${c.relationship}` : null,
      c.phone ? `teléfono: ${deletrearTelefono(c.phone)}` : null,
      `aviso por ${MEDIO_AVISO[c.notifyBy] ?? 'correo electrónico'}`,
    ]
      .filter(Boolean)
      .join(', ') + '.'
  );

  return [base, resumen, ...detalle, agregar].join(' ');
}

// ───────────────────────────────── Ajustes ────────────────────────────────

export function getTextoAjustes({
  velocidad,
  vibrateEnabled,
  maxCaracteresComentario,
}: {
  /** Velocidad ya formateada, p. ej. "1.0x". */
  velocidad: string;
  vibrateEnabled: boolean;
  maxCaracteresComentario: number;
}): string {
  return [
    // Texto original del parlante (Voz y Avisos)
    `Ajustes. Velocidad de voz en ${velocidad}.`,
    `Vibración ${vibrateEnabled ? 'activada' : 'desactivada'}.`,
    // Comentarios
    'Enviar comentario. Puedes escribirnos tu opinión sobre cualquier parte de la app, lo que podemos mejorar o lo que te funciona bien.',
    `Escribe tu comentario de hasta ${maxCaracteresComentario} caracteres y presiona Enviar comentario.`,
    // Final de la pantalla
    'Al final está el botón «Cerrar sesión».',
  ].join(' ');
}
