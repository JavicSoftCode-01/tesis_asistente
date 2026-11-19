/**
 * Consultas del Panel Administrativo (solo lectura, salvo marcar comentario revisado).
 * - Los conteos y promedios se calculan en PostgreSQL (COUNT, AVG, GROUP BY).
 * - "Hoy", "ayer", "este mes" y el calendario usan America/Guayaquil.
 * - Los usuarios con rol ADMIN no cuentan como usuarios de la app.
 * - Nunca se devuelven contraseñas, hashes, tokens, coordenadas ni imágenes.
 */
import { Prisma } from '@prisma/client';
import prisma from '../../config/database.js';
import { CATEGORIA_ACTIVIDAD, type TipoActividad } from '../actividad/actividad.service.js';
import { inicialesDe, nombreCompleto, sanearTextoTecnico } from '../../utils/sanear.js';
import {
  ZONA_HORARIA,
  claveDia,
  diasDelMes,
  inicioDelDia,
  inicioDelMes,
  instanteLocal,
  partesLocales,
} from '../../utils/zonaHoraria.js';
import {
  TIPOS_AUDITORIA,
  type AuditoriaQuery,
  type ComentariosQuery,
  type ContadoresErroresQuery,
  type ErroresQuery,
} from './admin.schema.js';

const ROL_ADMIN = 'ADMIN';
const DIA_MS = 86_400_000;
const SECCIONES: TipoActividad[] = ['DETECCION', 'ESCANER', 'PRACTICA_VOZ', 'HISTORIAL'];

/** Solo usuarios de la app (no administradores) */
const soloUsuariosApp: Prisma.UsuarioWhereInput = { rol: { nombre: { not: ROL_ADMIN } } };

const paginar = (pagina: number, limite: number) => ({ skip: (pagina - 1) * limite, take: limite });

function errorHttp(statusCode: number, message: string) {
  const err = new Error(message);
  (err as Error & { statusCode: number }).statusCode = statusCode;
  return err;
}

// ---------------------------------------------------------------
// Formato de eventos de auditoría
// ---------------------------------------------------------------

const TITULO: Record<TipoActividad, string> = {
  SOS: 'Alerta SOS enviada',
  SESION_INICIO: 'Inició sesión',
  SESION_CIERRE: 'Cerró sesión',
  DETECCION: 'Detección de objetos',
  ESCANER: 'Escáner visual',
  PRACTICA_VOZ: 'Práctica de voz',
  HISTORIAL: 'Historial',
};

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const minutos = (s: unknown) => Math.max(1, Math.round(Number(s) / 60));

/** Texto de detalle a partir del JSON guardado (largo para la línea de tiempo, corto para la tabla). */
function describir(tipo: TipoActividad, d: Record<string, unknown>): { detalle?: string; detalleCorto?: string } {
  const num = (k: string) => (typeof d[k] === 'number' ? (d[k] as number) : undefined);
  switch (tipo) {
    case 'SESION_INICIO':
      return { detalle: typeof d.dispositivo === 'string' ? d.dispositivo : undefined };
    case 'SESION_CIERRE':
      return num('duracion_s') !== undefined ? { detalle: `sesión de ${minutos(d.duracion_s)} min` } : {};
    case 'DETECCION':
      return num('duracion_s') !== undefined ? { detalle: `${minutos(d.duracion_s)} min de uso` } : {};
    case 'ESCANER': {
      const n = num('documentos');
      if (n !== undefined && n > 0) return { detalle: `leyó ${plural(n, 'documento', 'documentos')}`, detalleCorto: plural(n, 'documento', 'documentos') };
      return num('duracion_s') !== undefined ? { detalle: `${minutos(d.duracion_s)} min de uso` } : {};
    }
    case 'PRACTICA_VOZ': {
      const n = num('comandos');
      if (n !== undefined) return { detalle: plural(n, 'comando', 'comandos') };
      return num('duracion_s') !== undefined ? { detalle: `${minutos(d.duracion_s)} min de uso` } : {};
    }
    case 'HISTORIAL': {
      const n = num('sesiones');
      if (n !== undefined) return { detalle: `revisó ${plural(n, 'sesión', 'sesiones')}`, detalleCorto: plural(n, 'sesión', 'sesiones') };
      return {};
    }
    case 'SOS': {
      const gps = d.gps_compartido === true;
      const c = num('contactos_notificados') ?? 0;
      return {
        detalle: `${gps ? 'ubicación GPS compartida' : 'sin ubicación GPS'} · ${plural(c, 'contacto avisado', 'contactos avisados')}`,
        detalleCorto: gps ? 'GPS compartido' : 'Sin GPS',
      };
    }
  }
}

