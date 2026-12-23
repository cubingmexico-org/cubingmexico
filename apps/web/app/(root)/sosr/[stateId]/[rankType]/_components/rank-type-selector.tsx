"use client";

import * as React from "react";
import { RankTypeSelector as SharedRankTypeSelector } from "@/components/rank-type-selector";
import { useRankingLinkQuery } from "@/components/ranking-category-toggle";

interface RankTypeSelectorProps extends React.HTMLAttributes<HTMLDivElement> {
  stateId: string;
  selectedRankType: "single" | "average";
  className?: string;
}

export function RankTypeSelector({
  stateId,
  selectedRankType,
  className,
  ...props
}: RankTypeSelectorProps) {
  const query = useRankingLinkQuery();
  return (
    <SharedRankTypeSelector
      selectedRankType={selectedRankType}
      hrefSingle={`/sosr/${stateId}/single${query}`}
      hrefAverage={`/sosr/${stateId}/average${query}`}
      className={className}
      {...props}
    />
  );
}
