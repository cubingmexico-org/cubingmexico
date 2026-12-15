import { beforeEach, describe, expect, it, vi } from "vitest";

const competedRows = vi.fn();
const shareRows = vi.fn();

vi.mock("@workspace/db", () => ({
  db: {
    select: (fields?: unknown) => {
      if (
        fields &&
        typeof fields === "object" &&
        "token" in (fields as object)
      ) {
        return {
          from: () => ({
            where: async () => shareRows(),
          }),
        };
      }
      return {
        from: () => ({
          innerJoin: () => ({
            where: () => ({
              groupBy: () => ({
                orderBy: async () => competedRows(),
              }),
            }),
          }),
        }),
      };
    },
  },
}));

const {
  getCompetitionsCompetedByUser,
  getParticipationSharesByCompetitionIds,
} = await import("./queries");

beforeEach(() => {
  competedRows.mockReset();
  shareRows.mockReset();
});

describe("getCompetitionsCompetedByUser", () => {
  it("returns an empty list without a WCA id", async () => {
    await expect(getCompetitionsCompetedByUser("")).resolves.toEqual([]);
    expect(competedRows).not.toHaveBeenCalled();
  });

  it("returns distinct competitions with results", async () => {
    const rows = [
      {
        id: "MexicoOpen2024",
        name: "Mexico Open 2024",
        cityName: "CDMX",
        startDate: new Date("2024-06-01"),
        endDate: new Date("2024-06-02"),
        logo: null,
        cancelled: false,
      },
    ];
    competedRows.mockResolvedValue(rows);

    await expect(getCompetitionsCompetedByUser("2015LOPE01")).resolves.toEqual(
      rows,
    );
    expect(competedRows).toHaveBeenCalled();
  });
});

describe("getParticipationSharesByCompetitionIds", () => {
  it("returns an empty map for no competition ids", async () => {
    await expect(getParticipationSharesByCompetitionIds([])).resolves.toEqual(
      new Map(),
    );
    expect(shareRows).not.toHaveBeenCalled();
  });

  it("maps competition ids to claim tokens", async () => {
    shareRows.mockResolvedValue([
      { competitionId: "MexicoOpen2024", token: "tok-a" },
      { competitionId: "Other2023", token: "tok-b" },
    ]);

    const map = await getParticipationSharesByCompetitionIds([
      "MexicoOpen2024",
      "Other2023",
    ]);

    expect(map.get("MexicoOpen2024")).toBe("tok-a");
    expect(map.get("Other2023")).toBe("tok-b");
  });
});
