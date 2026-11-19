/**
 * Registro de actividad del usuario (CU16): sesiones de la app, uso de secciones y SOS.
 * Todo es "fail-safe": si la base de datos falla, la acción del usuario sigue.
 * Nunca se guardan imágenes, audio, contraseñas, tokens ni coordenadas.
 */
import { Prisma } from '@prisma/client';
import prisma from '../../config/database.js';
import type { EventoInput } from './actividad.schema.js';
import { logger } from '../../config/logs.js';

export const CATEGORIA_ACTIVIDAD = 'ACTIVIDAD';

export type TipoActividad =
  | 'SESION_INICIO'
  | 'SESION_CIERRE'
  | 'DETECCION'
  | 'ESCANER'
  | 'PRACTICA_VOZ'
  | 'HISTORIAL'
  | 'SOS';

/** Guarda un evento en logs_auditoria y actualiza la última actividad de la sesión abierta. */
export async function registrarActividad(
  id_usuario: bigint,
  tipo: TipoActividad,
  detalle: Prisma.InputJsonObject,
  fecha: Date = new Date()
): Promise<void> {
  try {
    await prisma.logAuditoria.create({
      data: {
        id_usuario,
        categoria: CATEGORIA_ACTIVIDAD,
        accion: tipo,
        detalle_contexto: detalle,
        fecha_hora: fecha,
      },
    });
    await prisma.sesionApp.updateMany({
      where: { id_usuario, fin: null },
      data: { ultima_actividad: new Date() },
    });
  } catch (err) {
    logger.warn('No se pudo registrar la actividad del usuario', {
      err,
      id_usuario: id_usuario.toString(),
      codigo: tipo,
    });
  }
}

export class ActividadService {
  async iniciarSesion(id_usuario: bigint, dispositivo: string) {
    const ahora = new Date();
    // Sesiones que quedaron abiertas (app cerrada a la fuerza): se cierran en su última actividad
    const abiertas = await prisma.sesionApp.findMany({
      where: { id_usuario, fin: null },
      select: { id_sesion_app: true, ultima_actividad: true },
    });
    for (const s of abiertas) {
      await prisma.sesionApp.update({
        where: { id_sesion_app: s.id_sesion_app },
        data: { fin: s.ultima_actividad },
      });
    }

    const sesion = await prisma.sesionApp.create({
      data: { id_usuario, dispositivo, inicio: ahora, ultima_actividad: ahora },
    });
    await registrarActividad(id_usuario, 'SESION_INICIO', { dispositivo }, ahora);
    return { id_sesion_app: sesion.id_sesion_app.toString(), inicio: sesion.inicio.toISOString() };
  }

  async cerrarSesion(id_usuario: bigint, id_sesion_app?: string | number) {
    const sesion = await prisma.sesionApp.findFirst({
      where: {
        id_usuario,
        fin: null,
        ...(id_sesion_app !== undefined ? { id_sesion_app: BigInt(id_sesion_app) } : {}),
      },
      orderBy: { inicio: 'desc' },
    });
    if (!sesion) return { cerrada: false };
    const fin = new Date();
    await prisma.sesionApp.update({
      where: { id_sesion_app: sesion.id_sesion_app },
      data: { fin, ultima_actividad: fin },
    });
    const duracion_s = Math.max(0, Math.round((fin.getTime() - sesion.inicio.getTime()) / 1000));
    await registrarActividad(id_usuario, 'SESION_CIERRE', { duracion_s, dispositivo: sesion.dispositivo }, fin);
    return { cerrada: true };
  }

  async registrarEvento(id_usuario: bigint, e: EventoInput) {
    if (e.tipo === 'SOS') {
      await registrarActividad(id_usuario, 'SOS', {
        gps_compartido: e.gps_compartido,
        contactos_notificados: e.contactos_notificados,
      });
      return;
    }
    // La fecha del evento es la apertura de la sección (acotada: no futura ni de más de 24 h)
    const ahora = Date.now();
    let fecha = e.inicio ? new Date(e.inicio) : new Date(ahora);
    if (Number.isNaN(fecha.getTime()) || fecha.getTime() > ahora || ahora - fecha.getTime() > 86_400_000) {
      fecha = new Date(ahora);
    }
    const detalle: Prisma.InputJsonObject = {
      ...(e.duracion_s !== undefined ? { duracion_s: e.duracion_s } : {}),
      ...(e.documentos !== undefined ? { documentos: e.documentos } : {}),
      ...(e.comandos !== undefined ? { comandos: e.comandos } : {}),
      ...(e.sesiones !== undefined ? { sesiones: e.sesiones } : {}),
    };
    await registrarActividad(id_usuario, e.tipo, detalle, fecha);
  }
}
