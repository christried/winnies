import type { DiscordSummaryRow } from "./discord-settings";
import type { WinnieSettings } from "./winnie-settings";
import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { discordSummaryWords, gameModeSummaryWords, lossesSummaryWords, playersSummaryWords } from "./settings-summaries";
import { defaultWinnieSettings } from "./winnie-settings";

// What a folded group of the Winnie settings says of itself (#797): one line per group, in English and German.

const en = translatorFor("en");
const de = translatorFor("de");

function settings(changes: Partial<WinnieSettings> = {}): WinnieSettings {
  return {
    ...defaultWinnieSettings(),
    ...changes,
  };
}

function discord(changes: Partial<DiscordSummaryRow> = {}): DiscordSummaryRow {
  return {
    webhookLastFour: "Xk3Q",
    notifyWon: false,
    notifyComplete: false,
    notifyLoss: false,
    notifyGiveUp: false,
    notifyReset: false,
    pausedAt: null,
    lastAnswer: null,
    ...changes,
  };
}

describe("the Game Mode's summary", () => {
  it("names Standard", () => {
    expect(gameModeSummaryWords(settings(), en)).toBe("Standard");
    expect(gameModeSummaryWords(settings(), de)).toBe("Standard");
  });

  it("names a Gauntlet with its Lives", () => {
    expect(gameModeSummaryWords(settings({ gameMode: "gauntlet", lives: 3 }), en)).toBe("Gauntlet · 3 Lives");
    expect(gameModeSummaryWords(settings({ gameMode: "gauntlet", lives: 1 }), en)).toBe("Gauntlet · 1 Life");
    expect(gameModeSummaryWords(settings({ gameMode: "gauntlet", lives: 3 }), de)).toBe("Gauntlet · 3 Leben");
  });

  it("says when the Lives are Per Challenge", () => {
    const perChallenge = settings({ gameMode: "gauntlet", lives: 2, livesPerChallenge: true });
    expect(gameModeSummaryWords(perChallenge, en)).toBe("Gauntlet · 2 Lives per Challenge");
    expect(gameModeSummaryWords(perChallenge, de)).toBe("Gauntlet · 2 Leben pro Challenge");
  });
});

describe("the Losses' summary", () => {
  it("says whether Losses are tracked", () => {
    expect(lossesSummaryWords(settings(), en)).toBe("Off");
    expect(lossesSummaryWords(settings({ trackLosses: true }), en)).toBe("On");
    expect(lossesSummaryWords(settings({ trackLosses: true }), de)).toBe("An");
  });

  it("is On in a Gauntlet, which always counts Losses", () => {
    expect(lossesSummaryWords(settings({ gameMode: "gauntlet", trackLosses: false }), en)).toBe("On");
  });
});

describe("the Players' summary", () => {
  it("says Off while Players are off, whatever the team", () => {
    expect(playersSummaryWords(settings(), 4, en)).toBe("Off");
    expect(playersSummaryWords(settings(), 0, de)).toBe("Aus");
  });

  it("counts the team while Players are on", () => {
    expect(playersSummaryWords(settings({ playersOn: true }), 4, en)).toBe("On · 4 Players");
    expect(playersSummaryWords(settings({ playersOn: true }), 1, en)).toBe("On · 1 Player");
    expect(playersSummaryWords(settings({ playersOn: true }), 4, de)).toBe("An · 4 Spieler");
  });

  it("says On alone before the team has anyone", () => {
    expect(playersSummaryWords(settings({ playersOn: true }), 0, en)).toBe("On");
  });
});

describe("the Discord notifications' summary", () => {
  const facts = { trackLosses: false, gauntlet: false };

  it("says Not set up without a webhook", () => {
    expect(discordSummaryWords(null, facts, en)).toBe("Not set up");
    expect(discordSummaryWords(null, facts, de)).toBe("Nicht eingerichtet");
  });

  it("counts the switches that post", () => {
    expect(discordSummaryWords(discord({ notifyWon: true, notifyComplete: true }), facts, en)).toBe("2 on");
    expect(discordSummaryWords(discord({ notifyWon: true, notifyComplete: true }), facts, de)).toBe("2 an");
    expect(discordSummaryWords(discord(), facts, en)).toBe("All off");
    expect(discordSummaryWords(discord(), facts, de)).toBe("Alle aus");
  });

  it("leaves out the Loss without tracking and the Reset outside a Gauntlet, as the list does", () => {
    const all = discord({ notifyWon: true, notifyLoss: true, notifyReset: true });
    expect(discordSummaryWords(all, facts, en)).toBe("1 on");
    expect(discordSummaryWords(all, { trackLosses: true, gauntlet: true }, en)).toBe("3 on");
  });

  it("says Failing while posting is paused", () => {
    const paused = discord({ notifyWon: true, pausedAt: "2026-12-01T10:00:00.000Z" });
    expect(discordSummaryWords(paused, facts, en)).toBe("Failing");
  });
});
