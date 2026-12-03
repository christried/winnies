import { describe, expect, it } from "vitest";
import { challengeQuotaError, fakeFetchError } from "../../tests/support/fetch-error";
import { duplicateRefusalMessage } from "./duplicate-challenge";

// A refused Duplicate (#418): the Challenge Quota's refusal is worded as the add row words it (#415), everything else is
// left to the app's usual error toast.

const NOW = Date.UTC(2026, 11, 2, 10, 0, 0);

describe("duplicateRefusalMessage", () => {
  it("words a Challenge Quota refusal with its wait", () => {
    // The oldest creation frees up in 3 h 11 min 20 s, which reads as 3 h 12 min.
    const retryAt = new Date(NOW + ((3 * 60 + 11) * 60 + 20) * 1000).toISOString();

    expect(duplicateRefusalMessage(challengeQuotaError(retryAt), NOW))
      .toBe("You can create 200 Challenges per day. Try again in 3 h 12 min.");
  });

  it("leaves the wait out when the refusal has none", () => {
    expect(duplicateRefusalMessage(challengeQuotaError(null), NOW)).toBe("You can create 200 Challenges per day.");
  });

  it("has no sentence of its own for a full Winnie or a failed request", () => {
    const full = fakeFetchError({
      response: { status: 429 },
      data: {
        statusCode: 429,
        message: "This Winnie is full: 50 / 50 Challenges.",
        data: { reason: "winnie-full" },
      },
    });

    expect([
      duplicateRefusalMessage(full, NOW),
      duplicateRefusalMessage(fakeFetchError({
        cause: new TypeError("fetch failed"),
      }), NOW),
      duplicateRefusalMessage(new Error("boom"), NOW),
    ]).toEqual([null, null, null]);
  });
});
