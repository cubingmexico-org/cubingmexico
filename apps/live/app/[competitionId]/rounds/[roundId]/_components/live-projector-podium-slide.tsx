"use client";

import { LiveRegion } from "@/app/_components/live-region";
import type { EnrichedLiveCompetitor, EnrichedLiveResult } from "@/lib/types";
import { RecordValue } from "@workspace/shared/components/record-badges";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar";
import { cn } from "@workspace/ui/lib/utils";
import { LiveResultValue } from "@/app/_components/live-result-value";

export type PodiumPlace = 1 | 2 | 3;

export type PodiumEntry = {
  place: PodiumPlace;
  result: EnrichedLiveResult;
  competitor: EnrichedLiveCompetitor | undefined;
};

const PLACE_ORDER: PodiumPlace[] = [2, 1, 3];

const PLACE_STYLES: Record<
  PodiumPlace,
  {
    label: string;
    pedestalHeight: string;
    medalRing: string;
    medalFill: string;
    medalText: string;
    cardBorder: string;
  }
> = {
  1: {
    label: "1.º",
    pedestalHeight: "h-28 sm:h-36",
    medalRing: "ring-amber-400/80 shadow-[0_0_24px_rgba(251,191,36,0.35)]",
    medalFill: "bg-gradient-to-b from-amber-300 to-amber-500",
    medalText: "text-amber-950",
    cardBorder: "border-amber-400/70 shadow-[0_0_32px_rgba(251,191,36,0.25)]",
  },
  2: {
    label: "2.º",
    pedestalHeight: "h-20 sm:h-28",
    medalRing: "ring-zinc-300/70",
    medalFill: "bg-gradient-to-b from-zinc-200 to-zinc-400",
    medalText: "text-zinc-900",
    cardBorder: "border-zinc-500/50",
  },
  3: {
    label: "3.º",
    pedestalHeight: "h-14 sm:h-20",
    medalRing: "ring-orange-600/70",
    medalFill: "bg-gradient-to-b from-orange-400 to-orange-700",
    medalText: "text-orange-950",
    cardBorder: "border-orange-700/50",
  },
};

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

/** Headline value: the average when there is one, otherwise the best single. */
function PodiumMainValue({
  eventId,
  result,
}: {
  eventId: string;
  result: EnrichedLiveResult;
}) {
  if (result.average > 0) {
    return (
      <RecordValue
        regional={result.average_record_tag}
        state={result.stateAverageRecord}
        female={result.femaleAverageRecord}
      >
        {
          <LiveResultValue
            eventId={eventId}
            value={result.average}
            type="average"
          />
        }
      </RecordValue>
    );
  }
  if (result.best > 0) {
    return (
      <RecordValue
        regional={result.single_record_tag}
        state={result.stateSingleRecord}
        female={result.femaleSingleRecord}
      >
        {
          <LiveResultValue
            eventId={eventId}
            value={result.best}
            type="single"
          />
        }
      </RecordValue>
    );
  }
  return <span>—</span>;
}

export function collectPodiumEntries(
  results: readonly EnrichedLiveResult[],
  competitorsById: Map<number, EnrichedLiveCompetitor>,
  options?: { preferGlobalPlace?: boolean },
): PodiumEntry[] {
  const byPlace = new Map<PodiumPlace, PodiumEntry>();
  for (const result of results) {
    const place = options?.preferGlobalPlace
      ? (result.global_pos ?? result.local_pos)
      : (result.local_pos ?? result.global_pos);
    if (place !== 1 && place !== 2 && place !== 3) continue;
    // Skip DNS/DNF-only rows — podium shows valid results only.
    if (result.best <= 0 && result.average <= 0) continue;
    if (byPlace.has(place)) continue;
    byPlace.set(place, {
      place,
      result,
      competitor: competitorsById.get(result.registration_id),
    });
  }
  return PLACE_ORDER.flatMap((place) => {
    const entry = byPlace.get(place);
    return entry ? [entry] : [];
  });
}

