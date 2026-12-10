"use client";

import { cn } from "@workspace/ui/lib/utils";
import { Button } from "@workspace/ui/components/button";
import Link from "next/link";
import * as React from "react";
import { RankTypeSelector } from "./rank-type-selector";
import { person } from "@workspace/db/schema";
import {
  parseAsBoolean,
  parseAsString,
  parseAsArrayOf,
  createSerializer,
  useQueryStates,
  parseAsStringEnum,
} from "nuqs";
import { ResultTypeSelector } from "./result-type-selector";
import { usePathname } from "next/navigation";
import type { EventId } from "@/types/wca";
import { AsOfDatePicker } from "@/components/as-of-date-picker";
import { DeprecatedEventsSwitch } from "@/components/deprecated-events-switch";
import { PageHeading } from "@workspace/shared/components/page-heading";
import { rankTypeForEvent } from "@/lib/selectors";

const searchParams = {
  name: parseAsString.withDefault(""),
  state: parseAsArrayOf(parseAsString).withDefault([]),
  gender: parseAsArrayOf(
    parseAsStringEnum(person.gender.enumValues),
  ).withDefault([]),
  asOf: parseAsString.withDefault(""),
  show: parseAsArrayOf(parseAsStringEnum(["results"])).withDefault([]),
  deprecated: parseAsBoolean.withDefault(false),
};
const serialize = createSerializer(searchParams);

interface EventSelectorProps extends React.HTMLAttributes<HTMLDivElement> {
  events: {
    id: string;
    name: string;
  }[];
  officialEventIds: string[];
  selectedEventId: EventId;
  selectedRankType: "single" | "average";
  className?: string;
}

export function EventSelector({
  events,
  officialEventIds,
  selectedEventId,
  selectedRankType,
  className,
  ...props
}: EventSelectorProps) {
  const eventName = events.find((event) => event.id === selectedEventId)?.name;

  const [{ name, state, gender, asOf, deprecated }] =
    useQueryStates(searchParams);

  const pathname = usePathname();

  const preserved = { name, state, gender, asOf, deprecated };

  const visibleEvents = events.filter(
    (event) =>
      deprecated ||
      event.id === selectedEventId ||
      officialEventIds.includes(event.id),
  );

  const hrefSingle = serialize(
    pathname.includes("results")
      ? `/rankings/${selectedEventId}/single/results`
      : `/rankings/${selectedEventId}/single`,
    preserved,
  );
  const hrefAverage = serialize(
    pathname.includes("results")
      ? `/rankings/${selectedEventId}/average/results`
      : `/rankings/${selectedEventId}/average`,
    preserved,
  );
  const hrefPersons = serialize(
    `/rankings/${selectedEventId}/${selectedRankType}`,
    preserved,
  );
  const hrefResults = serialize(
    `/rankings/${selectedEventId}/${selectedRankType}/results`,
    preserved,
  );

  return (
    <div className={cn("flex flex-col gap-4", className)} {...props}>
      <PageHeading>
        Ranking nacional oficial de {eventName} (
        {selectedRankType === "single" ? "Single" : "Average"})
      </PageHeading>
      <div className="flex flex-col gap-2">
        <span className="font-semibold text-sm">Eventos</span>
        <div className="flex flex-wrap gap-2 text-muted-foreground">
          {visibleEvents.map((event) => {
            const rankType = rankTypeForEvent(event.id, selectedRankType);
            const href = serialize(
              pathname.includes("results")
                ? `/rankings/${event.id}/${rankType}/results`
                : `/rankings/${event.id}/${rankType}`,
              preserved,
            );

            return (
              <Button
                key={event.id}
                variant="outline"
                size="icon"
                asChild
                className={cn(
                  "size-10 text-muted-foreground",
                  selectedEventId === event.id &&
                    "border-brand bg-brand text-white hover:bg-brand-warm hover:text-white",
                )}
              >
                <Link href={href} aria-label={event.name}>
                  <span className={`cubing-icon event-${event.id} text-2xl`} />
                </Link>
              </Button>
            );
          })}
        </div>
        <Link
          prefetch={false}
          href="/unofficial/rankings"
          className="text-sm text-link hover:text-link/80 self-start"
        >
          Ver rankings no oficiales (FTO, Mirror Blocks y más)
        </Link>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <RankTypeSelector
          hrefSingle={hrefSingle}
          hrefAverage={hrefAverage}
          selectedEventId={selectedEventId}
          selectedRankType={selectedRankType}
        />
        <ResultTypeSelector
          hrefResults={hrefResults}
          hrefPersons={hrefPersons}
        />
      </div>
      <AsOfDatePicker className="sm:max-w-xs" />
      <DeprecatedEventsSwitch />
    </div>
  );
}
