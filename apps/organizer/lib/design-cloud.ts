import type { DesignModule } from "@workspace/db/schema";
import { mutate as globalMutate } from "swr";
import type { DesignListItem } from "@/lib/design-schemas";

type DesignsResponse = {
  designs: DesignListItem[];
};

type DesignDetailResponse = {
  design: DesignListItem & { json: unknown };
};

const DEFAULT_DESIGN_NAME: Record<DesignModule, string> = {
  certificate_podium: "Podio",
  certificate_participation: "Participación",
  badges: "Gafetes",
};

async function readJson<T>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

function revalidateCompetitionDesigns(competitionId: string): Promise<unknown> {
  return globalMutate(
    (key) =>
      typeof key === "string" &&
      key.startsWith(
        `/api/designs?competitionId=${encodeURIComponent(competitionId)}`,
      ),
  );
}

/** Upsert the single competition design for this module (no name prompt). */
export async function saveCompetitionDesign(args: {
  competitionId: string;
  module: DesignModule;
  json: unknown;
}): Promise<{ created: boolean; design: DesignListItem }> {
  const res = await fetch("/api/designs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: DEFAULT_DESIGN_NAME[args.module],
      competitionId: args.competitionId,
      module: args.module,
      json: args.json,
      ownerScope: "user",
      isPublic: false,
      schemaVersion: 1,
    }),
  });

  const body = await readJson<{
    error?: string;
    design?: DesignListItem;
  }>(res);

  if (!res.ok || !body.design) {
    throw new Error(body.error || "No se pudo guardar");
  }

  await revalidateCompetitionDesigns(args.competitionId);
  return { created: res.status === 201, design: body.design };
}

/** Load the single competition design for this module, if any. */
export async function loadCompetitionDesign(args: {
  competitionId: string;
  module: DesignModule;
}): Promise<{ id: string; name: string; json: unknown }> {
  const listRes = await fetch(
    `/api/designs?competitionId=${encodeURIComponent(args.competitionId)}&module=${args.module}`,
  );
  const listBody = await readJson<DesignsResponse & { error?: string }>(
    listRes,
  );
  if (!listRes.ok) {
    throw new Error(listBody.error || "No se pudo cargar");
  }

  const existing = listBody.designs[0];
  if (!existing) {
    throw new Error("Aún no hay un diseño guardado para esta competencia.");
  }

  const detailRes = await fetch(`/api/designs/${existing.id}`);
  const detailBody = await readJson<DesignDetailResponse & { error?: string }>(
    detailRes,
  );
  if (!detailRes.ok || !detailBody.design) {
    throw new Error(detailBody.error || "No se pudo cargar");
  }

  return {
    id: detailBody.design.id,
    name: detailBody.design.name,
    json: detailBody.design.json,
  };
}

export { revalidateCompetitionDesigns, DEFAULT_DESIGN_NAME };
