import { beforeEach, describe, expect, it, vi } from 'vitest';

const { state, mockPrisma } = vi.hoisted(() => {
  interface MockState {
    roles: any[];
    usuarios: any[];
    configuraciones: any[];
    contactos: any[];
    tiposAlerta: any[];
    nivelesRiesgo: any[];
    canales: any[];
    alertas: any[];
    notificaciones: any[];
    intentos: any[];
    logs: any[];
    versiones: any[];
  }

  const s: MockState = {
    roles: [
      { id_rol: 1, nombre: 'USUARIO_NO_VIDENTE', descripcion: 'Usuario asistido', activo: true },
      { id_rol: 2, nombre: 'ADMIN', descripcion: 'Administrador', activo: true },
    ],
    usuarios: [],
    configuraciones: [],
    contactos: [],
    tiposAlerta: [
      { id_tipo_alerta: 1, codigo: 'COLISION_INMINENTE', nombre: 'Colisión Inminente' },
      { id_tipo_alerta: 2, codigo: 'CAIDA_DESNIVEL', nombre: 'Peligro de Caída' },
      { id_tipo_alerta: 3, codigo: 'BOTON_PANICO', nombre: 'Botón Pánico' },
    ],
    nivelesRiesgo: [
      { id_nivel_riesgo: 1, codigo: 'BAJO', prioridad: 1 },
      { id_nivel_riesgo: 2, codigo: 'MEDIO', prioridad: 2 },
      { id_nivel_riesgo: 3, codigo: 'ALTO', prioridad: 3 },
    ],
    canales: [
      { id_canal: 1, codigo: 'CORREO', nombre: 'Correo', implementado_produccion: true, leyenda_estado: 'Activo' },
      { id_canal: 2, codigo: 'WHATSAPP', nombre: 'WhatsApp', implementado_produccion: false, leyenda_estado: 'Fase de integración piloto - No implementado en producción' },
      { id_canal: 3, codigo: 'SMS', nombre: 'SMS', implementado_produccion: false, leyenda_estado: 'Fase de integración piloto - No implementado en producción' },
    ],
    alertas: [],
    notificaciones: [],
    intentos: [],
    logs: [],
    versiones: [
      { id_version_modelo: 1n, version: 'gemini-2.0-flash', endpoint_o_ruta: 'cloud', activa: true },
    ],
  };

  let userCounter = 1n;
  let contactCounter = 1n;
  let alertCounter = 1n;
  let notifCounter = 1n;

  const mock = {
    rol: {
      findFirst: vi.fn(async ({ where }: any = {}) => {
        if (where?.nombre) {
          return s.roles.find((r) => r.nombre === where.nombre) ?? null;
        }
        return s.roles[0];
      }),
    },
    usuario: {
      findFirst: vi.fn(async ({ where }: any) => {
        return (
          s.usuarios.find((u) => {
            if (where.id_usuario && u.id_usuario !== where.id_usuario) return false;
            if (where.correo && u.correo !== where.correo.toLowerCase().trim()) return false;
            if (where.google_sub && u.google_sub !== where.google_sub) return false;
            if (where.eliminado_en === null && u.eliminado_en !== null) return false;
            return true;
          }) ?? null
        );
      }),
      create: vi.fn(async ({ data }: any) => {
        const id = userCounter++;
        const user = {
          id_usuario: id,
          id_rol: data.rol?.connect?.id_rol ?? 1,
          nombres: data.nombres,
          apellidos: data.apellidos,
          correo: data.correo,
          telefono: data.telefono ?? null,
          fecha_nacimiento: data.fecha_nacimiento ?? null,
          edad: data.edad ?? null,
          password_hash: data.password_hash ?? null,
          google_sub: data.google_sub ?? null,
          activo: true,
          creado_en: new Date(),
          actualizado_en: new Date(),
          eliminado_en: null,
          rol: s.roles.find((r) => r.id_rol === (data.rol?.connect?.id_rol ?? 1)),
          configuracion: {
            id_config: id,
            id_usuario: id,
            velocidad_voz: 1.0,
            palabra_activacion: 'Asistente',
            vibracion_activa: true,
            actualizado_en: new Date(),
          },
        };
        s.usuarios.push(user);
        return user;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const user = s.usuarios.find((u) => u.id_usuario === where.id_usuario);
        if (user) {
          Object.assign(user, data);
        }
        return user;
      }),
    },
    contactoEmergencia: {
      findFirst: vi.fn(async ({ where }: any) => {
        return (
          s.contactos.find((c) => {
            if (where.id_contacto && c.id_contacto !== where.id_contacto) return false;
            if (where.eliminado_en === null && c.eliminado_en !== null) return false;
            return true;
          }) ?? null
        );
      }),
      findMany: vi.fn(async ({ where }: any) => {
        return s.contactos.filter((c) => {
          if (where.id_usuario && c.id_usuario !== where.id_usuario) return false;
          if (where.activo !== undefined && c.activo !== where.activo) return false;
          if (where.eliminado_en === null && c.eliminado_en !== null) return false;
          return true;
        });
      }),
      create: vi.fn(async ({ data }: any) => {
        const id = contactCounter++;
        const contact = {
          id_contacto: id,
          id_usuario: data.usuario.connect.id_usuario,
          nombre: data.nombre,
          parentesco: data.parentesco,
          telefono: data.telefono,
          correo: data.correo ?? null,
          activo: true,
          creado_en: new Date(),
          actualizado_en: new Date(),
          eliminado_en: null,
        };
        s.contactos.push(contact);
        return contact;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const contact = s.contactos.find((c) => c.id_contacto === where.id_contacto);
        if (contact) {
          Object.assign(contact, data);
        }
        return contact;
      }),
    },
    tipoAlerta: {
      findUnique: vi.fn(async ({ where }: any) => {
        return s.tiposAlerta.find((t) => t.codigo === where.codigo) ?? null;
      }),
      findFirst: vi.fn(async () => s.tiposAlerta[0]),
    },
    nivelRiesgo: {
      findUnique: vi.fn(async ({ where }: any) => {
        return s.nivelesRiesgo.find((n) => n.codigo === where.codigo) ?? null;
      }),
      findFirst: vi.fn(async () => s.nivelesRiesgo[2]),
    },
    canalNotificacion: {
      findUnique: vi.fn(async ({ where }: any) => {
        return s.canales.find((c) => c.codigo === where.codigo) ?? null;
      }),
    },
    alerta: {
      create: vi.fn(async ({ data }: any) => {
        const id = alertCounter++;
        const alerta = {
          id_alerta: id,
          id_usuario: data.usuario.connect.id_usuario,
          id_tipo_alerta: data.tipo_alerta.connect.id_tipo_alerta,
          id_nivel_riesgo: data.nivel_riesgo.connect.id_nivel_riesgo,
          estado: data.estado || 'PENDIENTE',
          latitud: data.latitud,
          longitud: data.longitud,
          precision_gps_m: data.precision_gps_m,
          pico_aceleracion_g: data.pico_aceleracion_g ?? null,
          pico_giroscopio_rad_s: data.pico_giroscopio_rad_s ?? null,
          metodo_cancelacion: null,
          fecha_creacion: data.fecha_creacion || new Date(),
          fecha_resolucion: null,
        };
        s.alertas.push(alerta);
        return alerta;
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        return s.alertas.find((a) => a.id_alerta === where.id_alerta) ?? null;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const alerta = s.alertas.find((a) => a.id_alerta === where.id_alerta);
        if (alerta) {
          Object.assign(alerta, data);
        }
        return alerta;
      }),
    },
    notificacion: {
      create: vi.fn(async ({ data }: any) => {
        const id = notifCounter++;
        const notif = {
          id_notificacion: id,
          id_alerta: data.alerta.connect.id_alerta,
          id_contacto: data.contacto.connect.id_contacto,
          id_canal: data.canal.connect.id_canal,
          destino: data.destino,
          estado: data.estado || 'PENDIENTE',
          fecha_creacion: new Date(),
          fecha_ultimo_intento: null,
        };
        s.notificaciones.push(notif);
        return notif;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const notif = s.notificaciones.find((n) => n.id_notificacion === where.id_notificacion);
        if (notif) {
          Object.assign(notif, data);
        }
        return notif;
      }),
    },
    intentoNotificacion: {
      create: vi.fn(async ({ data }: any) => {
        const id = BigInt(s.intentos.length + 1);
        const intento = {
          id_intento: id,
          id_notificacion: data.notificacion.connect.id_notificacion,
          numero_intento: data.numero_intento,
          fecha_intento: new Date(),
          estado: data.estado,
          respuesta_proveedor: data.respuesta_proveedor ?? null,
          mensaje_error: data.mensaje_error ?? null,
        };
        s.intentos.push(intento);
        return intento;
      }),
    },
    logAuditoria: {
      create: vi.fn(async ({ data }: any) => {
        const id = BigInt(s.logs.length + 1);
        const log = {
          id_log: id,
          id_usuario: data.usuario?.connect?.id_usuario ?? null,
          categoria: data.categoria,
          accion: data.accion,
          comando_voz_escuchado: data.comando_voz_escuchado ?? null,
          detalle_contexto: data.detalle_contexto,
          fecha_hora: new Date(),
        };
        s.logs.push(log);
        return log;
      }),
    },
    escaneoVisual: {
      create: vi.fn(async ({ data }: any) => {
        return { id_escaneo: 1n, ...data };
      }),
    },
    versionModelo: {
      findFirst: vi.fn(async () => s.versiones[0]),
    },
  };

  return { state: s, mockPrisma: mock };
});