type LogConUsuario = Prisma.LogAuditoriaGetPayload<{
  include: { usuario: { select: { nombres: true; apellidos: true } } };
}>;

function eventoDto(l: LogConUsuario) {
  const tipo = l.accion as TipoActividad;
  const d = (l.detalle_contexto && typeof l.detalle_contexto === 'object' ? l.detalle_contexto : {}) as Record<string, unknown>;
  const { detalle, detalleCorto } = describir(tipo, d);
  return {
    id: l.id_log.toString(),
    idUsuario: l.id_usuario?.toString() ?? '',
    usuario: l.usuario ? nombreCompleto(l.usuario.nombres, l.usuario.apellidos) : 'Usuario eliminado',
    tipo,
    titulo: TITULO[tipo] ?? l.accion,
    detalle: detalle ?? null,
    detalleCorto: detalleCorto ?? detalle ?? null,
    fecha: l.fecha_hora.toISOString(),
  };
}

// ---------------------------------------------------------------
// Servicio
// ---------------------------------------------------------------

export class AdminService {
  /** Usuarios distintos con sesión o actividad en [desde, hasta) */
  private async usuariosActivos(desde: Date, hasta: Date): Promise<number> {
    const [fila] = await prisma.$queryRaw<{ n: number }[]>`
      SELECT COUNT(DISTINCT x.id_usuario)::int AS n
      FROM (
        SELECT id_usuario FROM sesiones_app
         WHERE inicio < ${hasta} AND COALESCE(fin, ultima_actividad) >= ${desde}
        UNION
        SELECT id_usuario FROM logs_auditoria
         WHERE categoria = ${CATEGORIA_ACTIVIDAD} AND fecha_hora >= ${desde} AND fecha_hora < ${hasta}
           AND id_usuario IS NOT NULL
      ) x
      JOIN usuarios u ON u.id_usuario = x.id_usuario
      JOIN roles r ON r.id_rol = u.id_rol
      WHERE r.nombre <> ${ROL_ADMIN}`;
    return fila?.n ?? 0;
  }

  /** Total y duración promedio (min) de las sesiones iniciadas en [desde, hasta) */
  private async estadisticaSesiones(desde: Date, hasta: Date, id_usuario?: bigint) {
    const filtroUsuario = id_usuario ? Prisma.sql`AND s.id_usuario = ${id_usuario}` : Prisma.empty;
    const [fila] = await prisma.$queryRaw<{ total: number; promedio: number }[]>`
      SELECT COUNT(*)::int AS total,
             COALESCE(ROUND(AVG(EXTRACT(EPOCH FROM (COALESCE(s.fin, s.ultima_actividad) - s.inicio)) / 60)), 0)::int AS promedio
      FROM sesiones_app s
      JOIN usuarios u ON u.id_usuario = s.id_usuario
      JOIN roles r ON r.id_rol = u.id_rol
      WHERE s.inicio >= ${desde} AND s.inicio < ${hasta} AND r.nombre <> ${ROL_ADMIN} ${filtroUsuario}`;
    return { total: fila?.total ?? 0, promedio: fila?.promedio ?? 0 };
  }

  private async contadoresErrores(where: Prisma.RegistroErrorWhereInput) {
    const grupos = await prisma.registroError.groupBy({ by: ['nivel'], where, _count: { _all: true } });
    const de = (n: string) => grupos.find((g) => g.nivel === n)?._count._all ?? 0;
    return { error: de('ERROR'), advertencia: de('ADVERTENCIA'), info: de('INFO') };
  }

  async contadoresComentarios() {
    const grupos = await prisma.comentario.groupBy({ by: ['estado'], _count: { _all: true } });
    const nuevos = grupos.find((g) => g.estado === 'NUEVO')?._count._all ?? 0;
    const revisados = grupos.find((g) => g.estado === 'REVISADO')?._count._all ?? 0;
    return { nuevos, revisados, todos: nuevos + revisados };
  }

