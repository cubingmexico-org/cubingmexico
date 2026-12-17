import { eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { certificateShare } from "@workspace/db/schema";
import { getCompetitionById, getWCIFByCompetitionId } from "@/db/queries";
import {
  parseShareJson,
  renderClaimPdf,
} from "@/lib/certificates/render-claim-pdf";
import { getCertificateParticipantsFromResults } from "@/lib/certificates/results-fallback";
import { isSavedDocumentFile } from "@/components/editor/saved-document";
import { requireSessionUser } from "@/lib/design-access";
import { getLatestCompetitionDesignJson } from "@/lib/design-queries";

export const maxDuration = 60;

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> },
): Promise<Response> {
  const user = await requireSessionUser();
  if (!user?.wcaId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dispositionParam = new URL(request.url).searchParams.get("disposition");
  const contentDisposition =
    dispositionParam === "inline" ? "inline" : "attachment";

  const { token } = await context.params;
  if (!token || token.length > 64) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const [share] = await db
    .select()
    .from(certificateShare)
    .where(eq(certificateShare.token, token))
    .limit(1);

  if (!share) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const parsedShareJson = parseShareJson(share.json);
  if (!parsedShareJson) {
    return Response.json(
      { error: "El diseño publicado no es válido" },
      { status: 500 },
    );
  }

  let shareJson = parsedShareJson;
  if (!shareJson.background) {
    const savedDesignJson = await getLatestCompetitionDesignJson(
      share.competitionId,
      share.module,
    );
    if (isSavedDocumentFile(savedDesignJson) && savedDesignJson.background) {
      shareJson = { ...shareJson, background: savedDesignJson.background };
    }
  }

  const competition = await getCompetitionById({ id: share.competitionId });
  if (!competition) {
    return Response.json(
      { error: "No se encontró la competencia" },
      { status: 404 },
    );
  }

  const wcif = await getWCIFByCompetitionId({
    competitionId: share.competitionId,
  });

  let participants;
  if (!wcif) {
    participants = await getCertificateParticipantsFromResults(
      share.competitionId,
    );
    if (participants.length === 0) {
      return Response.json(
        {
          error:
            "No hay WCIF ni resultados en Cubing México para generar el certificado.",
        },
        { status: 502 },
      );
    }
  }

  try {
    const result = await renderClaimPdf({
      competition,
      wcif,
      participants,
      subject: user.wcaId,
      shareJson,
    });

    if (!result.ok) {
      if (result.reason === "not_in_competition") {
        return Response.json(
          {
            error:
              "No apareces como competidor en esta competencia, así que no hay certificado para ti.",
          },
          { status: 403 },
        );
      }
      if (result.reason === "no_participation_results") {
        return Response.json(
          {
            error:
              "Aún no hay resultados de participación disponibles para generar tu certificado.",
          },
          { status: 404 },
        );
      }
      return Response.json(
        { error: "No se pudo generar el certificado" },
        { status: 500 },
      );
    }

    return new Response(new Uint8Array(result.pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${contentDisposition}; filename="${result.filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("claim pdf render failed", error);
    return Response.json(
      { error: "No se pudo generar el certificado" },
      { status: 500 },
    );
  }
}
