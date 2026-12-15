import { db } from "@workspace/db";
import { design, type DesignModule } from "@workspace/db/schema";
import { and, desc, eq, inArray } from "drizzle-orm";

type DesignRow = typeof design.$inferSelect;

/**
 * Keep a single competition-scoped design per module: update the newest row
 * and delete any older duplicates.
 */
export async function upsertCompetitionDesign(args: {
  competitionId: string;
  userId: string;
  module: DesignModule;
  name: string;
  schemaVersion: number;
  json: Record<string, unknown>;
}): Promise<{ row: DesignRow; created: boolean }> {
  const existing = await db
    .select()
    .from(design)
    .where(
      and(
        eq(design.competitionId, args.competitionId),
        eq(design.module, args.module),
      ),
    )
    .orderBy(desc(design.updatedAt));

  const now = new Date();

  if (existing.length === 0) {
    const [row] = await db
      .insert(design)
      .values({
        id: crypto.randomUUID(),
        name: args.name,
        competitionId: args.competitionId,
        userId: args.userId,
        module: args.module,
        schemaVersion: args.schemaVersion,
        json: args.json,
        isPublic: false,
        ownerScope: "user",
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    if (!row) {
      throw new Error("Failed to create design");
    }

    return { row, created: true };
  }

  const [keep, ...extras] = existing;
  const [row] = await db
    .update(design)
    .set({
      name: args.name,
      json: args.json,
      userId: args.userId,
      schemaVersion: args.schemaVersion,
      isPublic: false,
      updatedAt: now,
    })
    .where(eq(design.id, keep!.id))
    .returning();

  if (!row) {
    throw new Error("Failed to update design");
  }

  if (extras.length > 0) {
    await db.delete(design).where(
      inArray(
        design.id,
        extras.map((extra) => extra.id),
      ),
    );
  }

  return { row, created: false };
}
