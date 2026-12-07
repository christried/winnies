import { describe, expect, it, vi } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { duplicateDialog, duplicateRefusal } from "./duplicate-winnie";

const en = translatorFor("en");
const de = translatorFor("de");

// A Duplicate Winnie a Quota refused (#413, #187): the Duplicate dialog (#508) names the Winnie and the Quota. What `$fetch`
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
      code: "winnie-quota",
      limit: 10,
      left: 0,
      retryAt: new Date(NOW + (3 * 60 + 12) * MINUTE).toISOString(),
    });
    expect(duplicateRefusal(thrown, ORIGINAL, NOW, en)).toEqual({
      title: "That’s 10 for today",
      message: "Couldn’t duplicate Kitty vs. the world, so nothing was copied. You can create 10 Winnies per day.",
      detail: "Try again in 3 h 12 min.",
    });
  });

  it("words the Winnie Quota without a wait when the server sent none", () => {
    const thrown = refused({
      code: "winnie-quota",
      limit: 10,
      left: 0,
      retryAt: null,
    });
    expect(duplicateRefusal(thrown, ORIGINAL, NOW, en)).toEqual({
      title: "That’s 10 for today",
      message: "Couldn’t duplicate Kitty vs. the world, so nothing was copied. You can create 10 Winnies per day.",
      detail: null,
    });
  });

  it("words the Challenge Quota with how many are left, then when the whole Copy fits", () => {
    const thrown = refused({
      code: "challenge-quota",
      limit: 200,
      left: 5,
      asked: 8,
      retryAt: new Date(NOW + 40 * MINUTE).toISOString(),
    });
    expect(duplicateRefusal(thrown, ORIGINAL, NOW, en)).toEqual({
      title: "Not enough Challenges left today",
      message: "Couldn’t duplicate Kitty vs. the world, so nothing was copied.",
      detail: "It has 8 Challenges, and you have 5 of today’s 200 left. Try again in 40 min.",
    });
  });

  it("words the Challenge Quota without a wait when the server sent none", () => {
    const thrown = refused({
      code: "challenge-quota",
      limit: 200,
      left: 5,
      asked: 8,
      retryAt: null,
    });
    expect(duplicateRefusal(thrown, ORIGINAL, NOW, en)?.detail)
      .toBe("It has 8 Challenges, and you have 5 of today’s 200 left.");
  });

  it("counts a single Challenge in the singular", () => {
    const thrown = refused({
      code: "challenge-quota",
      limit: 200,
      left: 0,
      retryAt: null,
    });
    expect(duplicateRefusal(thrown, { name: "Solo", challengeCount: 1 }, NOW, en)?.detail)
      .toBe("It has 1 Challenge, and you have 0 of today’s 200 left.");
  });

  it("words both Quotas in German", () => {
    const winnieQuota = refused({
      code: "winnie-quota",
      limit: 10,
      left: 0,
      retryAt: new Date(NOW + (3 * 60 + 12) * MINUTE).toISOString(),
    });
    expect(duplicateRefusal(winnieQuota, ORIGINAL, NOW, de)).toEqual({
      title: "Das sind 10 für heute",
      message: "Kitty vs. the world ließ sich nicht duplizieren, also wurde nichts kopiert. Du kannst 10 Winnies pro Tag erstellen.",
      detail: "Versuch es in 3 Std. 12 Min. nochmal.",
    });
    const challengeQuota = refused({
      code: "challenge-quota",
      limit: 200,
      left: 5,
      asked: 8,
      retryAt: new Date(NOW + (5 * 60 + 3) * MINUTE).toISOString(),
    });
    expect(duplicateRefusal(challengeQuota, ORIGINAL, NOW, de)).toEqual({
      title: "Heute nicht mehr genug Challenges übrig",
      message: "Kitty vs. the world ließ sich nicht duplizieren, also wurde nichts kopiert.",
      detail: "Sie hat 8 Challenges, und du hast heute noch 5 von 200 übrig. Versuch es in 5 Std. 3 Min. nochmal.",
    });
  });

  it("leaves any other failure to the dialog's failure", () => {
    expect(duplicateRefusal({
      statusCode: 404,
      data: { message: "That Winnie no longer exists." },
    }, ORIGINAL, NOW, en)).toBeNull();
    expect(duplicateRefusal(new TypeError("fetch failed"), ORIGINAL, NOW, en)).toBeNull();
  });
});

