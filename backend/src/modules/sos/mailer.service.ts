import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../../config/env.js';

export interface GeocodedAddress {
  calle: string;
  cantonCiudad: string;
  provincia: string;
  pais: string;
  referenciaCompleta?: string;
}

export interface SendAlertEmailParams {
  to: string;
  recipientName: string;
  userName: string;
  userEmail?: string;
  motivo: string;
  latitud: number;
  longitud: number;
  precision_gps_m: number;
  fecha: Date;
  direccion?: GeocodedAddress;
}

const MOTIVO_LABELS: Record<string, string> = {
  CAIDA_GIROSCOPIO: 'Caída o impacto fuerte detectado automáticamente por sensores',
  SOS_UI: 'Activación manual del botón de emergencia SOS',
  SOS_VOZ: 'Activación por comando de voz «Emergencia»',
  SOS_BOTON_VOLUMEN: 'Activación con botón físico de emergencia',
};

export async function reverseGeocodeCoordinates(
  latitud: number,
  longitud: number
): Promise<GeocodedAddress> {
  const fallback: GeocodedAddress = {
    calle: 'No identificada (ver mapa)',
    cantonCiudad: 'No identificado',
    provincia: 'No identificada',
    pais: 'No identificado',
  };

  if (
    env.NODE_ENV === 'test' ||
    (latitud === 0 && longitud === 0) ||
    Number.isNaN(latitud) ||
    Number.isNaN(longitud)
  ) {
    return fallback;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      latitud
    )}&lon=${encodeURIComponent(longitud)}&accept-language=es&addressdetails=1`;

    const res = await fetch(url, {
      headers: {
        'User-Agent': 'AsistenteVisualSOS/1.0 (tesis_asistente)',
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!res.ok) return fallback;
    const data: any = await res.json().catch(() => null);
    const addr = data?.address;
    if (!addr) return fallback;

    const calle =
      addr.road ||
      addr.pedestrian ||
      addr.footway ||
      addr.residential ||
      addr.neighbourhood ||
      addr.suburb ||
      'No identificada';
    const cantonCiudad =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.municipality ||
      addr.county ||
      'No identificado';
    const provincia = addr.state || addr.region || 'No identificada';
    const pais = addr.country || 'No identificado';

    return {
      calle,
      cantonCiudad,
      provincia,
      pais,
      referenciaCompleta: typeof data?.display_name === 'string' ? data.display_name : undefined,
    };
  } catch {
    return fallback;
  }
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
    subject?: string;
    textContent?: string;
    info?: any;
    error?: string;
  }> {
    const mapsUrl = `https://www.google.com/maps?q=${params.latitud},${params.longitud}`;
    const motivoTexto = MOTIVO_LABELS[params.motivo] || params.motivo;
    const fechaFormateada = params.fecha.toLocaleString('es-EC', {
      timeZone: 'America/Guayaquil',
      dateStyle: 'full',
      timeStyle: 'medium',
    });

    const dir = params.direccion || {
      calle: 'No identificada (ver mapa)',
      cantonCiudad: 'No identificado',
      provincia: 'No identificada',
      pais: 'No identificado',
    };

    const ubicacionResumen = `${dir.cantonCiudad}, ${dir.provincia}`;
    const subject = `🚨 [ALERTA SOS] Emergencia de ${params.userName} (${ubicacionResumen})`;

    const textContent = `ALERTA DE EMERGENCIA SOS — ASISTENTE VISUAL
==========================================
Estimado/a ${params.recipientName}:

Se ha activado una alerta de emergencia desde el teléfono de ${params.userName}${
      params.userEmail ? ` (${params.userEmail})` : ''
    }.

INFORMACIÓN DE LA EMERGENCIA:
- Motivo: ${motivoTexto}
- Fecha y hora: ${fechaFormateada} (Hora Ecuador)

UBICACIÓN EN TIEMPO REAL:
- Calle / Sector: ${dir.calle}
- Cantón / Ciudad: ${dir.cantonCiudad}
- Provincia: ${dir.provincia}
- País: ${dir.pais}
- Coordenadas GPS: ${params.latitud}, ${params.longitud} (Precisión: ±${Math.round(
      params.precision_gps_m
    )} m)
- Ver en Google Maps: ${mapsUrl}

ACCIÓN RECOMENDADA:
Comunícate de inmediato con ${params.userName} o acude a la ubicación indicada. Si no responde, contacta al ECU 911 / servicios de emergencia locales.
`;

    const htmlContent = `
<div style="font-family: Arial, sans-serif; max-width: 620px; margin: 0 auto; border: 2px solid #D94834; border-radius: 12px; padding: 24px; background-color: #ffffff; color: #1C2B38;">
  <h2 style="color: #D94834; margin-top: 0; border-bottom: 2px solid #FDE8E1; padding-bottom: 10px;">
    🚨 ALERTA DE EMERGENCIA SOS
  </h2>
  <p style="font-size: 15px;">Estimado/a <strong>${params.recipientName}</strong>,</p>
  <p style="font-size: 15px; line-height: 1.5;">
    Se ha activado una alerta de emergencia inmediata desde el dispositivo de
    <strong>${params.userName}</strong>${params.userEmail ? ` (${params.userEmail})` : ''}.
  </p>

  <div style="background-color: #FFF5F5; border-left: 4px solid #D94834; padding: 14px 16px; margin: 16px 0; border-radius: 6px;">
    <p style="margin: 4px 0;"><strong>Motivo de activación:</strong> ${motivoTexto}</p>
    <p style="margin: 4px 0;"><strong>Fecha y hora:</strong> ${fechaFormateada}</p>
  </div>

  <div style="background-color: #F0F7FF; border-left: 4px solid #2B5784; padding: 14px 16px; margin: 16px 0; border-radius: 6px;">
    <p style="margin: 0 0 8px 0; font-weight: bold; color: #2B5784;">📍 UBICACIÓN REPORTADA</p>
    <p style="margin: 4px 0;"><strong>Calle / Sector:</strong> ${dir.calle}</p>
    <p style="margin: 4px 0;"><strong>Cantón / Ciudad:</strong> ${dir.cantonCiudad}</p>
    <p style="margin: 4px 0;"><strong>Provincia:</strong> ${dir.provincia}</p>
    <p style="margin: 4px 0;"><strong>País:</strong> ${dir.pais}</p>
    <p style="margin: 4px 0;"><strong>Coordenadas GPS:</strong> ${params.latitud}, ${params.longitud} (±${Math.round(
      params.precision_gps_m
    )} m)</p>
    ${
      dir.referenciaCompleta
        ? `<p style="margin: 6px 0 0 0; font-size: 12px; color: #586B7B;"><strong>Referencia:</strong> ${dir.referenciaCompleta}</p>`
        : ''
    }
  </div>

  <p style="text-align: center; margin: 24px 0;">
    <a href="${mapsUrl}" target="_blank" style="background-color: #D94834; color: #ffffff; padding: 14px 26px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 15px; display: inline-block;">
      📍 Abrir Ubicación en Google Maps
    </a>
  </p>

  <div style="background-color: #FEF3C7; border: 1px solid #F59E0B; border-radius: 6px; padding: 12px; font-size: 13px; color: #92400E;">
    <strong>Acción recomendada:</strong> Llama de inmediato a ${params.userName} o acude al punto indicado. Si no contesta, solicita apoyo al servicio de emergencias local (ECU 911).
  </div>

  <p style="color: #718096; font-size: 12px; margin-top: 18px;">
    Mensaje automático generado por el Sistema Asistente Visual y de Seguridad.
  </p>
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
        subject,
        textContent,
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
