import { ClipboardList, Clock, Utensils } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import { eventIdFromActivityCode } from "./format";

export function AssignmentEventIcon({
  activityCode,
  name,
  className,
}: {
  activityCode: string;
  name?: string;
  className?: string;
}) {
  const eventId = eventIdFromActivityCode(activityCode);

  if (eventId) {
    return (
      <span
        className={cn(
          "cubing-icon text-xl leading-none",
          `event-${eventId}`,
          className,
        )}
        title={name ?? eventId}
        role="img"
        aria-label={name ?? eventId}
      />
    );
  }

  const lower = activityCode.toLowerCase();
  const Icon = lower.includes("lunch")
    ? Utensils
    : lower.includes("registration") || lower.includes("checkin")
      ? ClipboardList
      : Clock;

  return (
    <Icon
      className={cn("size-5 text-muted-foreground", className)}
      aria-hidden
    />
  );
}
