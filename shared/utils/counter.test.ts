import { describe, expect, it } from "vitest";
import { countedChallenge, isWonByCounter, nextCount } from "./counter";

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

  it("clamps back to the target when the count is already past it", () => {
    const counterStatus = { count: 5, target: 3 };
    const delta = 1;
    expect(nextCount(counterStatus, delta)).toBe(3);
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

  it("clamps a count past the Target to the Target, which wins", () => {
    expect(countedChallenge(open, 999)).toEqual({ count: 3, status: "won" });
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
