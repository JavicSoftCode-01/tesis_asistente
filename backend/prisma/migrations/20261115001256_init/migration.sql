-- CreateTable
CREATE TABLE "roles" (
    "id_rol" SERIAL NOT NULL,
    "nombre" VARCHAR(50) NOT NULL,
    "descripcion" VARCHAR(255),
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id_rol")
);

-- CreateTable
CREATE TABLE "usuarios" (
    "id_usuario" BIGSERIAL NOT NULL,
    "id_rol" INTEGER NOT NULL,
    "nombres" VARCHAR(100) NOT NULL,
    "apellidos" VARCHAR(100) NOT NULL,
    "correo" VARCHAR(150) NOT NULL,
    "telefono" VARCHAR(20),
    "fecha_nacimiento" DATE,
    "edad" INTEGER,
    "password_hash" VARCHAR(255),
    "google_sub" VARCHAR(255),
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ NOT NULL,
    "eliminado_en" TIMESTAMPTZ,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id_usuario")
);

-- CreateTable
CREATE TABLE "configuraciones_usuario" (
    "id_config" BIGSERIAL NOT NULL,
    "id_usuario" BIGINT NOT NULL,
    "velocidad_voz" DECIMAL(3,2) NOT NULL DEFAULT 1.00,
    "palabra_activacion" VARCHAR(50) NOT NULL DEFAULT 'Asistente',
    "vibracion_activa" BOOLEAN NOT NULL DEFAULT true,
    "actualizado_en" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "configuraciones_usuario_pkey" PRIMARY KEY ("id_config")
);

-- CreateTable
CREATE TABLE "contactos_emergencia" (
    "id_contacto" BIGSERIAL NOT NULL,
    "id_usuario" BIGINT NOT NULL,
    "nombre" VARCHAR(150) NOT NULL,
    "parentesco" VARCHAR(50) NOT NULL,
    "telefono" VARCHAR(20) NOT NULL,
    "correo" VARCHAR(150),
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ NOT NULL,
    "eliminado_en" TIMESTAMPTZ,

    CONSTRAINT "contactos_emergencia_pkey" PRIMARY KEY ("id_contacto")
);

-- CreateTable
CREATE TABLE "modulos_asistencia" (
    "id_modulo" SERIAL NOT NULL,
    "codigo" VARCHAR(50) NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "descripcion" VARCHAR(255),
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "modulos_asistencia_pkey" PRIMARY KEY ("id_modulo")
);

-- CreateTable
CREATE TABLE "tipos_conectividad" (
    "id_tipo_conectividad" SERIAL NOT NULL,
    "nombre" VARCHAR(50) NOT NULL,

    CONSTRAINT "tipos_conectividad_pkey" PRIMARY KEY ("id_tipo_conectividad")
);

-- CreateTable
CREATE TABLE "sesiones_asistencia" (
    "id_sesion" BIGSERIAL NOT NULL,
    "id_usuario" BIGINT NOT NULL,
    "id_modulo" INTEGER NOT NULL,
    "id_tipo_conectividad" INTEGER NOT NULL,
    "fecha_inicio" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_fin" TIMESTAMPTZ,
    "total_operaciones" INTEGER NOT NULL DEFAULT 0,
    "estado" VARCHAR(50) NOT NULL DEFAULT 'EN_PROCESO',
    "observacion" TEXT,

    CONSTRAINT "sesiones_asistencia_pkey" PRIMARY KEY ("id_sesion")
);

-- CreateTable
CREATE TABLE "modelos_ia" (
    "id_modelo" SERIAL NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "proveedor" VARCHAR(100) NOT NULL,
    "tarea" VARCHAR(100) NOT NULL,
    "modo_ejecucion" VARCHAR(50) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "modelos_ia_pkey" PRIMARY KEY ("id_modelo")
);

-- CreateTable
CREATE TABLE "versiones_modelo" (
    "id_version_modelo" BIGSERIAL NOT NULL,
    "id_modelo" INTEGER NOT NULL,
    "version" VARCHAR(50) NOT NULL,
    "endpoint_o_ruta" VARCHAR(255) NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "fecha_actualizacion" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "versiones_modelo_pkey" PRIMARY KEY ("id_version_modelo")
);

-- CreateTable
CREATE TABLE "categorias_objeto" (
    "id_categoria" SERIAL NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "descripcion" VARCHAR(255),

    CONSTRAINT "categorias_objeto_pkey" PRIMARY KEY ("id_categoria")
);

-- CreateTable
CREATE TABLE "objetos_catalogo" (
    "id_objeto" SERIAL NOT NULL,
    "id_categoria" INTEGER NOT NULL,
    "nombre_base" VARCHAR(100) NOT NULL,
    "riesgo_base" VARCHAR(50) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "objetos_catalogo_pkey" PRIMARY KEY ("id_objeto")
);

