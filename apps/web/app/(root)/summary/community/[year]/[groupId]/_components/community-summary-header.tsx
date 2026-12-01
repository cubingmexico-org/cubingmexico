import Link from "next/link";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar";
import { groupHref, groupKindLabel, groupSummaryHref } from "@/lib/groups";
import { Stat } from "../../../../_components/summary-stat";
import { SummaryYearNav } from "../../../../_components/summary-year-nav";
import { teamInitials } from "../../../../_lib/format";
import type { CommunityAnnualSummary } from "../_lib/queries";

export function CommunitySummaryHeader({
  summary,
}: {
  summary: CommunityAnnualSummary;
}) {
  const { group, year, availableYears } = summary;
  const href = groupHref(group.kind, group.id);

  return (
    <div className="min-w-0 space-y-3 text-center">
      <Link
        href={href}
        prefetch={false}
        className="mx-auto inline-flex"
        aria-label={`Ver ${group.name}`}
      >
        <Avatar className="size-20 sm:size-24 border-2 border-border shadow-sm">
          <AvatarImage src={group.image ?? undefined} alt={group.name} />
          <AvatarFallback className="text-lg font-semibold">
            {teamInitials(group.name, group.id.slice(0, 3))}
          </AvatarFallback>
        </Avatar>
      </Link>
      <h1 className="text-2xl font-bold wrap-break-word sm:text-3xl">
        <Link
          href={href}
          prefetch={false}
          className="text-link hover:text-link/80"
        >
          {group.name}
        </Link>
        {` — Resumen anual `}
        <Stat>{year}</Stat>
      </h1>
      <p className="text-sm text-muted-foreground">
        {group.regionLabel ? (
          <>
            {group.regionLabel}
            {" · "}
          </>
        ) : null}
        <Link
          href={href}
          prefetch={false}
          className="text-primary hover:underline"
        >
          Ver {groupKindLabel(group.kind).toLowerCase()}
        </Link>
      </p>
      <SummaryYearNav
        year={year}
        availableYears={availableYears}
        href={(availableYear) =>
          groupSummaryHref(group.kind, availableYear, group.id)
        }
      />
    </div>
  );
}
