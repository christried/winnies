import { describe, expect, it } from "vitest";
import { apiError, challengeQuotaError, fakeFetchError } from "../../tests/support/fetch-error";
import { translatorFor } from "../../tests/support/translator";
import { duplicateRefusalMessage } from "./duplicate-challenge";

// A refused Duplicate (#418): the Challenge Quota's refusal is worded as the add row words it (#415), everything else is
// left to the app's usual error toast.

const NOW = Date.UTC(2026, 11, 2, 10, 0, 0);
const en = translatorFor("en");

describe("duplicateRefusalMessage", () => {
  it("words a Challenge Quota refusal with its wait", () => {
    // The oldest creation frees up in 3 h 11 min 20 s, which reads as 3 h 12 min.
    const retryAt = new Date(NOW + ((3 * 60 + 11) * 60 + 20) * 1000).toISOString();

    expect(duplicateRefusalMessage(challengeQuotaError(retryAt), NOW, en))
      .toBe("You can create 200 Challenges per day. Try again in 3 h 12 min.");
  });

  it("words the wait in German for a German reader", () => {
    const retryAt = new Date(NOW + 12 * 60 * 1000).toISOString();

    expect(duplicateRefusalMessage(challengeQuotaError(retryAt), NOW, translatorFor("de")))
      .toContain("Versuch es in 12 Min. nochmal.");
  });

  it("leaves the wait out when the refusal has none", () => {
    expect(duplicateRefusalMessage(challengeQuotaError(null), NOW, en)).toBe("You can create 200 Challenges per day.");
  });

  it("has no sentence of its own for a full Winnie or a failed request", () => {
    const full = apiError("winnie-full", { limit: 50 });

    expect([
      duplicateRefusalMessage(full, NOW, en),
      duplicateRefusalMessage(fakeFetchError({
        cause: new TypeError("fetch failed"),
      }), NOW, en),
      duplicateRefusalMessage(new Error("boom"), NOW, en),
    ]).toEqual([null, null, null]);
  });
});
