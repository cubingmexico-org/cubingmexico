const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

type LoosePerson = {
  registrantId?: number | null;
  name?: string | null;
  gender?: string | null;
  birthdate?: string | null;
  email?: string | null;
};

function wcifPersons(wcif: unknown): LoosePerson[] {
  const persons = (wcif as { persons?: unknown } | null | undefined)?.persons;
  return Array.isArray(persons) ? (persons as LoosePerson[]) : [];
}

/** registrantId → gender ("m" | "f" | "o") from a public or authorized WCIF. */
export function genderByRegistrantId(wcif: unknown): Map<number, string> {
  const map = new Map<number, string>();
  for (const person of wcifPersons(wcif)) {
    if (person.registrantId == null || !person.gender) continue;
    map.set(person.registrantId, person.gender);
  }
  return map;
}

/** registrantId → YYYY-MM-DD from the authorized WCIF (private field). */
export function birthdatesByRegistrantId(wcif: unknown): Map<number, string> {
  const map = new Map<number, string>();
  for (const person of wcifPersons(wcif)) {
    if (person.registrantId == null || !person.birthdate) continue;
    if (!ISO_DATE_RE.test(person.birthdate)) continue;
    map.set(person.registrantId, person.birthdate);
  }
  return map;
}

export type PersonEmail = {
  registrantId: number;
  name: string;
  email: string;
};

/** Competitors with a non-empty email on the authorized WCIF (private field). */
export function emailsByRegistrantId(wcif: unknown): Map<number, PersonEmail> {
  const map = new Map<number, PersonEmail>();
  for (const person of wcifPersons(wcif)) {
    if (person.registrantId == null) continue;
    const email = person.email?.trim();
    if (!email) continue;
    map.set(person.registrantId, {
      registrantId: person.registrantId,
      name: person.name ?? "",
      email,
    });
  }
  return map;
}
