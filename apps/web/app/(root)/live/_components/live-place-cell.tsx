import { cn } from "@workspace/ui/lib/utils";
import type { LiveAdvancementStatus, LiveMedalPlace } from "@/lib/live/format";

/** Full-cell fill for the place column (not a pill badge). */
export function livePlaceCellClassName({
  advancement,
  medal,
  className,
}: {
  advancement?: LiveAdvancementStatus;
  medal?: LiveMedalPlace | null;
  className?: string;
}): string {
  return cn(
    "text-center tabular-nums font-medium",
    medal === 1 && "bg-amber-400 text-amber-950",
    medal === 2 && "bg-zinc-300 text-zinc-900",
    medal === 3 && "bg-orange-400 text-orange-950",
    !medal && advancement === "provisional" && "bg-amber-400 text-amber-950",
    !medal && advancement === "confirmed" && "bg-emerald-500 text-emerald-950",
    className,
  );
}

export function LiveAdvancementNote({
  count,
  className,
}: {
  count: number;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <span
        className="inline-block size-2.5 rounded-sm bg-emerald-500"
        aria-hidden
      />
      Avanzan {count} a la siguiente ronda
    </span>
  );
}
