import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/tabs";
import { Badge } from "@workspace/ui/components/badge";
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
          <TabsList className="h-11 w-full">
            <TabsTrigger value="upcoming">
              <span className="hidden sm:inline">📅</span>
              Próximas
              <Badge className="ml-1.5 rounded-full bg-green-500/10 font-semibold text-green-600 dark:text-green-400">
                {upcomingCompetitions.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="ongoing">
              <span className="hidden sm:inline">🎯</span>
              En Curso
              <Badge className="ml-1.5 rounded-full bg-blue-500/10 font-semibold text-blue-600 dark:text-blue-400">
                {onGoingCompetitions.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="past">
              <span className="hidden sm:inline">📚</span>
              Pasadas
              <Badge className="ml-1.5 rounded-full bg-slate-500/10 font-semibold text-slate-600 dark:text-slate-400">
                {pastCompetitions.length}
              </Badge>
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
