"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { State } from "@workspace/db/schema";
import { StateLabel } from "@workspace/shared/components/state-flag";
import { StateSelector as SharedStateSelector } from "@/components/state-selector";
import { useRankingLinkQuery } from "@/components/ranking-category-toggle";

interface StateSelectorProps {
  states: State[];
  stateId: string;
  stateName: string;
  rankType: "single" | "average";
}

export function StateSelector({
  states,
  stateId,
  stateName,
  rankType,
}: StateSelectorProps) {
  const router = useRouter();
  const query = useRankingLinkQuery();

  return (
    <SharedStateSelector
      states={states}
      trigger={<StateLabel stateId={stateId} stateName={stateName} />}
      isSelected={(state) => stateId === state.id}
      onSelect={(state) => router.push(`/sosr/${state.id}/${rankType}${query}`)}
      buttonSize="sm"
      buttonClassName="w-full"
      popoverContentClassName="w-fit p-0"
    />
  );
}
