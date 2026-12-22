"use client";

import * as React from "react";
import { RankTypeSelector as SharedRankTypeSelector } from "@/components/rank-type-selector";
import {
  createSerializer,
  parseAsArrayOf,
  parseAsBoolean,
  parseAsString,
  parseAsStringEnum,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";
import { person } from "@workspace/db/schema";
import { RANKING_CATEGORIES } from "@/lib/search-params";

const searchParams = {
  name: parseAsString.withDefault(""),
  state: parseAsArrayOf(parseAsString).withDefault([]),
  gender: parseAsArrayOf(
    parseAsStringEnum(person.gender.enumValues),
  ).withDefault([]),
  deprecated: parseAsBoolean.withDefault(false),
  ranking: parseAsStringLiteral(RANKING_CATEGORIES).withDefault("general"),
};
const serialize = createSerializer(searchParams);

interface RankTypeSelectorProps extends React.HTMLAttributes<HTMLDivElement> {
  selectedRankType: "single" | "average";
  className?: string;
}

export function RankTypeSelector({
  selectedRankType,
  className,
  ...props
}: RankTypeSelectorProps) {
  const [{ name, state, gender, deprecated, ranking }] =
    useQueryStates(searchParams);
  const hrefSingle = serialize(`/sor/single`, {
    name,
    state,
    gender,
    deprecated,
    ranking: ranking === "general" ? null : ranking,
  });
  const hrefAverage = serialize(`/sor/average`, {
    name,
    state,
    gender,
    deprecated,
    ranking: ranking === "general" ? null : ranking,
  });

  return (
    <SharedRankTypeSelector
      selectedRankType={selectedRankType}
      hrefSingle={hrefSingle}
      hrefAverage={hrefAverage}
      className={className}
      {...props}
    />
  );
}
