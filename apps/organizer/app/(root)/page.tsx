import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/tabs";
import { Badge } from "@workspace/ui/components/badge";
import "@cubing/icons";
import { getCompetitionLogosByIds } from "@/db/queries";
import { CompetitionList } from "@/components/competition-list";
import { getManagedCompetitionsForRequest } from "@/lib/managed-competitions";
import { redirect, unauthorized } from "next/navigation";

export default async function Page(): Promise<React.JSX.Element> {
  const managed = await getManagedCompetitionsForRequest();
  if (!managed.ok) {
    unauthorized();
  }

  const competitions = managed.competitions;
  if (competitions.length === 0) {
    redirect("/competitor");
  }

  const logoById = await getCompetitionLogosByIds(
    competitions.map((c) => c.id),
  );

  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
  }).format(new Date());

  const upcomingCompetitions = competitions.filter(
    (competition) => competition.start_date > todayStr,
  );
  const onGoingCompetitions = competitions.filter(
    (competition) =>
      competition.start_date <= todayStr && competition.end_date >= todayStr,
  );
  const pastCompetitions = competitions.filter(
    (competition) => competition.end_date < todayStr,
  );

  return (
    <main className="min-h-[calc(100vh-4rem)]">
      <div className="relative overflow-hidden bg-linear-to-b from-primary/5 via-primary/10 to-background py-16 sm:py-20">
        <div className="absolute inset-0 bg-grid-slate-900/[0.04] bg-size-[20px_20px]" />
      </div>

      <div className="container mx-auto px-4 py-8">
        <Tabs defaultValue="upcoming" className="w-full">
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
            <CompetitionList
              competitions={upcomingCompetitions}
              status="upcoming"
              logoById={logoById}
            />
          </TabsContent>
          <TabsContent value="ongoing" className="mt-8">
            <CompetitionList
              competitions={onGoingCompetitions}
              status="ongoing"
              logoById={logoById}
            />
          </TabsContent>
          <TabsContent value="past" className="mt-8">
            <CompetitionList
              competitions={pastCompetitions}
              status="past"
              logoById={logoById}
            />
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
