import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import {
  contactParamsSchema,
  createContactSchema,
  updateContactSchema,
} from './contacts.schema.js';
import { ContactsService } from './contacts.service.js';

export const contactsRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const contactsService = new ContactsService();

  // All contact routes require authentication
  app.addHook('onRequest', app.authenticate);

  // GET /api/contacts - List active contacts
  app.get('/', async (request, reply) => {
    try {
      const id_usuario = BigInt(request.user.id_usuario);
      const contacts = await contactsService.listContacts(id_usuario);
      return reply.send({
        statusCode: 200,
        contacts,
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

  // POST /api/contacts - Create contact
  app.post('/', async (request, reply) => {
    const parseResult = createContactSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Validación de contacto fallida',
        diagnostics: parseResult.error.errors.map((e) => e.message),
      });
    }

    try {
      const id_usuario = BigInt(request.user.id_usuario);
      const contact = await contactsService.createContact(id_usuario, parseResult.data);
      return reply.status(201).send({
        statusCode: 201,
        message: 'Contacto de emergencia registrado exitosamente',
        contact,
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

  // PUT /api/contacts/:id - Edit contact
  app.put('/:id', async (request, reply) => {
    const paramsResult = contactParamsSchema.safeParse(request.params);
    if (!paramsResult.success) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: 'ID de contacto inválido',
      });
    }

    const bodyResult = updateContactSchema.safeParse(request.body);
    if (!bodyResult.success) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Validación de actualización fallida',
        diagnostics: bodyResult.error.errors.map((e) => e.message),
      });
    }

    try {
      const id_usuario = BigInt(request.user.id_usuario);
      const id_contacto = BigInt(paramsResult.data.id);
      const contact = await contactsService.updateContact(id_usuario, id_contacto, bodyResult.data);
      return reply.send({
        statusCode: 200,
        message: 'Contacto actualizado exitosamente',
        contact,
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

  // DELETE /api/contacts/:id - Soft delete
  app.delete('/:id', async (request, reply) => {
    const paramsResult = contactParamsSchema.safeParse(request.params);
    if (!paramsResult.success) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: 'ID de contacto inválido',
      });
    }

    try {
      const id_usuario = BigInt(request.user.id_usuario);
      const id_contacto = BigInt(paramsResult.data.id);
      await contactsService.deleteContact(id_usuario, id_contacto);
      return reply.send({
        statusCode: 200,
        message: 'Contacto eliminado exitosamente (soft delete)',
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
};
