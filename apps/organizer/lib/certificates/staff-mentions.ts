import type { Competition } from "@/types/wca";
import { joinPersons } from "@/lib/utils";

export const DELEGATE_PREFIX = "Delegado · ";
export const ORGANIZER_PREFIX = "Organizador · ";

export function delegateMentionId(name: string): string {
  return `${DELEGATE_PREFIX}${name}`;
}

export function organizerMentionId(name: string): string {
  return `${ORGANIZER_PREFIX}${name}`;
}

export function buildStaffMentionItems(competition: {
  delegates: { name: string }[];
  organizers: { name: string }[];
}): string[] {
  const delegates = competition.delegates.map((d) => delegateMentionId(d.name));
  const organizers = competition.organizers.map((o) =>
    organizerMentionId(o.name),
  );
  return ["Delegados", ...delegates, "Organizadores", ...organizers];
}

export function resolveStaffMention(
  mentionId: string,
  competition: Pick<Competition, "delegates" | "organizers">,
): string | null {
  if (mentionId === "Delegados") {
    const names = competition.delegates.map((d) => d.name);
    return names.length === 0 ? "" : joinPersons(names);
  }
  if (mentionId === "Organizadores") {
    const names = competition.organizers.map((o) => o.name);
    return names.length === 0 ? "" : joinPersons(names);
  }
  if (mentionId.startsWith(DELEGATE_PREFIX)) {
    const name = mentionId.slice(DELEGATE_PREFIX.length);
    return competition.delegates.some((d) => d.name === name) ? name : null;
  }
  if (mentionId.startsWith(ORGANIZER_PREFIX)) {
    const name = mentionId.slice(ORGANIZER_PREFIX.length);
    return competition.organizers.some((o) => o.name === name) ? name : null;
  }
  return null;
}
