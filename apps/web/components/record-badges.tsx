import type { ReactNode } from "react";
import { cn } from "@workspace/ui/lib/utils";

/** Solid WCA Live–style chips (PR blue superscript, not muted outline pills). */
export function recordBadgeClass(type: string | null | undefined): string {
  if (type === "WR") {
    return "bg-red-600 text-white";
  }
  if (type === "NAR") {
    return "bg-orange-500 text-white";
  }
  if (type === "NR") {
    return "bg-green-600 text-white";
  }
  if (type === "SR") {
    return "bg-violet-600 text-white";
  }
  if (type === "PR") {
    return "bg-sky-600 text-white";
  }
  return "";
}

const STRONGER_THAN_PR = new Set(["WR", "NAR", "NR", "SR"]);

/**
 * Drop PR when a stronger tag is already shown (SR/NR/NAR/WR imply a PR).
 */
export function visibleRecordTags(
  regional?: string | null,
  state?: string | null,
): string[] {
  const tags = [regional, state].filter((tag): tag is string => Boolean(tag));
  const hasStronger = tags.some((tag) => STRONGER_THAN_PR.has(tag));
  return hasStronger ? tags.filter((tag) => tag !== "PR") : tags;
}

function BadgeChip({ tag }: { tag: string }) {
  return (
    <span
      className={cn(
        "rounded-sm px-0.5 text-[0.625rem] font-bold leading-none tracking-wide",
        recordBadgeClass(tag),
      )}
    >
      {tag}
    </span>
  );
}

/** WCA regional / PR tag plus Cubing México state record tag. */
export function RecordBadges({
  regional,
  state,
  className,
  placement = "inline",
}: {
  regional?: string | null;
  state?: string | null;
  className?: string;
  /** `corner` = WCA Live superscript on the result value. */
  placement?: "inline" | "corner";
}) {
  const tags = visibleRecordTags(regional, state);
  if (tags.length === 0) return null;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5",
        placement === "corner" && "absolute top-0 right-0 -translate-y-1/3",
        className,
      )}
    >
      {tags.map((tag) => (
        <BadgeChip key={tag} tag={tag} />
      ))}
    </span>
  );
}

/**
 * Result value with WCA Live–style corner record tags.
 * Always reserves a right gutter so times stay column-aligned with or without tags.
 */
export function RecordValue({
  children,
  regional,
  state,
  className,
}: {
  children: ReactNode;
  regional?: string | null;
  state?: string | null;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative inline-block pr-5 text-right font-semibold tabular-nums",
        className,
      )}
    >
      {children}
      <RecordBadges regional={regional} state={state} placement="corner" />
    </span>
  );
}
