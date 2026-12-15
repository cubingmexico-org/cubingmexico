import { CompetitorCompetitionCard } from "@/components/competitor-competition-card";
import type { CompetedCompetition } from "@/db/queries";

const emptyStateConfig = {
  upcoming: {
    icon: "📅",
    title: "No hay competencias próximas",
    description:
      "No tienes competencias próximas con resultados en Cubing México.",
  },
  ongoing: {
    icon: "🎯",
    title: "No hay competencias en curso",
    description: "No hay competencias activas en este momento.",
  },
  past: {
    icon: "📚",
    title: "No hay competencias pasadas",
    description:
      "Aún no aparecen competencias en las que hayas competido en Cubing México.",
  },
};

export function CompetitorCompetitionList({
  competitions,
  status,
  claimTokenById,
}: {
  competitions: CompetedCompetition[];
  status: "upcoming" | "ongoing" | "past";
  claimTokenById: Map<string, string>;
}) {
  if (!competitions.length) {
    const config = emptyStateConfig[status];
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed bg-muted/20 py-16">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted text-4xl">
          {config.icon}
        </div>
        <h3 className="text-xl font-semibold">{config.title}</h3>
        <p className="mt-2 max-w-sm text-center text-sm text-muted-foreground">
          {config.description}
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {competitions.map((competition) => (
        <CompetitorCompetitionCard
          key={competition.id}
          competition={competition}
          status={status}
          claimToken={claimTokenById.get(competition.id) ?? null}
        />
      ))}
    </div>
  );
}
