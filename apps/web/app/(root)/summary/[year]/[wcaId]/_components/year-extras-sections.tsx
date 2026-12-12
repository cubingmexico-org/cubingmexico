import type { ReactNode } from "react";
import { AchievementsGrid } from "@/components/achievements-grid";
import type { AchievementUnlock } from "@/lib/achievements/types";
import { Stat } from "../../../_components/summary-stat";
import type { AnnualSummary } from "../_lib/queries";
import { SectionHeading } from "./section-heading";

export function FirstsSection({
  year,
  pronoun,
  firsts,
  achievements,
}: {
  year: number;
  pronoun: string;
  firsts: AnnualSummary["firsts"];
  achievements: AchievementUnlock[];
}) {
  const returned = achievements.find((a) => a.id === "return_from_hiatus");
  const firstWin = achievements.some((a) => a.id === "first_win");
  const firstNr = achievements.some((a) => a.id === "first_nr");
  const firstSr = achievements.some((a) => a.id === "first_sr");

  const parts: string[] = [];
  if (firsts.isDebutYear) {
    parts.push("debutó en competencias WCA");
  }
  if (firsts.isFirstPodiumYear) {
    parts.push("consiguió su primer podio oficial");
  }
  if (firstWin) {
    parts.push("ganó su primera competencia");
  }
  if (firstNr) {
    parts.push("consiguió su primer récord nacional");
  }
  if (firstSr) {
    parts.push("consiguió su primer récord estatal");
  }
  if (returned?.meta?.yearsAway) {
    parts.push(
      `regresó tras ${returned.meta.yearsAway.toLocaleString("es-MX")} años sin competir`,
    );
  }

  if (parts.length === 0) return null;

  return (
    <section className="space-y-3">
      <SectionHeading
        title="Primeras veces"
        payload={{
          kind: "firsts",
          isDebutYear: firsts.isDebutYear,
          isFirstPodiumYear: firsts.isFirstPodiumYear,
          year,
        }}
      />
      <p className="text-muted-foreground text-sm sm:text-base">
        En {year}, {pronoun.toLowerCase()}{" "}
        {parts.length === 1
          ? parts[0]
          : `${parts.slice(0, -1).join(", ")} y ${parts.at(-1)}`}
        .
      </p>
    </section>
  );
}

const YEAR_LIST_CATEGORIES = new Set(["milestone", "role"]);

export function AchievementsSection({
  year,
  achievements,
}: {
  year: number;
  achievements: AchievementUnlock[];
}) {
  const unlocks = achievements.filter((a) =>
    YEAR_LIST_CATEGORIES.has(a.category),
  );
  if (unlocks.length === 0) return null;

  return (
    <AchievementsGrid
      unlocks={unlocks}
      title="Logros del año"
      description={`Hitos y roles desbloqueados en ${year}`}
    />
  );
}

export function NemesisSection({
  year,
  pronoun,
  nemesis,
}: {
  year: number;
  pronoun: string;
  nemesis: AnnualSummary["nemesis"];
}) {
  if (nemesis.slotCountAfter <= 0 && nemesis.slotCountBefore <= 0) return null;

  const beforeLabel =
    nemesis.before == null
      ? "—"
      : String(nemesis.before.toLocaleString("es-MX"));
  const afterLabel =
    nemesis.after == null ? "—" : String(nemesis.after.toLocaleString("es-MX"));

  let narrative: ReactNode = null;
  if (nemesis.after === 0 && nemesis.slotCountAfter > 0) {
    narrative = (
      <>
        {" "}
        Al cierre de {year}, {pronoun.toLowerCase()} quedó{" "}
        <Stat>sin némesis</Stat>.
      </>
    );
  } else if (
    nemesis.before != null &&
    nemesis.after != null &&
    nemesis.after < nemesis.before
  ) {
    narrative = (
      <>
        {" "}
        Bajó de <Stat>{nemesis.before}</Stat> a <Stat>{nemesis.after}</Stat>{" "}
        némesis durante el año.
      </>
    );
  } else if (
    nemesis.before != null &&
    nemesis.after != null &&
    nemesis.after > nemesis.before
  ) {
    narrative = (
      <>
        {" "}
        Subió de <Stat>{nemesis.before}</Stat> a <Stat>{nemesis.after}</Stat>{" "}
        némesis durante el año.
      </>
    );
  }

  return (
    <section className="space-y-3">
      <SectionHeading
        title="Némesis"
        payload={{
          kind: "nemesis",
          before: nemesis.before,
          after: nemesis.after,
          slotCountAfter: nemesis.slotCountAfter,
        }}
      />
      <p className="text-muted-foreground text-sm sm:text-base">
        Némesis oficiales al inicio de {year}: <Stat>{beforeLabel}</Stat>
        {" → "}
        al final: <Stat>{afterLabel}</Stat>.{narrative}
      </p>
    </section>
  );
}
