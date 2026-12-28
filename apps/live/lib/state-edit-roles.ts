export const STATE_EDITOR_ROLES = new Set([
  "organizer",
  "delegate",
  "trainee-delegate",
  "senior-delegate",
  "regional-delegate",
  "candidate-delegate",
]);

type WcifPersonWithRoles = {
  wcaId?: string | null;
  roles?: string[] | null;
};

/**
 * Whether the person with `wcaId` holds an organizer/delegate role in the
 * competition's WCIF.
 */
export function hasStateEditorRole(
  wcif: unknown,
  wcaId: string | null | undefined,
): boolean {
  if (!wcaId) return false;
  const persons = (wcif as { persons?: WcifPersonWithRoles[] } | null)?.persons;
  if (!Array.isArray(persons)) return false;

  const person = persons.find((p) => p.wcaId === wcaId);
  if (!person || !Array.isArray(person.roles)) return false;
  return person.roles.some((role) => STATE_EDITOR_ROLES.has(role));
}
