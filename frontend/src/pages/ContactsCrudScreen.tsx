import React, { useState } from 'react';
import { UserPlus, Star, Pencil, Trash2, Phone, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { EmergencyContact } from '../context/AppContext';
import {
  useToast,
  useModalToastSpace,
  MODAL_TOAST_SPACE_CLASSES,
  MODAL_MAX_HEIGHT_CLASS,
} from '../context/ToastContext';
import { ScreenHeader } from '../components/ScreenHeader';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useContactForm } from '../components/contactForm/useContactForm';
import { ContactFieldFeedback } from '../components/contactForm/ContactFieldFeedback';
import { PHONE_MAX_DIGITS } from '../../utils/phoneValidator';
import { sortPrimaryFirst } from '../../utils/primaryContact';
import type { ContactFieldKey } from '../../utils/contactValidator';
import { recordActivity } from '../core/history/activityHistory';
import { getTextoContactos } from '../core/voice/textosPantalla';
import { useLecturaAutomatica } from '../core/voice/useLecturaAutomatica';

// Inputs del cuadro con el mismo estilo que los del registro (fondo blanco, borde de 2 px)
const modalInputBase =
  'w-full bg-white border-2 rounded-2xl px-4 py-3.5 text-base text-[#1C2B38] placeholder-[#7E8E9E] outline-none touch-target';
const modalBorderOk = 'border-[#D8D2C2] focus:border-[#2B5784]';
const modalBorderError = 'border-[#D94834] focus:border-[#D94834]';

