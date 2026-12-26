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
import { liveCompetitorHref } from "@/lib/competitor-person-id";
import { getRecentLiveRecords } from "@/lib/recent-records";
import { LiveRegion } from "./live-region";
import { LiveResultValue } from "./live-result-value";

export async function LiveRecentRecords() {
  const records = await getRecentLiveRecords();

  if (records.length === 0) {
    return null;
  }

  return (
    <section className="mt-10 space-y-4" aria-labelledby="live-recent-records">
      <div className="space-y-1">
        <h2 id="live-recent-records" className="text-lg font-semibold">
          Récords recientes
        </h2>
        <p className="text-sm text-muted-foreground">
          Récords nacionales, continentales, mundiales, estatales y femeniles
          registrados en vivo en competencias recientes de México.
        </p>
      </div>

      <div className="overflow-x-auto rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Evento</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Marca</TableHead>
              <TableHead>Competidor</TableHead>
              <TableHead>Región</TableHead>
              <TableHead>Competencia</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.map((entry) => {
              const name =
                entry.competitor?.name ??
                `Registrant ${entry.result.registration_id}`;

              return (
                <TableRow
                  key={`${entry.competitionId}-${entry.roundId}-${entry.result.result_id}-${entry.resultType}`}
                >
                  <TableCell className="whitespace-nowrap">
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
                      <LiveResultValue
                        eventId={entry.eventId}
                        value={entry.value}
                        type={entry.resultType}
                      />
                    </RecordValue>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {entry.competitor ? (
                      <Link
                        href={liveCompetitorHref(
                          entry.competitionId,
                          entry.competitor,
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
                  <TableCell className="whitespace-nowrap">
                    <LiveRegion
                      countryIso2={entry.competitor?.country_iso2}
                      stateId={entry.competitor?.stateId}
                      stateName={entry.competitor?.stateName}
                    />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Link
                      href={`/${entry.competitionId}/records`}
                      prefetch={false}
                      className="text-sm hover:underline"
                    >
                      {entry.competitionName}
                    </Link>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
