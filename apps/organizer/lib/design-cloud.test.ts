import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("swr", () => ({
  mutate: vi.fn(async () => undefined),
}));

const { loadCompetitionDesign, saveCompetitionDesign } =
  await import("./design-cloud");

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe("saveCompetitionDesign", () => {
  it("posts a default name without prompting", async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        {
          design: {
            id: "d1",
            name: "Podio",
            competitionId: "Comp2026",
            module: "certificate_podium",
          },
        },
        { status: 201 },
      ),
    );

    const result = await saveCompetitionDesign({
      competitionId: "Comp2026",
      module: "certificate_podium",
      json: { content: [] },
    });

    expect(result.created).toBe(true);
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]?.body))).toMatchObject(
      {
        name: "Podio",
        competitionId: "Comp2026",
        module: "certificate_podium",
        json: { content: [] },
      },
    );
  });
});

describe("loadCompetitionDesign", () => {
  it("loads the single competition design", async () => {
    fetchMock.mockImplementation(async (url) => {
      if (String(url).includes("?")) {
        return Response.json({
          designs: [
            {
              id: "d1",
              name: "Podio",
              competitionId: "Comp2026",
              module: "certificate_podium",
            },
          ],
        });
      }
      return Response.json({
        design: {
          id: "d1",
          name: "Podio",
          json: { content: [1] },
        },
      });
    });

    await expect(
      loadCompetitionDesign({
        competitionId: "Comp2026",
        module: "certificate_podium",
      }),
    ).resolves.toEqual({
      id: "d1",
      name: "Podio",
      json: { content: [1] },
    });
  });

  it("errors when there is no saved design", async () => {
    fetchMock.mockResolvedValue(Response.json({ designs: [] }));

    await expect(
      loadCompetitionDesign({
        competitionId: "Comp2026",
        module: "badges",
      }),
    ).rejects.toThrow("Aún no hay un diseño guardado");
  });
});
