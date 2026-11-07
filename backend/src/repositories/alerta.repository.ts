import { Prisma, PrismaClient } from '@prisma/client';
import prisma from '../config/database.js';

export class AlertaRepository {
  constructor(private readonly db: PrismaClient = prisma) {}

  async create(data: Prisma.AlertaCreateInput) {
    return this.db.alerta.create({
      data,
      include: {
        tipo_alerta: true,
        nivel_riesgo: true,
      },
    });
  }

  async findById(id_alerta: bigint) {
    return this.db.alerta.findUnique({
      where: { id_alerta },
      include: {
        tipo_alerta: true,
        nivel_riesgo: true,
        notificaciones: {
          include: {
            canal: true,
            contacto: true,
            intentos: true,
          },
        },
      },
    });
  }

  async cancel(id_alerta: bigint, metodo_cancelacion: string = 'USUARIO') {
    return this.db.alerta.update({
      where: { id_alerta },
      data: {
        estado: 'CANCELADA',
        metodo_cancelacion,
        fecha_resolucion: new Date(),
      },
    });
  }

  async findTipoAlertaByCodigo(codigo: string) {
    return this.db.tipoAlerta.findUnique({
      where: { codigo },
    });
  }

  async findNivelRiesgoByCodigo(codigo: string) {
    return this.db.nivelRiesgo.findUnique({
      where: { codigo },
    });
  }

  async findCanalByCodigo(codigo: string) {
    return this.db.canalNotificacion.findUnique({
      where: { codigo },
    });
  }

  async createNotificacion(data: Prisma.NotificacionCreateInput) {
    return this.db.notificacion.create({
      data,
      include: {
        canal: true,
        contacto: true,
      },
    });
  }

  async createIntento(data: Prisma.IntentoNotificacionCreateInput) {
    return this.db.intentoNotificacion.create({
      data,
    });
  }
}
