import React, { useState } from 'react';
import { UserPlus, Star, Edit2, Trash2, Phone, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { EmergencyContact } from '../context/AppContext';

export const ContactsCrudScreen: React.FC = () => {
  const {
    contacts,
    addContact,
    updateContact,
    deleteContact,
    setPrimaryContact,
    triggerFieldFeedback,
    speakAnnouncement,
  } = useApp();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContactId, setEditingContactId] = useState<string | null>(null);

  // Form states
  const [formName, setFormName] = useState('');
  const [formRelationship, setFormRelationship] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [isFormPrimary, setIsFormPrimary] = useState(false);

  const activeContacts = contacts.filter((c) => !c.isDeleted);

  const openAddModal = () => {
    setEditingContactId(null);
    setFormName('');
    setFormRelationship('');
    setFormPhone('');
    setFormEmail('');
    setIsFormPrimary(false);
    setIsModalOpen(true);
    speakAnnouncement('Formulario de agregar contacto abierto');
  };

  const openEditModal = (c: EmergencyContact) => {
    setEditingContactId(c.id);
    setFormName(c.name);
    setFormRelationship(c.relationship);
    setFormPhone(c.phone);
    setFormEmail(c.email);
    setIsFormPrimary(c.isPrimary);
    setIsModalOpen(true);
    speakAnnouncement(`Editando contacto ${c.name}`);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName || !formRelationship || !formEmail) return;

    if (editingContactId) {
      updateContact(editingContactId, {
        name: formName,
        relationship: formRelationship,
        phone: formPhone,
        email: formEmail,
        isPrimary: isFormPrimary,
      });
      speakAnnouncement(`Contacto ${formName} actualizado.`);
    } else {
      addContact({
        name: formName,
        relationship: formRelationship,
        phone: formPhone,
        email: formEmail,
        notifyBy: 'email',
        isPrimary: isFormPrimary || activeContacts.length === 0,
      });
      speakAnnouncement(`Contacto ${formName} agregado exitosamente.`);
    }

    setIsModalOpen(false);
  };

  const handleDelete = (id: string, name: string) => {
    deleteContact(id);
    speakAnnouncement(`Contacto ${name} eliminado.`);
  };

  return (
    <div className="px-5 py-6 space-y-5">
      {/* Top Header */}
      <div className="border-b border-[#D8D2C2] pb-4">
        <h1 className="text-2xl font-black text-[#1C2B38]">Contactos</h1>
        <p className="text-xs font-semibold text-[#586B7B] mt-1">
          Personas que reciben tus alertas de emergencia.
        </p>
      </div>

      {/* Contact Cards List */}
      <div className="space-y-4">
        {activeContacts.map((c) => (
          <div
            key={c.id}
            className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-4 shadow-xs space-y-3"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-black text-[#1C2B38]">{c.name}</h2>
                  {c.isPrimary ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-black bg-[#FEF3C7] text-[#D9822B] px-2 py-0.5 rounded-full border border-[#FDE68A]">
                      <Star className="w-3 h-3 fill-current" />
                      Principal
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold bg-[#ECE8DD] text-[#586B7B] px-2 py-0.5 rounded-full">
                      Alternativo
                    </span>
                  )}
                </div>
                <p className="text-xs font-semibold text-[#586B7B] mt-0.5">
                  {c.relationship} · {c.phone}
                </p>
                <p className="text-xs font-medium text-[#2B5784] mt-0.5">
                  Aviso por: Correo ({c.email})
                </p>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => openEditModal(c)}
                  className="p-2 text-[#2B5784] hover:bg-[#E7EFF6] rounded-xl touch-target cursor-pointer"
                  aria-label={`Editar contacto ${c.name}`}
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(c.id, c.name)}
                  className="p-2 text-red-500 hover:bg-red-50 rounded-xl touch-target cursor-pointer"
                  aria-label={`Eliminar contacto ${c.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Sub-actions */}
            <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
              <a
                href={`tel:${c.phone}`}
                className="flex-1 bg-[#F6F4EC] hover:bg-[#ECE8DD] text-[#1C2B38] font-bold text-xs py-2.5 rounded-xl border border-[#D8D2C2] flex items-center justify-center gap-1.5 touch-target"
              >
                <Phone className="w-3.5 h-3.5 text-[#2B5784]" />
                Llamar
              </a>

              {!c.isPrimary && (
                <button
                  onClick={() => {
                    setPrimaryContact(c.id);
                    speakAnnouncement(`${c.name} ahora es el contacto principal.`);
                  }}
                  className="flex-1 bg-white hover:bg-slate-50 text-[#2B5784] font-bold text-xs py-2.5 rounded-xl border border-[#2B5784] flex items-center justify-center gap-1.5 touch-target cursor-pointer"
                >
                  <Star className="w-3.5 h-3.5" />
                  Hacer principal
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Button to Add Contact */}
      <button
        onClick={openAddModal}
        className="w-full bg-[#2B5784] hover:bg-[#1E3E5F] text-white font-bold text-base rounded-2xl py-4 shadow-md flex items-center justify-center gap-2 touch-target cursor-pointer active:scale-[0.98] transition-all"
      >
        <UserPlus className="w-5 h-5" />
        Agregar contacto
      </button>

      {/* Modal for Add / Edit */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border-2 border-[#D8D2C2] space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h2 className="text-lg font-black text-[#1C2B38]">
                {editingContactId ? 'Editar contacto' : 'Agregar contacto'}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#1C2B38] mb-1">Nombre</label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  onFocus={() => triggerFieldFeedback('Nombre')}
                  placeholder="Ej. Rosa Bermeo"
                  className="w-full bg-[#F6F4EC] border border-[#D8D2C2] rounded-xl px-3 py-2.5 text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1C2B38] mb-1">Parentesco</label>
                <input
                  type="text"
                  value={formRelationship}
                  onChange={(e) => setFormRelationship(e.target.value)}
                  onFocus={() => triggerFieldFeedback('Parentesco')}
                  placeholder="Ej. Madre, amigo..."
                  className="w-full bg-[#F6F4EC] border border-[#D8D2C2] rounded-xl px-3 py-2.5 text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1C2B38] mb-1">Teléfono</label>
                <input
                  type="tel"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  onFocus={() => triggerFieldFeedback('Teléfono')}
                  placeholder="0991234567"
                  className="w-full bg-[#F6F4EC] border border-[#D8D2C2] rounded-xl px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1C2B38] mb-1">Correo</label>
                <input
                  type="email"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  onFocus={() => triggerFieldFeedback('Correo')}
                  placeholder="contacto@gmail.com"
                  className="w-full bg-[#F6F4EC] border border-[#D8D2C2] rounded-xl px-3 py-2.5 text-sm"
                  required
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="primaryCheck"
                  checked={isFormPrimary}
                  onChange={(e) => setIsFormPrimary(e.target.checked)}
                  className="w-4 h-4 rounded text-[#2B5784]"
                />
                <label htmlFor="primaryCheck" className="text-xs font-bold text-[#1C2B38]">
                  Marcar como contacto principal
                </label>
              </div>

              <div className="flex gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 bg-gray-100 text-[#586B7B] font-bold py-3 rounded-xl touch-target"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-[#2B5784] text-white font-bold py-3 rounded-xl touch-target"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
