import { cn } from "@workspace/ui/lib/utils";
import type { LiveAdvancementStatus } from "@/lib/live/format";

export function livePlaceCellClassName(
  status: LiveAdvancementStatus,
  className?: string,
): string {
  return cn(
    "tabular-nums font-medium",
    status === "provisional" &&
      "rounded-md bg-amber-400 px-2 py-0.5 text-amber-950",
    status === "confirmed" &&
      "rounded-md bg-emerald-500 px-2 py-0.5 text-emerald-950",
    className,
  );
}

export function LiveAdvancementNote({
  count,
  provisional,
  className,
}: {
  count: number;
  provisional: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <span
        className={cn(
          "inline-block size-2.5 rounded-sm",
          provisional ? "bg-amber-400" : "bg-emerald-500",
        )}
        aria-hidden
      />
      {provisional
        ? `Avanzan ${count} (provisional)`
        : `Avanzan ${count} a la siguiente ronda`}
    </span>
  );
}