  // ---------------- 2.1 Resumen ----------------
  async resumen() {
    const ahora = new Date();
    const hoy = inicioDelDia(ahora);
    const ayer = new Date(hoy.getTime() - DIA_MS);
    const mes = inicioDelMes(ahora);
    const hace24 = new Date(ahora.getTime() - DIA_MS);
    const whereSos: Prisma.LogAuditoriaWhereInput = {
      categoria: CATEGORIA_ACTIVIDAD,
      accion: 'SOS',
      usuario: soloUsuariosApp,
    };

    const [activosHoy, activosAyer, sesiones, alertasSosMes, ultimaSos, comentarios, errores, recientes] =
      await Promise.all([
        this.usuariosActivos(hoy, new Date(hoy.getTime() + DIA_MS)),
        this.usuariosActivos(ayer, hoy),
        this.estadisticaSesiones(mes, new Date(ahora.getTime() + 1)),
        prisma.logAuditoria.count({ where: { ...whereSos, fecha_hora: { gte: mes } } }),
        prisma.logAuditoria.findFirst({ where: whereSos, orderBy: { fecha_hora: 'desc' }, select: { fecha_hora: true } }),
        this.contadoresComentarios(),
        this.contadoresErrores({ fecha: { gte: hace24 } }),
        this.eventos({ pagina: 1, limite: 5, tipos: [] }),
      ]);

    return {
      zonaHoraria: ZONA_HORARIA,
      usuariosActivosHoy: activosHoy,
      diferenciaVsAyer: activosHoy - activosAyer,
      sesionesMes: sesiones.total,
      promedioDuracionMin: sesiones.promedio,
      alertasSosMes,
      ultimaAlertaSos: ultimaSos?.fecha_hora.toISOString() ?? null,
      comentariosNuevos: comentarios.nuevos,
      errores24h: { ...errores, total: errores.error + errores.advertencia + errores.info },
      actividadReciente: recientes.datos,
    };
  }

  // ---------------- 2.2 Auditoría ----------------
  async usuarios() {
    const lista = await prisma.usuario.findMany({
      where: { eliminado_en: null, ...soloUsuariosApp },
      select: { id_usuario: true, nombres: true, apellidos: true, correo: true },
      orderBy: [{ nombres: 'asc' }, { apellidos: 'asc' }],
    });
    return lista.map((u) => ({
      id: u.id_usuario.toString(),
      nombre: nombreCompleto(u.nombres, u.apellidos),
      correo: u.correo,
      iniciales: inicialesDe(u.nombres, u.apellidos),
    }));
  }

  /** Lista plana paginada (más reciente primero) */
  private async eventos(q: Pick<AuditoriaQuery, 'pagina' | 'limite' | 'tipos'> & Partial<AuditoriaQuery>) {
    const acciones = q.tipos.length ? q.tipos.map((t) => TIPOS_AUDITORIA[t]) : undefined;
    const where: Prisma.LogAuditoriaWhereInput = {
      categoria: CATEGORIA_ACTIVIDAD,
      usuario: soloUsuariosApp,
      ...(q.usuarioId ? { id_usuario: BigInt(q.usuarioId) } : {}),
      ...(acciones ? { accion: { in: acciones } } : {}),
      ...(q.desde || q.hasta
        ? { fecha_hora: { ...(q.desde ? { gte: new Date(q.desde) } : {}), ...(q.hasta ? { lte: new Date(q.hasta) } : {}) } }
        : {}),
    };
    const [total, filas] = await Promise.all([
      prisma.logAuditoria.count({ where }),
      prisma.logAuditoria.findMany({
        where,
        include: { usuario: { select: { nombres: true, apellidos: true } } },
        orderBy: [{ fecha_hora: 'desc' }, { id_log: 'desc' }],
        ...paginar(q.pagina, q.limite),
      }),
    ]);
    return { datos: filas.map(eventoDto), total, pagina: q.pagina, limite: q.limite };
  }

  /** Eventos agrupados por día local (más reciente primero) */
  async auditoria(q: AuditoriaQuery) {
    const r = await this.eventos(q);
    const dias: { dia: string; eventos: typeof r.datos }[] = [];
    for (const e of r.datos) {
      const dia = claveDia(new Date(e.fecha));
      const ultimo = dias[dias.length - 1];
      if (ultimo && ultimo.dia === dia) ultimo.eventos.push(e);
      else dias.push({ dia, eventos: [e] });
    }
    return { dias, total: r.total, pagina: r.pagina, limite: r.limite };
  }