// The Duplicate dialog (#508): Play this myself!'s form in the Workspace, with the name prefilled and no ready step.
describe("duplicateDialog", () => {
  const COPY = { id: "copy-1", name: "Mine", challengeCount: 8 };

  function dialog(copy: (name: string) => Promise<typeof COPY> = async name => ({ ...COPY, name })) {
    const made = vi.fn();
    const sent = vi.fn(copy);
    const d = duplicateDialog({
      t: en,
      copy: sent,
      now: () => NOW,
      made,
      failureMessage: () => "Something went wrong. Please try again.",
    });
    return { d, made, sent };
  }

  it("prefills the name with \"{name} (copy)\"", () => {
    const { d } = dialog();
    d.start(ORIGINAL);
    expect(d.name.value).toBe("Kitty vs. the world (copy)");
    expect(d.state.value).toEqual({ step: "form" });
  });

  it("cuts a long name so the prefilled one fits the 30 characters", () => {
    const { d } = dialog();
    d.start({ name: "A name of exactly thirty chars", challengeCount: 1 });
    expect(d.name.value).toBe("A name of exactly thirt (copy)");
  });

  it("makes the Copy with the typed name and hands it over, with no ready step", async () => {
    const { d, made, sent } = dialog();
    d.start(ORIGINAL);
    d.input("  Rematch  ");
    expect(await d.submit()).toBe(true);
    expect(sent).toHaveBeenCalledWith("Rematch");
    expect(made).toHaveBeenCalledWith({ ...COPY, name: "Rematch" });
    expect(d.state.value.step).not.toBe("ready");
    expect(d.locked.value).toBe(false);
  });

  it("refuses a name over 30 characters with the prompt's message and sends nothing", async () => {
    const { d, sent } = dialog();
    d.start(ORIGINAL);
    d.input("x".repeat(31));
    expect(await d.submit()).toBe(false);
    expect(d.error.value).toBe("Keep it to 30 characters. This one has 31.");
    expect(sent).not.toHaveBeenCalled();
  });

  it("says a Quota's refusal in Duplicate's words", async () => {
    const { d, made } = dialog(async () => {
      throw refused({
        code: "winnie-quota",
        limit: 10,
        left: 0,
        retryAt: new Date(NOW + 30 * MINUTE).toISOString(),
      });
    });
    d.start(ORIGINAL);
    await d.submit();
    expect(d.state.value).toEqual({
      step: "refused",
      refusal: {
        title: "That’s 10 for today",
        message: "Couldn’t duplicate Kitty vs. the world, so nothing was copied. You can create 10 Winnies per day.",
        detail: "Try again in 30 min.",
      },
    });
    expect(made).not.toHaveBeenCalled();
  });

  it("offers Try again after a failed request, with the typed name kept", async () => {
    let fail = true;
    const { d, made, sent } = dialog(async (name) => {
      if (fail)
        throw Object.assign(new Error("Server error"), { statusCode: 500, data: {} });
      return { ...COPY, name };
    });
    d.start(ORIGINAL);
    d.input("Rematch");
    await d.submit();
    expect(d.state.value).toEqual({
      step: "failed",
      failure: { reason: "request", message: "Something went wrong. Please try again." },
    });
    expect(d.name.value).toBe("Rematch");

    fail = false;
    expect(await d.submit()).toBe(true);
    expect(sent).toHaveBeenLastCalledWith("Rematch");
    expect(made).toHaveBeenCalledOnce();
  });
});
