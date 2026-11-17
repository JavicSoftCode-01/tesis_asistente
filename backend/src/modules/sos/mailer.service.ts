import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../../config/env.js';

export interface SendAlertEmailParams {
  to: string;
  recipientName: string;
  userName: string;
  motivo: string;
  latitud: number;
  longitud: number;
  precision_gps_m: number;
  fecha: Date;
}

export class MailerService {
  private transporter: Transporter;
  private isSimulated: boolean;

  constructor() {
    this.isSimulated =
      !env.SMTP_USER ||
      !env.SMTP_PASS ||
      env.NODE_ENV === 'test' ||
      env.SMTP_HOST.includes('ethereal');

    if (this.isSimulated) {
      // Transporter simulado seguro para entornos de prueba y desarrollo local
      this.transporter = nodemailer.createTransport({
        jsonTransport: true,
      });
    } else {
      this.transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth: {
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
        },
      });
    }
  }

  async verifyConnection(): Promise<{ ok: boolean; simulated: boolean; error?: string }> {
    if (this.isSimulated) return { ok: true, simulated: true };
    try {
      await this.transporter.verify();
      return { ok: true, simulated: false };
    } catch (err: any) {
      return { ok: false, simulated: false, error: err?.message || 'Error SMTP' };
    }
  }

  async sendSosAlert(params: SendAlertEmailParams): Promise<{
    success: boolean;
    simulated: boolean;
    messageId?: string;
    info?: any;
    error?: string;
  }> {
    const mapsUrl = `https://www.google.com/maps?q=${params.latitud},${params.longitud}`;
    const subject = `[ALERTA SOS] Emergencia de ${params.userName} - ${params.motivo}`;

    const textContent = `
ALERTA DE EMERGENCIA SOS
========================
Estimado/a ${params.recipientName}:

Se ha generado una alerta de emergencia desde el dispositivo de ${params.userName}.

- Motivo de activación: ${params.motivo}
- Fecha y hora: ${params.fecha.toISOString()}
- Ubicación GPS: ${params.latitud}, ${params.longitud} (Precisión: ±${params.precision_gps_m}m)
- Enlace en Google Maps: ${mapsUrl}

Por favor comuníquese de inmediato con la persona o los servicios de emergencia de su localidad.
`;

    const htmlContent = `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 2px solid #e53e3e; border-radius: 8px; padding: 20px;">
  <h2 style="color: #e53e3e; margin-top: 0;">🚨 ALERTA DE EMERGENCIA SOS</h2>
  <p>Estimado/a <strong>${params.recipientName}</strong>,</p>
  <p>Se ha generado una alerta inmediata desde el asistente de navegación asistida de <strong>${params.userName}</strong>.</p>
  
  <div style="background-color: #fff5f5; border-left: 4px solid #e53e3e; padding: 12px; margin: 15px 0;">
    <p style="margin: 4px 0;"><strong>Motivo:</strong> ${params.motivo}</p>
    <p style="margin: 4px 0;"><strong>Fecha y Hora:</strong> ${params.fecha.toLocaleString('es-EC')}</p>
    <p style="margin: 4px 0;"><strong>Coordenadas:</strong> ${params.latitud}, ${params.longitud} (±${params.precision_gps_m} metros)</p>
  </div>

  <p style="text-align: center; margin: 25px 0;">
    <a href="${mapsUrl}" target="_blank" style="background-color: #e53e3e; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
      Ver Ubicación en Google Maps
    </a>
  </p>

  <p style="color: #718096; font-size: 13px;">Este mensaje fue despachado automáticamente por el Sistema Asistente de Navegación de Personas con Discapacidad Visual.</p>
</div>
`;

    try {
      const info = await this.transporter.sendMail({
        from: env.SMTP_FROM,
        to: params.to,
        subject,
        text: textContent,
        html: htmlContent,
      });

      return {
        success: true,
        simulated: this.isSimulated,
        messageId: info.messageId,
        info: this.isSimulated ? info.message : undefined,
      };
    } catch (err: any) {
      return {
        success: false,
        simulated: this.isSimulated,
        error: err.message || 'Error al despachar correo',
      };
    }
  }
}
