import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { loginSchema, registerSchema } from './auth.schema.js';
import { AuthService } from './auth.service.js';

export const authRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const authService = new AuthService();

  // POST /api/auth/register
  app.post('/register', async (request, reply) => {
    const parseResult = registerSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Validación diagnóstica fallida',
        diagnostics: parseResult.error.errors.map((e) => e.message),
      });
    }

    try {
      const user = await authService.register(parseResult.data);
      const token = app.jwt.sign({
        id_usuario: user.id_usuario.toString(),
        correo: user.correo,
        rol: user.rol?.nombre ?? 'USUARIO_NO_VIDENTE',
      });

      return reply.status(201).send({
        statusCode: 201,
        message: 'Usuario registrado exitosamente',
        user,
        token,
      });
    } catch (err: any) {
      const status = err.statusCode || 500;
      return reply.status(status).send({
        statusCode: status,
        error: err.name || 'Error',
        message: err.message,
      });
    }
  });

  // POST /api/auth/login
  app.post('/login', async (request, reply) => {
    const parseResult = loginSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Parámetros de inicio de sesión inválidos',
        diagnostics: parseResult.error.errors.map((e) => e.message),
      });
    }

    try {
      const user = await authService.login(parseResult.data);
      const token = app.jwt.sign({
        id_usuario: user.id_usuario.toString(),
        correo: user.correo,
        rol: user.rol?.nombre ?? 'USUARIO_NO_VIDENTE',
      });

      return reply.send({
        statusCode: 200,
        message: 'Inicio de sesión exitoso',
        user,
        token,
      });
    } catch (err: any) {
      const status = err.statusCode || 401;
      return reply.status(status).send({
        statusCode: status,
        error: err.name || 'Unauthorized',
        ...(err.code ? { code: err.code } : {}),
        message: err.message,
      });
    }
  });

  // GET /api/auth/me
  app.get(
    '/me',
    {
      onRequest: [app.authenticate],
    },
    async (request, reply) => {
      try {
        const id_usuario = BigInt(request.user.id_usuario);
        const user = await authService.getMe(id_usuario);
        return reply.send({
          statusCode: 200,
          user,
        });
      } catch (err: any) {
        const status = err.statusCode || 500;
        return reply.status(status).send({
          statusCode: status,
          error: err.name || 'Error',
          message: err.message,
        });
      }
    }
  );
};
