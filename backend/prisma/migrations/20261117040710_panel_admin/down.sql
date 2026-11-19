-- Reversa de la migración panel_admin (ejecutar a mano solo si se necesita deshacerla).
-- Solo quita lo que esta migración agregó; no toca tablas ni datos existentes.
DROP INDEX IF EXISTS "idx_logs_categoria_fecha";
DROP TABLE IF EXISTS "registros_error";
DROP TABLE IF EXISTS "comentarios";
DROP TABLE IF EXISTS "sesiones_app";
-- Después: npx prisma migrate resolve --rolled-back 20261117040710_panel_admin
