import type { ResetWinnie } from "./reset";
import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { lastLifeDialog, resetNote } from "./reset";

const en = translatorFor("en");
const de = translatorFor("de");

/**
 * A Challenge of a Gauntlet in Run 4, untouched in the Run unless said otherwise.
 * @param id its id, and its game's name
 * @param fields what differs from that
 * @returns the Challenge as the Reset's words read it
 */
function challenge(id: string, fields: Partial<ResetWinnie["challenges"][number]> = {}): ResetWinnie["challenges"][number] {
  return {
    id,
    game: id,
    status: "active",
    count: 0,
    runLosses: 0,
    accumulatedSeconds: 600,
    runStartSeconds: 600,
    runningSince: null,
    ...fields,
  };
}

/**
 * Frame 25f's Gauntlet: Run 4 with 5 Lives, Shared, one left; Cuphead Won.
 * @param fields what differs from the frame
 * @returns the Gauntlet as the Reset's words read it
 */
function gauntlet(fields: Partial<ResetWinnie> = {}): ResetWinnie {
  return {
    gameMode: "gauntlet",
    lives: 5,
    livesPerChallenge: false,
    runNumber: 4,
    runPlayed: true,
    challenges: [
      challenge("Elden Ring", { runLosses: 2 }),
      challenge("Super Mario 64", { runLosses: 1 }),
      challenge("Celeste", { runLosses: 1 }),
      challenge("Cuphead", { status: "won" }),
    ],
    ...fields,
  };
}

describe("lastLifeDialog", () => {
  it("asks frame 25f's question, without what resets and what stays (spec #791), in English", () => {
    expect(lastLifeDialog(gauntlet(), en)).toEqual({
      title: "Lose the last Life?",
      body: "This ends Run 4 and resets everything.",
      undoable: "This can’t be undone.",
      action: "End Run 4",
    });
  });

  it("asks it in German", () => {
    expect(lastLifeDialog(gauntlet(), de)).toEqual({
      title: "Das letzte Leben verlieren?",
      body: "Das beendet Run 4 und setzt alles zurück.",
      undoable: "Das lässt sich nicht rückgängig machen.",
      action: "Run 4 beenden",
    });
  });
});

describe("resetNote", () => {
  it("says which Run ended, which Challenge took the last Life, what was reset and that the next Run has begun", () => {
    expect(resetNote({ endedRun: 4, game: "Elden Ring" }, en)).toEqual({
      title: "Run 4 is over. Elden Ring took the last Life.",
      body: "Wins, Counters and Challenge Timers are reset; totals and the Total Timer keep going. Run 5 has begun.",
      announced: "Run 4 is over. Elden Ring took the last Life. Wins, Counters and Challenge Timers are reset; totals and the Total Timer keep going. Run 5 has begun.",
    });
    expect(resetNote({ endedRun: 4, game: "Elden Ring" }, de)).toEqual({
      title: "Run 4 ist vorbei. Elden Ring hat das letzte Leben gekostet.",
      body: "Siege, Zähler und Challenge-Timer sind zurückgesetzt; Gesamtwerte und der Gesamt-Timer laufen weiter. Run 5 läuft.",
      announced: "Run 4 ist vorbei. Elden Ring hat das letzte Leben gekostet. Siege, Zähler und Challenge-Timer sind zurückgesetzt; Gesamtwerte und der Gesamt-Timer laufen weiter. Run 5 läuft.",
    });
  });

  it("leaves the Challenge out when it is not known", () => {
    expect(resetNote({ endedRun: 4, game: null }, en)).toMatchObject({
      title: "Run 4 is over.",
      announced: "Run 4 is over. Wins, Counters and Challenge Timers are reset; totals and the Total Timer keep going. Run 5 has begun.",
    });
    expect(resetNote({ endedRun: 4, game: null }, de)).toMatchObject({
      title: "Run 4 ist vorbei.",
      announced: "Run 4 ist vorbei. Siege, Zähler und Challenge-Timer sind zurückgesetzt; Gesamtwerte und der Gesamt-Timer laufen weiter. Run 5 läuft.",
    });
  });
});
