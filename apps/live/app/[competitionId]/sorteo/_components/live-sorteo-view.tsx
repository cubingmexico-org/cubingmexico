"use client";

import { useCallback, useEffect, useState } from "react";
import type { LiveCheckInPayload } from "@/lib/build-check-in-payload";
import { useVisiblePoll } from "../../../_components/use-visible-poll";
import { LiveGiveaway } from "./live-giveaway";

export function LiveSorteoView({
  competitionId,
  initial,
}: {
  competitionId: string;
  initial: LiveCheckInPayload;
}) {
  const [data, setData] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setData(initial);
    setError(null);
  }, [initial]);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/live/${encodeURIComponent(competitionId)}/check-in`,
        { cache: "no-store" },
      );
      if (!response.ok) {
        setError("No se pudo actualizar el sorteo.");
        return;
      }
      const json = (await response.json()) as {
        success: boolean;
        data?: LiveCheckInPayload;
      };
      if (json.success && json.data) {
        setData(json.data);
        setError(null);
      }
    } catch {
      setError("No se pudo actualizar el sorteo.");
    }
  }, [competitionId]);

  useVisiblePoll(refresh);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Sorteo</h2>
        <p className="text-sm text-muted-foreground">
          {data.canManage
            ? "Arma la lista con el registro, elige competidores o staff y proyecta la ruleta."
            : "Solo organizadores y delegados pueden hacer sorteos."}
        </p>
      </div>

      {error ? (
        <p className="text-sm text-amber-700 dark:text-amber-400">{error}</p>
      ) : null}

      {data.canManage ? (
        <LiveGiveaway
          competitionName={data.competition.name}
          persons={data.giveawayPersons ?? []}
        />
      ) : null}
    </div>
  );
}
