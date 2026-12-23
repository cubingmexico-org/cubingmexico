import type {
  LivePersonResultEntry,
  LivePodiumEventGroup,
  LiveRecordEntry,
} from "@/lib/aggregate";
import type { LiveStatsPayload } from "@/lib/build-stats-payload";
import {
  formatLiveResultValue,
  liveMedalPlace,
  livePlaceHighlight,
  parseLiveRoundId,
} from "@/lib/format";
import type { PersonPrSummary } from "@/lib/stats";
import type { EnrichedLiveCompetitor, EnrichedLiveResult } from "@/lib/types";
import type { LiveWcifPerson } from "@/lib/wcif-persons";
import { formatLiveResultPlace } from "@workspace/shared/result-format";
import { SHARE_THEME } from "@workspace/shared/share-themes";
import { toShareImageSrc } from "@workspace/shared/share-image";
import type { LiveShareCardProps } from "./live-share-card";
import {
  ShareStateFlag,
  type ShareRowData,
  type ShareValue,
} from "./live-share-parts";

export const ROUND_SHARE_ROWS = 10;
export const PODIUM_OVERVIEW_ROWS = 10;
export const COMPETITOR_SHARE_ROWS = 8;
export const RECORDS_SHARE_ROWS = 8;
export const STATS_SHARE_ROWS = 5;

const tokens = SHARE_THEME;

function resultValues(
  eventId: string,
  result: EnrichedLiveResult,
  showAverage: boolean,
): ShareValue[] {
  const values: ShareValue[] = [];
  if (showAverage) {
    values.push({
      text: formatLiveResultValue(eventId, result.average, "average"),
      tag: result.average_record_tag ?? result.stateAverageRecord,
    });
  }
  values.push({
    text: formatLiveResultValue(eventId, result.best, "single"),
    tag: result.single_record_tag ?? result.stateSingleRecord,
  });
  return values;
}

function hasAverages(results: readonly { average: number }[]): boolean {
  return results.some((r) => r.average > 0);
}

function valueLabels(showAverage: boolean): string[] {
  return showAverage ? ["Average", "Single"] : ["Single"];
}

export function buildRoundShareCard({
  competitionName,
  eventId,
  title,
  status,
  results,
  competitorsById,
  isFinal,
  hasPendingPlaces,
  isFinished = false,
  combinedMode,
}: {
  competitionName: string;
  eventId: string;
  title: string;
  status: string;
  results: EnrichedLiveResult[];
  competitorsById: Map<number, EnrichedLiveCompetitor>;
  isFinal: boolean;
  hasPendingPlaces: boolean;
  isFinished?: boolean;
  combinedMode: boolean;
}): LiveShareCardProps {
  const top = results.slice(0, ROUND_SHARE_ROWS);
  const showAverage = hasAverages(results);

  const rows: ShareRowData[] = top.map((result) => {
    const competitor = competitorsById.get(result.registration_id);
    const place = combinedMode
      ? (result.global_pos ?? result.local_pos)
      : (result.local_pos ?? result.global_pos);
    return {
      key: String(result.result_id),
      place: combinedMode
        ? formatLiveResultPlace(result.global_pos, result.global_pos)
        : formatLiveResultPlace(result.local_pos, result.global_pos),
      medal: livePlaceHighlight(result, place, {
        isFinal,
        hasPendingPlaces,
        isFinished,
      }).medal,
      primary: competitor?.name ?? `Registrant ${result.registration_id}`,
      countryIso2: competitor?.country_iso2,
      stateId: competitor?.stateId,
      stateName: competitor?.stateName,
      values: resultValues(eventId, result, showAverage),
    };
  });

  return {
    subtitle: "Resultados en vivo",
    competitionName,
    heading: {
      eventId,
      title,
      caption:
        results.length > top.length
          ? `${status} · Top ${top.length} de ${results.length}`
          : status,
    },
    sections: [{ valueLabels: valueLabels(showAverage), rows }],
  };
}

export function buildPodiumEventShareCard({
  competitionName,
  group,
  label,
}: {
  competitionName: string;
  group: LivePodiumEventGroup;
  /** Podium filter, e.g. "Femenil"; omitted for the overall podium. */
  label?: string;
}): LiveShareCardProps {
  const results = group.entries.map((entry) => entry.result);
  const showAverage = hasAverages(results);

  const rows: ShareRowData[] = group.entries.map((entry) => ({
    key: String(entry.result.result_id),
    place: String(entry.place),
    medal: entry.place,
    primary:
      entry.competitor?.name ?? `Registrant ${entry.result.registration_id}`,
    countryIso2: entry.competitor?.country_iso2,
    stateId: entry.competitor?.stateId,
    stateName: entry.competitor?.stateName,
    values: resultValues(group.eventId, entry.result, showAverage),
  }));

  return {
    subtitle: label ? `Podio · ${label}` : "Podio",
    competitionName,
    heading: {
      eventId: group.eventId,
      title: group.eventName,
      caption: group.roundLabel,
    },
    sections: [{ valueLabels: valueLabels(showAverage), rows }],
    large: true,
  };
}

