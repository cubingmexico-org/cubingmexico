import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/tabs";
import {
  getCompetitionsCompetedByUser,
  getParticipationSharesByCompetitionIds,
} from "@/db/queries";
import { CompetitorCompetitionList } from "@/components/competitor-competition-list";
import { requireSessionUser } from "@/lib/design-access";
import { unauthorized } from "next/navigation";

function toDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
  }).format(date);
}

export default async function CompetitorPage(): Promise<React.JSX.Element> {
  const user = await requireSessionUser();
  if (!user?.wcaId) {
    unauthorized();
  }

  const competitions = await getCompetitionsCompetedByUser(user.wcaId);
  const claimTokenById = await getParticipationSharesByCompetitionIds(
    competitions.map((c) => c.id),
  );

  const todayStr = toDateKey(new Date());

  const upcomingCompetitions = competitions.filter(
    (competition) => toDateKey(competition.startDate) > todayStr,
  );
  const onGoingCompetitions = competitions.filter((competition) => {
    const start = toDateKey(competition.startDate);
    const end = toDateKey(competition.endDate);
    return start <= todayStr && end >= todayStr;
  });
  const pastCompetitions = competitions.filter(
    (competition) => toDateKey(competition.endDate) < todayStr,
  );

  return (
    <main className="min-h-[calc(100vh-4rem)]">
      <div className="relative overflow-hidden bg-linear-to-b from-primary/5 via-primary/10 to-background py-16 sm:py-20">
        <div className="absolute inset-0 bg-grid-slate-900/[0.04] bg-size-[20px_20px]" />
      </div>

      <div className="container mx-auto px-4 py-8">
        <Tabs defaultValue="past" className="w-full">
          <TabsList className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-muted p-1 text-muted-foreground">
            <TabsTrigger
              value="upcoming"
              className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
            >
              <span className="hidden sm:inline">📅</span>
              Próximas
              <span className="ml-1.5 rounded-full bg-green-500/10 px-2 py-0.5 text-xs font-semibold text-green-600 dark:text-green-400">
                {upcomingCompetitions.length}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="ongoing"
              className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
            >
              <span className="hidden sm:inline">🎯</span>
              En Curso
              <span className="ml-1.5 rounded-full bg-blue-500/10 px-2 py-0.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                {onGoingCompetitions.length}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="past"
              className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
            >
              <span className="hidden sm:inline">📚</span>
              Pasadas
              <span className="ml-1.5 rounded-full bg-slate-500/10 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                {pastCompetitions.length}
              </span>
            </TabsTrigger>
          </TabsList>
          <TabsContent value="upcoming" className="mt-8">
            <CompetitorCompetitionList
              competitions={upcomingCompetitions}
              status="upcoming"
              claimTokenById={claimTokenById}
            />
          </TabsContent>
          <TabsContent value="ongoing" className="mt-8">
            <CompetitorCompetitionList
              competitions={onGoingCompetitions}
              status="ongoing"
              claimTokenById={claimTokenById}
            />
          </TabsContent>
          <TabsContent value="past" className="mt-8">
            <CompetitorCompetitionList
              competitions={pastCompetitions}
              status="past"
              claimTokenById={claimTokenById}
            />
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
