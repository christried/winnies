import { describe, expect, it, vi } from "vitest";
import { apiError } from "../../tests/support/fetch-error";
import { translatorFor } from "../../tests/support/translator";
import { backLine, copyContents, playMyselfPrompt, promptAnnouncement, readyLine } from "./play-myself-prompt";

const en = translatorFor("en");
const de = translatorFor("de");

// The Copy dialog's prompt (#489, #508) as its hold button asks it (#509): the name is checked before a hold may start,
// and only the hold that confirms sends it. The request is the test's own.

function prompt(t = en) {
  const copy = vi.fn(async (name: string) => ({ id: "c1", name, challengeCount: 3 }));
  const p = playMyselfPrompt({
    t,
    copy,
    now: () => 0,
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
    expect(readyLine(en, 8)).toBe("It’s in My Winnies with 8 Challenges in the same order. Every timer is at 0:00.");
    expect(readyLine(en, 1)).toBe("It’s in My Winnies with 1 Challenge in the same order. Every timer is at 0:00.");
  });
});

// The Viewer's language (#544): the Copy dialog's own sentences in German, whatever the source Owner speaks.
describe("the Copy dialog in German", () => {
  const HOUR = 3_600_000;

  /**
   * A prompt in German whose request fails with what the test throws.
   * @param thrown what `$fetch` throws
   * @returns the prompt after its submit
   */
  async function failedWith(thrown: unknown) {
    const { p, copy } = prompt(de);
    copy.mockRejectedValueOnce(thrown);
    await p.submit();
    return p;
  }

  it("says the ready line and its announcement in German", () => {
    expect(readyLine(de, 1)).toBe("Sie liegt in Meine Winnies, mit 1 Challenge in derselben Reihenfolge. Jeder Timer steht auf 0:00.");
    expect(promptAnnouncement(de, {
      step: "ready",
      copy: { id: "c1", name: "Mein Run", challengeCount: 3 },
    }))
      .toBe("Gehört dir. Los, gewinn! Sie liegt in Meine Winnies, mit 3 Challenges in derselben Reihenfolge. Jeder Timer steht auf 0:00.");
    expect(promptAnnouncement(de, { step: "copying" })).toBe("Kopiere…");
  });

  it("greets the Viewer back from the sign-in in German", () => {
    expect(backLine(de, "kitty")).toBe("Angemeldet als kitty. Weiter, wo du aufgehört hast.");
  });

  it("counts what comes with the Copy in German, and what starts fresh", () => {
    const contents = copyContents(de, {
      briefing: null,
      challenges: [
        { pinned: true, target: 120, note: null },
        { pinned: false, target: 0, note: null },
      ],
    });
    expect(contents.keeps.map(line => `${line.label}: ${line.sub}`)).toEqual([
      "2 Challenges: Spiele und Siegbedingungen",
      "Ihre Reihenfolge: Genau wie hier",
      "1 Pin: Bleiben oben",
      "1 Zähler-Ziel: Wie 0 / 120",
    ]);
    expect(contents.fresh.map(line => line.label)).toEqual(["Jeder Timer", "Zählerstände", "Siege"]);
  });

  it("says the notes come along when a Challenge has one, and counts them, in both languages", () => {
    const source = {
      briefing: null,
      challenges: [
        { pinned: false, target: 0, note: "Pantheon 5 counts." },
        { pinned: false, target: 0, note: null },
        { pinned: false, target: 0, note: "No charms.\nNo nail upgrades." },
      ],
    };
    const noteLine = (t: typeof en) => copyContents(t, source).keeps.find(line => line.icon === "sticky_note_2");

    expect(noteLine(en)).toMatchObject({ label: "2 notes", sub: "Notes come along too." });
    expect(noteLine(de)).toMatchObject({ label: "2 Notizen", sub: "Notizen kommen auch mit." });
    expect(copyContents(en, {
      briefing: null,
      challenges: [
        { pinned: false, target: 0, note: "Only one" },
      ],
    }).keeps.at(-1)).toMatchObject({ label: "1 note" });
  });

  it("leaves the notes line out when no Challenge has a note", () => {
    const contents = copyContents(en, {
      briefing: null,
      challenges: [
        { pinned: true, target: 5, note: null },
      ],
    });
    expect(contents.keeps.map(line => line.icon)).not.toContain("sticky_note_2");
  });

  it("says the Briefing comes along when the Winnie has one, last in the list, in both languages", () => {
    const source = {
      briefing: "Download everything first.",
      challenges: [
        { pinned: true, target: 5, note: "No charms." },
      ],
    };

    expect(copyContents(en, source).keeps.map(line => line.label)).toEqual([
      "1 Challenge",
      "Their order",
      "1 Pin",
      "1 counter target",
      "1 note",
      "Briefing",
    ]);
    expect(copyContents(en, source).keeps.at(-1)).toMatchObject({ label: "Briefing", sub: "The Briefing comes along." });
    expect(copyContents(de, source).keeps.at(-1)).toMatchObject({ label: "Briefing", sub: "Das Briefing kommt mit." });
  });

  it("leaves the Briefing's line out when the Winnie has none", () => {
    const contents = copyContents(en, {
      briefing: null,
      challenges: [
        { pinned: false, target: 0, note: null },
      ],
    });
    expect(contents.keeps.map(line => line.label)).toEqual(["1 Challenge", "Their order"]);
  });

  it("words the Winnie Quota's refusal in German, with the wait", async () => {
    const p = await failedWith(apiError("winnie-quota", {
      limit: 10,
      retryAt: new Date(3 * HOUR + 12 * 60_000).toISOString(),
    }));
    expect(p.state.value).toMatchObject({
      step: "refused",
      refusal: { title: "Das sind 10 für heute", message: "Du kannst 10 Winnies pro Tag erstellen.", detail: "Versuch es in 3 Std. 12 Min. nochmal." },
    });
  });

  it("words the Challenge Quota's refusal in German, with the Challenges it tried", async () => {
    const p = await failedWith(apiError("challenge-quota", {
      limit: 200,
      left: 2,
      asked: 3,
    }));
    expect(p.state.value).toMatchObject({
      step: "refused",
      refusal: {
        title: "Heute nicht mehr genug Challenges übrig",
        detail: "Sie hat 3 Challenges, und du hast heute noch 2 von 200 übrig.",
      },
    });
  });

  it("words the Challenge Quota's refusal in German, with when the whole Copy fits", async () => {
    const p = await failedWith(apiError("challenge-quota", {
      limit: 200,
      left: 2,
      asked: 3,
      retryAt: new Date(3 * HOUR + 12 * 60_000).toISOString(),
    }));
    expect(p.state.value).toMatchObject({
      step: "refused",
      refusal: {
        detail: "Sie hat 3 Challenges, und du hast heute noch 2 von 200 übrig. Versuch es in 3 Std. 12 Min. nochmal.",
      },
    });
  });

  it("says why nothing was copied in German", async () => {
    expect((await failedWith({ statusCode: 404 })).state.value)
      .toMatchObject({
        step: "failed",
        failure: { reason: "gone", message: "Diese Winnie gibt’s nicht mehr, also wurde nichts kopiert." },
      });
    expect((await failedWith(apiError("no-challenges"))).state.value)
      .toMatchObject({
        step: "failed",
        failure: { reason: "emptied" },
      });
    expect((await failedWith({ statusCode: 500 })).state.value)
      .toMatchObject({
        step: "failed",
        failure: { reason: "request", message: "Bei uns ist etwas schiefgegangen, also wurde nichts kopiert. Versuch’s bitte nochmal." },
      });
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

  it("words the Challenge Quota and when the whole Copy fits", async () => {
    const p = refusedWith(apiError("challenge-quota", {
      limit: 200,
      left: 5,
      asked: 8,
      retryAt: new Date(NOW + (3 * 60 + 12) * 60_000).toISOString(),
    }));
    await p.submit();
    expect(p.state.value).toMatchObject({
      step: "refused",
      refusal: {
        message: "You can add 200 Challenges per day.",
        detail: "It has 8 Challenges, and you have 5 of today’s 200 left. Try again in 3 h 12 min.",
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

describe("the Copy dialog's sign-in (#492, #574)", () => {
  /**
   * A signed-out Viewer's prompt.
   * @param signIn the sign-in's start
   * @param t the reader's translate function
   * @returns the prompt, and the providers the sign-in was started with
   */
  function signedOut(signIn: () => Promise<boolean>, t = en) {
    const started: string[] = [];
    const p = playMyselfPrompt({
      t,
      copy: async () => ({ id: "copy", name: "Copy", challengeCount: 0 }),
      now: () => 0,
      account: {
        signedIn: () => false,
        signIn: (provider) => {
          started.push(provider);
          return signIn();
        },
      },
    });
    return { p, started };
  }

  it("leaves for the provider that was pressed, and locks until the page is gone", async () => {
    const { p, started } = signedOut(async () => true);

    expect(await p.signIn("twitch")).toBe(true);

    expect(started).toEqual(["twitch"]);
    expect(p.state.value).toEqual({ step: "redirecting", provider: "twitch" });
    expect(p.locked.value).toBe(true);
  });

  it("starts no second sign-in while one is on its way", async () => {
    const { p, started } = signedOut(() => new Promise(() => {}));

    void p.signIn("discord");
    expect(await p.signIn("twitch")).toBe(false);

    expect(started).toEqual(["discord"]);
    expect(p.state.value).toEqual({ step: "redirecting", provider: "discord" });
  });

  it("gives both buttons back when the sign-in could not start, and names the provider that failed", async () => {
    const { p } = signedOut(async () => false);

    expect(await p.signIn("twitch")).toBe(false);
    expect(p.state.value).toEqual({ step: "signed-out" });
    expect(p.signInError.value).toBe("Couldn’t sign you in with Twitch.");

    await p.signIn("discord");
    expect(p.signInError.value).toBe("Couldn’t sign you in with Discord.");
  });

  it("names the provider that failed in German", async () => {
    const { p } = signedOut(async () => false, de);

    await p.signIn("twitch");

    expect(p.signInError.value).toBe("Die Anmeldung mit Twitch hat nicht geklappt.");
  });

  it("offers the sign-in again when the browser comes back from the provider", async () => {
    const { p } = signedOut(async () => true);
    await p.signIn("twitch");

    p.cameBack();

    expect(p.state.value).toEqual({ step: "signed-out" });
  });
});
