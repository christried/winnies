import { describe, expect, it } from "vitest";
import {
  challengeAt,
  RULE_NOW,
  RULE_RUNNING_SECONDS,
  STOP_CASES,
  UNWIN_CASES,
  WIN_CASES,
} from "../../tests/support/rule-cases";
import { stoppedTimer, unwonChallenge, wonChallenge } from "./win";

// What a Won and an un-win do to a Challenge (spec #517): the rules the server's queries apply (`winChallengeIn`,
// `unwinChallengeIn`, `stopEverything`), so the Workspace can show a change before the server answers.

const NOW = Date.parse("2026-10-03T18:10:00.000Z");
const TEN_SECONDS_AGO = "2026-10-03T18:09:50.000Z";

describe("wonChallenge", () => {
  it("wins a Challenge and stops its timer, banking the time it ran", () => {
    expect(wonChallenge({
      status: "active",
      count: 0,
      target: 0,
      accumulatedSeconds: 30,
      runningSince: TEN_SECONDS_AGO,
    }, NOW)).toEqual({
      status: "won",
      count: 0,
      accumulatedSeconds: 40,
      runningSince: null,
      resumeOnStart: false,
    });
  });

  it("puts a Counter at its Target", () => {
    expect(wonChallenge({
      status: "todo",
      count: 2,
      target: 5,
      accumulatedSeconds: 0,
      runningSince: null,
    }, NOW)).toMatchObject({
      status: "won",
      count: 5,
      accumulatedSeconds: 0,
    });
  });
});

describe("unwonChallenge", () => {
  it("puts a Counter at its Target one below it", () => {
    expect(unwonChallenge({
      status: "won",
      count: 5,
      target: 5,
      accumulatedSeconds: 0,
      runningSince: null,
    })).toEqual({
      status: "todo",
      count: 4,
    });
  });

  it("makes a Challenge whose timer has run active again, and leaves a count without a Counter alone", () => {
    expect(unwonChallenge({
      status: "won",
      count: 0,
      target: 0,
      accumulatedSeconds: 12,
      runningSince: null,
    })).toEqual({
      status: "active",
      count: 0,
    });
  });

  it("keeps the count of a Challenge that is not Won", () => {
    expect(unwonChallenge({
      status: "active",
      count: 2,
      target: 5,
      accumulatedSeconds: 12,
      runningSince: null,
    })).toEqual({
      status: "active",
      count: 2,
    });
  });
});

describe("stoppedTimer", () => {
  it("banks the time a running timer ran", () => {
    expect(stoppedTimer({ accumulatedSeconds: 100, runningSince: TEN_SECONDS_AGO }, NOW)).toEqual({
      accumulatedSeconds: 110,
      runningSince: null,
    });
  });

  it("leaves a stopped timer as it is", () => {
    expect(stoppedTimer({ accumulatedSeconds: 100, runningSince: null }, NOW)).toEqual({
      accumulatedSeconds: 100,
      runningSince: null,
    });
  });
});

// The cases the server's SQL runs too (`tests/support/rule-cases.ts`): a rule that drifts on one side fails a test.
describe("the rules the server applies", () => {
  it.each(WIN_CASES)("wonChallenge: $name", ({ before, after, banks }) => {
    const challenge = challengeAt(before);

    expect(wonChallenge(challenge, RULE_NOW)).toEqual({
      ...after,
      accumulatedSeconds: challenge.accumulatedSeconds + (banks
        ? RULE_RUNNING_SECONDS
        : 0),
    });
  });

  it.each(UNWIN_CASES)("unwonChallenge: $name", ({ before, after }) => {
    expect(unwonChallenge(challengeAt(before))).toEqual(after);
  });

  it.each(STOP_CASES)("stoppedTimer: $name", ({ running, banks }) => {
    const timer = challengeAt({
      status: "active",
      target: 0,
      count: 0,
      running,
      ran: true,
    });

    expect(stoppedTimer(timer, RULE_NOW)).toEqual({
      accumulatedSeconds: timer.accumulatedSeconds + (banks
        ? RULE_RUNNING_SECONDS
        : 0),
      runningSince: null,
    });
  });
});
