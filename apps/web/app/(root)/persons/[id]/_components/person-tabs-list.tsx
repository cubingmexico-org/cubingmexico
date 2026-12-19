"use client";

import { useEffect, useRef } from "react";
import { TabsList, TabsTrigger } from "@workspace/ui/components/tabs";
import { cn } from "@workspace/ui/lib/utils";

const triggerClassName = "flex-1 shrink-0 px-3";

export function PersonTabsList({
  activeTab,
  showRecordsTab,
  showChampionshipPodiumsTab,
  showStaffCompetitionsTab,
  showUpcomingTab,
  showUnofficialTab,
  showAchievementsTab,
  showGoalsTab,
}: {
  activeTab: string;
  showRecordsTab: boolean;
  showChampionshipPodiumsTab: boolean;
  showStaffCompetitionsTab: boolean;
  showUpcomingTab: boolean;
  showUnofficialTab: boolean;
  showAchievementsTab: boolean;
  showGoalsTab: boolean;
}) {
  const listRef = useRef<HTMLDivElement>(null);

  // Keep the active tab visible when the list overflows horizontally.
  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>('[data-state="active"]');
    if (!list || !active) return;
    const listRect = list.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    if (activeRect.left < listRect.left) {
      list.scrollBy({
        left: activeRect.left - listRect.left - 8,
        behavior: "smooth",
      });
    } else if (activeRect.right > listRect.right) {
      list.scrollBy({
        left: activeRect.right - listRect.right + 8,
        behavior: "smooth",
      });
    }
  }, [activeTab]);

  return (
    <TabsList
      ref={listRef}
      className={cn(
        // Single row that scrolls horizontally instead of overflowing the page.
        "h-10 w-full max-w-full justify-start gap-1 overflow-x-auto overflow-y-hidden",
        "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
      )}
    >
      <TabsTrigger className={triggerClassName} value="results-by-event">
        Resultados
      </TabsTrigger>
      <TabsTrigger className={triggerClassName} value="results-chart">
        Gráfica
      </TabsTrigger>
      {showRecordsTab && (
        <TabsTrigger className={triggerClassName} value="records">
          Récords
        </TabsTrigger>
      )}
      <TabsTrigger className={triggerClassName} value="pr-streaks">
        Rachas
      </TabsTrigger>
      <TabsTrigger className={triggerClassName} value="podiums">
        Podios
      </TabsTrigger>
      {showChampionshipPodiumsTab && (
        <TabsTrigger className={triggerClassName} value="championship-podiums">
          Podios en Campeonatos
        </TabsTrigger>
      )}
      {showAchievementsTab && (
        <TabsTrigger className={triggerClassName} value="achievements">
          Logros
        </TabsTrigger>
      )}
      {showGoalsTab && (
        <TabsTrigger className={triggerClassName} value="goals">
          Metas
        </TabsTrigger>
      )}
      <TabsTrigger className={triggerClassName} value="nemesis">
        Némesis
      </TabsTrigger>
      <TabsTrigger className={triggerClassName} value="map">
        Mapa
      </TabsTrigger>
      {showStaffCompetitionsTab && (
        <TabsTrigger className={triggerClassName} value="staff-competitions">
          Organización
        </TabsTrigger>
      )}
      {showUpcomingTab && (
        <TabsTrigger className={triggerClassName} value="upcoming">
          Próximas
        </TabsTrigger>
      )}
      {showUnofficialTab && (
        <TabsTrigger className={triggerClassName} value="unofficial">
          No oficiales
        </TabsTrigger>
      )}
    </TabsList>
  );
}
