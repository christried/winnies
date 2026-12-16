import { describe, expect, it } from "vitest";
import { correctedSeconds, correctedUnits, rowExpectedSeconds } from "./admin-time-check";

describe("correctedSeconds", () => {
  it("is the time loaded, to the second, while the hours and minutes are still its own", () => {
    expect(correctedSeconds({ hours: 0, minutes: 0 }, 3)).toBe(3);
    expect(correctedSeconds({ hours: 1, minutes: 30 }, 5432)).toBe(5432);
  });

  it("is the hours and minutes typed, from 1 minute, once they differ", () => {
    expect(correctedSeconds({ hours: 1, minutes: 30 }, 7200)).toBe(5400);
    expect(correctedSeconds({ hours: "", minutes: 1 }, 7200)).toBe(60);
    expect(correctedSeconds({ hours: 48, minutes: "" }, 7200)).toBe(172_800);
  });

  it("is none for no time, minutes past the hour, and negative or fractional numbers", () => {
    expect(correctedSeconds({ hours: 0, minutes: 0 }, 7200)).toBeNull();
    expect(correctedSeconds({ hours: "", minutes: "" }, 7200)).toBeNull();
    expect(correctedSeconds({ hours: 1, minutes: 60 }, 7200)).toBeNull();
    expect(correctedSeconds({ hours: -1, minutes: 30 }, 7200)).toBeNull();
    expect(correctedSeconds({ hours: 1.5, minutes: 0 }, 7200)).toBeNull();
  });
});

describe("correctedUnits", () => {
  it("is a whole number from 1 to a Counter's most, else none", () => {
    expect(correctedUnits(1)).toBe(1);
    expect(correctedUnits(9999)).toBe(9999);
    expect(correctedUnits(0)).toBeNull();
    expect(correctedUnits(10_000)).toBeNull();
    expect(correctedUnits(2.5)).toBeNull();
    expect(correctedUnits("")).toBeNull();
  });
});

describe("rowExpectedSeconds", () => {
  it("leaves the Expected time as it is while both fields are empty", () => {
    expect(rowExpectedSeconds({ hours: "", minutes: "" })).toBeUndefined();
  });

  it("is the time typed, in range, else none", () => {
    expect(rowExpectedSeconds({ hours: "", minutes: 30 })).toBe(1800);
    expect(rowExpectedSeconds({ hours: 0, minutes: 0 })).toBeNull();
    expect(rowExpectedSeconds({ hours: 1000, minutes: 0 })).toBeNull();
  });
});
