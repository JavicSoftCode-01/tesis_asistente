/**
 * PRUEBA E2E del panel administrativo — SOLO DESARROLLO.
 *
 *   npm run prueba:panel-admin            → llena el panel con datos de prueba
 *   npm run prueba:panel-admin:limpiar    → borra todo lo que creó este script
 *
 * Requiere el backend encendido (npm run dev) en API_URL (por defecto http://localhost:3000).
 *
 * Qué hace:
 *  1. Registra 5 usuarios de prueba (@prueba.local) con POST /api/auth/register, como la app.
 *  2. Historial del mes (días anteriores y esta mañana): se inserta directo en la BD, porque
 *     la API solo registra "ahora" (sesiones, uso de secciones, SOS y errores pasados).
 *  3. Actividad de AHORA por la API real: sesión, Detección, Escáner, Práctica de voz, Historial,
 *     SOS, comentarios desde Ajustes, errores de la app (POST /api/logs) y cierre de sesión.
 *  4. El admin inicia sesión, marca 2 comentarios como revisados (PATCH) y se imprime
 *     lo que ve el panel en cada pestaña.
 *
 * Nunca se ejecuta en producción ni al iniciar la app. Ningún componente lo importa.
 */
import 'dotenv/config';
import prisma from '../../src/config/database.js';
import { guardarRegistro } from '../../src/modules/registros/registro.service.js';

const API = process.env.API_URL || 'http://localhost:3000';
const DOMINIO = '@prueba.local';
const CLAVE = 'Prueba2026';
const CLAVE_ADMIN = process.env.ADMIN_DEFAULT_PASSWORD || 'Admin2026*';
const MARCA = '(prueba)';
const DESFASE_MS = 5 * 3600_000; // America/Guayaquil
const MIN = 60_000;

const PERSONAS = [
  { nombres: 'Valeria', apellidos: 'Moreira', dispositivo: 'Android' },
  { nombres: 'Diego', apellidos: 'Zambrano', dispositivo: 'Android' },
  { nombres: 'Gabriela', apellidos: 'Ortiz', dispositivo: 'iOS' },
  { nombres: 'Kevin', apellidos: 'Salazar', dispositivo: 'Navegador · PC' },
  { nombres: 'Lucía', apellidos: 'Paredes', dispositivo: 'Android' },
];

const correoDe = (p: { nombres: string; apellidos: string }) =>
  `${p.nombres}.${p.apellidos}`.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() + DOMINIO;

// ---------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------

