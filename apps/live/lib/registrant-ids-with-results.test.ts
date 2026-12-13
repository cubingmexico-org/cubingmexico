import { describe, expect, it } from "vitest";
import { registrantIdsWithLiveResults } from "./aggregate";
import type { EnrichedLiveRoundDetails } from "./types";

describe("registrantIdsWithLiveResults", () => {
  it("collects registrant ids that have a result row", () => {
    const rounds = [
      {
        id: "333-r1",
        competitors: [
          {
            id: 10,
            user_id: 1,
            registrant_id: 1,
            name: "Ada",
            country_iso2: "MX",
            wca_id: "2015ADAM01",
            stateId: null,
            stateName: null,
          },
          {
            id: 11,
            user_id: 2,
            registrant_id: 2,
            name: "Beto",
            country_iso2: "MX",
            wca_id: null,
            stateId: null,
            stateName: null,
          },
        ],
        results: [
          {
            registration_id: 10,
            result_id: 1,
            global_pos: 1,
            local_pos: 1,
            best: 1000,
            average: 1200,
            single_record_tag: null,
            average_record_tag: null,
            advancing: false,
            advancing_questionable: false,
            last_attempt_entered_at: null,
            event_id: "333",
            attempts: [{ attempt_number: 1, value: 1000 }],
            round_wcif_id: "333-r1",
            stateSingleRecord: null,
            stateAverageRecord: null,
          },
        ],
      },
    ] as EnrichedLiveRoundDetails[];

    expect([...registrantIdsWithLiveResults(rounds)]).toEqual([1]);
  });
});
