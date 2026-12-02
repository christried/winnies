import { describe, expect, it } from "vitest";
import { retryIn } from "./retry-in";

// The Quota's countdown (#172): until the oldest counted creation turns 24 hours old, rounded up to the minute, worded
// once when the message opens.
const NOW = Date.parse("2026-12-02T10:00:00.000Z");
const later = (ms: number) => new Date(NOW + ms).toISOString();
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

describe("retryIn", () => {
  it("words hours and minutes", () => {
    expect(retryIn(later(3 * HOUR + 12 * MINUTE), NOW)).toBe("in 3 h 12 min");
  });

  it("rounds a part minute up", () => {
    expect(retryIn(later(3 * HOUR + 11 * MINUTE + 1 * SECOND), NOW)).toBe("in 3 h 12 min");
    expect(retryIn(later(59 * MINUTE + 30 * SECOND), NOW)).toBe("in 1 h");
  });

  it("words whole hours without minutes", () => {
    expect(retryIn(later(2 * HOUR), NOW)).toBe("in 2 h");
    expect(retryIn(later(23 * HOUR + 59 * MINUTE + 59 * SECOND), NOW)).toBe("in 24 h");
  });

  it("words minutes only under an hour", () => {
    expect(retryIn(later(12 * MINUTE), NOW)).toBe("in 12 min");
    expect(retryIn(later(59 * MINUTE), NOW)).toBe("in 59 min");
  });

  it("words the last minute as one minute, also when the moment has just passed", () => {
    expect(retryIn(later(1 * MINUTE), NOW)).toBe("in 1 min");
    expect(retryIn(later(1 * SECOND), NOW)).toBe("in 1 min");
    expect(retryIn(later(0), NOW)).toBe("in 1 min");
    expect(retryIn(later(-5 * SECOND), NOW)).toBe("in 1 min");
  });

  it("never words more than 24 hours: a clock behind the server's cannot make the Quota's wait longer than it is", () => {
    expect(retryIn(later(24 * HOUR), NOW)).toBe("in 24 h");
    expect(retryIn(later(24 * HOUR + 5 * SECOND), NOW)).toBe("in 24 h");
    expect(retryIn(later(30 * HOUR), NOW)).toBe("in 24 h");
  });
});
