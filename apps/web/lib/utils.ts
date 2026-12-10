import type { Tier } from "@/types";

export * from "@workspace/shared/result-format";
export { formatDateRange as formatDate } from "@workspace/shared/format";

export function getTier(
  member: {
    numberOfSpeedsolvingAverages: number;
    numberOfBLDFMCMeans: number;
    hasWorldRecord: boolean;
    hasWorldChampionshipPodium: boolean;
    eventsWon: number;
  } | null,
): Tier | null {
  if (!member) {
    return null;
  }

  const conditions = [
    member.hasWorldRecord === true,
    member.hasWorldChampionshipPodium === true,
    Number(member.numberOfSpeedsolvingAverages) === 12,
    Number(member.numberOfBLDFMCMeans) === 4,
    Number(member.eventsWon) === 17,
  ];

  const fulfilledConditions = conditions.filter(Boolean).length;

  switch (fulfilledConditions) {
    case 0:
      return "Bronce";
    case 1:
      return "Plata";
    case 2:
      return "Oro";
    case 3:
      return "Platino";
    case 4:
      return "Ópalo";
    case 5:
      return "Diamante";
    default:
      return null;
  }
}

export function getTierClass(tier: Tier): string {
  switch (tier) {
    case "Plata":
      return "bg-linear-to-r from-gray-300 to-gray-500 border-0";
    case "Oro":
      return "bg-linear-to-r from-yellow-400 to-yellow-600 border-0";
    case "Platino":
      return "bg-linear-to-r from-gray-100 to-gray-300 border-0";
    case "Ópalo":
      return "bg-linear-to-r from-blue-400 via-purple-300 to-pink-400 border-0";
    case "Diamante":
      return "bg-linear-to-r from-blue-200 to-blue-400 border-0";
    case "Bronce":
    default:
      return "bg-linear-to-r from-amber-500 to-amber-700 border-0";
  }
}
