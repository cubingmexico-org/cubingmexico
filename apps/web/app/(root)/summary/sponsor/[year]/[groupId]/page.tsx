import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { cacheLife, cacheTag } from "next/cache";
import { GROUP_ID_REGEX } from "@/lib/groups";
import { getGroupInfo } from "@/app/(root)/groups/_lib/queries";
import { SummaryLoading } from "../../../_components/summary-loading";
import { canAccessAnnualSummary } from "../../../_lib/summary-access";
import { getGroupAnnualSummary } from "../../../community/[year]/[groupId]/_lib/queries";
import { CommunityAnnualSummaryView } from "../../../community/[year]/[groupId]/_components/community-annual-summary-view";

type Props = {
  params: Promise<{ year: string; groupId: string }>;
};

function parseYear(raw: string): number | null {
  if (!/^\d{4}$/.test(raw)) return null;
  const year = Number(raw);
  if (year < 2003 || year > 2100) return null;
  return year;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!(await canAccessAnnualSummary())) {
    return {
      title: "Resumen no encontrado | Cubing México",
      robots: { index: false, follow: false },
    };
  }

  const { year: yearRaw, groupId } = await params;
  const year = parseYear(yearRaw);
  const info = GROUP_ID_REGEX.test(groupId)
    ? await getGroupInfo(groupId)
    : null;

  if (!info || info.kind !== "sponsor" || year === null) {
    return {
      title: "Resumen no encontrado | Cubing México",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: `Resumen anual ${year} de ${info.name} | Cubing México`,
    description: `Resumen anual ${year} de ${info.name}: actividad, podios, récords y más.`,
    robots: { index: false, follow: false },
  };
}

async function SponsorSummaryPageContent({
  year,
  groupId,
}: {
  year: number;
  groupId: string;
}) {
  "use cache";
  cacheLife("days");
  cacheTag(`group-summary-page-sponsor-${year}-${groupId}`);

  const summary = await getGroupAnnualSummary(groupId, year, "sponsor");
  if (!summary) {
    notFound();
  }

  return <CommunityAnnualSummaryView summary={summary} />;
}

async function SponsorSummaryPage({ params }: Props) {
  if (!(await canAccessAnnualSummary())) {
    notFound();
  }

  const { year: yearRaw, groupId } = await params;
  const year = parseYear(yearRaw);

  if (year === null || !GROUP_ID_REGEX.test(groupId)) {
    notFound();
  }

  return <SponsorSummaryPageContent year={year} groupId={groupId} />;
}

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<SummaryLoading />}>
      <SponsorSummaryPage params={params} />
    </Suspense>
  );
}