-- CreateTable
CREATE TABLE "niveles_riesgo" (
    "id_nivel_riesgo" SERIAL NOT NULL,
    "codigo" VARCHAR(50) NOT NULL,
    "nombre" VARCHAR(50) NOT NULL,
    "prioridad" INTEGER NOT NULL,

    CONSTRAINT "niveles_riesgo_pkey" PRIMARY KEY ("id_nivel_riesgo")
);

-- CreateTable
CREATE TABLE "eventos_deteccion" (
    "id_evento" BIGSERIAL NOT NULL,
    "id_sesion" BIGINT NOT NULL,
    "id_version_modelo" BIGINT NOT NULL,
    "fecha_hora" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "num_detecciones" INTEGER NOT NULL DEFAULT 0,
    "sector_camino_libre" VARCHAR(50),
    "indicacion_voz" VARCHAR(255),

    CONSTRAINT "eventos_deteccion_pkey" PRIMARY KEY ("id_evento")
);

-- CreateTable
CREATE TABLE "detalles_deteccion" (
    "id_detalle" BIGSERIAL NOT NULL,
    "id_evento" BIGINT NOT NULL,
    "id_objeto" INTEGER,
    "id_nivel_riesgo" INTEGER NOT NULL,
    "etiqueta_detectada" VARCHAR(100) NOT NULL,
    "confianza" DECIMAL(5,4) NOT NULL,
    "distancia_m" DECIMAL(5,2) NOT NULL,
    "fuente_distancia" VARCHAR(50) NOT NULL,
    "direccion" VARCHAR(50) NOT NULL,
    "fecha_deteccion" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "detalles_deteccion_pkey" PRIMARY KEY ("id_detalle")
);

-- CreateTable
CREATE TABLE "escaneos_visuales" (
    "id_escaneo" BIGSERIAL NOT NULL,
    "id_sesion" BIGINT NOT NULL,
    "id_version_modelo" BIGINT NOT NULL,
    "modo_escaneo" VARCHAR(50) NOT NULL,
    "tipo_superficie_origen" VARCHAR(50),
    "texto_o_descripcion" TEXT NOT NULL,
    "intentos_api_cloud" INTEGER NOT NULL DEFAULT 0,
    "uso_fallback_local" BOOLEAN NOT NULL DEFAULT false,
    "fecha_hora" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "escaneos_visuales_pkey" PRIMARY KEY ("id_escaneo")
);

-- CreateTable
CREATE TABLE "tipos_alerta" (
    "id_tipo_alerta" SERIAL NOT NULL,
    "codigo" VARCHAR(50) NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "descripcion" VARCHAR(255),

    CONSTRAINT "tipos_alerta_pkey" PRIMARY KEY ("id_tipo_alerta")
);

-- CreateTable
CREATE TABLE "alertas" (
    "id_alerta" BIGSERIAL NOT NULL,
    "id_usuario" BIGINT NOT NULL,
    "id_sesion" BIGINT,
    "id_evento" BIGINT,
    "id_tipo_alerta" INTEGER NOT NULL,
    "id_nivel_riesgo" INTEGER NOT NULL,
    "estado" VARCHAR(50) NOT NULL DEFAULT 'PENDIENTE',
    "metodo_cancelacion" VARCHAR(50),
    "latitud" DECIMAL(10,8) NOT NULL,
    "longitud" DECIMAL(11,8) NOT NULL,
    "precision_gps_m" DECIMAL(6,2) NOT NULL,
    "pico_aceleracion_g" DECIMAL(6,3),
    "pico_giroscopio_rad_s" DECIMAL(6,3),
    "fecha_creacion" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_resolucion" TIMESTAMPTZ,

    CONSTRAINT "alertas_pkey" PRIMARY KEY ("id_alerta")
);

-- CreateTable
CREATE TABLE "canales_notificacion" (
    "id_canal" SERIAL NOT NULL,
    "codigo" VARCHAR(50) NOT NULL,
    "nombre" VARCHAR(50) NOT NULL,
    "implementado_produccion" BOOLEAN NOT NULL DEFAULT false,
    "leyenda_estado" VARCHAR(255) NOT NULL,

    CONSTRAINT "canales_notificacion_pkey" PRIMARY KEY ("id_canal")
);

-- CreateTable
CREATE TABLE "notificaciones" (
    "id_notificacion" BIGSERIAL NOT NULL,
    "id_alerta" BIGINT NOT NULL,
    "id_contacto" BIGINT NOT NULL,
    "id_canal" INTEGER NOT NULL,
    "destino" VARCHAR(150) NOT NULL,
    "estado" VARCHAR(50) NOT NULL DEFAULT 'PENDIENTE',
    "fecha_creacion" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_ultimo_intento" TIMESTAMPTZ,

    CONSTRAINT "notificaciones_pkey" PRIMARY KEY ("id_notificacion")
);

