import type { ReactNode } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import type { AnnualSummary } from "../[year]/[wcaId]/_lib/queries";
import type { TeamAnnualSummary } from "../team/[year]/[stateId]/_lib/queries";
import { SectionHeading } from "../[year]/[wcaId]/_components/section-heading";
import type { SectionSharePayload } from "../[year]/[wcaId]/_lib/section-share";
import { SummaryKinchChart } from "./summary-kinch-chart";
import { AccentCell } from "./summary-stat";

export function KinchSorSection({
  description,
  beforeLabel,
  year,
  kinchSor,
  sharePayload = null,
}: {
  description: ReactNode;
  beforeLabel: ReactNode;
  year: number;
  kinchSor:
    | AnnualSummary["kinchSor"]
    | TeamAnnualSummary["members"]["kinchSor"];
  sharePayload?: SectionSharePayload | null;
}) {
  const beforeLabelText =
    typeof beforeLabel === "string" ? beforeLabel : `≤${year - 1}`;

  return (
    <section className="space-y-3">
      <SectionHeading title="Kinch y Sum of Ranks" payload={sharePayload} />
      <p className="text-muted-foreground text-sm sm:text-base">
        {description}
      </p>
      <SummaryKinchChart
        beforeLabel={beforeLabelText}
        year={year}
        kinchBefore={kinchSor.kinchBefore}
        kinchAfter={kinchSor.kinchAfter}
      />
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Métrica</TableHead>
              <TableHead className="text-center">{beforeLabel}</TableHead>
              <TableHead className="text-center">{year}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Kinch overall</TableCell>
              <TableCell className="text-center">
                {kinchSor.kinchBefore.toFixed(2)}
              </TableCell>
              <AccentCell>{kinchSor.kinchAfter.toFixed(2)}</AccentCell>
            </TableRow>
            <TableRow>
              <TableCell>Sum of Ranks (single)</TableCell>
              <TableCell className="text-center">
                {kinchSor.sorSingleBefore}
              </TableCell>
              <AccentCell>{kinchSor.sorSingleAfter}</AccentCell>
            </TableRow>
            <TableRow>
              <TableCell>Sum of Ranks (average)</TableCell>
              <TableCell className="text-center">
                {kinchSor.sorAverageBefore}
              </TableCell>
              <AccentCell>{kinchSor.sorAverageAfter}</AccentCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
