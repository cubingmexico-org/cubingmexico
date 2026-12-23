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
import type { LiveRecordEntry } from "@/lib/aggregate";
import type { LiveCompetitionMeta } from "@/lib/types";
import { LiveRegion } from "../../../_components/live-region";
import { useVisiblePoll } from "../../../_components/use-visible-poll";
import { LiveResultValue } from "../../../_components/live-result-value";
import { liveCompetitorHref } from "@/lib/competitor-person-id";
import { liveRoundNumberLabel } from "@/lib/format";
import { LiveShareButton } from "../../../_components/share/live-share-button";
import {
  buildFemaleRecordsShareCard,
  buildRecordsShareCard,
} from "../../../_components/share/live-share-data";

type LiveRecordsPayload = {
  competition: LiveCompetitionMeta;
  records: LiveRecordEntry[];
  officialLiveUrl: string;
};

function RecordsTable({
  competitionId,
  records,
}: {
  competitionId: string;
  records: LiveRecordEntry[];
}) {
  return (
    <div className="overflow-x-auto rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Evento</TableHead>
            <TableHead>Tipo</TableHead>
            <TableHead>Marca</TableHead>
            <TableHead>Competidor</TableHead>
            <TableHead>Región</TableHead>
            <TableHead>Ronda</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {records.map((entry) => {
            const name =
              entry.competitor?.name ??
              `Registrant ${entry.result.registration_id}`;

            return (
              <TableRow
                key={`${entry.roundId}-${entry.result.result_id}-${entry.resultType}`}
              >
                <TableCell>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className={`cubing-icon event-${entry.eventId}`}
                      aria-hidden
                    />
                    {entry.eventName}
                  </span>
                </TableCell>
                <TableCell className="capitalize">
                  {entry.resultType === "single" ? "Single" : "Average"}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <RecordValue
                    regional={entry.regionalTag}
                    state={entry.stateTag}
                    female={entry.femaleTag}
                  >
                    {
                      <LiveResultValue
                        eventId={entry.eventId}
                        value={entry.value}
                        type={entry.resultType}
                      />
                    }
                  </RecordValue>
                </TableCell>
                <TableCell>
                  {entry.competitor ? (
                    <Link
                      href={liveCompetitorHref(competitionId, entry.competitor)}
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
                    countryIso2={entry.competitor?.country_iso2}
                    stateId={entry.competitor?.stateId}
                    stateName={entry.competitor?.stateName}
                  />
                </TableCell>
                <TableCell>
                  <Link
                    href={`/${competitionId}/rounds/${encodeURIComponent(entry.roundId)}`}
                    prefetch={false}
                    className="text-sm hover:underline"
                  >
                    {liveRoundNumberLabel(entry.roundId)}
                  </Link>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

const UNOFFICIAL_TAGS = new Set(["FNR", "FSR"]);

export function LiveRecordsView({
  competitionId,
  initial,
}: {
  competitionId: string;
  initial: LiveRecordsPayload;
}) {
  const [data, setData] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  const poll = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/live/${encodeURIComponent(competitionId)}/records`,
      );
      if (!response.ok) {
        setError("No se pudieron actualizar los récords.");
        return;
      }
      const json = (await response.json()) as {
        success: boolean;
        data?: LiveRecordsPayload;
      };
      if (json.success && json.data) {
        setData(json.data);
        setError(null);
      }
    } catch {
      setError("No se pudieron actualizar los récords.");
    }
  }, [competitionId]);

  useVisiblePoll(poll);

  const officialRecords = data.records.filter(
    (entry) => !UNOFFICIAL_TAGS.has(entry.sortTag),
  );
  const unofficialFemaleRecords = data.records.filter((entry) =>
    UNOFFICIAL_TAGS.has(entry.sortTag),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">Récords</h2>
          <p className="text-sm text-muted-foreground">
            WR, NAR, NR y SR batidos en esta competencia.
          </p>
        </div>
        {officialRecords.length > 0 ? (
          <LiveShareButton
            competitionId={competitionId}
            path="records"
            title="Récords"
            filename={`${competitionId}-records`}
            card={buildRecordsShareCard({
              competitionName: data.competition.name,
              records: officialRecords,
            })}
          />
        ) : null}
      </div>

      {error ? (
        <p className="text-sm text-amber-700 dark:text-amber-400">{error}</p>
      ) : null}

      {officialRecords.length === 0 ? (
        <p className="text-muted-foreground">
          Todavía no se ha batido ningún récord WR, NAR, NR o SR en esta
          competencia.
        </p>
      ) : (
        <RecordsTable competitionId={competitionId} records={officialRecords} />
      )}

      {unofficialFemaleRecords.length > 0 ? (
        <div className="space-y-3 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-medium text-muted-foreground">
              Récords femeniles
            </h3>
            <LiveShareButton
              competitionId={competitionId}
              path="records"
              title="Récords femeniles"
              filename={`${competitionId}-female-records`}
              card={buildFemaleRecordsShareCard({
                competitionName: data.competition.name,
                records: unofficialFemaleRecords,
              })}
            />
          </div>
          <RecordsTable
            competitionId={competitionId}
            records={unofficialFemaleRecords}
          />
        </div>
      ) : null}
    </div>
  );
}
