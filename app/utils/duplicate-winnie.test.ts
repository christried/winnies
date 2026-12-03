import { describe, expect, it } from "vitest";
import { duplicateRefusal } from "./duplicate-winnie";

// A Duplicate Winnie a Quota refused (#413, #187): an error toast that names the Winnie and the Quota. What `$fetch`
// throws on a 429 carries the server's `QuotaRefusal` in `data.data`.
const NOW = Date.parse("2026-12-02T10:00:00.000Z");
const MINUTE = 60_000;
const ORIGINAL = { name: "Kitty vs. the world", challengeCount: 8 };

function refused(data: Record<string, unknown>) {
  return {
    statusCode: 429,
    data: { data },
  };
}

describe("duplicateRefusal", () => {
  it("words the Winnie Quota with the wait", () => {
    const thrown = refused({
      reason: "winnie-quota",
      limit: 10,
      left: 0,
      retryAt: new Date(NOW + (3 * 60 + 12) * MINUTE).toISOString(),
    });
    expect(duplicateRefusal(thrown, ORIGINAL, NOW))
      .toBe("Couldn’t duplicate Kitty vs. the world. You can create 10 Winnies per day. Try again in 3 h 12 min.");
  });

  it("words the Winnie Quota without a wait when the server sent none", () => {
    const thrown = refused({
      reason: "winnie-quota",
      limit: 10,
      left: 0,
      retryAt: null,
    });
    expect(duplicateRefusal(thrown, ORIGINAL, NOW))
      .toBe("Couldn’t duplicate Kitty vs. the world. You can create 10 Winnies per day.");
  });

  it("words the Challenge Quota with how many are left, and no wait", () => {
    const thrown = refused({
      reason: "challenge-quota",
      limit: 200,
      left: 5,
      retryAt: new Date(NOW + 40 * MINUTE).toISOString(),
    });
    expect(duplicateRefusal(thrown, ORIGINAL, NOW))
      .toBe("Couldn’t duplicate Kitty vs. the world. It has 8 Challenges, and you have 5 of today’s 200 left.");
  });

  it("counts a single Challenge in the singular", () => {
    const thrown = refused({
      reason: "challenge-quota",
      limit: 200,
      left: 0,
      retryAt: null,
    });
    expect(duplicateRefusal(thrown, { name: "Solo", challengeCount: 1 }, NOW))
      .toBe("Couldn’t duplicate Solo. It has 1 Challenge, and you have 0 of today’s 200 left.");
  });

  it("leaves any other failure to the usual error toast", () => {
    expect(duplicateRefusal({
      statusCode: 404,
      data: { message: "That Winnie no longer exists." },
    }, ORIGINAL, NOW)).toBeNull();
    expect(duplicateRefusal(new TypeError("fetch failed"), ORIGINAL, NOW)).toBeNull();
  });
});
