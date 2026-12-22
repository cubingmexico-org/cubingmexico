import { ArrowDown, ArrowUp, Minus } from "lucide-react";

interface RankChangeBadgeProps {
  /** Positive = improved rank (e.g. from #10 to #7 => +3); negative = dropped; null = new */
  change: number | null | undefined;
  isNew?: boolean;
}

export function RankChangeBadge({
  change,
  isNew = false,
}: RankChangeBadgeProps) {
  if (isNew) {
    return (
      <span
        className="inline-flex items-center rounded bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400"
        title="Nuevo en el ranking"
      >
        NEW
      </span>
    );
  }

  if (change == null || change === 0) {
    return (
      <span
        className="inline-flex items-center text-muted-foreground"
        title="Sin cambio"
        aria-label="Sin cambio"
      >
        <Minus className="size-3" />
      </span>
    );
  }

  if (change > 0) {
    return (
      <span
        className="inline-flex items-center gap-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400"
        title={`Subió ${change} ${change === 1 ? "posición" : "posiciones"}`}
      >
        <ArrowUp className="size-3" />
        {change}
      </span>
    );
  }

  const dropped = Math.abs(change);
  return (
    <span
      className="inline-flex items-center gap-0.5 text-xs font-medium text-rose-600 dark:text-rose-400"
      title={`Bajó ${dropped} ${dropped === 1 ? "posición" : "posiciones"}`}
    >
      <ArrowDown className="size-3" />
      {dropped}
    </span>
  );
}
