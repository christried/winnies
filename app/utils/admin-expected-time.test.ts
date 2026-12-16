import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { expectedTimeSeconds, expectedTimeWords, splitExpectedTime } from "./admin-expected-time";

describe("expectedTimeSeconds", () => {
  it("makes seconds of hours and minutes, an empty field being none", () => {
    expect(expectedTimeSeconds(1, 30)).toBe(5400);
    expect(expectedTimeSeconds("", 1)).toBe(60);
    expect(expectedTimeSeconds(2, "")).toBe(7200);
  });

  it("takes 1 minute to 999 hours, bounds included", () => {
    expect(expectedTimeSeconds(0, 1)).toBe(60);
    expect(expectedTimeSeconds(999, 0)).toBe(999 * 3600);
    expect(expectedTimeSeconds(0, 0)).toBeNull();
    expect(expectedTimeSeconds("", "")).toBeNull();
    expect(expectedTimeSeconds(999, 1)).toBeNull();
    expect(expectedTimeSeconds(1000, 0)).toBeNull();
  });

  it("refuses minutes past the hour, negative and fractional numbers", () => {
    expect(expectedTimeSeconds(1, 60)).toBeNull();
    expect(expectedTimeSeconds(-1, 30)).toBeNull();
    expect(expectedTimeSeconds(1, -5)).toBeNull();
    expect(expectedTimeSeconds(1.5, 0)).toBeNull();
  });
});

describe("splitExpectedTime", () => {
  it("is the hours and the minutes within the hour", () => {
    expect(splitExpectedTime(5400)).toEqual({ hours: 1, minutes: 30 });
    expect(splitExpectedTime(60)).toEqual({ hours: 0, minutes: 1 });
    expect(splitExpectedTime(999 * 3600)).toEqual({ hours: 999, minutes: 0 });
  });
});

describe("expectedTimeWords", () => {
  it("is the time alone for a Variant that is not Countable", () => {
    expect(expectedTimeWords(5400, false, translatorFor("en"))).toBe("1:30:00");
  });

  it("is per Unit for a Countable Variant, in either language", () => {
    expect(expectedTimeWords(1800, true, translatorFor("en"))).toBe("0:30:00 per Unit");
    expect(expectedTimeWords(1800, true, translatorFor("de"))).toBe("0:30:00 je Einheit");
  });
});
