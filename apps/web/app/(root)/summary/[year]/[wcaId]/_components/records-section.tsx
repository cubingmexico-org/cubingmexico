import { SrByEventTable } from "../../../_components/sr-by-event-table";
import { Stat } from "../../../_components/summary-stat";
import type { AnnualSummary } from "../_lib/queries";
import { SectionHeading } from "./section-heading";

export function RecordsSection({
  pronoun,
  records,
}: {
  pronoun: string;
  records: AnnualSummary["records"];
}) {
  const recordsTotal = records.wr + records.nar + records.nr + records.sr;

  if (recordsTotal <= 0) return null;

  return (
    <section className="space-y-3">
      <SectionHeading
        title="Récords"
        payload={{
          kind: "records",
          wr: records.wr,
          nar: records.nar,
          nr: records.nr,
          sr: records.sr,
          topSrEvents: records.byEventSr
            .map((row) => ({
              eventId: row.eventId,
              name: row.eventName,
              count: row.single + row.average,
            }))
            .filter((row) => row.count > 0)
            .sort((a, b) => b.count - a.count)
            .slice(0, 6),
        }}
      />
      <p className="text-muted-foreground text-sm sm:text-base">
        {pronoun} consiguió <Stat>{records.wr}</Stat> WR,{" "}
        <Stat>{records.nar}</Stat> NAR, <Stat>{records.nr}</Stat> NR y{" "}
        <Stat>{records.sr}</Stat> SR.
      </p>
      {records.byEventSr.length > 0 && (
        <SrByEventTable rows={records.byEventSr} />
      )}
    </section>
  );
}
