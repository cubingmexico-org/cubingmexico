import type { CheckInPerson, CheckInStatus } from "./check-in";

export type CheckInExportFilter = "all" | CheckInStatus;

export const CHECK_IN_STATUS_LABELS: Record<CheckInStatus, string> = {
  present: "Presente",
  absent: "Ausente",
  pending: "Pendiente",
};

const EXPORT_FILTER_SLUG: Record<CheckInExportFilter, string> = {
  all: "todos",
  present: "presentes",
  absent: "ausentes",
  pending: "pendientes",
};

const CSV_HEADERS = ["#", "Nombre", "WCA ID", "Estado", "Registro"] as const;

export function filterCheckInExportPersons(
  persons: readonly CheckInPerson[],
  filter: CheckInExportFilter,
): CheckInPerson[] {
  if (filter === "all") return [...persons];
  return persons.filter((person) => person.status === filter);
}

function escapeCsv(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** RFC 4180 CSV with a UTF-8 BOM so Excel keeps accents. */
export function toCheckInCsv(persons: readonly CheckInPerson[]): string {
  const lines = persons.map((person) =>
    [
      person.registrantId,
      person.name,
      person.wcaId,
      person.stateName ?? "",
      CHECK_IN_STATUS_LABELS[person.status],
    ]
      .map((cell) => escapeCsv(cell))
      .join(","),
  );
  return `\uFEFF${[CSV_HEADERS.join(","), ...lines].join("\n")}`;
}

export function checkInExportFilename(
  competitionId: string,
  filter: CheckInExportFilter,
): string {
  return `${competitionId}-registro-${EXPORT_FILTER_SLUG[filter]}.csv`;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function downloadCheckInCsv(
  competitionId: string,
  persons: readonly CheckInPerson[],
  filter: CheckInExportFilter,
): void {
  const rows = filterCheckInExportPersons(persons, filter);
  if (rows.length === 0) return;
  downloadTextFile(
    checkInExportFilename(competitionId, filter),
    toCheckInCsv(rows),
    "text/csv",
  );
}
