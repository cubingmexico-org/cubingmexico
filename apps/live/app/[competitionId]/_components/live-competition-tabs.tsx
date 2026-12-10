"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs";

export type LiveCompetitionTab = {
  key: string;
  href: string;
  /** Pathname that marks the tab active. */
  path: string;
  label: string;
};

export function liveCompetitionTabs(
  competitionId: string,
): LiveCompetitionTab[] {
  const base = `/${competitionId}`;
  return [
    { key: "rounds", href: base, path: base, label: "Rondas" },
    {
      key: "schedule",
      href: `${base}/schedule`,
      path: `${base}/schedule`,
      label: "Programa",
    },
    {
      key: "assignments",
      href: `${base}/assignments`,
      path: `${base}/assignments`,
      label: "Asignaciones",
    },
    {
      key: "check-in",
      href: `${base}/check-in`,
      path: `${base}/check-in`,
      label: "Check-in",
    },
    {
      key: "podiums",
      href: `${base}/podiums`,
      path: `${base}/podiums`,
      label: "Podios",
    },
    {
      key: "records",
      href: `${base}/records`,
      path: `${base}/records`,
      label: "Récords",
    },
    {
      key: "stats",
      href: `${base}/stats`,
      path: `${base}/stats`,
      label: "Estadísticas",
    },
    {
      key: "competitors",
      href: `${base}/competitors`,
      path: `${base}/competitors`,
      label: "Competidores",
    },
  ];
}

function isTabActive(pathname: string, tab: LiveCompetitionTab): boolean {
  if (tab.key === "rounds") {
    // Rondas is active on the competition root and on round detail pages.
    if (pathname === tab.path) return true;
    return pathname.startsWith(`${tab.path}/rounds/`);
  }
  return pathname === tab.path || pathname.startsWith(`${tab.path}/`);
}

export function LiveCompetitionTabs({
  competitionId,
}: {
  competitionId: string;
}) {
  const pathname = usePathname() || "";
  const tabs = liveCompetitionTabs(competitionId);
  const activeTab =
    tabs.find((tab) => isTabActive(pathname, tab))?.key ?? "rounds";

  return (
    <Tabs value={activeTab} className="w-full overflow-x-auto">
      <TabsList className="w-max">
        {tabs.map((tab) => (
          <TabsTrigger key={tab.key} value={tab.key} asChild>
            <Link href={tab.href} prefetch={false}>
              {tab.label}
            </Link>
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
