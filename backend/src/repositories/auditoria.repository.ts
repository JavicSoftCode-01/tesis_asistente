import { Prisma, PrismaClient } from '@prisma/client';
import prisma from '../config/database.js';

export class AuditoriaRepository {
  constructor(private readonly db: PrismaClient = prisma) {}

  async createLog(data: {
    id_usuario?: bigint | null;
    categoria: string;
    accion: string;
    comando_voz_escuchado?: string | null;
    detalle_contexto: Prisma.InputJsonValue;
  }) {
    return this.db.logAuditoria.create({
      data: {
        categoria: data.categoria,
        accion: data.accion,
        comando_voz_escuchado: data.comando_voz_escuchado,
        detalle_contexto: data.detalle_contexto,
        ...(data.id_usuario ? { usuario: { connect: { id_usuario: data.id_usuario } } } : {}),
      },
    });
  }

  async createEscaneoVisual(data: {
    id_sesion: bigint;
    id_version_modelo: bigint;
    modo_escaneo: string;
    tipo_superficie_origen?: string | null;
    texto_o_descripcion: string;
    intentos_api_cloud: number;
    uso_fallback_local: boolean;
  }) {
    return this.db.escaneoVisual.create({
      data: {
        sesion: { connect: { id_sesion: data.id_sesion } },
        version_modelo: { connect: { id_version_modelo: data.id_version_modelo } },
        modo_escaneo: data.modo_escaneo,
        tipo_superficie_origen: data.tipo_superficie_origen,
        texto_o_descripcion: data.texto_o_descripcion,
        intentos_api_cloud: data.intentos_api_cloud,
        uso_fallback_local: data.uso_fallback_local,
      },
    });
  }

  async findActiveVersionModelo(nombreModelo: string) {
    return this.db.versionModelo.findFirst({
      where: {
        activa: true,
        modelo: {
          nombre: { contains: nombreModelo, mode: 'insensitive' },
        },
      },
    });
  }
}