export function buildPodiumOverviewShareCard({
  competitionName,
  groups,
  title = "Podios",
}: {
  competitionName: string;
  groups: LivePodiumEventGroup[];
  title?: string;
}): LiveShareCardProps {
  const shown = groups.slice(0, PODIUM_OVERVIEW_ROWS);

  const rows: ShareRowData[] = shown.flatMap((group) => {
    const winner = group.entries.find((entry) => entry.place === 1);
    if (!winner) return [];
    const useAverage = winner.result.average > 0;
    return [
      {
        key: group.eventId,
        eventId: group.eventId,
        medal: 1 as const,
        primary:
          winner.competitor?.name ??
          `Registrant ${winner.result.registration_id}`,
        secondary: group.eventName,
        countryIso2: winner.competitor?.country_iso2,
        stateId: winner.competitor?.stateId,
        stateName: winner.competitor?.stateName,
        values: [
          {
            text: formatLiveResultValue(
              group.eventId,
              useAverage ? winner.result.average : winner.result.best,
              useAverage ? "average" : "single",
            ),
          },
        ],
      },
    ];
  });

  return {
    subtitle: "Campeones",
    competitionName,
    heading: { title, caption: "Ganadores por evento" },
    sections: [{ rows }],
  };
}

export function buildRecordsShareCard({
  competitionName,
  records,
}: {
  competitionName: string;
  records: LiveRecordEntry[];
}): LiveShareCardProps {
  const count = (tag: string) =>
    records.filter((r) => (r.regionalTag ?? r.stateTag) === tag).length;

  const stats = (["WR", "NAR", "NR", "SR"] as const)
    .map((tag) => ({ tag, value: count(tag) }))
    .filter((item) => item.value > 0)
    .map((item) => ({
      value: String(item.value),
      label: item.tag,
      tone: item.tag === "WR" ? ("gold" as const) : ("default" as const),
    }));

  const rows: ShareRowData[] = records
    .slice(0, RECORDS_SHARE_ROWS)
    .map((entry) => ({
      key: `${entry.roundId}-${entry.result.result_id}-${entry.resultType}`,
      eventId: entry.eventId,
      primary:
        entry.competitor?.name ?? `Registrant ${entry.result.registration_id}`,
      secondary: `${entry.eventName} · ${entry.resultType === "single" ? "Single" : "Average"}`,
      countryIso2: entry.competitor?.country_iso2,
      stateId: entry.competitor?.stateId,
      stateName: entry.competitor?.stateName,
      values: [
        {
          text: formatLiveResultValue(
            entry.eventId,
            entry.value,
            entry.resultType,
          ),
          tag: entry.regionalTag ?? entry.stateTag,
        },
      ],
    }));

  return {
    subtitle: "Récords en vivo",
    competitionName,
    heading: {
      title: records.length === 1 ? "1 récord" : `${records.length} récords`,
      caption:
        records.length > rows.length
          ? `Top ${rows.length} de ${records.length}`
          : "WR, NAR, NR y SR de la competencia",
    },
    stats: stats.length > 1 ? stats : undefined,
    sections: [{ rows }],
  };
}

export function buildFemaleRecordsShareCard({
  competitionName,
  records,
}: {
  competitionName: string;
  records: LiveRecordEntry[];
}): LiveShareCardProps {
  const count = (tag: string) =>
    records.filter((r) => (r.femaleTag ?? r.sortTag) === tag).length;

  const stats = (["FNR", "FSR"] as const)
    .map((tag) => ({ tag, value: count(tag) }))
    .filter((item) => item.value > 0)
    .map((item) => ({
      value: String(item.value),
      label: item.tag,
      tone: "default" as const,
    }));

  const rows: ShareRowData[] = records
    .slice(0, RECORDS_SHARE_ROWS)
    .map((entry) => ({
      key: `${entry.roundId}-${entry.result.result_id}-${entry.resultType}`,
      eventId: entry.eventId,
      primary:
        entry.competitor?.name ?? `Registrant ${entry.result.registration_id}`,
      secondary: `${entry.eventName} · ${entry.resultType === "single" ? "Single" : "Average"}`,
      countryIso2: entry.competitor?.country_iso2,
      stateId: entry.competitor?.stateId,
      stateName: entry.competitor?.stateName,
      values: [
        {
          text: formatLiveResultValue(
            entry.eventId,
            entry.value,
            entry.resultType,
          ),
          tag: entry.femaleTag ?? entry.sortTag,
        },
      ],
    }));

  return {
    subtitle: "Récords femeniles en vivo",
    competitionName,
    heading: {
      title:
        records.length === 1
          ? "1 récord femenil"
          : `${records.length} récords femeniles`,
      caption:
        records.length > rows.length
          ? `Top ${rows.length} de ${records.length}`
          : "FNR y FSR de la competencia",
    },
    stats: stats.length > 1 ? stats : undefined,
    sections: [{ rows }],
  };
}