export const ContactsCrudScreen: React.FC = () => {
  const {
    contacts,
    addContact,
    updateContact,
    deleteContact,
    setPrimaryContact,
    triggerFieldFeedback,
    speakAnnouncement,
    userEmail,
    contactsLoading,
  } = useApp();
  const { showToast } = useToast();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [contactToDelete, setContactToDelete] = useState<EmergencyContact | null>(null);

  // Con el cuadro abierto, el toast se muestra compacto en la franja libre de arriba
  useModalToastSpace(isModalOpen);

  // El principal siempre primero; los demás en su orden
  const activeContacts = sortPrimaryFirst(contacts.filter((c) => !c.isDeleted));

  // Texto de la pantalla: lo usan la lectura automática al entrar y el botón de parlante.
  // La lectura automática espera a que terminen de llegar los contactos del backend.
  const textoPantalla = getTextoContactos(activeContacts);
  useLecturaAutomatica(textoPantalla, !contactsLoading);

  // Formulario compartido con el registro (mismas validaciones y avisos)
  const form = useContactForm({
    getContext: () => ({
      userPhone: localStorage.getItem('asistente_user_phone') || '',
      userEmail,
      // Al editar no se compara consigo mismo
      otherContacts: activeContacts.filter((c) => c.id !== editingContactId),
    }),
    showToast,
  });

  const openAddModal = () => {
    setEditingContactId(null);
    form.reset();
    setIsModalOpen(true);
    speakAnnouncement('Formulario de agregar contacto abierto');
  };

  const openEditModal = (c: EmergencyContact) => {
    setEditingContactId(c.id);
    form.reset({ contactName: c.name, relationship: c.relationship, phone: c.phone, email: c.email });
    setIsModalOpen(true);
    speakAnnouncement(`Editando contacto ${c.name}`);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.validateAll()) return;

    const data = form.getCleanData();
    if (editingContactId) {
      const before = activeContacts.find((c) => c.id === editingContactId);
      updateContact(editingContactId, data);
      // Historial: solo si de verdad cambió algo (y solo el parentesco, nunca datos personales)
      const changed =
        !before ||
        before.name !== data.name ||
        before.relationship !== data.relationship ||
        before.phone !== data.phone ||
        before.email !== data.email;
      if (changed) {
        recordActivity(userEmail, 'CONTACTOS', 'CONTACTO_EDITADO', {
          descripcion: 'Editó un contacto',
          parentesco: data.relationship,
        });
      }
      speakAnnouncement(`Contacto ${data.name} actualizado.`);
    } else {
      // Principal solo si no hay ninguno; si ya hay uno, queda como alternativo
      addContact({ ...data, notifyBy: 'email', isPrimary: false });
      recordActivity(userEmail, 'CONTACTOS', 'CONTACTO_AGREGADO', {
        descripcion: 'Agregó un contacto',
        parentesco: data.relationship,
      });
      speakAnnouncement(`Contacto ${data.name} agregado exitosamente.`);
    }
    setIsModalOpen(false);
  };

  const handleMakePrimary = (c: EmergencyContact) => {
    setPrimaryContact(c.id);
    recordActivity(userEmail, 'CONTACTOS', 'CONTACTO_PRINCIPAL', {
      descripcion: 'Cambió su contacto principal',
      parentesco: c.relationship,
    });
    showToast(`Ahora ${c.name} es tu contacto principal`, 'success');
  };

  const handleConfirmDelete = () => {
    const c = contactToDelete;
    if (!c) return;
    // Si se elimina el principal, el primer alternativo pasa a principal
    const nextPrimary = c.isPrimary ? activeContacts.find((x) => x.id !== c.id) : undefined;
    deleteContact(c.id);
    recordActivity(userEmail, 'CONTACTOS', 'CONTACTO_ELIMINADO', {
      descripcion: 'Eliminó un contacto',
      parentesco: c.relationship,
    });
    setContactToDelete(null);
    if (nextPrimary) {
      showToast(`Ahora ${nextPrimary.name} es tu contacto principal`, 'success');
    } else {
      speakAnnouncement(`Contacto ${c.name} eliminado.`);
    }
  };

  // Parlante: resumen y cada contacto (nombre, principal, relación, teléfono y medio de aviso)
  const handleReadScreen = () => {
    speakAnnouncement(textoPantalla);
  };

  const modalBorder = (field: ContactFieldKey) => (form.errors[field] ? modalBorderError : modalBorderOk);

  return (
    <div>
      <ScreenHeader
        title="Contactos"
        onSpeak={handleReadScreen}
        speakLabel="Leer en voz alta el resumen de tus contactos"
      />

      <div className="px-5 py-5 space-y-5">
        <p className="text-sm font-semibold text-[#586B7B]">
          Personas que reciben tus alertas de emergencia.
        </p>

        {/* Lista de contactos */}
        <div className="space-y-4">
          {activeContacts.map((c) => (
            <div
              key={c.id}
              className="bg-white border-2 border-[#D8D2C2] rounded-2xl p-4 shadow-xs space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-black text-[#1C2B38] break-words min-w-0">{c.name}</h2>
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
                  <p className="text-xs font-medium text-[#2B5784] mt-0.5 [overflow-wrap:anywhere]">
                    Aviso por: Correo ({c.email})
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(c)}
                    aria-label={`Editar ${c.name}`}
                    title={`Editar ${c.name}`}
                    className="w-11 h-11 rounded-xl bg-[#E3EFFB] hover:bg-[#D4E6F8] text-[#2B5784] flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                  >
                    <Pencil className="w-5 h-5" aria-hidden="true" />
                    <span className="sr-only">{`Editar ${c.name}`}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setContactToDelete(c)}
                    aria-label={`Eliminar ${c.name}`}
                    title={`Eliminar ${c.name}`}
                    className="w-11 h-11 rounded-xl bg-[#FBE9E6] hover:bg-[#F6D5CF] text-[#D94834] flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                  >
                    <Trash2 className="w-5 h-5" aria-hidden="true" />
                    <span className="sr-only">{`Eliminar ${c.name}`}</span>
                  </button>
                </div>
              </div>

              {/* Acciones */}
              <div className="flex items-stretch gap-2 pt-2 border-t border-slate-100">
                <a
                  href={`tel:${c.phone}`}
                  aria-label={`Llamar a ${c.name}`}
                  className="flex-1 min-h-[48px] bg-[#2B5784] hover:bg-[#1E3E5F] text-white font-bold text-sm rounded-2xl flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                >
                  <Phone className="w-4 h-4" />
                  Llamar
                </a>

                {!c.isPrimary && (
                  <button
                    type="button"
                    onClick={() => handleMakePrimary(c)}
                    className="flex-1 min-h-[48px] bg-white hover:bg-slate-50 text-[#2B5784] font-bold text-sm rounded-2xl border-2 border-[#2B5784] flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all"
                  >
                    <Star className="w-4 h-4" />
                    Hacer principal
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Agregar contacto */}
        <button
          onClick={openAddModal}
          className="w-full bg-[#2B5784] hover:bg-[#1E3E5F] text-white font-bold text-base rounded-2xl py-4 shadow-md flex items-center justify-center gap-2 touch-target cursor-pointer active:scale-[0.98] transition-all"
        >
          <UserPlus className="w-5 h-5" />
          Agregar contacto
        </button>
      </div>

      {/* Modal agregar / editar */}
      {isModalOpen && (
        <div
          className={`fixed inset-0 z-50 bg-black/60 flex items-start justify-center px-4 ${MODAL_TOAST_SPACE_CLASSES}`}
        >
          <div
            className={`bg-white rounded-3xl p-6 max-w-sm w-full ${MODAL_MAX_HEIGHT_CLASS} overflow-y-auto shadow-2xl border-2 border-[#D8D2C2] space-y-4`}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h2 className="text-lg font-black text-[#1C2B38]">
                {editingContactId ? 'Editar contacto' : 'Agregar contacto'}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Cerrar formulario"
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3" noValidate>
              <div>
                <label htmlFor="contactName" className="block text-xs font-bold text-[#1C2B38] mb-1">
                  Nombre
                </label>
                <input
                  {...form.inputProps('contactName')}
                  id="contactName"
                  type="text"
                  onFocus={() => triggerFieldFeedback('Nombre')}
                  placeholder="Ej. Rosa Bermeo"
                  className={`${modalInputBase} ${modalBorder('contactName')}`}
                  autoComplete="off"
                />
                <ContactFieldFeedback form={form} field="contactName" />
              </div>

              <div>
                <label htmlFor="relationship" className="block text-xs font-bold text-[#1C2B38] mb-1">
                  Parentesco
                </label>
                <input
                  {...form.inputProps('relationship')}
                  id="relationship"
                  type="text"
                  onFocus={() => triggerFieldFeedback('Parentesco')}
                  placeholder="Ej. Madre, hijo, tía, amigo"
                  className={`${modalInputBase} ${modalBorder('relationship')}`}
                  autoComplete="off"
                />
                <ContactFieldFeedback form={form} field="relationship" />
              </div>

              <div>
                <label htmlFor="phone" className="block text-xs font-bold text-[#1C2B38] mb-1">
                  Teléfono
                </label>
                <input
                  {...form.inputProps('phone')}
                  id="phone"
                  type="tel"
                  onFocus={() => triggerFieldFeedback('Teléfono')}
                  placeholder="0991234567"
                  className={`${modalInputBase} ${modalBorder('phone')}`}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={PHONE_MAX_DIGITS}
                  autoComplete="off"
                />
                <ContactFieldFeedback form={form} field="phone" />
              </div>

              <div>
                <label htmlFor="email" className="block text-xs font-bold text-[#1C2B38] mb-1">
                  Correo
                </label>
                <input
                  {...form.inputProps('email')}
                  id="email"
                  type="email"
                  onFocus={() => triggerFieldFeedback('Correo')}
                  placeholder="contacto@gmail.com"
                  className={`${modalInputBase} ${modalBorder('email')}`}
                  autoComplete="off"
                />
                <ContactFieldFeedback form={form} field="email" />
              </div>

              {!editingContactId && (
                <p className="text-xs font-semibold text-[#586B7B]">
                  {activeContacts.length === 0
                    ? 'Será tu contacto principal.'
                    : 'Se agregará como alternativo. Puedes hacerlo principal desde la lista.'}
                </p>
              )}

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

      <ConfirmDialog
        open={contactToDelete !== null}
        title={contactToDelete ? `¿Eliminar a ${contactToDelete.name} de tus contactos?` : ''}
        confirmLabel="Eliminar"
        danger
        onConfirm={handleConfirmDelete}
        onCancel={() => setContactToDelete(null)}
      />
    </div>
  );
};
