-- CreateTable
CREATE TABLE "sesiones_app" (
    "id_sesion_app" BIGSERIAL NOT NULL,
    "id_usuario" BIGINT NOT NULL,
    "dispositivo" VARCHAR(50) NOT NULL,
    "inicio" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fin" TIMESTAMPTZ,
    "ultima_actividad" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sesiones_app_pkey" PRIMARY KEY ("id_sesion_app")
);

-- CreateTable
CREATE TABLE "comentarios" (
    "id_comentario" BIGSERIAL NOT NULL,
    "id_usuario" BIGINT NOT NULL,
    "texto" VARCHAR(1000) NOT NULL,
    "seccion" VARCHAR(50),
    "estado" VARCHAR(20) NOT NULL DEFAULT 'NUEVO',
    "revisado_por" BIGINT,
    "revisado_en" TIMESTAMPTZ,
    "creado_en" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comentarios_pkey" PRIMARY KEY ("id_comentario")
);

-- CreateTable
CREATE TABLE "registros_error" (
    "id_registro" BIGSERIAL NOT NULL,
    "nivel" VARCHAR(20) NOT NULL,
    "origen" VARCHAR(20) NOT NULL,
    "mensaje" VARCHAR(500) NOT NULL,
    "id_usuario" BIGINT,
    "ruta" VARCHAR(255),
    "metodo_http" VARCHAR(10),
    "modelo" VARCHAR(100),
    "codigo" VARCHAR(50),
    "dispositivo" VARCHAR(100),
    "version_app" VARCHAR(30),
    "stack" TEXT,
    "fecha" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registros_error_pkey" PRIMARY KEY ("id_registro")
);

-- CreateIndex
CREATE INDEX "idx_sesiones_app_usuario_inicio" ON "sesiones_app"("id_usuario", "inicio");

-- CreateIndex
CREATE INDEX "idx_sesiones_app_inicio" ON "sesiones_app"("inicio");

-- CreateIndex
CREATE INDEX "idx_comentarios_estado_fecha" ON "comentarios"("estado", "creado_en");

-- CreateIndex
CREATE INDEX "idx_comentarios_usuario" ON "comentarios"("id_usuario");

-- CreateIndex
CREATE INDEX "idx_registros_error_fecha" ON "registros_error"("fecha");

-- CreateIndex
CREATE INDEX "idx_registros_error_nivel_fecha" ON "registros_error"("nivel", "fecha");

-- CreateIndex
CREATE INDEX "idx_registros_error_origen_fecha" ON "registros_error"("origen", "fecha");

-- CreateIndex
CREATE INDEX "idx_logs_categoria_fecha" ON "logs_auditoria"("categoria", "fecha_hora");

-- AddForeignKey
ALTER TABLE "sesiones_app" ADD CONSTRAINT "sesiones_app_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuarios"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comentarios" ADD CONSTRAINT "comentarios_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuarios"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comentarios" ADD CONSTRAINT "comentarios_revisado_por_fkey" FOREIGN KEY ("revisado_por") REFERENCES "usuarios"("id_usuario") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros_error" ADD CONSTRAINT "registros_error_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuarios"("id_usuario") ON DELETE SET NULL ON UPDATE CASCADE;
