import type { EventId } from "@/types/wcif";
import {
  decodeMultiBlind,
  formatAttemptValue,
  formatTime,
} from "@workspace/shared/result-format";
import { spanishEventNames } from "@workspace/shared/events";

interface ApplicationError extends Error {
  info: string;
  status: number;
}

export const fetcher = async (url: string) => {
  return parseResponse(await fetch(url));
};

export const postFetcher = async (url: string, body: unknown) => {
  return parseResponse(
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
};

async function parseResponse(res: Response) {
  if (!res.ok) {
    const error = new Error(
      "An error occurred while fetching the data.",
    ) as ApplicationError;

    error.info = await res.json();
    error.status = res.status;

    throw error;
  }

  return res.json();
}

export function transformString(
  s: string,
  caseType?: "lowercase" | "capitalize" | "uppercase" | "none",
): string {
  if (typeof s !== "string") return "";
  switch (caseType) {
    case "lowercase":
      return s.toLowerCase();
    case "capitalize":
      return s
        .split(" ")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
    case "uppercase":
      return s.toUpperCase();
    default:
      return s;
  }
}

export function formatResults(result: number, eventId: EventId): string {
  if (eventId === "333mbf" && result > 0) {
    const decoded = decodeMultiBlind(result);
    if (decoded) {
      const minutes = Math.floor(decoded.timeInSeconds / 60);
      const seconds = String(decoded.timeInSeconds % 60).padStart(2, "0");
      return `${decoded.solved}/${decoded.attempted} en ${minutes}:${seconds}`;
    }
  }
  // FMC singles are move counts; means are stored as moves × 100.
  const resultType =
    eventId === "333fm" && result >= 100 ? "average" : "single";
  return formatAttemptValue(eventId, result, resultType) ?? formatTime(result);
}

export function formatEvents(eventId: EventId): string {
  return spanishEventNames[eventId] ?? eventId;
}

export function formatPlace(
  place: number,
  formatType: "cardinal" | "ordinal" | "ordinal_text" | "medal" | "other",
): string {
  switch (formatType) {
    case "cardinal":
      switch (place) {
        case 1:
          return "1";
        case 2:
          return "2";
        case 3:
          return "3";
        default:
          return String(place);
      }
    case "ordinal":
      switch (place) {
        case 1:
          return "1er";
        case 2:
          return "2do";
        case 3:
          return "3er";
        default:
          return String(place);
      }
    case "ordinal_text":
      switch (place) {
        case 1:
          return "Primer";
        case 2:
          return "Segundo";
        case 3:
          return "Tercer";
        default:
          return String(place);
      }
    case "medal":
      switch (place) {
        case 1:
          return "Oro";
        case 2:
          return "Plata";
        case 3:
          return "Bronce";
        default:
          return String(place);
      }
    case "other":
      return String(place);
  }
}

export function formatResultType(eventId: EventId): string {
  switch (eventId) {
    case "333bf":
    case "444bf":
    case "555bf":
      return "un mejor tiempo";
    case "333mbf":
    case "333fm":
      return "un mejor resultado";
    case "666":
    case "777":
      return "una media";
    default:
      return "un promedio";
  }
}

export function formatDates(startDate: Date, endDate: Date): string {
  const options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "long",
    day: "2-digit",
  };

  // Check if both dates are the same day
  if (startDate.toDateString() === endDate.toDateString()) {
    return startDate.toLocaleDateString("es-ES", options);
  }

  // If in the same month and year, build a list of day numbers and then add month/year
  if (
    startDate.getFullYear() === endDate.getFullYear() &&
    startDate.getMonth() === endDate.getMonth()
  ) {
    const days: number[] = [];
    const startDay = startDate.getDate();
    const endDay = endDate.getDate();

    for (let day = startDay; day <= endDay; day++) {
      days.push(day);
    }

    let daysString: string;
    if (days.length === 2) {
      daysString = `${days[0]} y ${days[1]}`;
    } else {
      // Join all but the last with comma and add " y " before the last day
      daysString = `${days.slice(0, -1).join(", ")} y ${days[days.length - 1]}`;
    }

    const month = startDate.toLocaleDateString("es-ES", { month: "long" });
    const year = startDate.getFullYear();
    return `${daysString} de ${month} de ${year}`;
  }

  // Fallback: return original range formatting
  const startDateFormatted = startDate.toLocaleDateString("es-ES", options);
  const endDateFormatted = endDate.toLocaleDateString("es-ES", options);
  return `${startDateFormatted} - ${endDateFormatted}`;
}

export function joinPersons(persons: string[]): string {
  const personsCopy = [...persons];

  if (personsCopy.length === 1) {
    return personsCopy[0] ?? "";
  }

  const lastPerson = personsCopy.pop();
  return `${personsCopy.join(", ")} ${lastPerson?.startsWith("I") ? "e" : "y"} ${lastPerson}`;
}

export function formatBytes(
  bytes: number,
  opts: {
    decimals?: number;
    sizeType?: "accurate" | "normal";
  } = {},
) {
  const { decimals = 0, sizeType = "normal" } = opts;

  const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
  const accurateSizes = ["Bytes", "KiB", "MiB", "GiB", "TiB"];
  if (bytes === 0) return "0 Byte";
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(decimals)} ${
    sizeType === "accurate"
      ? (accurateSizes[i] ?? "Bytest")
      : (sizes[i] ?? "Bytes")
  }`;
}
