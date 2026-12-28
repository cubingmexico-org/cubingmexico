"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs";
import {
  isLiveCompetitionTabActive,
  liveCompetitionTabs,
} from "./live-competition-tab-list";

export {
  liveCompetitionTabs,
  type LiveCompetitionTab,
} from "./live-competition-tab-list";

export function LiveCompetitionTabs({
  competitionId,
  canManage = false,
}: {
  competitionId: string;
  canManage?: boolean;
}) {
  const pathname = usePathname() || "";
  const tabs = liveCompetitionTabs(competitionId, canManage);
  const activeTab =
    tabs.find((tab) => isLiveCompetitionTabActive(pathname, tab))?.key ??
    "rounds";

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
