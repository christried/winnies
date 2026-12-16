import { describe, expect, it } from "vitest";
import { EXPECTED_TIME_CASES } from "../../tests/support/expected-time-cases";
import { isCountable, medianPerUnit, secondsPerUnit, unitsOf } from "./expected-time";

describe("unitsOf", () => {
  it("is 1 for a Challenge without a Counter", () => {
    expect(unitsOf({ count: 0, target: 0 })).toBe(1);
  });

  it("is the Counter's count, its Overshoot included", () => {
    expect(unitsOf({ count: 3, target: 3 })).toBe(3);
    expect(unitsOf({ count: 132, target: 120 })).toBe(132);
  });
});

describe("secondsPerUnit", () => {
  it("is the time over its Units, rounded to the second", () => {
    expect(secondsPerUnit(5400, 3)).toBe(1800);
    expect(secondsPerUnit(1000, 3)).toBe(333);
    expect(secondsPerUnit(1001, 2)).toBe(501);
  });

  it("is the whole time for one Unit", () => {
    expect(secondsPerUnit(5400, 1)).toBe(5400);
  });
});

// The table both sides run (`tests/support/expected-time-cases.ts`): the server reads the same in SQL.
describe("a Variant's median per Unit and Countable", () => {
  it.each(EXPECTED_TIME_CASES)("$name", ({ counted, choice, medianSeconds, countable }) => {
    const times = counted.map(one => ({
      seconds: one.seconds,
      units: unitsOf(one),
    }));
    expect(medianPerUnit(times)).toBe(medianSeconds);
    expect(isCountable(choice, counted.map(one => ({ counter: one.target > 0 })))).toBe(countable);
  });
});

describe("medianPerUnit", () => {
  it("does not care in which order the times come", () => {
    expect(medianPerUnit([
      { seconds: 4500, units: 3 },
      { seconds: 600, units: 1 },
      { seconds: 2000, units: 2 },
    ])).toBe(1000);
  });
});
