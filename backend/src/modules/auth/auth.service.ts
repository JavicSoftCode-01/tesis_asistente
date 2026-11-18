import argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';
import prisma from '../../config/database.js';
import { UsuarioRepository } from '../../repositories/usuario.repository.js';
import { LoginInput, RegisterInput } from './auth.schema.js';

export class AuthService {
  constructor(
    private readonly usuarioRepo: UsuarioRepository = new UsuarioRepository(),
    private readonly db: PrismaClient = prisma
  ) {}

  async register(input: RegisterInput) {
    const existing = await this.usuarioRepo.findByCorreo(input.correo);
    if (existing) {
      const err = new Error('El correo electrónico ya se encuentra registrado');
      (err as any).statusCode = 409;
      throw err;
    }

    const password_hash = await argon2.hash(input.password);

    // Buscar rol 'USUARIO_NO_VIDENTE' o fallback a primer rol disponible
    let rol = await this.db.rol.findFirst({
      where: { nombre: 'USUARIO_NO_VIDENTE' },
    });

    if (!rol) {
      rol = await this.db.rol.findFirst();
    }

    const id_rol = rol?.id_rol ?? 1;

    const user = await this.usuarioRepo.create({
      rol: { connect: { id_rol } },
      nombres: input.nombres.trim(),
      apellidos: input.apellidos.trim(),
      correo: input.correo.toLowerCase().trim(),
      telefono: input.telefono?.trim(),
      fecha_nacimiento: input.fecha_nacimiento,
      edad: input.edad,
      password_hash,
      configuracion: {
        create: {
          velocidad_voz: 1.0,
          palabra_activacion: 'Asistente',
          vibracion_activa: true,
        },
      },
    });

    const { password_hash: _, ...safeUser } = user;
    return safeUser;
  }

  async login(input: LoginInput) {
    let user: any = null;

    if (input.google_sub) {
      user = await this.usuarioRepo.findByGoogleSub(input.google_sub);

      if (!user && input.correo) {
        user = await this.usuarioRepo.findByCorreo(input.correo);
        if (user) {
          user = await this.db.usuario.update({
            where: { id_usuario: user.id_usuario },
            data: { google_sub: input.google_sub },
            include: { rol: true, configuracion: true },
          });
        }
      }

      if (!user && input.nombres && input.correo) {
        let rol = await this.db.rol.findFirst({
          where: { nombre: 'USUARIO_NO_VIDENTE' },
        });
        const id_rol = rol?.id_rol ?? 1;

        user = await this.usuarioRepo.create({
          rol: { connect: { id_rol } },
          nombres: input.nombres.trim(),
          apellidos: input.apellidos?.trim() || '',
          correo: input.correo.toLowerCase().trim(),
          google_sub: input.google_sub,
          configuracion: {
            create: {
              velocidad_voz: 1.0,
              palabra_activacion: 'Asistente',
              vibracion_activa: true,
            },
          },
        });
      }

      if (!user) {
        const err = new Error('Usuario Google no encontrado o no registrado');
        (err as any).statusCode = 401;
        throw err;
      }
    } else if (input.correo && input.password) {
      user = await this.usuarioRepo.findByCorreo(input.correo);
      if (!user) {
        const err = new Error('Credenciales inválidas: correo o contraseña incorrectos.');
        (err as any).statusCode = 401;
        throw err;
      }

      if (!user.password_hash) {
        const err = new Error(
          'Esta cuenta se registró con Google. Presiona «Continuar con Google» para iniciar sesión.'
        );
        (err as any).statusCode = 401;
        (err as any).code = 'GOOGLE_ACCOUNT_NO_PASSWORD';
        throw err;
      }

      const isValid = await argon2.verify(user.password_hash, input.password);
      if (!isValid) {
        const err = new Error('Credenciales inválidas: correo o contraseña incorrectos.');
        (err as any).statusCode = 401;
        throw err;
      }
    } else {
      const err = new Error('Parámetros de autenticación insuficientes');
      (err as any).statusCode = 400;
      throw err;
    }

    const fullUser = await this.usuarioRepo.findById(user.id_usuario);
    const { password_hash: _, ...safeUser } = (fullUser ?? user) as any;
    return safeUser;
  }

  async getMe(id_usuario: bigint) {
    const user = await this.usuarioRepo.findById(id_usuario);
    if (!user) {
      const err = new Error('Usuario no encontrado');
      (err as any).statusCode = 404;
      throw err;
    }

    const { password_hash: _, ...safeUser } = user;
    return safeUser;
  }
}
