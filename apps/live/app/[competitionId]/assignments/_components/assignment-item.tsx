import { Armchair, MapPin } from "lucide-react";
import { Badge } from "@workspace/ui/components/badge";
import { cn } from "@workspace/ui/lib/utils";
import { AssignmentEventIcon } from "./assignment-event-icon";
import { AssignmentRoleBadge } from "./assignment-role-badge";
import { formatAssignmentClock, type AssignmentRow } from "./format";

export function AssignmentItem({
  row,
  className,
}: {
  row: AssignmentRow;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-lg px-3 py-2.5",
        row.orphan ? "bg-destructive/5" : "bg-muted/40",
        className,
      )}
    >
      <div className="w-14 shrink-0 tabular-nums">
        <div className="text-sm font-semibold">
          {formatAssignmentClock(row.startTime)}
        </div>
        {row.endTime ? (
          <div className="text-xs text-muted-foreground">
            {formatAssignmentClock(row.endTime)}
          </div>
        ) : null}
      </div>

      <div className="flex size-7 shrink-0 items-center justify-center">
        <AssignmentEventIcon
          activityCode={row.activityCode}
          name={row.activityName}
        />
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-medium leading-snug">
            {row.activityName}
          </span>
          {row.groupNumber != null ? (
            <Badge
              variant="outline"
              className="bg-background px-1.5 text-muted-foreground"
            >
              Grupo {row.groupNumber}
            </Badge>
          ) : null}
          {row.orphan ? (
            <Badge variant="destructive">Sin actividad</Badge>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
          <AssignmentRoleBadge code={row.assignmentCode} />
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5" aria-hidden />
            {row.roomName}
          </span>
          {row.stationNumber != null ? (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Armchair className="size-3.5" aria-hidden />
              Estación {row.stationNumber}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
