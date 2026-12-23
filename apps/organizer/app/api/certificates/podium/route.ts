import { getWCIFByCompetitionId } from "@/db/queries";
import {
  buildPodiums,
  type PodiumFilter,
} from "@/lib/certificates/podium-data";
import { podiumRequestSchema } from "@/lib/certificates/requests";
import { getCertificatePodiumsFromResults } from "@/lib/certificates/results-fallback";
import {
  assertManagesCompetition,
  requireSessionUser,
} from "@/lib/design-access";
import {
  getAuthorizedWcif,
  requireWcaAccessToken,
  WCA_TOKEN_ERROR,
} from "@/lib/wca-wcif";
import type { WCIF } from "@/types/wcif";
import { resolveNewcomerCriteria } from "@workspace/shared/newcomers";
import { podiumReferenceDate } from "@workspace/shared/podium";
import { birthdatesByRegistrantId } from "@workspace/shared/wcif-persons";

function newcomerCriteria(wcif: WCIF) {
  return resolveNewcomerCriteria(
    wcif.id,
    wcif.schedule.startDate,
    wcif.persons.map((person) => person.wcaId),
  );
}

export async function POST(request: Request): Promise<Response> {
  const user = await requireSessionUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = podiumRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  const {
    competitionId,
    filterByCountry,
    country,
    template,
    round,
    minAge,
    maxAge,
  } = parsed.data;
  const roundSource = template === "general" ? "final" : round;

  const filter: PodiumFilter = {
    country: filterByCountry ? country : undefined,
    gender: template === "female" ? "f" : undefined,
  };

  if (template === "age") {
    if (minAge === undefined || maxAge === undefined) {
      return Response.json({ error: "Invalid request" }, { status: 400 });
    }

    const access = await assertManagesCompetition(user.id, competitionId);
    if (!access.ok) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const referenceDate = podiumReferenceDate(access.competition.end_date);
    if (!referenceDate) {
      return Response.json(
        { error: "La competencia no tiene fecha de término." },
        { status: 400 },
      );
    }

    let token: string;
    try {
      token = await requireWcaAccessToken();
    } catch {
      return Response.json({ error: WCA_TOKEN_ERROR }, { status: 401 });
    }

    let authorizedWcif;
    try {
      authorizedWcif = await getAuthorizedWcif(competitionId, token);
    } catch (error) {
      return Response.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "No se pudo cargar el WCIF autorizado",
        },
        { status: 502 },
      );
    }

    filter.age = {
      min: minAge,
      max: maxAge,
      birthdates: birthdatesByRegistrantId(authorizedWcif),
      referenceDate,
    };

    return Response.json(buildPodiums(authorizedWcif, filter, roundSource));
  }

  const wcif = await getWCIFByCompetitionId({ competitionId });
  if (wcif) {
    if (template === "newcomer") {
      filter.newcomer = await newcomerCriteria(wcif);
    }
    return Response.json(buildPodiums(wcif, filter, roundSource));
  }

  // Neon has no newcomers / country ISO2 — those filters need WCIF.
  if (template === "newcomer" || filter.country) {
    return Response.json([]);
  }

  const podiums = await getCertificatePodiumsFromResults(competitionId, {
    gender: filter.gender,
    round: roundSource,
  });
  return Response.json(podiums);
}
