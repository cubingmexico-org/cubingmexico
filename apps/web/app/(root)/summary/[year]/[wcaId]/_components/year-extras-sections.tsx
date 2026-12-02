import type { ReactNode } from "react";
import { Stat } from "../../../_components/summary-stat";
import type { AnnualSummary } from "../_lib/queries";
import { SectionHeading } from "./section-heading";

export function FirstsSection({
  year,
  pronoun,
  firsts,
}: {
  year: number;
  pronoun: string;
  firsts: AnnualSummary["firsts"];
}) {
  if (!firsts.isDebutYear && !firsts.isFirstPodiumYear) return null;

  const parts: string[] = [];
  if (firsts.isDebutYear) {
    parts.push("debutó en competencias WCA");
  }
  if (firsts.isFirstPodiumYear) {
    parts.push("consiguió su primer podio oficial");
  }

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
        En {year}, {pronoun.toLowerCase()} {parts.join(" y ")}.
      </p>
    </section>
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
