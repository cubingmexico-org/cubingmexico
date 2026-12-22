import type { ReactNode } from "react";
import { cn } from "@workspace/ui/lib/utils";

/** Solid WCA Live–style chips for official tags; muted outline pills for unofficial FNR/FSR. */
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
  if (type === "FNR") {
    return "border border-green-600/35 bg-green-500/10 text-green-700 dark:border-green-400/35 dark:text-green-400 font-medium";
  }
  if (type === "FSR") {
    return "border border-violet-600/35 bg-violet-500/10 text-violet-700 dark:border-violet-400/35 dark:text-violet-400 font-medium";
  }
  return "";
}

const OFFICIAL_TAGS = new Set(["WR", "NAR", "NR", "SR"]);
const UNOFFICIAL_FEMALE_TAGS = new Set(["FNR", "FSR"]);

/**
 * Drop PR and unofficial female tags (FNR/FSR) when an official tag
 * (SR/NR/NAR/WR) is already shown, and drop PR when FNR/FSR is shown
 * since a personal record is implied.
 */
export function visibleRecordTags(
  regional?: string | null,
  state?: string | null,
  female?: string | null,
): string[] {
  const tags = [regional, state, female].filter((tag): tag is string =>
    Boolean(tag),
  );
  const hasOfficial = tags.some((tag) => OFFICIAL_TAGS.has(tag));
  if (hasOfficial) {
    return tags.filter(
      (tag) => tag !== "PR" && !UNOFFICIAL_FEMALE_TAGS.has(tag),
    );
  }
  const hasFemaleRecord = tags.some((tag) => UNOFFICIAL_FEMALE_TAGS.has(tag));
  if (hasFemaleRecord) {
    return tags.filter((tag) => tag !== "PR");
  }
  return tags;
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

/** WCA regional / PR tag, Cubing México state record tag, and unofficial FNR/FSR tag. */
export function RecordBadges({
  regional,
  state,
  female,
  className,
  placement = "inline",
}: {
  regional?: string | null;
  state?: string | null;
  female?: string | null;
  className?: string;
  /** `corner` = WCA Live superscript on the result value. */
  placement?: "inline" | "corner";
}) {
  const tags = visibleRecordTags(regional, state, female);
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
  female,
  className,
}: {
  children: ReactNode;
  regional?: string | null;
  state?: string | null;
  female?: string | null;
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
      <RecordBadges
        regional={regional}
        state={state}
        female={female}
        placement="corner"
      />
    </span>
  );
}
