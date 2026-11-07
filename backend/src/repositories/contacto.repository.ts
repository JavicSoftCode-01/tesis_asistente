import { Prisma, PrismaClient } from '@prisma/client';
import prisma from '../config/database.js';

export class ContactoEmergenciaRepository {
  constructor(private readonly db: PrismaClient = prisma) {}

  async findById(id_contacto: bigint) {
    return this.db.contactoEmergencia.findFirst({
      where: {
        id_contacto,
        eliminado_en: null,
      },
    });
  }

  async findByUsuario(id_usuario: bigint) {
    return this.db.contactoEmergencia.findMany({
      where: {
        id_usuario,
        eliminado_en: null,
        activo: true,
      },
      orderBy: { creado_en: 'asc' },
    });
  }

  async create(data: Prisma.ContactoEmergenciaCreateInput) {
    return this.db.contactoEmergencia.create({
      data,
    });
  }

  async update(id_contacto: bigint, data: Prisma.ContactoEmergenciaUpdateInput) {
    return this.db.contactoEmergencia.update({
      where: { id_contacto },
      data,
    });
  }

  async softDelete(id_contacto: bigint) {
    return this.db.contactoEmergencia.update({
      where: { id_contacto },
      data: {
        eliminado_en: new Date(),
        activo: false,
      },
    });
  }
}
