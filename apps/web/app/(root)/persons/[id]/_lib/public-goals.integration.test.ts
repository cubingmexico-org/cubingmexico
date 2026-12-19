import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@workspace/db";
import { goal, type GoalTarget } from "@workspace/db/schema";
import { insertEvent, insertPerson } from "@/test/factories";
import { signIn } from "@/test/session";
import { setGoalPublicAction } from "@/app/(root)/goals/_lib/actions";
import { loadPersonPublicGoals } from "./actions";
import { getPublicGoalYears, hasPublicGoals } from "./public-goals";

const ANA = "2015AAAA01";
const BETO = "2016BBBB01";

// Past and far-future years keep these tests independent of the clock.
const PAST_YEAR = 2020;
const FUTURE_YEAR = 2099;

const SUB_10: GoalTarget = {
  type: "result",
  eventId: "333",
  kind: "average",
  value: 1000,
};
const CUSTOM: GoalTarget = { type: "custom", text: "Aprender 4BLD" };

async function seedGoal({
  personId,
  year,
  target,
  isPublic,
}: {
  personId: string;
  year: number;
  target: GoalTarget;
  isPublic: boolean;
}) {
  const id = crypto.randomUUID();
  await db.insert(goal).values({
    id,
    personId,
    year,
    type: target.type,
    target,
    isPublic,
  });
  return id;
}

beforeEach(async () => {
  await insertEvent({ id: "333", name: "3x3x3 Cube", rank: 10 });
  await insertPerson({ wcaId: ANA });
  await insertPerson({ wcaId: BETO });
});

describe("loadPersonPublicGoals", () => {
  it("returns only the person's public goals in past years", async () => {
    await seedGoal({
      personId: ANA,
      year: PAST_YEAR,
      target: SUB_10,
      isPublic: true,
    });
    await seedGoal({
      personId: ANA,
      year: PAST_YEAR,
      target: CUSTOM,
      isPublic: false,
    });
    await seedGoal({
      personId: ANA,
      year: FUTURE_YEAR,
      target: SUB_10,
      isPublic: true,
    });
    await seedGoal({
      personId: BETO,
      year: PAST_YEAR,
      target: SUB_10,
      isPublic: true,
    });

    const years = await loadPersonPublicGoals(ANA);

    expect(years).toHaveLength(1);
    expect(years[0]).toMatchObject({ year: PAST_YEAR, closed: true });
    expect(years[0]!.goals).toHaveLength(1);
    expect(years[0]!.goals[0]).toEqual({
      id: expect.any(String),
      label: expect.any(String),
      progress: expect.anything(),
      achieved: expect.any(Boolean),
    });
    // Targets stay on the server.
    expect(years[0]!.goals[0]).not.toHaveProperty("target");
  });

  it("returns nothing when the person has no public goals", async () => {
    await seedGoal({
      personId: ANA,
      year: PAST_YEAR,
      target: CUSTOM,
      isPublic: false,
    });

    expect(await loadPersonPublicGoals(ANA)).toEqual([]);
  });
});

describe("getPublicGoalYears / hasPublicGoals", () => {
  it("lists only years with public goals up to the current year", async () => {
    await seedGoal({
      personId: ANA,
      year: PAST_YEAR,
      target: SUB_10,
      isPublic: true,
    });
    await seedGoal({
      personId: ANA,
      year: FUTURE_YEAR,
      target: SUB_10,
      isPublic: true,
    });

    expect(await getPublicGoalYears(ANA)).toEqual([PAST_YEAR]);
    expect(await hasPublicGoals(ANA)).toBe(true);
    expect(await hasPublicGoals(BETO)).toBe(false);
  });

  it("follows the public toggle", async () => {
    const goalId = await seedGoal({
      personId: ANA,
      year: PAST_YEAR,
      target: CUSTOM,
      isPublic: false,
    });
    expect(await hasPublicGoals(ANA)).toBe(false);

    signIn(ANA);
    expect(await setGoalPublicAction(goalId, true)).toEqual({ ok: true });
    expect(await hasPublicGoals(ANA)).toBe(true);

    expect(await setGoalPublicAction(goalId, false)).toEqual({ ok: true });
    expect(await hasPublicGoals(ANA)).toBe(false);
  });
});