-- CreateTable
CREATE TABLE "intentos_notificacion" (
    "id_intento" BIGSERIAL NOT NULL,
    "id_notificacion" BIGINT NOT NULL,
    "numero_intento" INTEGER NOT NULL,
    "fecha_intento" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estado" VARCHAR(50) NOT NULL,
    "respuesta_proveedor" TEXT,
    "mensaje_error" TEXT,

    CONSTRAINT "intentos_notificacion_pkey" PRIMARY KEY ("id_intento")
);

-- CreateTable
CREATE TABLE "logs_auditoria" (
    "id_log" BIGSERIAL NOT NULL,
    "id_usuario" BIGINT,
    "categoria" VARCHAR(50) NOT NULL,
    "accion" VARCHAR(100) NOT NULL,
    "comando_voz_escuchado" VARCHAR(255),
    "detalle_contexto" JSONB NOT NULL,
    "fecha_hora" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "logs_auditoria_pkey" PRIMARY KEY ("id_log")
);

-- CreateIndex
CREATE UNIQUE INDEX "roles_nombre_key" ON "roles"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_correo_key" ON "usuarios"("correo");

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_google_sub_key" ON "usuarios"("google_sub");

-- CreateIndex
CREATE INDEX "idx_usuarios_rol" ON "usuarios"("id_rol");

-- CreateIndex
CREATE INDEX "idx_usuarios_estado" ON "usuarios"("activo", "eliminado_en");

-- CreateIndex
CREATE UNIQUE INDEX "configuraciones_usuario_id_usuario_key" ON "configuraciones_usuario"("id_usuario");

-- CreateIndex
CREATE INDEX "idx_contactos_usuario" ON "contactos_emergencia"("id_usuario", "activo", "eliminado_en");

-- CreateIndex
CREATE UNIQUE INDEX "modulos_asistencia_codigo_key" ON "modulos_asistencia"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "modulos_asistencia_nombre_key" ON "modulos_asistencia"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "tipos_conectividad_nombre_key" ON "tipos_conectividad"("nombre");

-- CreateIndex
CREATE INDEX "idx_sesiones_usuario_fecha" ON "sesiones_asistencia"("id_usuario", "fecha_inicio");

-- CreateIndex
CREATE UNIQUE INDEX "modelos_ia_nombre_key" ON "modelos_ia"("nombre");

-- CreateIndex
CREATE INDEX "idx_versiones_modelo_activa" ON "versiones_modelo"("id_modelo", "activa");

-- CreateIndex
CREATE UNIQUE INDEX "categorias_objeto_nombre_key" ON "categorias_objeto"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "objetos_catalogo_nombre_base_key" ON "objetos_catalogo"("nombre_base");

-- CreateIndex
CREATE INDEX "idx_objetos_categoria" ON "objetos_catalogo"("id_categoria");

-- CreateIndex
CREATE UNIQUE INDEX "niveles_riesgo_codigo_key" ON "niveles_riesgo"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "niveles_riesgo_nombre_key" ON "niveles_riesgo"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "niveles_riesgo_prioridad_key" ON "niveles_riesgo"("prioridad");

-- CreateIndex
CREATE INDEX "idx_eventos_sesion_fecha" ON "eventos_deteccion"("id_sesion", "fecha_hora");

-- CreateIndex
CREATE INDEX "idx_detalles_evento" ON "detalles_deteccion"("id_evento");

-- CreateIndex
CREATE INDEX "idx_detalles_objeto" ON "detalles_deteccion"("id_objeto");

-- CreateIndex
CREATE INDEX "idx_escaneos_sesion_fecha" ON "escaneos_visuales"("id_sesion", "fecha_hora");

-- CreateIndex
CREATE UNIQUE INDEX "tipos_alerta_codigo_key" ON "tipos_alerta"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "tipos_alerta_nombre_key" ON "tipos_alerta"("nombre");

-- CreateIndex
CREATE INDEX "idx_alertas_usuario_estado" ON "alertas"("id_usuario", "estado", "fecha_creacion");

-- CreateIndex
CREATE UNIQUE INDEX "canales_notificacion_codigo_key" ON "canales_notificacion"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "canales_notificacion_nombre_key" ON "canales_notificacion"("nombre");

-- CreateIndex
CREATE INDEX "idx_notificaciones_alerta" ON "notificaciones"("id_alerta");

-- CreateIndex
CREATE INDEX "idx_notificaciones_estado" ON "notificaciones"("estado");

