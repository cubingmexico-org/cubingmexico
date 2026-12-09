/** Mexican state ids matching Cubing México seed data. */
export const STATE_IDS = [
  "AGU",
  "BCN",
  "BCS",
  "CAM",
  "CHP",
  "CHH",
  "COA",
  "COL",
  "CMX",
  "DUR",
  "GUA",
  "GRO",
  "HID",
  "JAL",
  "MEX",
  "MIC",
  "MOR",
  "NAY",
  "NLE",
  "OAX",
  "PUE",
  "QUE",
  "ROO",
  "SLP",
  "SIN",
  "SON",
  "TAB",
  "TAM",
  "TLA",
  "VER",
  "YUC",
  "ZAC",
] as const;

export type StateId = (typeof STATE_IDS)[number];

const STATE_ID_SET = new Set<string>(STATE_IDS);

/** CMX is PNG in the source dataset; all others are SVG. */
const FLAG_EXT: Partial<Record<StateId, "png" | "svg">> = {
  CMX: "png",
};

export function isStateId(value: string): value is StateId {
  return STATE_ID_SET.has(value.toUpperCase());
}

export function getStateFlagUrl(
  stateId: string | null | undefined,
): string | null {
  if (!stateId) return null;
  const id = stateId.toUpperCase();
  if (!isStateId(id)) return null;
  const ext = FLAG_EXT[id] ?? "svg";
  return `/flags/states/${id}.${ext}`;
}
