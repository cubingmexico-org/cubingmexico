import { describe, expect, it } from "vitest";
import {
  formatLiveResultValue,
  formatRecordTag,
  isLiveFinalRound,
  isLiveRoundCompleteForUi,
  isLiveRoundFinished,
  isLiveRoundInProgress,
  isLiveRoundResultsSettled,
  liveAdvancementSummary,
  liveMedalPlace,
  livePlaceHighlight,
  liveResultAdvancementStatus,
  liveRoundCompletedCount,
  liveRoundEventId,
  liveRoundHasPendingPlaces,
  liveRoundLabel,
  liveRoundNumberLabel,
  liveRoundSpectatorLabel,
  liveRoundStateLabel,
  parseLiveRoundId,
} from "./format";

describe("live format helpers", () => {
  it("parses WCIF-style round ids", () => {
    expect(parseLiveRoundId("333-r3")).toEqual({
      eventId: "333",
      roundNumber: 3,
    });
    expect(parseLiveRoundId("333oh-r1")).toEqual({
      eventId: "333oh",
      roundNumber: 1,
    });
    expect(parseLiveRoundId("bad")).toBeNull();
  });

  it("labels rounds and states in Spanish", () => {
    expect(liveRoundEventId("333-r2")).toBe("333");
    expect(liveRoundLabel("333-r2")).toContain("Ronda 2");
    expect(liveRoundNumberLabel("333-r2")).toBe("Ronda 2");
    expect(liveRoundNumberLabel("bad")).toBe("bad");
    expect(liveRoundStateLabel("open")).toBe("En curso");
    expect(liveRoundStateLabel("locked")).toBe("Cerrada");
    expect(liveRoundStateLabel("ready")).toBe("Lista");
    expect(liveRoundStateLabel("pending")).toBe("Pendiente");
    expect(liveRoundSpectatorLabel({ state: "ready" })).toBe("Lista");
    expect(liveRoundSpectatorLabel({ state: "pending" })).toBe("Pendiente");
  });

  it("formats result values including DNF/DNS and empty", () => {
    expect(formatLiveResultValue("333", 595)).toBe("5.95");
    expect(formatLiveResultValue("333", -1)).toBe("DNF");
    expect(formatLiveResultValue("333", -2)).toBe("DNS");
    expect(formatLiveResultValue("333", 0)).toBe("—");
    expect(formatLiveResultValue("333", null)).toBe("—");
  });

  it("passes through record tags", () => {
    expect(formatRecordTag("PR")).toBe("PR");
    expect(formatRecordTag(null)).toBeNull();
  });

  it("falls back completed count for locked rounds missing the field", () => {
    expect(
      liveRoundCompletedCount({
        state: "locked",
        total_competitors: 78,
      }),
    ).toBe(78);
    expect(
      liveRoundCompletedCount({
        state: "locked",
        completed_competitors: null,
        total_competitors: 34,
      }),
    ).toBe(34);
    expect(
      liveRoundCompletedCount({
        state: "locked",
        completed_competitors: 50,
        total_competitors: 78,
      }),
    ).toBe(50);
    expect(
      liveRoundCompletedCount({
        state: "open",
        total_competitors: 65,
      }),
    ).toBe(0);
    expect(
      liveRoundCompletedCount({
        state: "open",
        completed_competitors: 44,
        total_competitors: 65,
      }),
    ).toBe(44);
  });

  it("treats locked and N/N open rounds as finished", () => {
    expect(
      isLiveRoundFinished({
        state: "locked",
        total_competitors: 78,
      }),
    ).toBe(true);
    expect(
      isLiveRoundFinished({
        state: "open",
        completed_competitors: 65,
        total_competitors: 65,
      }),
    ).toBe(true);
    expect(
      isLiveRoundFinished({
        state: "open",
        completed_competitors: 10,
        total_competitors: 65,
      }),
    ).toBe(false);
    expect(
      isLiveRoundFinished({
        state: "open",
        completed_competitors: 0,
        total_competitors: 27,
      }),
    ).toBe(false);
  });

  it("treats only started incomplete open rounds as in progress", () => {
    expect(
      isLiveRoundInProgress({
        state: "open",
        completed_competitors: 10,
        total_competitors: 65,
      }),
    ).toBe(true);
    expect(
      isLiveRoundInProgress({
        state: "open",
        completed_competitors: 0,
        total_competitors: 27,
      }),
    ).toBe(false);
    expect(
      isLiveRoundInProgress({
        state: "open",
        completed_competitors: 65,
        total_competitors: 65,
      }),
    ).toBe(false);
    expect(
      isLiveRoundInProgress({
        state: "locked",
        total_competitors: 78,
      }),
    ).toBe(false);

    expect(
      liveRoundSpectatorLabel({
        state: "open",
        completed_competitors: 10,
        total_competitors: 65,
      }),
    ).toBe("En curso");
    expect(
      liveRoundSpectatorLabel({
        state: "open",
        completed_competitors: 0,
        total_competitors: 27,
      }),
    ).toBe("Abierta");
    expect(
      liveRoundSpectatorLabel({
        state: "open",
        completed_competitors: 65,
        total_competitors: 65,
      }),
    ).toBe("Completada");
    expect(
      liveRoundSpectatorLabel({
        state: "locked",
        total_competitors: 78,
      }),
    ).toBe("Cerrada");
  });

  it("maps WCA advancing flags to spectator status", () => {
    expect(
      liveResultAdvancementStatus({
        advancing: false,
        advancing_questionable: true,
      }),
    ).toBe("provisional");
    expect(
      liveResultAdvancementStatus({
        advancing: true,
        advancing_questionable: false,
      }),
    ).toBe("confirmed");
    expect(
      liveResultAdvancementStatus({
        advancing: false,
        advancing_questionable: false,
      }),
    ).toBeNull();

    expect(
      liveAdvancementSummary([
        { advancing: false, advancing_questionable: true },
        { advancing: false, advancing_questionable: true },
        { advancing: false, advancing_questionable: false },
      ]),
    ).toEqual({ count: 2, provisional: true });
    expect(
      liveAdvancementSummary([
        { advancing: true, advancing_questionable: false },
        { advancing: true, advancing_questionable: false },
      ]),
    ).toEqual({ count: 2, provisional: false });
  });

  it("detects final rounds from the rounds list", () => {
    const rounds = ["333oh-r1", "333oh-r2", "333oh-r3", "333-r1"];
    expect(isLiveFinalRound("333oh-r3", rounds)).toBe(true);
    expect(isLiveFinalRound("333oh-r2", rounds)).toBe(false);
    expect(isLiveFinalRound("333-r1", rounds)).toBe(true);
    expect(isLiveFinalRound("333oh-r3", [])).toBe(false);
  });

  it("maps podium places for medal colors", () => {
    expect(liveMedalPlace(1)).toBe(1);
    expect(liveMedalPlace(2)).toBe(2);
    expect(liveMedalPlace(3)).toBe(3);
    expect(liveMedalPlace(4)).toBeNull();
    expect(liveMedalPlace(null)).toBeNull();
  });

  it("detects pending places in a round", () => {
    expect(
      liveRoundHasPendingPlaces([
        { local_pos: 1, global_pos: 1 },
        { local_pos: null, global_pos: null },
      ]),
    ).toBe(true);
    expect(
      liveRoundHasPendingPlaces([
        { local_pos: 1, global_pos: 1 },
        { local_pos: 2, global_pos: 2 },
      ]),
    ).toBe(false);
    expect(liveRoundHasPendingPlaces([])).toBe(false);
  });

  it("suppresses podium colors while places are pending", () => {
    expect(liveMedalPlace(1, { hasPendingPlaces: true })).toBeNull();
    expect(liveMedalPlace(2, { hasPendingPlaces: true })).toBeNull();
    expect(liveMedalPlace(3, { hasPendingPlaces: false })).toBe(3);
  });

  it("prefers advancing flags over medals while a final is undecided", () => {
    expect(
      livePlaceHighlight(
        { advancing: true, advancing_questionable: false },
        1,
        { isFinal: true, hasPendingPlaces: false, isFinished: false },
      ),
    ).toEqual({ advancement: "confirmed", medal: null });

    expect(
      livePlaceHighlight(
        { advancing: false, advancing_questionable: true },
        3,
        { isFinal: true, hasPendingPlaces: false, isFinished: false },
      ),
    ).toEqual({ advancement: "provisional", medal: null });

    expect(
      livePlaceHighlight(
        { advancing: false, advancing_questionable: false },
        1,
        { isFinal: true, hasPendingPlaces: false, isFinished: false },
      ),
    ).toEqual({ advancement: null, medal: 1 });

    expect(
      livePlaceHighlight(
        { advancing: false, advancing_questionable: false },
        2,
        { isFinal: false },
      ),
    ).toEqual({ advancement: null, medal: null });
  });

  it("uses medals on finished finals even when advancing flags linger", () => {
    expect(
      livePlaceHighlight(
        { advancing: true, advancing_questionable: false },
        1,
        { isFinal: true, hasPendingPlaces: false, isFinished: true },
      ),
    ).toEqual({ advancement: null, medal: 1 });
    expect(
      livePlaceHighlight(
        { advancing: true, advancing_questionable: false },
        2,
        { isFinal: true, hasPendingPlaces: false, isFinished: true },
      ),
    ).toEqual({ advancement: null, medal: 2 });
    expect(
      livePlaceHighlight(
        { advancing: true, advancing_questionable: false },
        3,
        { isFinal: true, hasPendingPlaces: false, isFinished: true },
      ),
    ).toEqual({ advancement: null, medal: 3 });
  });

  it("treats settled results as complete when counts are missing", () => {
    const settled = [
      {
        local_pos: 1,
        global_pos: 1,
        advancing: true,
        advancing_questionable: false,
      },
      {
        local_pos: 2,
        global_pos: 2,
        advancing: true,
        advancing_questionable: false,
      },
    ];
    expect(isLiveRoundResultsSettled(settled)).toBe(true);
    expect(
      isLiveRoundCompleteForUi(
        { state: "open", total_competitors: null },
        settled,
      ),
    ).toBe(true);
    expect(
      isLiveRoundResultsSettled([
        ...settled,
        {
          local_pos: 3,
          global_pos: 3,
          advancing: false,
          advancing_questionable: true,
        },
      ]),
    ).toBe(false);
    expect(
      isLiveRoundCompleteForUi(
        {
          state: "open",
          completed_competitors: 3,
          total_competitors: 8,
        },
        settled,
      ),
    ).toBe(false);
  });
});
