import { describe, expect, it } from "vitest";
import { challengeAt, RETARGET_CASES } from "../../tests/support/rule-cases";
import { countedChallenge, isWonByCounter, nextCount, overshoot, retargetedChallenge } from "./counter";

describe("isWonByCounter", () => {
  it("never wins a challenge that has no counter", () => {
    const counterStatus = { count: 0, target: 0 };
    expect(isWonByCounter(counterStatus)).toBe(false);
  });

  it("wins as soon as the count reaches the target", () => {
    const counterStatus = { count: 3, target: 3 };
    expect(isWonByCounter(counterStatus)).toBe(true);
  });

  it("keeps winning status if above target", () => {
    const counterStatus = { count: 5, target: 1 };
    expect(isWonByCounter(counterStatus)).toBe(true);
  });

  it("stays unwon while the count is short of the target", () => {
    const counterStatus = { count: 5, target: 15 };
    expect(isWonByCounter(counterStatus)).toBe(false);
  });
});

describe("overshoot", () => {
  it("is how far the count is over the Target", () => {
    expect(overshoot({ count: 132, target: 120 })).toBe(12);
  });

  it("is 0 at the Target, below it and without a Counter", () => {
    expect(overshoot({ count: 120, target: 120 })).toBe(0);
    expect(overshoot({ count: 87, target: 120 })).toBe(0);
    expect(overshoot({ count: 5, target: 0 })).toBe(0);
  });
});

describe("nextCount", () => {
  it("ignores an increment on a challenge with no counter", () => {
    const counterStatus = { count: 5, target: 0 };
    const delta = 1;
    expect(nextCount(counterStatus, delta)).toBe(5);
  });

  it("ignores a decrement on a challenge with no counter", () => {
    const counterStatus = { count: 5, target: 0 };
    const delta = -1;
    expect(nextCount(counterStatus, delta)).toBe(5);
  });

  it("never counts below zero", () => {
    const counterStatus = { count: 0, target: 10 };
    const delta = -1;
    expect(nextCount(counterStatus, delta)).toBe(0);
  });

  it("counts on past the target", () => {
    expect(nextCount({ count: 3, target: 3 }, 1)).toBe(4);
    expect(nextCount({ count: 131, target: 120 }, 1)).toBe(132);
  });

  it("counts back down from past the target", () => {
    expect(nextCount({ count: 132, target: 120 }, -1)).toBe(131);
  });

  it("never counts past 9999, the Target's own maximum", () => {
    expect(nextCount({ count: 9998, target: 120 }, 1)).toBe(9999);
    expect(nextCount({ count: 9999, target: 120 }, 1)).toBe(9999);
    expect(nextCount({ count: 9999, target: 9999 }, 1)).toBe(9999);
  });

  it("counts one step down from the target if target was met", () => {
    const counterStatus = { count: 3, target: 3 };
    const delta = -1;
    expect(nextCount(counterStatus, delta)).toBe(2);
  });

  it("counts one step up towards the target", () => {
    const counterStatus = { count: 1, target: 3 };
    const delta = 1;
    expect(nextCount(counterStatus, delta)).toBe(2);
  });

  it("counts one step back down", () => {
    const counterStatus = { count: 1, target: 3 };
    const delta = -1;
    expect(nextCount(counterStatus, delta)).toBe(0);
  });
});

