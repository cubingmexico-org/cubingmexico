import { describe, expect, it, vi } from "vitest";
import type { StoredCheckInStatus } from "./check-in";
import {
  buildGiveawayRoster,
  giveawayAudiencePersons,
  giveawayPoolPersons,
  pickRandomIndex,
  presetGiveawayIds,
  selectedGiveawayPersons,
  type GiveawayPerson,
} from "./giveaway";

function competing(
  id: number,
  name: string,
  extra: Record<string, unknown> = {},
) {
  return {
    name,
    wcaUserId: id,
    wcaId: `2020TEST${String(id).padStart(2, "0")}`,
    registrantId: id,
    countryIso2: "MX",
    registration: { isCompeting: true, eventIds: ["333"] },
    assignments: [],
    ...extra,
  };
}

const wcif = {
  persons: [
    competing(1, "Ana", { roles: ["staff-judge"] }),
    competing(2, "Beto", { roles: ["organizer"] }),
    competing(3, "Carla", { roles: ["competitor"] }),
    competing(4, "Diego", { roles: ["delegate", "staff-scrambler"] }),
    {
      name: "Eva Staff",
      wcaUserId: 5,
      wcaId: "2019STAFF01",
      registrantId: null,
      countryIso2: "MX",
      roles: ["staff-runner"],
    },
    {
      name: "Fer Organizer",
      wcaUserId: 6,
      wcaId: "2018ORGA01",
      registrantId: null,
      countryIso2: "MX",
      roles: ["organizer"],
    },
    {
      name: "Gina Volunteer",
      wcaUserId: 7,
      wcaId: null,
      registrantId: null,
      countryIso2: "MX",
      roles: [],
    },
    competing(8, "Hugo", {
      registration: { isCompeting: false },
      roles: ["staff-other"],
    }),
  ],
};

function person(
  partial: Partial<GiveawayPerson> & Pick<GiveawayPerson, "wcaUserId" | "name">,
): GiveawayPerson {
  return {
    wcaId: null,
    registrantId: partial.wcaUserId,
    countryIso2: "MX",
    status: "pending",
    isCompeting: true,
    isOrganizerOrDelegate: false,
    hasExplicitStaffRole: false,
    ...partial,
  };
}

describe("buildGiveawayRoster", () => {
  it("includes competing registrants and non-competing official roles", () => {
    const roster = buildGiveawayRoster(wcif, new Map());
    expect(roster.map((p) => p.name)).toEqual([
      "Ana",
      "Beto",
      "Carla",
      "Diego",
      "Eva Staff",
      "Fer Organizer",
      "Hugo",
    ]);
    expect(roster.find((p) => p.name === "Ana")).toMatchObject({
      isCompeting: true,
      hasExplicitStaffRole: true,
      isOrganizerOrDelegate: false,
    });
    expect(roster.find((p) => p.name === "Eva Staff")).toMatchObject({
      isCompeting: false,
      registrantId: null,
      hasExplicitStaffRole: true,
    });
    expect(roster.find((p) => p.name === "Gina Volunteer")).toBeUndefined();
  });

  it("uses stored check-in statuses, defaulting to pending", () => {
    const statuses = new Map<number, StoredCheckInStatus>([
      [1, "present"],
      [5, "absent"],
    ]);
    const roster = buildGiveawayRoster(wcif, statuses);
    expect(roster.find((p) => p.wcaUserId === 1)?.status).toBe("present");
    expect(roster.find((p) => p.wcaUserId === 5)?.status).toBe("absent");
    expect(roster.find((p) => p.wcaUserId === 3)?.status).toBe("pending");
  });
});

describe("giveawayAudiencePersons", () => {
  const roster = buildGiveawayRoster(wcif, new Map());

  it("keeps competing registrants for the competitor audience", () => {
    expect(
      giveawayAudiencePersons(roster, "competitors").map((p) => p.name),
    ).toEqual(["Ana", "Beto", "Carla", "Diego"]);
  });

  it("keeps staff, organizers, and delegates for the staff audience", () => {
    expect(giveawayAudiencePersons(roster, "staff").map((p) => p.name)).toEqual(
      ["Ana", "Beto", "Diego", "Eva Staff", "Fer Organizer", "Hugo"],
    );
  });
});

describe("giveawayPoolPersons", () => {
  const roster = [
    person({ wcaUserId: 1, name: "Ana" }),
    person({
      wcaUserId: 2,
      name: "Beto",
      isOrganizerOrDelegate: true,
    }),
  ];

  it("removes organizers and delegates when exclusion is on", () => {
    expect(giveawayPoolPersons(roster, true).map((p) => p.name)).toEqual([
      "Ana",
    ]);
  });

  it("keeps organizers and delegates when exclusion is off", () => {
    expect(giveawayPoolPersons(roster, false).map((p) => p.name)).toEqual([
      "Ana",
      "Beto",
    ]);
  });
});

describe("presetGiveawayIds", () => {
  const roster = [
    person({
      wcaUserId: 1,
      name: "Ana",
      status: "present",
      hasExplicitStaffRole: true,
    }),
    person({
      wcaUserId: 2,
      name: "Beto",
      status: "present",
      isOrganizerOrDelegate: true,
    }),
    person({ wcaUserId: 3, name: "Carla", status: "pending" }),
    person({ wcaUserId: 4, name: "Diego", status: "absent" }),
  ];

  it("can keep only present people and drop organizers", () => {
    expect(
      presetGiveawayIds(roster, { pool: "present", excludeOrganizers: true }),
    ).toEqual([1]);
  });

  it("can include pending and absent people", () => {
    expect(
      presetGiveawayIds(roster, { pool: "all", excludeOrganizers: true }),
    ).toEqual([1, 3, 4]);
  });

  it("can keep organizers when the exclude toggle is off", () => {
    expect(
      presetGiveawayIds(roster, { pool: "present", excludeOrganizers: false }),
    ).toEqual([1, 2]);
  });
});

describe("selectedGiveawayPersons", () => {
  it("returns only checked people", () => {
    const roster = [
      person({ wcaUserId: 1, name: "Ana" }),
      person({ wcaUserId: 2, name: "Beto" }),
    ];
    expect(
      selectedGiveawayPersons(roster, new Set([2])).map((p) => p.name),
    ).toEqual(["Beto"]);
  });
});

describe("pickRandomIndex", () => {
  it("returns an index in range", () => {
    vi.spyOn(crypto, "getRandomValues").mockImplementation((array) => {
      (array as Uint32Array)[0] = 7;
      return array;
    });
    expect(pickRandomIndex(5)).toBe(2);
    vi.restoreAllMocks();
  });

  it("rejects empty lists", () => {
    expect(() => pickRandomIndex(0)).toThrow(/empty/);
  });
});
