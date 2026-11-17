/** Lo mínimo que necesita la regla del contacto principal. */
interface PrimaryCandidate {
  id: string;
  isPrimary: boolean;
  isDeleted?: boolean;
}

/**
 * Regla: entre los contactos activos (no eliminados) hay EXACTAMENTE un principal,
 * si hay al menos uno; los demás quedan como alternativos.
 *
 * - `preferredId`: si se indica y está activo, ese pasa a ser el principal.
 * - Si no, se conserva el primer principal de la lista.
 * - Si no hay ninguno, el primer contacto activo pasa a principal.
 * Los contactos eliminados nunca quedan como principales.
 */
export function ensureSinglePrimary<T extends PrimaryCandidate>(
  contacts: readonly T[],
  preferredId?: string
): T[] {
  const active = contacts.filter((c) => !c.isDeleted);
  const primaryId =
    (preferredId && active.some((c) => c.id === preferredId) ? preferredId : undefined) ??
    active.find((c) => c.isPrimary)?.id ??
    active[0]?.id;

  return contacts.map((c) => {
    const shouldBePrimary = !c.isDeleted && c.id === primaryId;
    return c.isPrimary === shouldBePrimary ? c : { ...c, isPrimary: shouldBePrimary };
  });
}

/** Ordena para mostrar: el principal primero y los demás en su orden original. */
export function sortPrimaryFirst<T extends PrimaryCandidate>(contacts: readonly T[]): T[] {
  return [...contacts].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
}
