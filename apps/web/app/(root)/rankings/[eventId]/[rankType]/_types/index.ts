export interface Rank {
  personId: string;
  countryRank: number;
  stateRank: number | null;
  femaleCountryRank: number | null;
  femaleStateRank: number | null;
  best: number;
  name: string | null;
  state: string | null;
  gender: string | null;
}

export type RankSingle = Rank;
