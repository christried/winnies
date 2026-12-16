import type { CurrentRun, EndedRun } from "../../shared/utils/runs";
import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { currentRunCard, endedRunCard, runPartLine, runsSubtitle } from "./runs";

const en = translatorFor("en");
const de = translatorFor("de");

const run3: EndedRun = {
  number: 3,
  seconds: 4360,
  endedAt: "2026-12-10T21:14:00.000Z",
  endedBy: "Elden Ring",
  challenges: [
    {
      challengeId: "a",
      game: "Elden Ring",
      seconds: 1872,
      losses: 3,
      outcome: "ended",
    },
    {
      challengeId: "b",
      game: "Super Mario 64",
      seconds: 1205,
      losses: 1,
      outcome: "open",
    },
    {
      challengeId: "c",
      game: "Celeste",
      seconds: 531,
      losses: 1,
      outcome: "won",
    },
    {
      challengeId: "d",
      game: "Cuphead",
      seconds: 940,
      losses: 0,
      outcome: "won",
    },
  ],
};

const run4: CurrentRun = {
  number: 4,
  seconds: 5500,
  runningSince: null,
  livesLeft: 3,
  challenges: [
    {
      challengeId: "a",
      game: "Elden Ring",
      seconds: 60,
      runningSince: null,
      losses: 2,
      outcome: "open",
    },
    {
      challengeId: "c",
      game: "Celeste",
      seconds: 60,
      runningSince: null,
      losses: 0,
      outcome: "won",
    },
  ],
};

describe("runs' subtitle", () => {
  it("names the Winnie and its Lives, Shared or Per Challenge, and View only on the Shared View", () => {
    const winnie = { name: "Kitty vs. the world", lives: 5, livesPerChallenge: false };
    expect(runsSubtitle(en, winnie, false)).toBe("Kitty vs. the world · Gauntlet, 5 Lives");
    expect(runsSubtitle(en, { ...winnie, lives: 1 }, false)).toBe("Kitty vs. the world · Gauntlet, 1 Life");
    expect(runsSubtitle(de, winnie, true)).toBe("Kitty vs. the world · Gauntlet, 5 Leben · Nur zuschauen");
    expect(runsSubtitle(en, { ...winnie, livesPerChallenge: true }, true)).toBe("Kitty vs. the world · Gauntlet, 5 Lives per Challenge · View only");
  });
});

describe("an ended Run's card", () => {
  it("says which game ended it and when, in the reader's language, and how many were Won", () => {
    expect(endedRunCard(en, "en", run3, "UTC")).toEqual({
      title: "Run 3",
      meta: "Ended by Elden Ring · 10 Dec, 21:14",
      won: "2 / 4 won",
      show: "Show Run 3",
      hide: "Hide Run 3",
    });
    expect(endedRunCard(de, "de", run3, "UTC")).toMatchObject({
      meta: "Beendet von Elden Ring · 10. Dez., 21:14",
      won: "2 / 4 gewonnen",
      show: "Run 3 zeigen",
    });
  });
});

describe("the current Run's card", () => {
  it("says the pool's Lives left, or the Lives of each Challenge", () => {
    expect(currentRunCard(en, run4, { lives: 5, livesPerChallenge: false })).toMatchObject({
      title: "Run 4",
      meta: "3 / 5 Lives left",
      won: "1 / 2 won",
    });
    expect(currentRunCard(de, { ...run4, livesLeft: 1 }, { lives: 1, livesPerChallenge: false }).meta).toBe("1 / 1 Leben übrig");
    expect(currentRunCard(en, { ...run4, livesLeft: null }, { lives: 3, livesPerChallenge: true }).meta).toBe("3 Lives per Challenge");
  });
});

describe("a Challenge's part on a phone", () => {
  it("is its time and its Losses on one line", () => {
    expect(runPartLine(en, run3.challenges[0]!)).toBe("Time 31:12 · 3 Losses");
    expect(runPartLine(de, { ...run3.challenges[1]!, seconds: 3723 })).toBe("Zeit 1:02:03 · 1 Niederlage");
  });
});
