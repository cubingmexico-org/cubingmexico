import { cn } from "@workspace/ui/lib/utils";
import { assignmentCodeLabel } from "@workspace/shared/wcif-schedule";
import { assignmentRoleKind, type AssignmentRoleKind } from "./format";

const ROLE_STYLES: Record<AssignmentRoleKind, string> = {
  competitor: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  judge:
    "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  scrambler:
    "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300",
  runner:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  other: "border-border bg-muted text-muted-foreground",
};

export const ROLE_DOT_STYLES: Record<AssignmentRoleKind, string> = {
  competitor: "bg-sky-500",
  judge: "bg-amber-500",
  scrambler: "bg-violet-500",
  runner: "bg-emerald-500",
  other: "bg-muted-foreground",
};

export function AssignmentRoleBadge({
  code,
  className,
}: {
  code: string;
  className?: string;
}) {
  const kind = assignmentRoleKind(code);
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium",
        ROLE_STYLES[kind],
        className,
      )}
    >
      <span
        aria-hidden
        className={cn("size-1.5 rounded-full", ROLE_DOT_STYLES[kind])}
      />
      {assignmentCodeLabel(code)}
    </span>
  );
}
