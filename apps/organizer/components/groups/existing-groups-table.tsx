import type { LocatedActivity } from "@/lib/groups/wcif-schedule";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";

function formatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-MX", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ExistingGroupsTable({ groups }: { groups: LocatedActivity[] }) {
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead className="px-3">Grupo</TableHead>
            <TableHead className="px-3">Sala</TableHead>
            <TableHead className="px-3">Horario</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {groups.map((group) => (
            <TableRow key={group.activity.id}>
              <TableCell className="px-3">{group.activity.name}</TableCell>
              <TableCell className="px-3">{group.roomName}</TableCell>
              <TableCell className="px-3 tabular-nums">
                {formatTime(group.activity.startTime)} –{" "}
                {formatTime(group.activity.endTime)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
