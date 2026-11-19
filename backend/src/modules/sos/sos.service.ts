import { Prisma, PrismaClient } from '@prisma/client';
import prisma from '../../config/database.js';
import { AlertaRepository } from '../../repositories/alerta.repository.js';
import { ContactoEmergenciaRepository } from '../../repositories/contacto.repository.js';
import { UsuarioRepository } from '../../repositories/usuario.repository.js';
import { MailerService, reverseGeocodeCoordinates } from './mailer.service.js';
import { registrar } from '../registros/registro.service.js';
import { CancelSosInput, DispatchSosInput } from './sos.schema.js';

export class SosService {
  constructor(
    private readonly alertaRepo: AlertaRepository = new AlertaRepository(),
    private readonly contactoRepo: ContactoEmergenciaRepository = new ContactoEmergenciaRepository(),
    private readonly usuarioRepo: UsuarioRepository = new UsuarioRepository(),
    private readonly mailerService: MailerService = new MailerService(),
    private readonly db: PrismaClient = prisma
  ) {}

  async dispatch(id_usuario_jwt: bigint | null, input: DispatchSosInput) {
    let id_usuario = id_usuario_jwt;
    if (!id_usuario && input.correo_usuario) {
      const byEmail = await this.usuarioRepo.findByCorreo(input.correo_usuario.toLowerCase().trim());
      if (byEmail) {
        id_usuario = byEmail.id_usuario;
      } else {
        const rol = await this.db.rol.findFirst({ where: { nombre: 'USUARIO_NO_VIDENTE' } }) || await this.db.rol.findFirst();
        const created = await this.usuarioRepo.create({
          rol: { connect: { id_rol: rol?.id_rol ?? 1 } },
          nombres: (input.nombre_usuario || input.correo_usuario.split('@')[0]).trim(),
          apellidos: 'Usuario',
          correo: input.correo_usuario.toLowerCase().trim(),
          password_hash: 'sos-local-session',
        });
        id_usuario = created.id_usuario;
      }
    }
    if (!id_usuario) {
      const firstUser = await this.db.usuario.findFirst({ where: { activo: true } });
      if (!firstUser) {
        const err = new Error('No hay usuario registrado para asociar la alerta SOS');
        (err as any).statusCode = 400;
        throw err;
      }
      id_usuario = firstUser.id_usuario;
    }

    // 1. Determinar tipo de alerta
    const tipoAlertaCodigo =
      input.motivo === 'CAIDA_GIROSCOPIO' ? 'CAIDA_DESNIVEL' : 'BOTON_PANICO';

    let tipoAlerta = await this.alertaRepo.findTipoAlertaByCodigo(tipoAlertaCodigo);
    if (!tipoAlerta) {
      tipoAlerta = await this.db.tipoAlerta.findFirst();
    }
    const id_tipo_alerta = tipoAlerta?.id_tipo_alerta ?? 1;

    // 2. Determinar nivel de riesgo (ALTO)
    let nivelRiesgo = await this.alertaRepo.findNivelRiesgoByCodigo('ALTO');
    if (!nivelRiesgo) {
      nivelRiesgo = await this.db.nivelRiesgo.findFirst();
    }
    const id_nivel_riesgo = nivelRiesgo?.id_nivel_riesgo ?? 1;

    // 3. Crear registro de Alerta
    const alertaData: Prisma.AlertaCreateInput = {
      usuario: { connect: { id_usuario } },
      tipo_alerta: { connect: { id_tipo_alerta } },
      nivel_riesgo: { connect: { id_nivel_riesgo } },
      estado: 'PENDIENTE',
      latitud: new Prisma.Decimal(input.latitud),
      longitud: new Prisma.Decimal(input.longitud),
      precision_gps_m: new Prisma.Decimal(input.precision_gps_m),
      pico_aceleracion_g:
        input.pico_aceleracion_g !== undefined ? new Prisma.Decimal(input.pico_aceleracion_g) : null,
      pico_giroscopio_rad_s:
        input.pico_giroscopio_rad_s !== undefined
          ? new Prisma.Decimal(input.pico_giroscopio_rad_s)
          : null,
      fecha_creacion: new Date(),
      ...(input.id_sesion
        ? { sesion: { connect: { id_sesion: BigInt(input.id_sesion) } } }
        : {}),
    };

    const alerta = await this.alertaRepo.create(alertaData);

    // 4. Contactos y Canales (si aún no existieran en BD pero el cliente envía respaldo local, sincronizarlos)
    let contactos = await this.contactoRepo.findByUsuario(id_usuario);
    if (contactos.length === 0 && input.contactos_respaldo && input.contactos_respaldo.length > 0) {
      for (const c of input.contactos_respaldo) {
        const created = await this.contactoRepo.create({
          usuario: { connect: { id_usuario } },
          nombre: c.nombre.trim(),
          correo: c.correo.trim().toLowerCase(),
          telefono: c.telefono?.trim() || '0000000000',
          parentesco: c.relacion || 'Familiar',
        });
        contactos.push(created);
      }
    }
    const user = await this.usuarioRepo.findById(id_usuario);
    const nombreUsuario = user ? `${user.nombres} ${user.apellidos}`.trim() : 'Usuario Asistido';
    const direccion = await reverseGeocodeCoordinates(input.latitud, input.longitud);

    let canalCorreo = await this.alertaRepo.findCanalByCodigo('CORREO');
    let canalWhatsapp = await this.alertaRepo.findCanalByCodigo('WHATSAPP');
    let canalSms = await this.alertaRepo.findCanalByCodigo('SMS');

    const notificacionesCreadas: Array<{
      id_contacto: string;
      nombre_contacto: string;
      canal: string;
      estado: string;
      destino: string;
    }> = [];

    // 5. Despacho a cada contacto de emergencia
    for (const contacto of contactos) {
      // 5.1 Correo Electrónico (Nodemailer con fallback)
      if (contacto.correo && canalCorreo) {
        const notifCorreo = await this.alertaRepo.createNotificacion({
          alerta: { connect: { id_alerta: alerta.id_alerta } },
          contacto: { connect: { id_contacto: contacto.id_contacto } },
          canal: { connect: { id_canal: canalCorreo.id_canal } },
          destino: contacto.correo,
          estado: 'PENDIENTE',
        });

        const emailResult = await this.mailerService.sendSosAlert({
          to: contacto.correo,
          recipientName: contacto.nombre,
          userName: nombreUsuario,
          userEmail: user?.correo,
          motivo: input.motivo,
          latitud: input.latitud,
          longitud: input.longitud,
          precision_gps_m: input.precision_gps_m,
          fecha: alerta.fecha_creacion,
          direccion,
        });

        const estadoEnvio = emailResult.success ? 'ENVIADO' : 'FALLIDO';

        // CU20: información del correo SOS (sin datos del contacto ni ubicación)
        registrar({
          nivel: emailResult.success ? 'INFO' : 'ADVERTENCIA',
          origen: 'SERVIDOR',
          mensaje: emailResult.success
            ? 'Correo de alerta SOS enviado a un contacto de emergencia'
            : `No se pudo enviar el correo de alerta SOS: ${emailResult.error ?? 'error desconocido'}`,
          id_usuario,
          ruta: '/api/sos/dispatch',
          metodo_http: 'POST',
          codigo: estadoEnvio,
        });

        await this.alertaRepo.createIntento({
          notificacion: { connect: { id_notificacion: notifCorreo.id_notificacion } },
          numero_intento: 1,
          estado: estadoEnvio,
          respuesta_proveedor: JSON.stringify(emailResult.info || emailResult.messageId || 'OK'),
          mensaje_error: emailResult.error || null,
        });

        await this.db.notificacion.update({
          where: { id_notificacion: notifCorreo.id_notificacion },
          data: {
            estado: estadoEnvio,
            fecha_ultimo_intento: new Date(),
          },
        });

        notificacionesCreadas.push({
          id_contacto: contacto.id_contacto.toString(),
          nombre_contacto: contacto.nombre,
          canal: 'CORREO',
          estado: estadoEnvio,
          destino: contacto.correo,
        });
      }

      // 5.2 Traza informativa WhatsApp (NO_IMPLEMENTADO_PROD)
      if (canalWhatsapp) {
        const notifWa = await this.alertaRepo.createNotificacion({
          alerta: { connect: { id_alerta: alerta.id_alerta } },
          contacto: { connect: { id_contacto: contacto.id_contacto } },
          canal: { connect: { id_canal: canalWhatsapp.id_canal } },
          destino: contacto.telefono,
          estado: 'NO_IMPLEMENTADO_PROD',
        });

        await this.alertaRepo.createIntento({
          notificacion: { connect: { id_notificacion: notifWa.id_notificacion } },
          numero_intento: 1,
          estado: 'SIMULADO_PILOTO',
          respuesta_proveedor:
            canalWhatsapp.leyenda_estado ||
            'Fase de integración piloto - No implementado en producción',
        });

        notificacionesCreadas.push({
          id_contacto: contacto.id_contacto.toString(),
          nombre_contacto: contacto.nombre,
          canal: 'WHATSAPP',
          estado: 'NO_IMPLEMENTADO_PROD',
          destino: contacto.telefono,
        });
      }

      // 5.3 Traza informativa SMS (NO_IMPLEMENTADO_PROD)
      if (canalSms) {
        const notifSms = await this.alertaRepo.createNotificacion({
          alerta: { connect: { id_alerta: alerta.id_alerta } },
          contacto: { connect: { id_contacto: contacto.id_contacto } },
          canal: { connect: { id_canal: canalSms.id_canal } },
          destino: contacto.telefono,
          estado: 'NO_IMPLEMENTADO_PROD',
        });

        await this.alertaRepo.createIntento({
          notificacion: { connect: { id_notificacion: notifSms.id_notificacion } },
          numero_intento: 1,
          estado: 'SIMULADO_PILOTO',
          respuesta_proveedor:
            canalSms.leyenda_estado ||
            'Fase de integración piloto - No implementado en producción',
        });

        notificacionesCreadas.push({
          id_contacto: contacto.id_contacto.toString(),
          nombre_contacto: contacto.nombre,
          canal: 'SMS',
          estado: 'NO_IMPLEMENTADO_PROD',
          destino: contacto.telefono,
        });
      }
    }

    return {
      success: true,
      id_alerta: alerta.id_alerta.toString(),
      estado: alerta.estado,
      latitud: input.latitud,
      longitud: input.longitud,
      precision_gps_m: input.precision_gps_m,
      direccion,
      fecha_creacion: alerta.fecha_creacion.toISOString(),
      ventana_cancelacion_segundos: 10,
      total_contactos_notificados: contactos.length,
      notificaciones: notificacionesCreadas,
    };
  }

