import 'dotenv/config';
import argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Iniciando seed de la base de datos...');

  // 1. Roles
  const roles = [
    {
      nombre: 'USUARIO_NO_VIDENTE',
      descripcion: 'Usuario principal con discapacidad visual asistido por el sistema móvil',
      activo: true,
    },
    {
      nombre: 'ADMIN',
      descripcion: 'Administrador del sistema con acceso al panel y métricas de desempeño',
      activo: true,
    },
  ];

  for (const rol of roles) {
    await prisma.rol.upsert({
      where: { nombre: rol.nombre },
      update: { descripcion: rol.descripcion, activo: rol.activo },
      create: rol,
    });
  }
  console.log('✓ Roles creados/actualizados');

  // 1.1 Cuenta administrativa del panel (rol ADMIN).
  // Si ya existe, solo se asegura el rol: la contraseña no se sobrescribe.
  const CORREO_ADMIN = 'admin123@gmail.com';
  const rolAdmin = await prisma.rol.findUniqueOrThrow({ where: { nombre: 'ADMIN' } });
  const adminExistente = await prisma.usuario.findUnique({ where: { correo: CORREO_ADMIN } });
  if (adminExistente) {
    await prisma.usuario.update({
      where: { correo: CORREO_ADMIN },
      data: { id_rol: rolAdmin.id_rol, activo: true, eliminado_en: null },
    });
  } else {
    const clave = process.env.ADMIN_DEFAULT_PASSWORD || 'Admin2026*';
    await prisma.usuario.create({
      data: {
        id_rol: rolAdmin.id_rol,
        nombres: 'Administrador',
        apellidos: '',
        correo: CORREO_ADMIN,
        password_hash: await argon2.hash(clave),
        configuracion: { create: {} },
      },
    });
  }
  console.log('✓ Cuenta administrativa lista (admin123@gmail.com)');

  // 2. Niveles de Riesgo
  const nivelesRiesgo = [
    { codigo: 'BAJO', nombre: 'Bajo Riesgo', prioridad: 1 },
    { codigo: 'MEDIO', nombre: 'Riesgo Medio', prioridad: 2 },
    { codigo: 'ALTO', nombre: 'Alto Riesgo - Inmediato', prioridad: 3 },
  ];

  for (const nivel of nivelesRiesgo) {
    await prisma.nivelRiesgo.upsert({
      where: { codigo: nivel.codigo },
      update: { nombre: nivel.nombre, prioridad: nivel.prioridad },
      create: nivel,
    });
  }
  console.log('✓ Niveles de riesgo creados/actualizados');

  // 3. Módulos de Asistencia
  const modulos = [
    {
      codigo: 'GUIA_CAMINO',
      nombre: 'Guía de Camino Libre y Detección de Obstáculos',
      descripcion: 'Detección de obstáculos en tiempo real y sectorización del camino seguro',
      activo: true,
    },
    {
      codigo: 'ESCANER_VISUAL',
      nombre: 'Escáner Visual Inteligente',
      descripcion: 'Lectura de texto OCR y descripción detallada de escenas complejas',
      activo: true,
    },
    {
      codigo: 'PRACTICA_VOZ',
      nombre: 'Práctica y Comandos de Voz',
      descripcion: 'Entrenamiento interactivo por voz para personas con discapacidad visual',
      activo: true,
    },
  ];

  for (const modulo of modulos) {
    await prisma.moduloAsistencia.upsert({
      where: { codigo: modulo.codigo },
      update: { nombre: modulo.nombre, descripcion: modulo.descripcion, activo: modulo.activo },
      create: modulo,
    });
  }
  console.log('✓ Módulos de asistencia creados/actualizados');

  // 4. Tipos de Conectividad
  const tiposConectividad = [
    { nombre: 'OFFLINE_LOCAL' },
    { nombre: 'ONLINE_CLOUD' },
    { nombre: 'HIBRIDO' },
  ];

  for (const tipo of tiposConectividad) {
    await prisma.tipoConectividad.upsert({
      where: { nombre: tipo.nombre },
      update: {},
      create: tipo,
    });
  }
  console.log('✓ Tipos de conectividad creados/actualizados');

  // 5. Canales de Notificación
  const canales = [
    {
      codigo: 'CORREO',
      nombre: 'Correo Electrónico',
      implementado_produccion: true,
      leyenda_estado: 'Canal primario activo y verificado en producción',
    },
    {
      codigo: 'WHATSAPP',
      nombre: 'WhatsApp Cloud API',
      implementado_produccion: false,
      leyenda_estado: 'Fase de integración piloto - No implementado en producción',
    },
    {
      codigo: 'SMS',
      nombre: 'SMS Gateway',
      implementado_produccion: false,
      leyenda_estado: 'Fase de integración piloto - No implementado en producción',
    },
  ];

  for (const canal of canales) {
    await prisma.canalNotificacion.upsert({
      where: { codigo: canal.codigo },
      update: {
        nombre: canal.nombre,
        implementado_produccion: canal.implementado_produccion,
        leyenda_estado: canal.leyenda_estado,
      },
      create: canal,
    });
  }
  console.log('✓ Canales de notificación creados/actualizados');

  // 6. Tipos de Alerta
  const tiposAlerta = [
    {
      codigo: 'COLISION_INMINENTE',
      nombre: 'Colisión Inminente con Obstáculo Frontal',
      descripcion: 'Detección a corta distancia (< 1.2m) en trayectoria directa',
    },
    {
      codigo: 'CAIDA_DESNIVEL',
      nombre: 'Peligro de Caída o Desnivel Pronunciado',
      descripcion: 'Detección de escalones hacia abajo, huecos o bordes de acera',
    },
    {
      codigo: 'OBSTACULO_ESTATICO',
      nombre: 'Obstáculo Estático en Camino',
      descripcion: 'Postes, mobiliario urbano o paredes en el radio de desplazamiento',
    },
    {
      codigo: 'BOTON_PANICO',
      nombre: 'Activación Manual de Emergencia / Pánico',
      descripcion: 'Disparo voluntario mediante comando de voz o gesto de emergencia',
    },
  ];

  for (const tipo of tiposAlerta) {
    await prisma.tipoAlerta.upsert({
      where: { codigo: tipo.codigo },
      update: { nombre: tipo.nombre, descripcion: tipo.descripcion },
      create: tipo,
    });
  }
  console.log('✓ Tipos de alerta creados/actualizados');

  // 7. Categorías y Catálogo de Objetos
  const categorias = [
    {
      nombre: 'Personas y Seres Vivos',
      descripcion: 'Peatones, corredores, mascotas y animales en la vía',
      objetos: [
        { nombre_base: 'persona', riesgo_base: 'MEDIO' },
        { nombre_base: 'perro', riesgo_base: 'MEDIO' },
      ],
    },
    {
      nombre: 'Vehículos y Transporte',
      descripcion: 'Bicicletas, motocicletas, automóviles y transporte pesado',
      objetos: [
        { nombre_base: 'bicicleta', riesgo_base: 'ALTO' },
        { nombre_base: 'automovil', riesgo_base: 'ALTO' },
        { nombre_base: 'motocicleta', riesgo_base: 'ALTO' },
      ],
    },
    {
      nombre: 'Mobiliario Urbano y Estructuras',
      descripcion: 'Postes, hidrantes, bancos, barreras de construcción',
      objetos: [
        { nombre_base: 'poste', riesgo_base: 'MEDIO' },
        { nombre_base: 'banco_parque', riesgo_base: 'BAJO' },
        { nombre_base: 'escalera', riesgo_base: 'ALTO' },
        { nombre_base: 'puerta', riesgo_base: 'BAJO' },
        { nombre_base: 'pared', riesgo_base: 'MEDIO' },
      ],
    },
  ];

  for (const cat of categorias) {
    const categoriaDb = await prisma.categoriaObjeto.upsert({
      where: { nombre: cat.nombre },
      update: { descripcion: cat.descripcion },
      create: {
        nombre: cat.nombre,
        descripcion: cat.descripcion,
      },
    });

    for (const obj of cat.objetos) {
      await prisma.objetoCatalogo.upsert({
        where: { nombre_base: obj.nombre_base },
        update: {
          id_categoria: categoriaDb.id_categoria,
          riesgo_base: obj.riesgo_base,
          activo: true,
        },
        create: {
          id_categoria: categoriaDb.id_categoria,
          nombre_base: obj.nombre_base,
          riesgo_base: obj.riesgo_base,
          activo: true,
        },
      });
    }
  }
  console.log('✓ Categorías y objetos creados/actualizados');

  // 8. Modelos IA y Versiones
  const modelosIa = [
    {
      nombre: 'YOLOv8-Nano-Edge',
      proveedor: 'Ultralytics / TFLite',
      tarea: 'DETECCION_OBJETOS',
      modo_ejecucion: 'LOCAL_ON_DEVICE',
      versiones: [
        {
          version: 'v8n-int8-1.0.0',
          endpoint_o_ruta: 'models/yolov8n_saved_model/yolov8n_float32.tflite',
          activa: true,
        },
      ],
    },
    {
      nombre: 'Gemini-2.0-Flash-Vision',
      proveedor: 'Google Cloud Vertex AI',
      tarea: 'VQA_DESCRIPCION_ESCENAS',
      modo_ejecucion: 'CLOUD_API',
      versiones: [
        {
          version: 'gemini-2.0-flash-001',
          endpoint_o_ruta: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
          activa: true,
        },
      ],
    },
  ];

  for (const modelo of modelosIa) {
    const modeloDb = await prisma.modeloIa.upsert({
      where: { nombre: modelo.nombre },
      update: {
        proveedor: modelo.proveedor,
        tarea: modelo.tarea,
        modo_ejecucion: modelo.modo_ejecucion,
        activo: true,
      },
      create: {
        nombre: modelo.nombre,
        proveedor: modelo.proveedor,
        tarea: modelo.tarea,
        modo_ejecucion: modelo.modo_ejecucion,
        activo: true,
      },
    });

    for (const ver of modelo.versiones) {
      const existeVersion = await prisma.versionModelo.findFirst({
        where: {
          id_modelo: modeloDb.id_modelo,
          version: ver.version,
        },
      });

      if (!existeVersion) {
        await prisma.versionModelo.create({
          data: {
            id_modelo: modeloDb.id_modelo,
            version: ver.version,
            endpoint_o_ruta: ver.endpoint_o_ruta,
            activa: ver.activa,
          },
        });
      }
    }
  }
  console.log('✓ Modelos IA y versiones creados/actualizados');

  console.log('Seed completado exitosamente.');
}

main()
  .catch((e) => {
    console.error('Error durante el seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
