import type { Tier } from "@/types";

function formatCount(n: number): string {
  return n.toLocaleString("es-MX");
}

export function podiumMilestoneLabel(count: number): string {
  if (count === 1) return "Primer podio";
  return `${formatCount(count)} podios`;
}

export function recordMilestoneLabel(count: number): string {
  if (count === 1) return "Primer récord";
  return `${formatCount(count)} récords`;
}

export function prMilestoneLabel(count: number): string {
  if (count === 1) return "Primer PR";
  return `${formatCount(count)} PRs`;
}

export function organizedMilestoneLabel(
  count: number,
  gender?: string | null,
): string {
  const verb =
    gender === "f"
      ? "Organizadora de"
      : gender === "m"
        ? "Organizador de"
        : "Organizó";
  if (count === 1) return `${verb} 1 competencia`;
  return `${verb} ${formatCount(count)} competencias`;
}

export function communityPodiumMilestoneLabel(count: number): string {
  if (count === 1) return "Primer podio comunitario";
  return `${formatCount(count)} podios comunitarios`;
}

export function communityRecordMilestoneLabel(count: number): string {
  if (count === 1) return "Primer récord comunitario";
  return `${formatCount(count)} récords comunitarios`;
}

export const PERSON_FIRST_IDS = {
  debut: "debut",
  firstPodium: "first_podium",
  firstWin: "first_win",
  firstNr: "first_nr",
  firstSr: "first_sr",
} as const;

export function podiumMilestoneId(threshold: number): string {
  return `podiums_${threshold}`;
}

export function recordMilestoneId(threshold: number): string {
  return `records_${threshold}`;
}

export function prMilestoneId(threshold: number): string {
  return `prs_${threshold}`;
}

export function organizedMilestoneId(threshold: number): string {
  return `organized_${threshold}`;
}

export function communityPodiumMilestoneId(threshold: number): string {
  return `community_podiums_${threshold}`;
}

export function communityRecordMilestoneId(threshold: number): string {
  return `community_records_${threshold}`;
}

export function mollerzTierId(tier: Tier): string {
  const slug = tier
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return `miembro_${slug}`;
}

export function mollerzTierLabel(tier: Tier): string {
  return `Miembro ${tier}`;
}

export const DELEGATE_ACHIEVEMENT_ID = "became_delegate";

export function delegateAchievementLabel(gender?: string | null): string {
  if (gender === "f") return "Se convirtió en delegada";
  return "Se convirtió en delegado";
}

export const RETURN_ACHIEVEMENT_ID = "return_from_hiatus";
export const HIATUS_MIN_YEARS = 3;

export function returnFromHiatusLabel(yearsAway: number): string {
  return `Regreso tras ${formatCount(yearsAway)} años`;
}