  async cancel(id_usuario: bigint, input: CancelSosInput) {
    const id_alerta = BigInt(input.id_alerta);
    const alerta = await this.alertaRepo.findById(id_alerta);

    if (!alerta || alerta.id_usuario !== id_usuario) {
      const err = new Error('Alerta no encontrada o no autorizada');
      (err as any).statusCode = 404;
      throw err;
    }

    if (alerta.estado === 'CANCELADA') {
      return {
        success: true,
        message: 'La alerta ya se encontraba cancelada',
        id_alerta: alerta.id_alerta.toString(),
        estado: alerta.estado,
      };
    }

    const elapsedSeconds = (Date.now() - new Date(alerta.fecha_creacion).getTime()) / 1000;

    if (elapsedSeconds > 10) {
      const err = new Error(
        `La ventana de cancelación de 10 segundos ha expirado (${elapsedSeconds.toFixed(1)}s transcurridos). Notificaciones ya despachadas.`
      );
      (err as any).statusCode = 400;
      (err as any).code = 'VENTANA_EXPIRADA';
      throw err;
    }

    const updated = await this.alertaRepo.cancel(id_alerta, input.motivo_cancelacion);

    return {
      success: true,
      message: 'Alerta cancelada exitosamente dentro de la ventana de seguridad',
      id_alerta: updated.id_alerta.toString(),
      estado: updated.estado,
      metodo_cancelacion: updated.metodo_cancelacion,
      tiempo_transcurrido_segundos: elapsedSeconds,
    };
  }
}
