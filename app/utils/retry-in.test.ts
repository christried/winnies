import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { retryMessage } from "./retry-in";

// The Quota's wait (#172): until the oldest counted creation turns 24 hours old, rounded up to the minute, worded
// once when the message opens.
const NOW = Date.parse("2026-12-02T10:00:00.000Z");
const later = (ms: number) => new Date(NOW + ms).toISOString();
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

const en = translatorFor("en");
const de = translatorFor("de");

describe("retryMessage", () => {
  it("words hours and minutes", () => {
    expect(retryMessage(later(3 * HOUR + 12 * MINUTE), NOW, en)).toBe("Try again in 3 h 12 min.");
  });

  it("rounds a part minute up", () => {
    expect(retryMessage(later(3 * HOUR + 11 * MINUTE + 1 * SECOND), NOW, en)).toBe("Try again in 3 h 12 min.");
    expect(retryMessage(later(59 * MINUTE + 30 * SECOND), NOW, en)).toBe("Try again in 1 h.");
  });

  it("words whole hours without minutes", () => {
    expect(retryMessage(later(2 * HOUR), NOW, en)).toBe("Try again in 2 h.");
    expect(retryMessage(later(23 * HOUR + 59 * MINUTE + 59 * SECOND), NOW, en)).toBe("Try again in 24 h.");
  });

  it("words minutes only under an hour", () => {
    expect(retryMessage(later(12 * MINUTE), NOW, en)).toBe("Try again in 12 min.");
    expect(retryMessage(later(59 * MINUTE), NOW, en)).toBe("Try again in 59 min.");
  });

  it("words the last minute as one minute, also when the moment has just passed", () => {
    expect(retryMessage(later(1 * MINUTE), NOW, en)).toBe("Try again in 1 min.");
    expect(retryMessage(later(1 * SECOND), NOW, en)).toBe("Try again in 1 min.");
    expect(retryMessage(later(0), NOW, en)).toBe("Try again in 1 min.");
    expect(retryMessage(later(-5 * SECOND), NOW, en)).toBe("Try again in 1 min.");
  });

  it("never words more than 24 hours: a clock behind the server's cannot make the Quota's wait longer than it is", () => {
    expect(retryMessage(later(24 * HOUR), NOW, en)).toBe("Try again in 24 h.");
    expect(retryMessage(later(24 * HOUR + 5 * SECOND), NOW, en)).toBe("Try again in 24 h.");
    expect(retryMessage(later(30 * HOUR), NOW, en)).toBe("Try again in 24 h.");
  });

  it("words each form in German", () => {
    expect(retryMessage(later(12 * MINUTE), NOW, de)).toBe("Versuch es in 12 Min. nochmal.");
    expect(retryMessage(later(2 * HOUR), NOW, de)).toBe("Versuch es in 2 Std. nochmal.");
    expect(retryMessage(later(3 * HOUR + 12 * MINUTE), NOW, de)).toBe("Versuch es in 3 Std. 12 Min. nochmal.");
  });
});