/** PRNG determinista: cada ejecución genera el mismo patrón */
let semilla = 20261117;
const azar = () => ((semilla = (semilla * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const entre = (a: number, b: number) => a + Math.floor(azar() * (b - a + 1));

function hoyLocal() {
  const l = new Date(Date.now() - DESFASE_MS);
  return { anio: l.getUTCFullYear(), mes: l.getUTCMonth(), dia: l.getUTCDate(), hora: l.getUTCHours() };
}
/** Instante de una hora local de un día del mes actual */
const enDia = (dia: number, h: number, m: number) => {
  const { anio, mes } = hoyLocal();
  return new Date(Date.UTC(anio, mes, dia, h, m) + DESFASE_MS);
};

async function api(metodo: string, ruta: string, cuerpo?: unknown, token?: string) {
  const res = await fetch(API + ruta, {
    method: metodo,
    headers: {
      ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'User-Agent': 'Mozilla/5.0 (Linux; Android 14) prueba-panel-admin',
    },
    body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
  });
  const datos = await res.json().catch(() => ({}));
  return { status: res.status, datos: datos as any };
}

function paso(texto: string) {
  console.log(`\n▶ ${texto}`);
}
function ok(texto: string) {
  console.log(`  ✓ ${texto}`);
}

// ---------------------------------------------------------------
// Historial (directo en BD)
// ---------------------------------------------------------------

const SECCIONES = ['DETECCION', 'ESCANER', 'PRACTICA_VOZ', 'HISTORIAL'] as const;

function detalleSeccion(tipo: (typeof SECCIONES)[number], duracion_s: number) {
  if (tipo === 'ESCANER') return { duracion_s, documentos: entre(1, 4) };
  if (tipo === 'PRACTICA_VOZ') return { duracion_s, comandos: entre(2, 7) };
  if (tipo === 'HISTORIAL') return { duracion_s, sesiones: entre(1, 6) };
  return { duracion_s };
}

async function sesionHistorica(id_usuario: bigint, dispositivo: string, inicio: Date, minutos: number, preferida: number) {
  const fin = new Date(inicio.getTime() + minutos * MIN);
  await prisma.sesionApp.create({ data: { id_usuario, dispositivo, inicio, fin, ultima_actividad: fin } });
  const eventos: { accion: string; fecha: Date; detalle: object }[] = [
    { accion: 'SESION_INICIO', fecha: inicio, detalle: { dispositivo } },
  ];
  // 1 a 3 secciones por sesión; cada usuario tiene una sección preferida
  let t = inicio.getTime() + 60_000;
  for (let i = 0, n = entre(1, 3); i < n; i++) {
    const tipo = azar() < 0.55 ? SECCIONES[preferida] : SECCIONES[entre(0, 3)];
    const dur = entre(2, Math.max(3, Math.floor(minutos / 2))) * 60;
    if (t + dur * 1000 > fin.getTime()) break;
    eventos.push({ accion: tipo, fecha: new Date(t), detalle: detalleSeccion(tipo, dur) });
    t += dur * 1000 + 30_000;
  }
  eventos.push({ accion: 'SESION_CIERRE', fecha: fin, detalle: { duracion_s: minutos * 60, dispositivo } });
  await prisma.logAuditoria.createMany({
    data: eventos.map((e) => ({
      id_usuario,
      categoria: 'ACTIVIDAD',
      accion: e.accion,
      fecha_hora: e.fecha,
      detalle_contexto: e.detalle,
    })),
  });
  return eventos.length;
}

// ---------------------------------------------------------------
// Principal
// ---------------------------------------------------------------

async function poblar() {
  paso(`Comprobando el backend en ${API}`);
  const salud = await api('GET', '/health').catch(() => null);
  if (!salud || salud.status !== 200) {
    throw new Error(`El backend no responde en ${API}. Enciéndelo con "npm run dev" y vuelve a intentar.`);
  }
  ok('Backend en línea');

  if (await prisma.usuario.count({ where: { correo: { endsWith: DOMINIO } } })) {
    throw new Error('Ya existen datos de prueba. Ejecuta primero "npm run prueba:panel-admin:limpiar".');
  }

  // 1. Registro por la API
  paso('1. Registro de usuarios con POST /api/auth/register');
  const usuarios: { id: bigint; token: string; nombre: string; dispositivo: string; preferida: number }[] = [];
  for (const [i, p] of PERSONAS.entries()) {
    const r = await api('POST', '/api/auth/register', {
      nombres: p.nombres,
      apellidos: p.apellidos,
      correo: correoDe(p),
      password: CLAVE,
    });
    if (r.status !== 201) throw new Error(`Registro de ${p.nombres} falló (${r.status}): ${r.datos?.message}`);
    usuarios.push({
      id: BigInt(r.datos.user.id_usuario),
      token: r.datos.token,
      nombre: `${p.nombres} ${p.apellidos}`,
      dispositivo: p.dispositivo,
      preferida: i % SECCIONES.length,
    });
    ok(`${p.nombres} ${p.apellidos} <${correoDe(p)}> → 201`);
  }
  const login = await api('POST', '/api/auth/login', { correo: correoDe(PERSONAS[0]), password: 'ClaveMala1' });
  ok(`Login con contraseña incorrecta → ${login.status} (esperado 401)`);

  // 2. Historial del mes
  const hoy = hoyLocal();
  paso(`2. Historial del mes (días 1 a ${hoy.dia - 1} y esta mañana) directo en la BD`);
  let sesiones = 0;
  let eventos = 0;
  for (const [k, u] of usuarios.entries()) {
    for (let dia = 1; dia < hoy.dia; dia++) {
      // Cada usuario usa la app con distinta frecuencia (de casi diario a ocasional)
      if (azar() > 0.85 - k * 0.12) continue;
      for (let s = 0, n = entre(1, k === 0 ? 3 : 2); s < n; s++) {
        const inicio = enDia(dia, entre(7, 21), entre(0, 59));
        eventos += await sesionHistorica(u.id, u.dispositivo, inicio, entre(6, 45), u.preferida);
        sesiones++;
      }
    }
    // Ayer a las 23:30 hora local (prueba de zona horaria: debe salir en "AYER", no en "HOY")
    if (hoy.dia > 1 && k < 2) {
      eventos += await sesionHistorica(u.id, u.dispositivo, enDia(hoy.dia - 1, 23, 20), 30, u.preferida);
      sesiones++;
    }
    // Esta mañana (para "Actividad de hoy")
    if (hoy.hora >= 9 && k !== 4) {
      eventos += await sesionHistorica(u.id, u.dispositivo, enDia(hoy.dia, entre(7, Math.min(hoy.hora - 1, 12)), entre(0, 59)), entre(10, 35), u.preferida);
      sesiones++;
    }
  }
  // Alertas SOS de días anteriores
  for (const [dia, k, gps, contactos] of [
    [Math.max(1, hoy.dia - 9), 1, true, 2],
    [Math.max(1, hoy.dia - 4), 2, false, 1],
    [Math.max(1, hoy.dia - 1), 0, true, 3],
  ] as const) {
    if (dia >= hoy.dia) continue;
    await prisma.logAuditoria.create({
      data: {
        id_usuario: usuarios[k].id,
        categoria: 'ACTIVIDAD',
        accion: 'SOS',
        fecha_hora: enDia(dia, entre(8, 20), entre(0, 59)),
        detalle_contexto: { gps_compartido: gps, contactos_notificados: contactos },
      },
    });
    eventos++;
  }
  ok(`${sesiones} sesiones y ${eventos} eventos de auditoría`);

  // Errores de días anteriores (para los filtros "7 días" y "Este mes")
  const erroresPasados = [
    { dias: 1, nivel: 'ERROR', origen: 'APP', mensaje: 'Permiso de cámara denegado en Detección de objetos', ruta: '/deteccion', codigo: 'NotAllowedError', k: 1 },
    { dias: 2, nivel: 'ADVERTENCIA', origen: 'SERVIDOR', mensaje: 'Se usó el modelo de respaldo gemini-flash-lite-latest tras 1 intento fallido: HTTP 429', ruta: '/api/vision/describe', metodo: 'POST', modelo: 'gemini-flash-lite-latest', codigo: 'QUOTA_EXCEEDED' },
    { dias: 3, nivel: 'INFO', origen: 'SERVIDOR', mensaje: 'Correo de alerta SOS enviado a un contacto de emergencia', ruta: '/api/sos/dispatch', metodo: 'POST', codigo: 'ENVIADO', k: 2 },
    { dias: 5, nivel: 'ERROR', origen: 'SERVIDOR', mensaje: 'Fallaron los 3 intentos con los modelos de Gemini: tiempo de espera agotado', ruta: '/api/vision/ocr-scan', metodo: 'POST', modelo: 'gemini-3.1-flash-lite', codigo: 'TIMEOUT', k: 0 },
    { dias: 6, nivel: 'ADVERTENCIA', origen: 'APP', mensaje: 'Sin conexión al consultar el servicio de visión; se activó la IA local', ruta: '/escaner', codigo: 'OFFLINE', k: 3 },
  ];
  for (const e of erroresPasados) {
    if (hoy.dia - e.dias < 1) continue;
    await prisma.registroError.create({
      data: {
        nivel: e.nivel,
        origen: e.origen,
        mensaje: `${e.mensaje} ${MARCA}`,
        id_usuario: e.k !== undefined ? usuarios[e.k].id : null,
        ruta: e.ruta,
        metodo_http: e.metodo ?? null,
        modelo: e.modelo ?? null,
        codigo: e.codigo,
        dispositivo: e.origen === 'APP' && e.k !== undefined ? usuarios[e.k].dispositivo : null,
        version_app: e.origen === 'APP' ? '1.0.49' : null,
        fecha: enDia(hoy.dia - e.dias, entre(8, 21), entre(0, 59)),
      },
    });
  }
  ok(`${erroresPasados.length} registros de error de días anteriores`);

  // 3. Actividad de ahora por la API real
  paso('3. Actividad de AHORA por la API (como la app)');
  const sesionesAbiertas: Record<number, string> = {};
  for (const [k, u] of usuarios.entries()) {
    const s = await api('POST', '/api/actividad/sesion/inicio', { dispositivo: u.dispositivo }, u.token);
    sesionesAbiertas[k] = s.datos.id_sesion_app;
    const hace = (min: number) => new Date(Date.now() - min * MIN).toISOString();
    const usos = [
      { tipo: 'DETECCION', inicio: hace(entre(3, 9)), duracion_s: entre(120, 600) },
      { tipo: 'ESCANER', inicio: hace(entre(2, 6)), duracion_s: entre(60, 300), documentos: entre(1, 3) },
      ...(k % 2 === 0 ? [{ tipo: 'PRACTICA_VOZ', inicio: hace(1), duracion_s: 90, comandos: entre(3, 6) }] : []),
      ...(k === 3 ? [{ tipo: 'HISTORIAL', inicio: hace(1), duracion_s: 40, sesiones: 4 }] : []),
    ];
    const codigos = [s.status];
    for (const uso of usos) codigos.push((await api('POST', '/api/actividad/evento', uso, u.token)).status);
    ok(`${u.nombre}: sesión + ${usos.length} secciones → ${codigos.join(', ')}`);
  }
  const sos = await api('POST', '/api/actividad/evento', { tipo: 'SOS', gps_compartido: true, contactos_notificados: 2 }, usuarios[3].token);
  ok(`Alerta SOS de ${usuarios[3].nombre} → ${sos.status}`);

  const comentarios = [
    [0, 'La detección me avisa a tiempo de las gradas y los postes. Me siento más seguro al caminar.', 'Detección de objetos'],
    [1, 'El escáner a veces tarda en leer documentos largos. Sería bueno que avise cuánto falta.', 'Escáner visual'],
    [2, 'Los comandos de voz son fáciles de aprender, pero me gustaría poder cambiar la voz.', 'Práctica de voz'],
    [3, 'En el historial no entiendo bien qué significa "Sin conexión".', 'Historial'],
    [4, 'Me costó encontrar dónde agregar un contacto de emergencia nuevo.', 'Contactos'],
    [0, 'La cuenta regresiva del SOS me dio tranquilidad, pude cancelarla a tiempo.', 'Alerta SOS'],
    [2, 'En general la app me ayuda mucho en el día a día. ¡Gracias!', undefined],
  ] as const;
  const idsComentarios: string[] = [];
  for (const [k, texto, seccion] of comentarios) {
    const r = await api('POST', '/api/comentarios', { texto, seccion }, usuarios[k].token);
    idsComentarios.push(r.datos?.comentario?.id);
  }
  ok(`${comentarios.length} comentarios enviados desde "Ajustes" → POST /api/comentarios`);

  const erroresApp = [
    [1, 'ERROR', 'Permiso de cámara denegado en Escáner visual', '/escaner', 'NotAllowedError'],
    [3, 'ERROR', 'No se pudo abrir la cámara en Detección de objetos', '/deteccion', 'NotReadableError'],
    [4, 'ADVERTENCIA', 'El micrófono no está disponible; se desactivó la escucha de comandos', '/practica-voz', 'MIC_UNAVAILABLE'],
    [0, 'INFO', 'Modelo local de IA descargado y listo para usarse sin conexión', '/inicio', 'MODELO_LISTO'],
  ] as const;
  for (const [k, nivel, mensaje, ruta, codigo] of erroresApp) {
    await api(
      'POST',
      '/api/logs',
      {
        nivel,
        mensaje: `${mensaje} ${MARCA}`,
        ruta,
        codigo,
        dispositivo: usuarios[k].dispositivo,
        version_app: '1.0.49',
        stack: nivel === 'ERROR' ? `Error: ${mensaje}\n    at startCameraStream (${ruta}.tsx:220:15)` : undefined,
      },
      usuarios[k].token
    );
  }
  ok(`${erroresApp.length} reportes de la app → POST /api/logs`);

  // Registros del servidor por el servicio real (terminal + archivo de log + BD)
  await guardarRegistro({
    nivel: 'ADVERTENCIA',
    origen: 'SERVIDOR',
    mensaje: `Se usó el modelo de respaldo gemini-3.5-flash-lite tras 1 intento fallido: HTTP 503 ${MARCA}`,
    ruta: '/api/vision/describe',
    metodo_http: 'POST',
    modelo: 'gemini-3.5-flash-lite',
    codigo: 'MODEL_OVERLOADED',
    id_usuario: usuarios[1].id,
  });
  await guardarRegistro({
    nivel: 'ERROR',
    origen: 'SERVIDOR',
    mensaje: `Error interno al procesar la guía peatonal ${MARCA}`,
    ruta: '/api/vision/navigate',
    metodo_http: 'POST',
    modelo: 'gemini-3.1-flash-lite',
    codigo: '500',
    id_usuario: usuarios[0].id,
    stack: `TypeError: Cannot read properties of undefined (reading 'parts')\n    at GeminiService.generateVisionContent (src/modules/vision/gemini.service.ts:281:58)\n    at VisionService.navigate (src/modules/vision/vision.service.ts:205:21)`,
  });
  await guardarRegistro({
    nivel: 'INFO',
    origen: 'SERVIDOR',
    mensaje: `Correo de alerta SOS enviado a un contacto de emergencia ${MARCA}`,
    ruta: '/api/sos/dispatch',
    metodo_http: 'POST',
    codigo: 'ENVIADO',
    id_usuario: usuarios[3].id,
  });
  ok('3 registros del servidor (advertencia, error con stack e info)');

  // Algunos usuarios cierran sesión; otros la dejan abierta
  for (const k of [0, 2, 4]) {
    await api('POST', '/api/actividad/sesion/fin', { id_sesion_app: sesionesAbiertas[k] }, usuarios[k].token);
  }
  ok('3 usuarios cerraron sesión; 2 siguen con la sesión abierta');

  // 4. El admin revisa y se muestra lo que ve el panel
  paso('4. El administrador revisa el panel');
  const admin = await api('POST', '/api/auth/login', { correo: 'admin123@gmail.com', password: CLAVE_ADMIN });
  if (admin.status !== 200) throw new Error('No se pudo iniciar sesión como admin123@gmail.com (revisa ADMIN_DEFAULT_PASSWORD).');
  const T = admin.datos.token;
  for (const id of idsComentarios.slice(0, 2)) {
    const r = await api('PATCH', `/api/admin/comentarios/${id}/revisado`, undefined, T);
    ok(`Comentario ${id} marcado como revisado → ${r.status}`);
  }
  const normal = await api('GET', '/api/admin/resumen', undefined, usuarios[0].token);
  ok(`Usuario normal en /api/admin/resumen → ${normal.status} (esperado 403)`);

  const resumen = (await api('GET', '/api/admin/resumen', undefined, T)).datos;
  const auditoria = (await api('GET', '/api/admin/auditoria?limite=1', undefined, T)).datos;
  const contCom = (await api('GET', '/api/admin/comentarios/contadores', undefined, T)).datos;
  const desdeMes = enDia(1, 0, 0).toISOString();
  const contErr24 = (await api('GET', '/api/admin/errores/contadores', undefined, T)).datos;
  const contErrMes = (await api('GET', `/api/admin/errores/contadores?desde=${desdeMes}`, undefined, T)).datos;
  const lista = (await api('GET', '/api/admin/usuarios', undefined, T)).datos as { id: string; nombre: string }[];
  const valeria = lista.find((x) => x.nombre === usuarios[0].nombre)!;
  const est = (await api('GET', `/api/admin/auditoria/usuarios/${valeria.id}/resumen`, undefined, T)).datos;

  console.log('\n══════════ Lo que muestra ahora el panel ══════════');
  console.log(`RESUMEN     Usuarios activos hoy: ${resumen.usuariosActivosHoy} (${resumen.diferenciaVsAyer >= 0 ? '+' : ''}${resumen.diferenciaVsAyer} vs ayer)`);
  console.log(`            Sesiones este mes: ${resumen.sesionesMes} · Prom. ${resumen.promedioDuracionMin} min`);
  console.log(`            Alertas SOS · mes: ${resumen.alertasSosMes} · Comentarios nuevos: ${resumen.comentariosNuevos}`);
  console.log(`            Errores 24 h: ${resumen.errores24h.error} errores · ${resumen.errores24h.advertencia} advertencias`);
  console.log(`AUDITORÍA   ${auditoria.total} eventos · ${lista.length} usuarios en el selector`);
  console.log(`            ${valeria.nombre}: ${est.sesionesMes} sesiones en el mes, prom. ${est.promedioDuracionMin} min, ` +
    `más usada: ${est.seccionesMasUsadas[0]?.seccion} (${est.seccionesMasUsadas[0]?.porcentaje} %)`);
  console.log(`COMENTARIOS Nuevos · ${contCom.nuevos}   Revisados · ${contCom.revisados}   Todos · ${contCom.todos}`);
  console.log(`ERRORES     24 h: ${contErr24.error} / ${contErr24.advertencia} / ${contErr24.info}   ` +
    `Este mes: ${contErrMes.error} / ${contErrMes.advertencia} / ${contErrMes.info}  (error / advert. / info)`);
  console.log('════════════════════════════════════════════════════');
  console.log(`\nUsuarios de prueba: *${DOMINIO} · contraseña ${CLAVE}`);
  console.log('Abre el panel con admin123@gmail.com y recarga cada pestaña.');
  console.log('Para borrar todo: npm run prueba:panel-admin:limpiar\n');
}

async function limpiar() {
  paso('Borrando los datos de prueba del panel');
  const ids = (await prisma.usuario.findMany({ where: { correo: { endsWith: DOMINIO } }, select: { id_usuario: true } })).map(
    (u) => u.id_usuario
  );
  const r = await prisma.$transaction([
    prisma.registroError.deleteMany({ where: { OR: [{ id_usuario: { in: ids } }, { mensaje: { endsWith: MARCA } }] } }),
    prisma.comentario.deleteMany({ where: { id_usuario: { in: ids } } }),
    prisma.logAuditoria.deleteMany({ where: { id_usuario: { in: ids } } }),
    prisma.sesionApp.deleteMany({ where: { id_usuario: { in: ids } } }),
    prisma.configuracionUsuario.deleteMany({ where: { id_usuario: { in: ids } } }),
    prisma.usuario.deleteMany({ where: { id_usuario: { in: ids } } }),
  ]);
  ok(
    `Usuarios: ${r[5].count} · Actividad: ${r[2].count} · Sesiones: ${r[3].count} · ` +
      `Comentarios: ${r[1].count} · Errores: ${r[0].count}`
  );
  console.log('  El admin, sus sesiones y los catálogos no se tocaron.\n');
}

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Este script es solo para desarrollo.');
  if (process.argv.includes('--limpiar')) await limpiar();
  else await poblar();
}

main()
  .catch((e) => {
    console.error(`\n✗ ${e.message}\n`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
