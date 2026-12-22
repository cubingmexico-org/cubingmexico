import { describe, expect, it } from "vitest";
import {
  buildOverlayData,
  buildWinShareData,
} from "@/components/charts/overlay-chart-data";

describe("buildOverlayData", () => {
  it("aligns bins from several competitors on one value axis", () => {
    const rows = buildOverlayData([
      {
        id: "A",
        name: "Ana",
        bins: [
          { value: 900, probability: 0.5 },
          { value: 1000, probability: 0.5 },
        ],
      },
      {
        id: "B",
        name: "Bruno",
        bins: [{ value: 1000, probability: 1 }],
      },
    ]);

    expect(rows).toEqual([
      { value: 900, A: 50, B: 0 },
      { value: 1000, A: 50, B: 100 },
    ]);
  });

  it("returns no rows when there are no bins", () => {
    expect(buildOverlayData([{ id: "A", name: "Ana", bins: [] }])).toEqual([]);
  });
});

describe("buildWinShareData", () => {
  it("keeps the top competitors and groups the rest", () => {
    const results = Array.from({ length: 10 }, (_, i) => ({
      name: `P${i}`,
      winProbability: i === 0 ? 0.5 : 0.05,
    }));
    const slices = buildWinShareData(results, 8);

    expect(slices[0]).toEqual({ name: "P0", value: 50 });
    expect(slices.at(-1)?.name).toBe("Resto");
    expect(slices).toHaveLength(9);
  });

  it("omits zero-probability slices", () => {
    const slices = buildWinShareData([
      { name: "Ana", winProbability: 1 },
      { name: "Bruno", winProbability: 0 },
    ]);
    expect(slices).toEqual([{ name: "Ana", value: 100 }]);
  });
});
