import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { Badge } from "@workspace/ui/components/badge";
import { formatDate } from "@/lib/utils";
import { StateLabel } from "@workspace/shared/components/state-flag";
import type { PersonUpcomingCompetition } from "../_lib/upcoming-competitions";

type PersonUpcomingCompetitionsTabProps = {
  competitions: PersonUpcomingCompetition[];
};

export function PersonUpcomingCompetitionsTab({
  competitions,
}: PersonUpcomingCompetitionsTabProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Próximas competencias
          <Badge variant="secondary">{competitions.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {competitions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Esta persona no está inscrita en competencias próximas en México.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Ciudad</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {competitions.map((competition) => (
                  <TableRow key={competition.id}>
                    <TableCell className="whitespace-nowrap">
                      {formatDate(competition.startDate, competition.endDate)}
                    </TableCell>
                    <TableCell>
                      <Link
                        prefetch={false}
                        className="font-medium text-link hover:text-link/80"
                        href={`/competitions/${competition.id}`}
                      >
                        {competition.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      {competition.cityName || (
                        <span className="text-muted-foreground font-thin">
                          N/A
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {competition.stateName ? (
                        <StateLabel
                          stateId={competition.stateId}
                          stateName={competition.stateName}
                        />
                      ) : (
                        <span className="text-muted-foreground font-thin">
                          N/A
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
