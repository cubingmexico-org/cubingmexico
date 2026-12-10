"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { RecordValue } from "@workspace/shared/components/record-badges";
import type { LivePodiumEventGroup } from "@/lib/aggregate";
import { liveMedalPlace } from "@/lib/format";
import type { LiveCompetitionMeta } from "@/lib/types";
import { livePlaceCellClassName } from "../../../_components/live-place-cell";
import { LiveRegion } from "../../../_components/live-region";
import { useVisiblePoll } from "../../../_components/use-visible-poll";
import { LiveResultValue } from "../../../_components/live-result-value";
import { liveCompetitorHref } from "@/lib/competitor-person-id";
import { LiveShareButton } from "../../../_components/share/live-share-button";
import {
  buildPodiumEventShareCard,
  buildPodiumOverviewShareCard,
} from "../../../_components/share/live-share-data";

type LivePodiumsPayload = {
  competition: LiveCompetitionMeta;
  groups: LivePodiumEventGroup[];
  officialLiveUrl: string;
};

export function LivePodiumsView({
  competitionId,
  initial,
}: {
  competitionId: string;
  initial: LivePodiumsPayload;
}) {
  const [data, setData] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  const poll = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/live/${encodeURIComponent(competitionId)}/podiums`,
      );
      if (!response.ok) {
        setError("No se pudieron actualizar los podios.");
        return;
      }
      const json = (await response.json()) as {
        success: boolean;
        data?: LivePodiumsPayload;
      };
      if (json.success && json.data) {
        setData(json.data);
        setError(null);
      }
    } catch {
      setError("No se pudieron actualizar los podios.");
    }
  }, [competitionId]);

  useVisiblePoll(poll);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Podios</h2>
        {data.groups.length > 0 ? (
          <LiveShareButton
            competitionId={competitionId}
            path="podiums"
            title="Podios"
            filename={`${competitionId}-podios`}
            card={buildPodiumOverviewShareCard({
              competitionName: data.competition.name,
              groups: data.groups,
            })}
          />
        ) : null}
      </div>

      {error ? (
        <p className="text-sm text-amber-700 dark:text-amber-400">{error}</p>
      ) : null}

      {data.groups.length === 0 ? (
        <p className="text-muted-foreground">
          Aún no hay podios. Aparecerán cuando las finales tengan lugares
          definidos.
        </p>
      ) : (
        <div className="space-y-8">
          {data.groups.map((group) => {
            const attemptCount = Math.max(
              1,
              ...group.entries.map((e) => e.result.attempts.length),
            );

            return (
              <section key={group.eventId} className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`cubing-icon event-${group.eventId} text-xl`}
                    aria-hidden
                  />
                  <h3 className="text-base font-semibold">{group.eventName}</h3>
                  <Link
                    href={`/${competitionId}/rounds/${encodeURIComponent(group.roundId)}`}
                    prefetch={false}
                    className="text-sm text-muted-foreground hover:underline"
                  >
                    {group.roundLabel}
                  </Link>
                  <div className="ml-auto">
                    <LiveShareButton
                      competitionId={competitionId}
                      path={`rounds/${encodeURIComponent(group.roundId)}`}
                      title={`Podio ${group.eventName}`}
                      filename={`${competitionId}-podio-${group.eventId}`}
                      card={buildPodiumEventShareCard({
                        competitionName: data.competition.name,
                        group,
                      })}
                    />
                  </div>
                </div>
                <div className="overflow-x-auto rounded-xl border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-14 text-center">#</TableHead>
                        <TableHead>Competidor</TableHead>
                        <TableHead>Región</TableHead>
                        {Array.from({ length: attemptCount }, (_, i) => (
                          <TableHead
                            key={i}
                            className="text-right tabular-nums"
                          >
                            {i + 1}
                          </TableHead>
                        ))}
                        <TableHead className="pr-3 text-right">
                          Average
                        </TableHead>
                        <TableHead className="pr-3 text-right">
                          Single
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {group.entries.map((entry) => {
                        const { result, competitor } = entry;
                        const attemptsByNumber = new Map(
                          result.attempts.map((a) => [
                            a.attempt_number,
                            a.value,
                          ]),
                        );
                        const medal = liveMedalPlace(entry.place);
                        const name =
                          competitor?.name ??
                          `Registrant ${result.registration_id}`;

                        return (
                          <TableRow key={result.result_id}>
                            <TableCell
                              className={livePlaceCellClassName({ medal })}
                            >
                              {entry.place}
                            </TableCell>
                            <TableCell>
                              {competitor ? (
                                <Link
                                  href={liveCompetitorHref(
                                    competitionId,
                                    competitor,
                                  )}
                                  prefetch={false}
                                  className="font-medium hover:underline"
                                >
                                  {name}
                                </Link>
                              ) : (
                                <span className="font-medium">{name}</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <LiveRegion
                                countryIso2={competitor?.country_iso2}
                                stateId={competitor?.stateId}
                                stateName={competitor?.stateName}
                              />
                            </TableCell>
                            {Array.from({ length: attemptCount }, (_, i) => {
                              const value = attemptsByNumber.get(i + 1);
                              return (
                                <TableCell
                                  key={i}
                                  className="text-right tabular-nums"
                                >
                                  {value == null ? (
                                    "—"
                                  ) : (
                                    <LiveResultValue
                                      eventId={group.eventId}
                                      value={value}
                                      type="single"
                                    />
                                  )}
                                </TableCell>
                              );
                            })}
                            <TableCell className="whitespace-nowrap pr-3 text-right">
                              <RecordValue
                                regional={result.average_record_tag}
                                state={result.stateAverageRecord}
                              >
                                {
                                  <LiveResultValue
                                    eventId={group.eventId}
                                    value={result.average}
                                    type="average"
                                  />
                                }
                              </RecordValue>
                            </TableCell>
                            <TableCell className="whitespace-nowrap pr-3 text-right">
                              <RecordValue
                                regional={result.single_record_tag}
                                state={result.stateSingleRecord}
                              >
                                {
                                  <LiveResultValue
                                    eventId={group.eventId}
                                    value={result.best}
                                    type="single"
                                  />
                                }
                              </RecordValue>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