function PodiumColumn({
  entry,
  eventId,
}: {
  entry: PodiumEntry;
  eventId: string;
}) {
  const style = PLACE_STYLES[entry.place];
  const name =
    entry.competitor?.name ?? `Registrant ${entry.result.registration_id}`;
  const isFirst = entry.place === 1;
  const avatarUrl = entry.competitor?.avatarUrl;
  const wcaId = entry.competitor?.wca_id;
  const showBestSingle = entry.result.average > 0 && entry.result.best > 0;

  return (
    <div
      className={cn(
        "flex flex-1 flex-col items-center justify-end gap-8 min-w-0",
        isFirst && "z-10",
      )}
    >
      <div
        className={cn(
          "flex w-full max-w-[11rem] sm:max-w-[14rem] flex-col items-center gap-3 rounded-xl border bg-zinc-900/80 px-3 py-4",
          style.cardBorder,
          isFirst && "max-w-[13rem] sm:max-w-[17rem] py-6",
        )}
      >
        <Avatar
          className={cn(
            "rounded-lg bg-zinc-800 ring-2",
            isFirst ? "size-24 sm:size-32" : "size-20 sm:size-28",
            style.medalRing,
          )}
        >
          {avatarUrl ? (
            <AvatarImage src={avatarUrl} alt={name} className="object-cover" />
          ) : null}
          <AvatarFallback className="rounded-lg bg-zinc-800 text-2xl sm:text-3xl font-bold tracking-wide text-zinc-100">
            {initialsFromName(name)}
          </AvatarFallback>
        </Avatar>
        <div className="w-full text-center space-y-1">
          <p
            className={cn(
              "font-semibold leading-tight text-zinc-50 line-clamp-2",
              isFirst ? "text-lg sm:text-xl" : "text-base sm:text-lg",
            )}
          >
            {name}
          </p>
          <div className="flex justify-center text-sm text-zinc-300">
            <LiveRegion
              countryIso2={entry.competitor?.country_iso2}
              stateId={entry.competitor?.stateId}
              stateName={entry.competitor?.stateName}
              size={16}
              nameClassName="text-sm text-zinc-300"
            />
          </div>
          {wcaId ? (
            <p className="font-mono text-xs text-zinc-500">{wcaId}</p>
          ) : null}
          <p
            className={cn(
              "tabular-nums text-zinc-100",
              isFirst ? "text-xl sm:text-2xl" : "text-lg sm:text-xl",
            )}
          >
            <PodiumMainValue eventId={eventId} result={entry.result} />
          </p>
          {showBestSingle ? (
            <p className="tabular-nums text-xs sm:text-sm text-zinc-400">
              Mejor:{" "}
              <RecordValue
                regional={entry.result.single_record_tag}
                state={entry.result.stateSingleRecord}
                female={entry.result.femaleSingleRecord}
                className="font-medium"
              >
                {
                  <LiveResultValue
                    eventId={eventId}
                    value={entry.result.best}
                    type="single"
                  />
                }
              </RecordValue>
            </p>
          ) : null}
        </div>
      </div>

      <div
        className={cn(
          "relative flex w-full max-w-[11rem] sm:max-w-[14rem] flex-col items-center justify-start rounded-t-md border border-zinc-700/80 bg-zinc-900",
          isFirst && "max-w-[13rem] sm:max-w-[17rem]",
          style.pedestalHeight,
        )}
      >
        <div
          className={cn(
            "absolute -top-5 flex size-10 sm:size-12 items-center justify-center rounded-full ring-2 font-bold text-sm sm:text-base",
            style.medalFill,
            style.medalText,
            style.medalRing,
          )}
        >
          {style.label}
        </div>
      </div>
    </div>
  );
}

export function LiveProjectorPodiumSlide({
  eventId,
  entries,
}: {
  eventId: string;
  entries: PodiumEntry[];
}) {
  const byPlace = new Map(entries.map((e) => [e.place, e]));

  return (
    <div className="flex h-full flex-col items-center justify-center px-4 py-6">
      <h2 className="mb-8 text-2xl sm:text-3xl font-bold tracking-tight text-zinc-100">
        Podio
      </h2>
      <div className="flex w-full max-w-4xl items-end justify-center gap-3 sm:gap-6">
        {PLACE_ORDER.map((place) => {
          const entry = byPlace.get(place);
          if (!entry) {
            return (
              <div key={place} className="flex-1 max-w-[14rem]" aria-hidden />
            );
          }
          return <PodiumColumn key={place} entry={entry} eventId={eventId} />;
        })}
      </div>
    </div>
  );
}
