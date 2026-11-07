import { Prisma, PrismaClient } from '@prisma/client';
import prisma from '../config/database.js';

export class UsuarioRepository {
  constructor(private readonly db: PrismaClient = prisma) {}

  async findById(id_usuario: bigint) {
    return this.db.usuario.findFirst({
      where: {
        id_usuario,
        eliminado_en: null,
      },
      include: {
        rol: true,
        configuracion: true,
      },
    });
  }

  async findByCorreo(correo: string) {
    return this.db.usuario.findFirst({
      where: {
        correo: correo.toLowerCase().trim(),
        eliminado_en: null,
      },
      include: {
        rol: true,
      },
    });
  }

  async findByGoogleSub(google_sub: string) {
    return this.db.usuario.findFirst({
      where: {
        google_sub,
        eliminado_en: null,
      },
    });
  }

  async create(data: Prisma.UsuarioCreateInput) {
    return this.db.usuario.create({
      data: {
        ...data,
        correo: data.correo.toLowerCase().trim(),
        configuracion: data.configuracion ?? {
          create: {
            velocidad_voz: 1.0,
            palabra_activacion: 'Asistente',
            vibracion_activa: true,
          },
        },
      },
      include: {
        rol: true,
        configuracion: true,
      },
    });
  }

  async softDelete(id_usuario: bigint) {
    return this.db.usuario.update({
      where: { id_usuario },
      data: {
        eliminado_en: new Date(),
        activo: false,
      },
    });
  }

  async restore(id_usuario: bigint) {
    return this.db.usuario.update({
      where: { id_usuario },
      data: {
        eliminado_en: null,
        activo: true,
      },
    });
  }
}
