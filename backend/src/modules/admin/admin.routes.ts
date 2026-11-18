import { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { ZodType } from 'zod';
import prisma from '../../config/database.js';
import {
  auditoriaQuerySchema,
  comentariosQuerySchema,
  contadoresErroresQuerySchema,
  erroresQuerySchema,
  idParamSchema,
  resumenUsuarioQuerySchema,
} from './admin.schema.js';
import { AdminService } from './admin.service.js';

/**
 * Guardia del panel: token válido (401) y rol ADMIN vigente en la base de datos (403).
 * El rol se consulta en la BD y no solo en el token, por si cambió después del login.
 */
export async function soloAdmin(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify();
  } catch {
    return reply.status(401).send({ statusCode: 401, error: 'Unauthorized', message: 'Token de acceso no válido o ausente' });
  }
  let id_usuario: bigint;
  try {
    id_usuario = BigInt(request.user.id_usuario);
  } catch {
    return reply.status(401).send({ statusCode: 401, error: 'Unauthorized', message: 'Token de acceso no válido' });
  }
  const admin = await prisma.usuario.findFirst({
    where: { id_usuario, activo: true, eliminado_en: null, rol: { nombre: 'ADMIN', activo: true } },
    select: { id_usuario: true },
  });
  if (!admin) {
    return reply.status(403).send({ statusCode: 403, error: 'Forbidden', message: 'Acceso solo para administradores' });
  }
}

/** /api/admin/* — Panel administrativo (solo rol ADMIN). */
export const adminRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const servicio = new AdminService();
  app.addHook('onRequest', soloAdmin);

  /** Valida y ejecuta; traduce errores con statusCode a la respuesta JSON del proyecto. */
  const manejar =
    <Q, P>(
      esquemas: { query?: ZodType<Q, any, any>; params?: ZodType<P, any, any> },
      fn: (args: { query: Q; params: P; request: FastifyRequest }) => Promise<unknown>
    ) =>
    async (request: FastifyRequest, reply: FastifyReply) => {
      const q = esquemas.query ? esquemas.query.safeParse(request.query ?? {}) : { success: true as const, data: undefined as Q };
      const p = esquemas.params ? esquemas.params.safeParse(request.params ?? {}) : { success: true as const, data: undefined as P };
      if (!q.success || !p.success) {
        const errores = [...(!q.success ? q.error.errors : []), ...(!p.success ? p.error.errors : [])];
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Parámetros inválidos',
          diagnostics: errores.map((e) => `${e.path.join('.')}: ${e.message}`),
        });
      }
      try {
        return reply.send(await fn({ query: q.data as Q, params: p.data as P, request }));
      } catch (err: any) {
        const status = err?.statusCode ?? 500;
        if (status >= 500) throw err; // lo registra el manejador global de errores
        return reply.status(status).send({ statusCode: status, error: 'Error', message: err.message });
      }
    };

  const idAdmin = (r: FastifyRequest) => BigInt(r.user.id_usuario);

  // 2.1 Resumen
  app.get('/resumen', manejar({}, () => servicio.resumen()));

  // 2.2 Auditoría
  app.get('/usuarios', manejar({}, () => servicio.usuarios()));
  app.get('/auditoria', manejar({ query: auditoriaQuerySchema }, ({ query }) => servicio.auditoria(query)));
  app.get(
    '/auditoria/usuarios/:id/resumen',
    manejar({ query: resumenUsuarioQuerySchema, params: idParamSchema }, ({ query, params }) =>
      servicio.resumenUsuario(params.id, query.mes)
    )
  );

  // 2.3 Comentarios
  app.get('/comentarios', manejar({ query: comentariosQuerySchema }, ({ query }) => servicio.comentarios(query)));
  app.get('/comentarios/contadores', manejar({}, () => servicio.contadoresComentarios()));
  app.patch(
    '/comentarios/:id/revisado',
    manejar({ params: idParamSchema }, ({ params, request }) => servicio.marcarRevisado(params.id, idAdmin(request)))
  );

  // 2.4 Errores
  app.get('/errores', manejar({ query: erroresQuerySchema }, ({ query }) => servicio.errores(query)));
  app.get(
    '/errores/contadores',
    manejar({ query: contadoresErroresQuerySchema }, ({ query }) => servicio.contadoresDeErrores(query))
  );
  app.get('/errores/:id', manejar({ params: idParamSchema }, ({ params }) => servicio.error(params.id)));

  // 2.5 Cuenta
  app.get('/cuenta', manejar({}, ({ request }) => servicio.cuenta(idAdmin(request))));
};