-- CreateIndex
CREATE INDEX "idx_intentos_notificacion" ON "intentos_notificacion"("id_notificacion");

-- CreateIndex
CREATE INDEX "idx_logs_usuario_fecha" ON "logs_auditoria"("id_usuario", "fecha_hora");

-- CreateIndex
CREATE INDEX "idx_logs_categoria_accion" ON "logs_auditoria"("categoria", "accion");

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_id_rol_fkey" FOREIGN KEY ("id_rol") REFERENCES "roles"("id_rol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "configuraciones_usuario" ADD CONSTRAINT "configuraciones_usuario_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuarios"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contactos_emergencia" ADD CONSTRAINT "contactos_emergencia_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuarios"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesiones_asistencia" ADD CONSTRAINT "sesiones_asistencia_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuarios"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesiones_asistencia" ADD CONSTRAINT "sesiones_asistencia_id_modulo_fkey" FOREIGN KEY ("id_modulo") REFERENCES "modulos_asistencia"("id_modulo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesiones_asistencia" ADD CONSTRAINT "sesiones_asistencia_id_tipo_conectividad_fkey" FOREIGN KEY ("id_tipo_conectividad") REFERENCES "tipos_conectividad"("id_tipo_conectividad") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "versiones_modelo" ADD CONSTRAINT "versiones_modelo_id_modelo_fkey" FOREIGN KEY ("id_modelo") REFERENCES "modelos_ia"("id_modelo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "objetos_catalogo" ADD CONSTRAINT "objetos_catalogo_id_categoria_fkey" FOREIGN KEY ("id_categoria") REFERENCES "categorias_objeto"("id_categoria") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventos_deteccion" ADD CONSTRAINT "eventos_deteccion_id_sesion_fkey" FOREIGN KEY ("id_sesion") REFERENCES "sesiones_asistencia"("id_sesion") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventos_deteccion" ADD CONSTRAINT "eventos_deteccion_id_version_modelo_fkey" FOREIGN KEY ("id_version_modelo") REFERENCES "versiones_modelo"("id_version_modelo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detalles_deteccion" ADD CONSTRAINT "detalles_deteccion_id_evento_fkey" FOREIGN KEY ("id_evento") REFERENCES "eventos_deteccion"("id_evento") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detalles_deteccion" ADD CONSTRAINT "detalles_deteccion_id_objeto_fkey" FOREIGN KEY ("id_objeto") REFERENCES "objetos_catalogo"("id_objeto") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detalles_deteccion" ADD CONSTRAINT "detalles_deteccion_id_nivel_riesgo_fkey" FOREIGN KEY ("id_nivel_riesgo") REFERENCES "niveles_riesgo"("id_nivel_riesgo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escaneos_visuales" ADD CONSTRAINT "escaneos_visuales_id_sesion_fkey" FOREIGN KEY ("id_sesion") REFERENCES "sesiones_asistencia"("id_sesion") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escaneos_visuales" ADD CONSTRAINT "escaneos_visuales_id_version_modelo_fkey" FOREIGN KEY ("id_version_modelo") REFERENCES "versiones_modelo"("id_version_modelo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alertas" ADD CONSTRAINT "alertas_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuarios"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alertas" ADD CONSTRAINT "alertas_id_sesion_fkey" FOREIGN KEY ("id_sesion") REFERENCES "sesiones_asistencia"("id_sesion") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alertas" ADD CONSTRAINT "alertas_id_evento_fkey" FOREIGN KEY ("id_evento") REFERENCES "eventos_deteccion"("id_evento") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alertas" ADD CONSTRAINT "alertas_id_tipo_alerta_fkey" FOREIGN KEY ("id_tipo_alerta") REFERENCES "tipos_alerta"("id_tipo_alerta") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alertas" ADD CONSTRAINT "alertas_id_nivel_riesgo_fkey" FOREIGN KEY ("id_nivel_riesgo") REFERENCES "niveles_riesgo"("id_nivel_riesgo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_id_alerta_fkey" FOREIGN KEY ("id_alerta") REFERENCES "alertas"("id_alerta") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_id_contacto_fkey" FOREIGN KEY ("id_contacto") REFERENCES "contactos_emergencia"("id_contacto") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_id_canal_fkey" FOREIGN KEY ("id_canal") REFERENCES "canales_notificacion"("id_canal") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "intentos_notificacion" ADD CONSTRAINT "intentos_notificacion_id_notificacion_fkey" FOREIGN KEY ("id_notificacion") REFERENCES "notificaciones"("id_notificacion") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "logs_auditoria" ADD CONSTRAINT "logs_auditoria_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuarios"("id_usuario") ON DELETE SET NULL ON UPDATE CASCADE;