// Mock the prisma database module
vi.mock('../../src/config/database.js', () => ({
  default: mockPrisma,
  prisma: mockPrisma,
}));

import { buildApp } from '../../src/app.js';

describe('Pruebas de Integración L4 - Endpoints REST & Servicios Fastify', () => {
  const app = buildApp();
  let authToken = '';
  let registeredUserId = '';

  beforeEach(() => {
    // Clear dynamic records between full suites if necessary
  });

  // -------------------------------------------------------------
  // 1. Healthcheck
  // -------------------------------------------------------------
  it('GET /health debe retornar estado ok', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/health',
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe('ok');
    expect(body.service).toBe('tesis-asistente-backend');
  });

  // -------------------------------------------------------------
  // 2. Autenticación & Validación Diagnóstica
  // -------------------------------------------------------------
  describe('Módulo de Autenticación (/api/auth)', () => {
    it('POST /api/auth/register debe rechazar contraseña débil con diagnóstico detallado', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: {
          nombres: 'Carlos',
          apellidos: 'Mendoza',
          correo: 'carlos@ejemplo.com',
          password: '123', // Débil: <8 chars, sin mayúscula, sin especial
        },
      });

      expect(res.statusCode).toBe(400);
      const body = res.json();
      expect(body.error).toBe('Bad Request');
      expect(body.diagnostics).toBeInstanceOf(Array);
      expect(body.diagnostics.length).toBeGreaterThanOrEqual(3);
      expect(body.diagnostics).toContain('La contraseña debe tener al menos 8 caracteres');
      expect(body.diagnostics).toContain('La contraseña debe contener al menos una letra mayúscula');
      expect(body.diagnostics).toContain('La contraseña debe contener al menos una letra minúscula');
    });

    it('POST /api/auth/register debe registrar usuario exitosamente con contraseña diagnóstica válida', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: {
          nombres: 'María José',
          apellidos: 'Vásquez',
          correo: 'maria.vasquez@asistente.test',
          telefono: '+593998765432',
          edad: 28,
          password: 'PassWord$ecure2026!',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.message).toContain('exitosamente');
      expect(body.token).toBeDefined();
      expect(body.user).toBeDefined();
      expect(body.user.correo).toBe('maria.vasquez@asistente.test');
      expect(body.user.password_hash).toBeUndefined(); // Seguridad: sin hash expuesto
      expect(body.user.configuracion).toBeDefined();
      expect(body.user.configuracion.palabra_activacion).toBe('Asistente');
      expect(body.user.configuracion.velocidad_voz).toBe(1.0);

      authToken = body.token;
      registeredUserId = body.user.id_usuario.toString();
    });

    it('POST /api/auth/register debe rechazar registro con correo duplicado', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: {
          nombres: 'María José',
          apellidos: 'Vásquez',
          correo: 'maria.vasquez@asistente.test',
          password: 'PassWord$ecure2026!',
        },
      });

      expect(res.statusCode).toBe(409);
      const body = res.json();
      expect(body.message).toContain('ya se encuentra registrado');
    });

    it('POST /api/auth/login debe autenticar credenciales correctas y emitir JWT', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          correo: 'maria.vasquez@asistente.test',
          password: 'PassWord$ecure2026!',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.token).toBeDefined();
      expect(body.user.correo).toBe('maria.vasquez@asistente.test');
      authToken = body.token;
    });

    it('POST /api/auth/login debe rechazar credenciales incorrectas con 401', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          correo: 'maria.vasquez@asistente.test',
          password: 'PasswordIncorrecto#999',
        },
      });

      expect(res.statusCode).toBe(401);
      const body = res.json();
      expect(body.message).toContain('Credenciales inválidas');
    });

    it('POST /api/auth/login debe admitir autenticación Google OAuth (google_sub)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          google_sub: 'google-oauth2-108239129031',
          correo: 'usuario.google@gmail.com',
          nombres: 'Esteban',
          apellidos: 'Paredes',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.token).toBeDefined();
      expect(body.user.google_sub).toBe('google-oauth2-108239129031');
    });

    it('POST /api/auth/login debe rechazar login manual con contraseña en cuenta Google indicando Continuar con Google', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          correo: 'usuario.google@gmail.com',
          password: 'CualquierPassword1',
        },
      });

      expect(res.statusCode).toBe(401);
      const body = res.json();
      expect(body.code).toBe('GOOGLE_ACCOUNT_NO_PASSWORD');
      expect(body.message).toContain('Continuar con Google');
    });

    it('GET /api/auth/me debe retornar perfil y configuración con token válido', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/auth/me',
        headers: {
          authorization: `Bearer ${authToken}`,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.user.id_usuario.toString()).toBe(registeredUserId);
      expect(body.user.configuracion.palabra_activacion).toBe('Asistente');
    });

    it('GET /api/auth/me debe rechazar petición sin cabecera de autorización', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/auth/me',
      });

      expect(res.statusCode).toBe(401);
    });
  });

  // -------------------------------------------------------------
  // 3. Contactos de Emergencia (CRUD + Soft Delete)
  // -------------------------------------------------------------
  describe('Módulo de Contactos de Emergencia (/api/contacts)', () => {
    let createdContactId = '';

    it('POST /api/contacts debe crear un nuevo contacto de emergencia', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/contacts',
        headers: {
          authorization: `Bearer ${authToken}`,
        },
        payload: {
          nombre: 'Dra. Andrea Vásquez',
          parentesco: 'Hermana',
          telefono: '+593981122334',
          correo: 'andrea.vasquez@salud.gob.ec',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.contact.nombre).toBe('Dra. Andrea Vásquez');
      expect(body.contact.parentesco).toBe('Hermana');
      createdContactId = body.contact.id_contacto.toString();
    });

    it('GET /api/contacts debe listar contactos activos del usuario', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/contacts',
        headers: {
          authorization: `Bearer ${authToken}`,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.contacts).toBeInstanceOf(Array);
      expect(body.contacts.length).toBeGreaterThanOrEqual(1);
      const found = body.contacts.find((c: any) => c.id_contacto.toString() === createdContactId);
      expect(found).toBeDefined();
    });

    it('PUT /api/contacts/:id debe actualizar los datos del contacto', async () => {
      const res = await app.inject({
        method: 'PUT',
        url: `/api/contacts/${createdContactId}`,
        headers: {
          authorization: `Bearer ${authToken}`,
        },
        payload: {
          telefono: '+593999999999',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.contact.telefono).toBe('+593999999999');
    });

    it('DELETE /api/contacts/:id debe ejecutar soft-delete preservando integridad', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: `/api/contacts/${createdContactId}`,
        headers: {
          authorization: `Bearer ${authToken}`,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.message).toContain('soft delete');

      // Verificar que ya no aparece en la lista de contactos activos
      const listRes = await app.inject({
        method: 'GET',
        url: '/api/contacts',
        headers: {
          authorization: `Bearer ${authToken}`,
        },
      });
      const activeContacts = listRes.json().contacts;
      const found = activeContacts.find((c: any) => c.id_contacto.toString() === createdContactId);
      expect(found).toBeUndefined();
    });
  });

  // -------------------------------------------------------------
  // 4. Alertas SOS y Notificaciones Multi-Canal
  // -------------------------------------------------------------
  describe('Módulo SOS y Notificaciones (/api/sos)', () => {
    let dispatchedAlertId = '';

    it('POST /api/sos/dispatch debe registrar alerta, notificar por correo y generar trazas WhatsApp/SMS', async () => {
      // Registrar un contacto activo previo para el usuario
      await app.inject({
        method: 'POST',
        url: '/api/contacts',
        headers: { authorization: `Bearer ${authToken}` },
        payload: {
          nombre: 'Tutor de Emergencia',
          parentesco: 'Padre',
          telefono: '+593987654321',
          correo: 'tutor.emergencia@gmail.com',
        },
      });

      const res = await app.inject({
        method: 'POST',
        url: '/api/sos/dispatch',
        headers: {
          authorization: `Bearer ${authToken}`,
        },
        payload: {
          latitud: -0.180653,
          longitud: -78.467834,
          precision_gps_m: 4.2,
          motivo: 'CAIDA_GIROSCOPIO',
          pico_aceleracion_g: 2.85,
          pico_giroscopio_rad_s: 3.42,
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.id_alerta).toBeDefined();
      expect(body.ventana_cancelacion_segundos).toBe(10);
      expect(body.notificaciones).toBeInstanceOf(Array);

      // Debe incluir correo (simulado/enviado) y trazas de WhatsApp y SMS con estado NO_IMPLEMENTADO_PROD
      const canales = body.notificaciones.map((n: any) => n.canal);
      expect(canales).toContain('CORREO');
      expect(canales).toContain('WHATSAPP');
      expect(canales).toContain('SMS');

      dispatchedAlertId = body.id_alerta;
    });

    it('POST /api/sos/cancel debe cancelar alerta dentro de la ventana de 10s', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/sos/cancel',
        headers: {
          authorization: `Bearer ${authToken}`,
        },
        payload: {
          id_alerta: dispatchedAlertId,
          motivo_cancelacion: 'FALSA_ALARMA_USUARIO',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.estado).toBe('CANCELADA');
      expect(body.metodo_cancelacion).toBe('FALSA_ALARMA_USUARIO');
    });
  });

  // -------------------------------------------------------------
  // 5. Visión e IA Híbrida (Fallback de 3 Intentos)
  // -------------------------------------------------------------
  describe('Módulo de Visión e IA Híbrida (/api/vision)', () => {
    it('POST /api/vision/ocr-scan debe activar fallback local tras agotar 3 reintentos sin API key', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/vision/ocr-scan',
        payload: {
          imagen_base64: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP...',
          tipo_superficie: 'envase_medicamento',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.fallback_local_required).toBe(true);
      expect(body.intentos_api_cloud).toBe(4);
      expect(body.mensaje).toContain('Fallback local requerido');

      // Verificar que se registró el evento en LogAuditoria
      const lastLog = state.logs[state.logs.length - 1];
      expect(lastLog).toBeDefined();
      expect(lastLog.categoria).toBe('VISION_CLOUD');
      expect(lastLog.accion).toBe('FALLO_GEMINI_FALLBACK');
    });

    it('POST /api/vision/describe debe activar fallback local tras 3 reintentos fallidos', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/vision/describe',
        payload: {
          imagen_base64: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP...',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.fallback_local_required).toBe(true);
      expect(body.intentos_api_cloud).toBe(4);
    });

    it('POST /api/vision/navigate debe rechazar payload inválido con 400', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/vision/navigate',
        payload: {
          imagen_base64: 'corta',
        },
      });
      expect(res.statusCode).toBe(400);
    });

    it('POST /api/vision/navigate debe responder estado controlado sin fallback local en modo test', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/vision/navigate',
        payload: {
          imagen_base64: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP...',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.cloud_available).toBe(false);
      expect(body.navigate).toBeNull();
      expect(body.intentos_api_cloud).toBe(4);
    });
  });
});
