import { describe, expect, it, vi } from "vitest";
import { apiError } from "../../tests/support/fetch-error";
import { translatorFor } from "../../tests/support/translator";
import { playMyselfPrompt, readyLine } from "./play-myself-prompt";

// The Copy dialog's prompt (#489, #508) as its hold button asks it (#509): the name is checked before a hold may start,
// and only the hold that confirms sends it. The request is the test's own.

function prompt() {
  const copy = vi.fn(async (name: string) => ({ id: "c1", name, challengeCount: 3 }));
  const p = playMyselfPrompt({
    copy,
    now: () => 0,
    t: translatorFor("en"),
  });
  p.start("Elden Ring (copy)");
  return { p, copy };
}

describe("the Copy dialog's check before a hold", () => {
  it("lets a hold start on a good name, and sends nothing", () => {
    const { p, copy } = prompt();
    expect(p.check()).toBe(true);
    expect(p.error.value).toBeUndefined();
    expect(copy).not.toHaveBeenCalled();
    expect(p.state.value.step).toBe("form");
  });

  it("stops the hold on an empty name and shows the field's error", () => {
    const { p, copy } = prompt();
    p.input("   ");
    expect(p.check()).toBe(false);
    expect(p.error.value).toBe("Give your copy a name.");
    expect(p.refusals.value).toBe(1);
    expect(copy).not.toHaveBeenCalled();
  });

  it("stops the hold on a name over 30 characters, and the field shakes each time", () => {
    const { p } = prompt();
    p.input("x".repeat(31));
    expect(p.check()).toBe(false);
    expect(p.check()).toBe(false);
    expect(p.error.value).toBe("Keep it to 30 characters. This one has 31.");
    expect(p.refusals.value).toBe(2);
  });

  it("lets a hold start as Try again after a failed request", async () => {
    const { p, copy } = prompt();
    copy.mockRejectedValueOnce(new Error("offline"));
    await p.submit();
    expect(p.state.value.step).toBe("failed");
    expect(p.check()).toBe(true);
  });

  it("lets no hold start while the Copy is being made", async () => {
    const { p, copy } = prompt();
    let finish!: () => void;
    copy.mockImplementationOnce(name => new Promise((resolve) => {
      finish = () => resolve({ id: "c1", name, challengeCount: 3 });
    }));
    const made = p.submit();
    expect(p.check()).toBe(false);
    expect(p.error.value).toBeUndefined();
    finish();
    await made;
  });
});

describe("the Copy's ready line and its announcement (#527)", () => {
  it("says where the Copy is, with its Challenges, and ends at the timers", () => {
    expect(readyLine(8)).toBe("It’s in My Winnies with 8 Challenges in the same order. Every timer is at 0:00.");
    expect(readyLine(1)).toBe("It’s in My Winnies with 1 Challenge in the same order. Every timer is at 0:00.");
  });
});

// What the API refused the Copy with (spec #483): it answers a code and its values, and the prompt words them in the
// reader's language.
describe("the Copy dialog after the API refused", () => {
  const NOW = Date.parse("2026-12-02T10:00:00.000Z");

  function refusedWith(thrown: unknown, language: "en" | "de" = "en") {
    const p = playMyselfPrompt({
      copy: async () => {
        throw thrown;
      },
      now: () => NOW,
      t: translatorFor(language),
    });
    p.start("Elden Ring (copy)");
    return p;
  }

  const winnieQuota = apiError("winnie-quota", {
    limit: 10,
    left: 0,
    asked: 1,
    retryAt: new Date(NOW + (3 * 60 + 12) * 60_000).toISOString(),
  });

  it("words the Winnie Quota and when to try again", async () => {
    const p = refusedWith(winnieQuota);
    expect(await p.submit()).toBe(false);
    expect(p.state.value).toMatchObject({
      step: "refused",
      refusal: { message: "You can create 10 Winnies per day.", detail: "Try again in 3 h 12 min." },
    });
  });

  it("words the Winnie Quota and when to try again in German", async () => {
    const p = refusedWith(winnieQuota, "de");
    await p.submit();
    expect(p.state.value).toMatchObject({
      step: "refused",
      refusal: { message: "Du kannst 10 Winnies pro Tag erstellen.", detail: "Versuch es in 3 Std. 12 Min. nochmal." },
    });
  });

  it("words the Challenge Quota", async () => {
    const p = refusedWith(apiError("challenge-quota", {
      limit: 200,
      left: 5,
      asked: 8,
      retryAt: null,
    }));
    await p.submit();
    expect(p.state.value).toMatchObject({
      step: "refused",
      refusal: {
        message: "You can add 200 Challenges per day.",
        detail: "It has 8 Challenges, and you have 5 of today’s 200 left.",
      },
    });
  });

  it("says a Winnie that has no Challenges left was not copied", async () => {
    const p = refusedWith(apiError("no-challenges"));
    await p.submit();
    expect(p.state.value).toMatchObject({
      step: "failed",
      failure: { reason: "emptied" },
    });
  });

  it("words the code the server refused the name with on the field, back on the form", async () => {
    const p = refusedWith(apiError("invalid", {
      fieldErrors: {
        name: ["name-too-long"],
      },
    }), "de");
    await p.submit();
    expect(p.state.value).toEqual({ step: "form" });
    expect(p.error.value).toBe("Der Name ist zu lang.");
  });
});
