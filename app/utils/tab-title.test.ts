import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { sharedTabWinnie, tabTitle } from "./tab-title";

const NAME = "Kitty vs. the world";
const en = translatorFor("en");
const de = translatorFor("de");

describe("tabTitle", () => {
  it.each([
    [
      "Running",
      { name: NAME, state: "running", totalSeconds: 125 },
      "Winnies - ▶ 02:05 - Kitty vs. the world",
    ],
    [
      "Running from an hour on",
      { name: NAME, state: "running", totalSeconds: 3725 },
      "Winnies - ▶ 1:02:05 - Kitty vs. the world",
    ],
    [
      "Paused",
      { name: NAME, state: "paused", totalSeconds: 59 },
      "Winnies - ❚❚ 00:59 - Kitty vs. the world",
    ],
    [
      "Complete",
      { name: NAME, state: "complete", totalSeconds: 3725 },
      "Winnies - ✿ Complete - Kitty vs. the world",
    ],
    [
      "Not started",
      { name: NAME, state: "not-started", totalSeconds: 0 },
      "Winnies - Kitty vs. the world",
    ],
    [
      "Given up",
      { name: NAME, state: "given-up", totalSeconds: 3725 },
      "Winnies - ⚑ Given up - Kitty vs. the world",
    ],
  ] as const)("%s reads %s in English", (_case, winnie, title) => {
    expect(tabTitle(en, winnie, "Winnies")).toBe(title);
  });

  it.each([
    [
      "Running",
      { name: NAME, state: "running", totalSeconds: 125 },
      "Winnies - ▶ 02:05 - Kitty vs. the world",
    ],
    [
      "Paused",
      { name: NAME, state: "paused", totalSeconds: 59 },
      "Winnies - ❚❚ 00:59 - Kitty vs. the world",
    ],
    [
      "Complete",
      { name: NAME, state: "complete", totalSeconds: 3725 },
      "Winnies - ✿ Fertig - Kitty vs. the world",
    ],
    [
      "Not started",
      { name: NAME, state: "not-started", totalSeconds: 0 },
      "Winnies - Kitty vs. the world",
    ],
    [
      "Given up",
      { name: NAME, state: "given-up", totalSeconds: 3725 },
      "Winnies - ⚑ Aufgegeben - Kitty vs. the world",
    ],
  ] as const)("%s reads %s in German", (_case, winnie, title) => {
    expect(tabTitle(de, winnie, "Winnies")).toBe(title);
  });

  it("is the product name with no Winnie, in both languages", () => {
    expect(tabTitle(en, null, "Winnies")).toBe("Winnies");
    expect(tabTitle(de, null, "Winnies")).toBe("Winnies");
  });

  it("starts with the build's product name, so staging is told apart", () => {
    expect(tabTitle(en, { name: NAME, state: "not-started", totalSeconds: 0 }, "Winnies Staging")).toBe("Winnies Staging - Kitty vs. the world");
    expect(tabTitle(en, { name: NAME, state: "running", totalSeconds: 125 }, "Winnies Staging")).toBe("Winnies Staging - ▶ 02:05 - Kitty vs. the world");
    expect(tabTitle(en, null, "Winnies Staging")).toBe("Winnies Staging");
  });
});

describe("sharedTabWinnie", () => {
  const NOW = Date.parse("2026-01-01T10:00:00Z");
  const won = { status: "won" as const };
  const open = { status: "todo" as const };

  it("a Winnie whose Total Timer has not run is Not started", () => {
    expect(sharedTabWinnie({
      name: NAME,
      totalAccumulatedSeconds: 0,
      totalRunningSince: null,
      givenUpAt: null,
      challenges: [open],
    }, false, NOW))
      .toEqual({ name: NAME, state: "not-started", totalSeconds: 0 });
  });

  it("a running Total Timer counts from when it started, up to now", () => {
    expect(sharedTabWinnie({
      name: NAME,
      totalAccumulatedSeconds: 60,
      totalRunningSince: "2026-01-01T09:59:30Z",
      givenUpAt: null,
      challenges: [open],
    }, false, NOW))
      .toEqual({ name: NAME, state: "running", totalSeconds: 90 });
  });

  it("a stopped Total Timer that has run is Paused at its accumulated seconds", () => {
    expect(sharedTabWinnie({
      name: NAME,
      totalAccumulatedSeconds: 75,
      totalRunningSince: null,
      givenUpAt: null,
      challenges: [open],
    }, false, NOW))
      .toEqual({ name: NAME, state: "paused", totalSeconds: 75 });
  });

  it("a Winnie with every Challenge Won is Complete", () => {
    expect(sharedTabWinnie({
      name: NAME,
      totalAccumulatedSeconds: 75,
      totalRunningSince: null,
      givenUpAt: null,
      challenges: [won, won],
    }, false, NOW))
      .toEqual({ name: NAME, state: "complete", totalSeconds: 75 });
  });

  it("a Winnie given up is Given up at its accumulated seconds", () => {
    expect(sharedTabWinnie({
      name: NAME,
      totalAccumulatedSeconds: 75,
      totalRunningSince: null,
      givenUpAt: "2026-01-01T09:59:30Z",
      challenges: [open],
    }, false, NOW))
      .toEqual({ name: NAME, state: "given-up", totalSeconds: 75 });
  });

  it("a Gone Share Link shows no Winnie, whatever the last snapshot said", () => {
    expect(sharedTabWinnie({
      name: NAME,
      totalAccumulatedSeconds: 75,
      totalRunningSince: null,
      givenUpAt: null,
      challenges: [won],
    }, true, NOW))
      .toBeNull();
  });

  it("no snapshot yet shows no Winnie", () => {
    expect(sharedTabWinnie(undefined, false, NOW)).toBeNull();
  });
});
