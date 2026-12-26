export type LiveCompetitionTab = {
  key: string;
  href: string;
  /** Pathname that marks the tab active. */
  path: string;
  label: string;
};

export function liveCompetitionTabs(
  competitionId: string,
  canManage = false,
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
      key: "registro",
      href: `${base}/registro`,
      path: `${base}/registro`,
      label: "Registro",
    },
    ...(canManage
      ? [
          {
            key: "sorteo",
            href: `${base}/sorteo`,
            path: `${base}/sorteo`,
            label: "Sorteo",
          },
        ]
      : []),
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

export function isLiveCompetitionTabActive(
  pathname: string,
  tab: LiveCompetitionTab,
): boolean {
  if (tab.key === "rounds") {
    // Rondas is active on the competition root and on round detail pages.
    if (pathname === tab.path) return true;
    return pathname.startsWith(`${tab.path}/rounds/`);
  }
  return pathname === tab.path || pathname.startsWith(`${tab.path}/`);
}