  async resumenUsuario(idTexto: string, mesTexto?: string) {
    const id_usuario = BigInt(idTexto);
    const usuario = await prisma.usuario.findFirst({
      where: { id_usuario, eliminado_en: null, ...soloUsuariosApp },
      select: { id_usuario: true },
    });
    if (!usuario) throw errorHttp(404, 'Usuario no encontrado');

    const ahora = new Date();
    const hoyLocal = partesLocales(ahora);
    const [anio, mes] = mesTexto
      ? [Number(mesTexto.slice(0, 4)), Number(mesTexto.slice(5, 7)) - 1]
      : [hoyLocal.anio, hoyLocal.mes];
    const desde = instanteLocal(anio, mes, 1);
    const hasta = instanteLocal(anio, mes + 1, 1);

    const [sesiones, ultima, porDia, secciones] = await Promise.all([
      this.estadisticaSesiones(desde, hasta, id_usuario),
      prisma.sesionApp.findFirst({ where: { id_usuario }, orderBy: { inicio: 'desc' }, select: { inicio: true } }),
      prisma.$queryRaw<{ dia: string; sesiones: number }[]>`
        SELECT to_char(inicio AT TIME ZONE ${ZONA_HORARIA}, 'YYYY-MM-DD') AS dia, COUNT(*)::int AS sesiones
        FROM sesiones_app
        WHERE id_usuario = ${id_usuario} AND inicio >= ${desde} AND inicio < ${hasta}
        GROUP BY 1`,
      prisma.logAuditoria.groupBy({
        by: ['accion'],
        where: {
          id_usuario,
          categoria: CATEGORIA_ACTIVIDAD,
          accion: { in: SECCIONES },
          fecha_hora: { gte: desde, lt: hasta },
        },
        _count: { _all: true },
      }),
    ]);

    const mapa = new Map(porDia.map((f) => [f.dia, f.sesiones]));
    const hoyClave = claveDia(ahora);
    const calendario = Array.from({ length: diasDelMes(anio, mes) }, (_, i) => {
      const dia = `${anio}-${String(mes + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
      return { dia, sesiones: mapa.get(dia) ?? 0, futuro: dia > hoyClave };
    });

    // Secciones más usadas: porcentaje sobre el número de aperturas del mes
    const totalAperturas = secciones.reduce((s, g) => s + g._count._all, 0);
    const seccionesMasUsadas = secciones
      .map((g) => ({
        seccion: g.accion,
        aperturas: g._count._all,
        porcentaje: totalAperturas ? Math.round((g._count._all / totalAperturas) * 100) : 0,
      }))
      .sort((a, b) => b.aperturas - a.aperturas);

    return {
      mes: `${anio}-${String(mes + 1).padStart(2, '0')}`,
      sesionesMes: sesiones.total,
      promedioDuracionMin: sesiones.promedio,
      ultimaSesion: ultima?.inicio.toISOString() ?? null,
      calendario,
      criterioSecciones: 'aperturas',
      seccionesMasUsadas,
    };
  }

  // ---------------- 2.3 Comentarios ----------------
  private comentarioDto(
    c: Prisma.ComentarioGetPayload<{
      include: {
        usuario: { select: { nombres: true; apellidos: true } };
        revisor: { select: { nombres: true; apellidos: true } };
      };
    }>
  ) {
    return {
      id: c.id_comentario.toString(),
      idUsuario: c.id_usuario.toString(),
      usuario: nombreCompleto(c.usuario.nombres, c.usuario.apellidos),
      iniciales: inicialesDe(c.usuario.nombres, c.usuario.apellidos),
      texto: c.texto,
      seccion: c.seccion,
      fecha: c.creado_en.toISOString(),
      estado: c.estado as 'NUEVO' | 'REVISADO',
      revisadoPor: c.revisor ? nombreCompleto(c.revisor.nombres, c.revisor.apellidos) : null,
      revisadoEn: c.revisado_en?.toISOString() ?? null,
    };
  }

  private readonly incluirComentario = {
    usuario: { select: { nombres: true, apellidos: true } },
    revisor: { select: { nombres: true, apellidos: true } },
  } as const;

  async comentarios(q: ComentariosQuery) {
    const where: Prisma.ComentarioWhereInput =
      q.estado === 'todos' ? {} : { estado: q.estado === 'nuevo' ? 'NUEVO' : 'REVISADO' };
    const [total, filas] = await Promise.all([
      prisma.comentario.count({ where }),
      prisma.comentario.findMany({
        where,
        include: this.incluirComentario,
        orderBy: [{ creado_en: 'desc' }, { id_comentario: 'desc' }],
        ...paginar(q.pagina, q.limite),
      }),
    ]);
    return { datos: filas.map((c) => this.comentarioDto(c)), total, pagina: q.pagina, limite: q.limite };
  }

  /** Única escritura del panel. Idempotente: si ya estaba revisado no se modifica. */
  async marcarRevisado(idTexto: string, idAdmin: bigint) {
    const id_comentario = BigInt(idTexto);
    await prisma.comentario.updateMany({
      where: { id_comentario, estado: 'NUEVO' },
      data: { estado: 'REVISADO', revisado_por: idAdmin, revisado_en: new Date() },
    });
    const c = await prisma.comentario.findUnique({ where: { id_comentario }, include: this.incluirComentario });
    if (!c) throw errorHttp(404, 'Comentario no encontrado');
    return { comentario: this.comentarioDto(c), contadores: await this.contadoresComentarios() };
  }

  // ---------------- 2.4 Errores ----------------
  private whereErrores(q: Partial<ErroresQuery> & ContadoresErroresQuery): Prisma.RegistroErrorWhereInput {
    const hasta = q.hasta ? new Date(q.hasta) : undefined;
    // Por defecto, las últimas 24 h
    const desde = q.desde ? new Date(q.desde) : q.hasta ? undefined : new Date(Date.now() - DIA_MS);
    return {
      ...(q.nivel?.length ? { nivel: { in: q.nivel } } : {}),
      ...(q.origen.length ? { origen: { in: q.origen } } : {}),
      ...(q.usuarioId ? { id_usuario: BigInt(q.usuarioId) } : {}),
      ...(desde || hasta ? { fecha: { ...(desde ? { gte: desde } : {}), ...(hasta ? { lte: hasta } : {}) } } : {}),
    };
  }

  private registroDto(
    r: Prisma.RegistroErrorGetPayload<{ include: { usuario: { select: { nombres: true; apellidos: true } } } }>,
    completo: boolean
  ) {
    const base = {
      id: r.id_registro.toString(),
      nivel: r.nivel,
      origen: r.origen,
      fecha: r.fecha.toISOString(),
      mensaje: sanearTextoTecnico(r.mensaje),
      idUsuario: r.id_usuario?.toString() ?? null,
      usuario: r.usuario ? nombreCompleto(r.usuario.nombres, r.usuario.apellidos) : null,
      ruta: r.ruta,
      dispositivo: r.dispositivo,
    };
    if (!completo) return base;
    return {
      ...base,
      metodo: r.metodo_http,
      modelo: r.modelo,
      codigo: r.codigo,
      versionApp: r.version_app,
      stack: r.stack ? sanearTextoTecnico(r.stack) : null,
    };
  }

  async errores(q: ErroresQuery) {
    const where = this.whereErrores(q);
    const [total, filas] = await Promise.all([
      prisma.registroError.count({ where }),
      prisma.registroError.findMany({
        where,
        include: { usuario: { select: { nombres: true, apellidos: true } } },
        orderBy: [{ fecha: 'desc' }, { id_registro: 'desc' }],
        ...paginar(q.pagina, q.limite),
      }),
    ]);
    return { datos: filas.map((r) => this.registroDto(r, false)), total, pagina: q.pagina, limite: q.limite };
  }

  async contadoresDeErrores(q: ContadoresErroresQuery) {
    return this.contadoresErrores(this.whereErrores(q));
  }

  async error(idTexto: string) {
    const r = await prisma.registroError.findUnique({
      where: { id_registro: BigInt(idTexto) },
      include: { usuario: { select: { nombres: true, apellidos: true } } },
    });
    if (!r) throw errorHttp(404, 'Registro no encontrado');
    return this.registroDto(r, true);
  }

  // ---------------- 2.5 Cuenta ----------------
  async cuenta(idAdmin: bigint) {
    const [u, sesiones] = await Promise.all([
      prisma.usuario.findUnique({
        where: { id_usuario: idAdmin },
        select: { nombres: true, apellidos: true, correo: true, rol: { select: { nombre: true } } },
      }),
      prisma.sesionApp.findMany({
        where: { id_usuario: idAdmin },
        orderBy: { inicio: 'desc' },
        take: 2,
        select: { inicio: true, dispositivo: true },
      }),
    ]);
    if (!u) throw errorHttp(404, 'Cuenta no encontrada');
    const [actual, anterior] = sesiones;
    return {
      nombre: nombreCompleto(u.nombres, u.apellidos),
      iniciales: inicialesDe(u.nombres, u.apellidos),
      correo: u.correo,
      rol: u.rol.nombre,
      sesionActual: actual ? { inicio: actual.inicio.toISOString(), dispositivo: actual.dispositivo } : null,
      ultimaVez: anterior?.inicio.toISOString() ?? null,
    };
  }
}
