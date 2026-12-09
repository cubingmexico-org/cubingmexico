type WcifPersonLike = {
  wcaId?: string | null;
  registration?: {
    status?: string;
    isCompeting?: boolean;
  } | null;
};

/** Whether the public WCIF lists this WCA ID as an accepted competing registrant. */
export function personIsRegisteredCompeting(
  persons: WcifPersonLike[] | undefined,
  wcaId: string,
): boolean {
  if (!persons) return false;
  for (const person of persons) {
    if (person.wcaId !== wcaId) continue;
    const registration = person.registration;
    if (!registration) continue;
    if (registration.isCompeting === false) continue;
    if (registration.status && registration.status !== "accepted") continue;
    return true;
  }
  return false;
}
