import { ContactoEmergenciaRepository } from '../../repositories/contacto.repository.js';
import { CreateContactInput, UpdateContactInput } from './contacts.schema.js';

export class ContactsService {
  constructor(
    private readonly contactoRepo: ContactoEmergenciaRepository = new ContactoEmergenciaRepository()
  ) {}

  async listContacts(id_usuario: bigint) {
    return this.contactoRepo.findByUsuario(id_usuario);
  }

  async createContact(id_usuario: bigint, input: CreateContactInput) {
    return this.contactoRepo.create({
      usuario: { connect: { id_usuario } },
      nombre: input.nombre.trim(),
      parentesco: input.parentesco.trim(),
      telefono: input.telefono.trim(),
      correo: input.correo ? input.correo.toLowerCase().trim() : null,
      activo: true,
    });
  }

  async updateContact(id_usuario: bigint, id_contacto: bigint, input: UpdateContactInput) {
    const contact = await this.contactoRepo.findById(id_contacto);
    if (!contact || contact.id_usuario !== id_usuario || !contact.activo || contact.eliminado_en) {
      const err = new Error('Contacto no encontrado o no autorizado');
      (err as any).statusCode = 404;
      throw err;
    }

    return this.contactoRepo.update(id_contacto, {
      ...(input.nombre ? { nombre: input.nombre.trim() } : {}),
      ...(input.parentesco ? { parentesco: input.parentesco.trim() } : {}),
      ...(input.telefono ? { telefono: input.telefono.trim() } : {}),
      ...(input.correo !== undefined ? { correo: input.correo ? input.correo.toLowerCase().trim() : null } : {}),
    });
  }

  async deleteContact(id_usuario: bigint, id_contacto: bigint) {
    const contact = await this.contactoRepo.findById(id_contacto);
    if (!contact || contact.id_usuario !== id_usuario || !contact.activo || contact.eliminado_en) {
      const err = new Error('Contacto no encontrado o ya eliminado');
      (err as any).statusCode = 404;
      throw err;
    }

    return this.contactoRepo.softDelete(id_contacto);
  }
}