export function buildStatsShareCard({
  competitionName,
  data,
}: {
  competitionName: string;
  data: LiveStatsPayload;
}): LiveShareCardProps {
  const kinchRows: ShareRowData[] = data.kinch
    .slice(0, STATS_SHARE_ROWS)
    .map((row) => ({
      key: row.key,
      place: String(row.rank),
      medal: liveMedalPlace(row.rank),
      primary: row.name,
      countryIso2: row.countryIso2,
      stateId: row.stateId,
      stateName: row.stateName,
      values: [{ text: row.overall.toFixed(2) }],
    }));

  const prRows: ShareRowData[] = data.prLeaders
    .slice(0, STATS_SHARE_ROWS)
    .map((row, index) => ({
      key: row.key,
      place: String(index + 1),
      medal: liveMedalPlace(index + 1),
      primary: row.name,
      secondary: `${row.singlePrs} single · ${row.averagePrs} average`,
      countryIso2: row.countryIso2,
      stateId: row.stateId,
      stateName: row.stateName,
      values: [{ text: String(row.prs) }],
    }));

  const sections = [
    kinchRows.length > 0 ? { title: "Kinch", rows: kinchRows } : null,
    prRows.length > 0 ? { title: "Más PRs", rows: prRows } : null,
  ].filter((section) => section !== null);

  return {
    subtitle: "Estadísticas en vivo",
    competitionName,
    stats: [
      { value: String(data.summary.competitors), label: "Competidores" },
      { value: String(data.summary.prs), label: "Récords personales" },
      {
        value: String(data.summary.competitorsWithPrs),
        label: "Con PR",
      },
      { value: String(data.summary.records), label: "Récords batidos" },
    ],
    sections,
  };
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]!.charAt(0);
  const last = parts.length > 1 ? parts[parts.length - 1]!.charAt(0) : "";
  return (first + last).toUpperCase();
}

function CompetitorHero({ person }: { person: LiveWcifPerson }) {
  const avatar = toShareImageSrc(person.avatarUrl);
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      {avatar ? (
        // eslint-disable-next-line @next/next/no-img-element -- html-to-image needs a plain img
        <img
          src={avatar}
          alt=""
          width={220}
          height={220}
          className="rounded-full object-cover"
          style={{ width: 220, height: 220 }}
        />
      ) : (
        <div
          className="flex items-center justify-center rounded-full font-display text-[96px] font-bold"
          style={{
            width: 220,
            height: 220,
            color: tokens.ink,
            backgroundColor: "rgba(26, 5, 8, 0.07)",
          }}
        >
          {initials(person.name)}
        </div>
      )}
      <p
        className="font-display text-[76px] font-bold leading-[1.05]"
        style={{ color: tokens.ink }}
      >
        {person.name}
      </p>
      <div
        className="flex items-center justify-center gap-4 text-[34px]"
        style={{ color: tokens.muted }}
      >
        <ShareStateFlag
          countryIso2={person.countryIso2}
          stateId={person.stateId}
          stateName={person.stateName}
          width={64}
        />
        {person.stateName ? <span>{person.stateName}</span> : null}
        {person.wcaId ? (
          <span className="font-mono">{person.wcaId}</span>
        ) : null}
      </div>
    </div>
  );
}

export function buildCompetitorShareCard({
  competitionName,
  person,
  results,
  prs,
}: {
  competitionName: string;
  person: LiveWcifPerson;
  results: LivePersonResultEntry[];
  prs: PersonPrSummary | null;
}): LiveShareCardProps {
  // Latest round per event.
  const latestByEvent = new Map<string, LivePersonResultEntry>();
  for (const entry of results) latestByEvent.set(entry.eventId, entry);
  const entries = [...latestByEvent.values()];
  const shown = entries.slice(0, COMPETITOR_SHARE_ROWS);
  const showAverage = shown.some((entry) => entry.result.average > 0);

  const rows: ShareRowData[] = shown.map((entry) => {
    const place = entry.result.local_pos ?? entry.result.global_pos;
    const round = parseLiveRoundId(entry.roundId)?.roundNumber;
    const secondary = [
      round ? `Ronda ${round}` : entry.roundLabel,
      place != null ? `Lugar ${place}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    return {
      key: entry.result.result_id.toString(),
      eventId: entry.eventId,
      primary: entry.eventName,
      secondary,
      values: resultValues(entry.eventId, entry.result, showAverage),
    };
  });

  const stats =
    prs && prs.total > 0
      ? [
          { value: String(prs.total), label: prs.total === 1 ? "PR" : "PRs" },
          { value: String(prs.single), label: "Single" },
          { value: String(prs.average), label: "Average" },
        ]
      : undefined;

  return {
    subtitle: "Mis resultados en vivo",
    competitionName,
    hero: <CompetitorHero person={person} />,
    stats,
    sections: [
      {
        title:
          entries.length > shown.length
            ? `Eventos (${shown.length} de ${entries.length})`
            : "Eventos",
        valueLabels: valueLabels(showAverage),
        rows,
      },
    ],
  };
}