// What the row shows the moment a count is asked for, before the server answers: the server's rule for a set count.
describe("countedChallenge", () => {
  const open = {
    count: 1,
    target: 3,
    status: "active" as const,
    runningSince: null,
  };

  it("takes a count between 0 and the Target and keeps the status", () => {
    expect(countedChallenge(open, 2)).toEqual({ count: 2, status: "active" });
  });

  it("wins the Challenge on the count that reaches the Target", () => {
    expect(countedChallenge(open, 3)).toEqual({ count: 3, status: "won" });
  });

  it("takes a count past the Target, which wins", () => {
    expect(countedChallenge(open, 999)).toEqual({ count: 999, status: "won" });
  });

  it("clamps a count past 9999 to 9999", () => {
    expect(countedChallenge(open, 10_000)).toEqual({ count: 9999, status: "won" });
  });

  it("keeps a Won Challenge Won while its count is at or over the Target", () => {
    const over = {
      count: 5,
      target: 3,
      status: "won" as const,
      runningSince: null,
    };
    expect(countedChallenge(over, 6)).toEqual({ count: 6, status: "won" });
    expect(countedChallenge(over, 4)).toEqual({ count: 4, status: "won" });
    expect(countedChallenge(over, 3)).toEqual({ count: 3, status: "won" });
    expect(countedChallenge(over, 2)).toEqual({ count: 2, status: "todo" });
  });

  it("clamps a count below 0 to 0", () => {
    expect(countedChallenge(open, -3)).toEqual({ count: 0, status: "active" });
  });

  it("un-wins a Won Challenge whose count drops below the Target: not started while its timer stands", () => {
    const won = {
      count: 3,
      target: 3,
      status: "won" as const,
      runningSince: null,
    };
    expect(countedChallenge(won, 2)).toEqual({ count: 2, status: "todo" });
  });

  it("un-wins a Won Challenge whose timer runs to active", () => {
    const won = {
      count: 3,
      target: 3,
      status: "won" as const,
      runningSince: "2026-12-03T10:00:00.000Z",
    };
    expect(countedChallenge(won, 2)).toEqual({ count: 2, status: "active" });
  });

  it("leaves a Challenge without a Counter alone", () => {
    const none = {
      count: 0,
      target: 0,
      status: "todo" as const,
      runningSince: null,
    };
    expect(countedChallenge(none, 5)).toEqual({ count: 0, status: "todo" });
  });
});

describe("retargetedChallenge", () => {
  const won = {
    count: 3,
    target: 3,
    status: "won" as const,
    runningSince: null,
  };

  it("takes the Counter away and keeps the count and the status of an Open Challenge", () => {
    const open = { ...won, count: 2, status: "active" as const };
    expect(retargetedChallenge(open, 0)).toEqual({ target: 0, count: 2, status: "active" });
  });

  it("un-wins a Won Challenge whose Counter is taken away: not started while its timer stands", () => {
    expect(retargetedChallenge(won, 0)).toEqual({ target: 0, count: 3, status: "todo" });
  });

  it("un-wins a Won Challenge whose timer runs to active", () => {
    expect(retargetedChallenge({ ...won, runningSince: "2026-12-03T10:00:00.000Z" }, 0))
      .toEqual({ target: 0, count: 3, status: "active" });
  });

  it("keeps the count under a lower Target, which wins", () => {
    const open = {
      ...won,
      count: 4,
      target: 6,
      status: "active" as const,
    };
    expect(retargetedChallenge(open, 2)).toEqual({ target: 2, count: 4, status: "won" });
  });

  it("keeps a Won Challenge Won, and its count, while the count is at or over the new Target", () => {
    const over = { ...won, count: 132, target: 120 };
    expect(retargetedChallenge(over, 100)).toEqual({ target: 100, count: 132, status: "won" });
    expect(retargetedChallenge(over, 132)).toEqual({ target: 132, count: 132, status: "won" });
    expect(retargetedChallenge(over, 133)).toEqual({ target: 133, count: 132, status: "todo" });
  });

  it("un-wins a Won Challenge whose Target is raised past its count", () => {
    expect(retargetedChallenge(won, 5)).toEqual({ target: 5, count: 3, status: "todo" });
  });
});

// The cases the server's SQL runs too (`tests/support/rule-cases.ts`): a rule that drifts on one side fails a test.
describe("the rule the server applies to a new Target", () => {
  it.each(RETARGET_CASES)("retargetedChallenge: $name", ({ before, target, after }) => {
    expect(retargetedChallenge(challengeAt(before), target)).toEqual(after);
  });
});
