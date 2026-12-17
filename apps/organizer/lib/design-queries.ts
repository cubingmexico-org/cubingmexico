import { and, desc, eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { design, type DesignModule } from "@workspace/db/schema";

/** Fetch the latest cloud-saved design JSON for a competition and module, if any. */
export async function getLatestCompetitionDesignJson(
  competitionId: string,
  module: DesignModule,
): Promise<unknown | null> {
  const [row] = await db
    .select({ json: design.json })
    .from(design)
    .where(
      and(eq(design.competitionId, competitionId), eq(design.module, module)),
    )
    .orderBy(desc(design.updatedAt))
    .limit(1);

  return row?.json ?? null;
}
