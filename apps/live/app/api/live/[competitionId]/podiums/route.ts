import { type NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { WCA_TOKEN_ERROR } from "@workspace/shared/wca-wcif";
import {
  classicWcaLiveResponse,
  competitionNotFoundResponse,
  invalidCompetitionIdResponse,
  isValidCompetitionId,
  liveUpstreamErrorResponse,
} from "@/lib/api-guard";
import type { LivePodiumRoundSource } from "@/lib/aggregate";
import { getAuthorizedBirthdates } from "@/lib/authorized-birthdates";
import { canManageCheckIn } from "@/lib/check-in-access";
import { buildLivePodiumsPayload } from "@/lib/build-podiums-payload";
import { liveCacheHeaders } from "@/lib/cache-headers";
import type { LiveCompetitionMeta } from "@/lib/types";
import { getPublicWcif } from "@/lib/public-wcif";
import { fetchLiveCompetitionMeta } from "@/lib/wca";
import {
  parsePodiumQuery,
  podiumReferenceDate,
} from "@workspace/shared/podium";
import type { PodiumFilter } from "@/lib/podium-filters";

type RouteContext = {
  params: Promise<{ competitionId: string }>;
};

/** Age podiums use birthdates, so they must never be stored by a CDN or browser cache. */
const PRIVATE_NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

function privateJson(
  body: Record<string, unknown>,
  status: number,
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: PRIVATE_NO_STORE_HEADERS,
  });
}

async function agePodiumResponse(
  competitionId: string,
  meta: LiveCompetitionMeta,
  variant: { minAge: number; maxAge: number; round: LivePodiumRoundSource },
): Promise<NextResponse> {
  const publicWcif = await getPublicWcif(competitionId).catch(() => null);
  const access = await canManageCheckIn(publicWcif);
  if (!access.allowed) {
    return access.userId
      ? privateJson(
          {
            success: false,
            message:
              "Solo organizadores y delegados pueden ver los podios por edad.",
          },
          403,
        )
      : privateJson(
          {
            success: false,
            message: "Inicia sesión para ver los podios por edad.",
          },
          401,
        );
  }

  const referenceDate = podiumReferenceDate(meta.endDate);
  if (!referenceDate) {
    return privateJson(
      {
        success: false,
        message: "La competencia no tiene fecha de fin para calcular la edad.",
      },
      400,
    );
  }

  let birthdates: Map<number, string>;
  try {
    birthdates = await getAuthorizedBirthdates(competitionId);
  } catch (error) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : "No se pudo cargar el WCIF autorizado.";
    return privateJson(
      { success: false, message },
      error instanceof Error && error.message === WCA_TOKEN_ERROR ? 401 : 502,
    );
  }

  const filter: PodiumFilter = {
    kind: "age",
    min: variant.minAge,
    max: variant.maxAge,
    birthdates,
    referenceDate,
  };
  const data = await buildLivePodiumsPayload(
    competitionId,
    meta,
    filter,
    variant.round,
  );
  return NextResponse.json(
    { success: true, data },
    { headers: PRIVATE_NO_STORE_HEADERS },
  );
}

export async function GET(
  request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  await connection();

  const { competitionId } = await context.params;
  if (!isValidCompetitionId(competitionId)) {
    return invalidCompetitionIdResponse();
  }

  const query = parsePodiumQuery(request.nextUrl.searchParams);
  if (!query.ok) {
    return NextResponse.json(
      { success: false, message: query.message },
      { status: 400 },
    );
  }

  try {
    const meta = await fetchLiveCompetitionMeta(competitionId);

    if (!meta) {
      return competitionNotFoundResponse();
    }

    const classic = classicWcaLiveResponse(competitionId, meta);
    if (classic) return classic;

    const { variant } = query;
    if (variant.kind === "age") {
      return await agePodiumResponse(competitionId, meta, variant);
    }

    const filter: PodiumFilter | undefined =
      variant.kind === "female"
        ? { kind: "female" }
        : variant.kind === "newcomer"
          ? { kind: "newcomer" }
          : undefined;
    const roundSource: LivePodiumRoundSource =
      variant.kind === "general" ? "final" : variant.round;
    const data = await buildLivePodiumsPayload(
      competitionId,
      meta,
      filter,
      roundSource,
    );

    return NextResponse.json(
      { success: true, data },
      { headers: liveCacheHeaders(meta) },
    );
  } catch (error) {
    return liveUpstreamErrorResponse(error, "Error fetching live podiums");
  }
}
