import { describe, expect, it } from "vitest";
import {
  toOddsCsv,
  toOddsExportRows,
  type OddsExportRow,
} from "@/lib/odds-export";

const baseRow: OddsExportRow = {
  rank: 1,
  wcaId: "2018SANT01",
  name: "Santiago, Ana",
  winProbability: 0.25,
  podiumProbability: 0.6,
  expectedRank: 1.8,
  weightedMean: 9.5,
  sampleSize: 12,
};

describe("toOddsCsv", () => {
  it("writes a header and one line per row", () => {
    const csv = toOddsCsv([baseRow]);
    const [header, line] = csv.split("\n");
    expect(header).toBe(
      "rank,wca_id,name,win_probability,podium_probability,expected_rank,weighted_mean,sample_size",
    );
    expect(line).toBe('1,2018SANT01,"Santiago, Ana",0.25,0.6,1.8,9.5,12');
  });

  it("escapes quotes and leaves empty cells for missing means", () => {
    const csv = toOddsCsv([
      { ...baseRow, name: 'Say "hi"', weightedMean: null },
    ]);
    expect(csv.split("\n")[1]).toBe(
      '1,2018SANT01,"Say ""hi""",0.25,0.6,1.8,,12',
    );
  });
});

describe("toOddsExportRows", () => {
  it("converts timed means from centiseconds to seconds", () => {
    const rows = toOddsExportRows(
      [
        {
          id: "2018SANT01",
          name: "Ana",
          winProbability: 0.5,
          podiumProbability: 1,
          expectedRank: 1,
          weightedMean: 950,
          sampleSize: 5,
        },
      ] as never,
      false,
    );
    expect(rows[0]).toMatchObject({ rank: 1, weightedMean: 9.5 });
  });

  it("keeps FMC means as move counts", () => {
    const rows = toOddsExportRows(
      [
        {
          id: "2018SANT01",
          name: "Ana",
          winProbability: 0.5,
          podiumProbability: 1,
          expectedRank: 1,
          weightedMean: 27.5,
          sampleSize: 3,
        },
      ] as never,
      true,
    );
    expect(rows[0]?.weightedMean).toBe(27.5);
  });
});
