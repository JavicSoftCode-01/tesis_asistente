import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';

describe('Integridad del Esquema Prisma (L1 Spec Compliance)', () => {
  const models = Prisma.dmmf.datamodel.models;
  const modelNames = models.map((m) => m.name);

  it('debe contener los 21 modelos especificados en el ERD', () => {
    const requiredModels = [
      'Rol',
      'Usuario',
      'ConfiguracionUsuario',
      'ContactoEmergencia',
      'ModuloAsistencia',
      'TipoConectividad',
      'SesionAsistencia',
      'ModeloIa',
      'VersionModelo',
      'CategoriaObjeto',
      'ObjetoCatalogo',
      'NivelRiesgo',
      'EventoDeteccion',
      'DetalleDeteccion',
      'EscaneoVisual',
      'TipoAlerta',
      'Alerta',
      'CanalNotificacion',
      'Notificacion',
      'IntentoNotificacion',
      'LogAuditoria',
    ];

    for (const model of requiredModels) {
      expect(modelNames).toContain(model);
    }
  });

  it('Usuario debe contener los campos requeridos y tipos correctos', () => {
    const usuarioModel = models.find((m) => m.name === 'Usuario');
    expect(usuarioModel).toBeDefined();

    const fieldMap = new Map(usuarioModel!.fields.map((f) => [f.name, f]));

    expect(fieldMap.get('id_usuario')?.type).toBe('BigInt');
    expect(fieldMap.get('id_usuario')?.isId).toBe(true);

    expect(fieldMap.get('correo')?.isUnique).toBe(true);
    expect(fieldMap.get('google_sub')?.isUnique).toBe(true);
    expect(fieldMap.get('activo')?.default).toBe(true);
    expect(fieldMap.get('eliminado_en')?.isRequired).toBe(false);
  });

  it('ConfiguracionUsuario debe tener valores por defecto esperados', () => {
    const configModel = models.find((m) => m.name === 'ConfiguracionUsuario');
    expect(configModel).toBeDefined();

    const fieldMap = new Map(configModel!.fields.map((f) => [f.name, f]));
    expect(fieldMap.get('id_usuario')?.isUnique).toBe(true);
    expect(fieldMap.get('palabra_activacion')?.default).toBe('Asistente');
    expect(fieldMap.get('vibracion_activa')?.default).toBe(true);
  });

  it('CanalNotificacion debe contemplar implementado_produccion y leyenda_estado', () => {
    const canalModel = models.find((m) => m.name === 'CanalNotificacion');
    expect(canalModel).toBeDefined();

    const fieldMap = new Map(canalModel!.fields.map((f) => [f.name, f]));
    expect(fieldMap.get('codigo')?.isUnique).toBe(true);
    expect(fieldMap.get('implementado_produccion')?.default).toBe(false);
    expect(fieldMap.get('leyenda_estado')).toBeDefined();
  });

  it('Alerta debe contener coordenadas decimales, precisión y sensores inerciales', () => {
    const alertaModel = models.find((m) => m.name === 'Alerta');
    expect(alertaModel).toBeDefined();

    const fieldMap = new Map(alertaModel!.fields.map((f) => [f.name, f]));
    expect(fieldMap.get('latitud')?.type).toBe('Decimal');
    expect(fieldMap.get('longitud')?.type).toBe('Decimal');
    expect(fieldMap.get('precision_gps_m')?.type).toBe('Decimal');
    expect(fieldMap.get('pico_aceleracion_g')?.type).toBe('Decimal');
    expect(fieldMap.get('pico_giroscopio_rad_s')?.type).toBe('Decimal');
  });

  it('LogAuditoria debe admitir detalle_contexto tipo Json', () => {
    const logModel = models.find((m) => m.name === 'LogAuditoria');
    expect(logModel).toBeDefined();

    const fieldMap = new Map(logModel!.fields.map((f) => [f.name, f]));
    expect(fieldMap.get('detalle_contexto')?.type).toBe('Json');
  });
});
