import type { ResetWinnie } from "./reset";
import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { lastLifeDialog, resetNote, runIsPlayed } from "./reset";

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
    playersOn: false,
    totalRunningSince: "2026-12-11T12:00:00.000Z",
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
  it("says frame 25f's dialog with this Winnie's names, in English", () => {
    expect(lastLifeDialog(gauntlet(), en)).toEqual({
      title: "Lose the last Life?",
      body: "This ends Run 4 and resets everything.",
      undoable: "This can’t be undone.",
      resets: [
        "Cuphead is Open again",
        "Counters go back to zero",
        "Challenge Timers pause",
        "5 Lives again, Run 5 begins",
      ],
      stays: [
        "Each Challenge’s total time and Losses",
        "The Total Timer, still running",
        "Notes, Pinned and the order",
      ],
      action: "End Run 4",
    });
  });

  it("says it in German", () => {
    expect(lastLifeDialog(gauntlet(), de)).toMatchObject({
      title: "Das letzte Leben verlieren?",
      body: "Das beendet Run 4 und setzt alles zurück.",
      undoable: "Das lässt sich nicht rückgängig machen.",
      resets: [
        "Cuphead ist wieder offen",
        "Zähler gehen auf null",
        "Challenge-Timer pausieren",
        "Wieder 5 Leben, Run 5 beginnt",
      ],
      stays: [
        "Gesamtzeit und Niederlagen jeder Challenge",
        "Der Gesamt-Timer, er läuft weiter",
        "Notizen, Angepinntes und die Reihenfolge",
      ],
      action: "Run 4 beenden",
    });
  });

  it("counts the Won Challenges that open again, and names none when none is Won", () => {
    const twoWon = gauntlet({
      challenges: [
        challenge("Elden Ring", { status: "won" }),
        challenge("Cuphead", { status: "won" }),
        challenge("Celeste", { runLosses: 4 }),
      ],
    });
    expect(lastLifeDialog(twoWon, en).resets[0]).toBe("2 Won Challenges are Open again");
    expect(lastLifeDialog(twoWon, de).resets[0]).toBe("2 gewonnene Challenges sind wieder offen");

    const noneWon = gauntlet({
      challenges: [
        challenge("Celeste", { runLosses: 4 }),
      ],
    });
    expect(lastLifeDialog(noneWon, en).resets[0]).toBe("Counters go back to zero");
  });

  it("names each Challenge's Lives Per Challenge, and one Life in the singular", () => {
    expect(lastLifeDialog(gauntlet({ livesPerChallenge: true, lives: 3 }), en).resets.at(-1)).toBe("3 Lives each again, Run 5 begins");
    expect(lastLifeDialog(gauntlet({ livesPerChallenge: true, lives: 3 }), de).resets.at(-1)).toBe("Wieder 3 Leben pro Challenge, Run 5 beginnt");
    expect(lastLifeDialog(gauntlet({ lives: 1 }), en).resets.at(-1)).toBe("1 Life again, Run 5 begins");
  });

  it("keeps a paused Total Timer as it is, and the Players where they stand while Players is on", () => {
    const paused = lastLifeDialog(gauntlet({ totalRunningSince: null, playersOn: true }), en);
    expect(paused.stays).toEqual([
      "Each Challenge’s total time and Losses",
      "The Total Timer and its time",
      "Notes, Pinned and the order",
      "Players where they stand",
    ]);
    expect(lastLifeDialog(gauntlet({ playersOn: true }), de).stays.at(-1)).toBe("Spieler, wo sie stehen");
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

describe("runIsPlayed", () => {
  const fresh = () => gauntlet({
    runPlayed: false,
    challenges: [
      challenge("Elden Ring"),
      challenge("Celeste", { status: "todo", accumulatedSeconds: 0, runStartSeconds: 0 }),
    ],
  });

  it("is not, right after a Reset", () => {
    expect(runIsPlayed(fresh())).toBe(false);
  });

  it.each([
    [
      "a Challenge Timer runs",
      { runningSince: "2026-12-11T12:00:00.000Z" },
    ],
    [
      "a Challenge has time in the Run",
      { accumulatedSeconds: 601 },
    ],
    [
      "a Challenge is Won",
      { status: "won" as const },
    ],
    [
      "a Counter moved",
      { count: 1 },
    ],
    [
      "a Loss was recorded",
      { runLosses: 1 },
    ],
  ])("is once %s", (_, fields) => {
    const played = fresh();
    Object.assign(played.challenges[0]!, fields);
    expect(runIsPlayed(played)).toBe(true);
  });

  it("is once the server says so", () => {
    expect(runIsPlayed({
      ...fresh(),
      runPlayed: true,
    })).toBe(true);
  });
});
