import { describe, expect, it } from "vitest";
import { livesFloor } from "../../shared/utils/gauntlet";
import { translatorFor } from "../../tests/support/translator";
import { livesFieldMessage, lossSentences, shieldsOf, switchGoes } from "./lives";

const en = translatorFor("en");
const de = translatorFor("de");

describe("shieldsOf", () => {
  it("draws one shield per Life up to 10, the ones left full and first, the lost ones after them", () => {
    expect(shieldsOf(5, 3)).toEqual(["full", "full", "full", "lost", "lost"]);
    expect(shieldsOf(10, 10)).toHaveLength(10);
  });

  it("marks the last Life", () => {
    expect(shieldsOf(5, 1)).toEqual(["last", "lost", "lost", "lost", "lost"]);
    expect(shieldsOf(1, 1)).toEqual(["last"]);
  });

  it("draws a row's Lives pill with at most 5 shields, and its last Life as one shield (#735, frame 25d)", () => {
    expect(shieldsOf(3, 2, 5)).toEqual(["full", "full", "lost"]);
    expect(shieldsOf(8, 6, 5)).toEqual(["full"]);
    expect(shieldsOf(3, 1, 5)).toEqual(["last", "lost", "lost"]);
  });

  it("draws one shield for all above 10 Lives, the number carrying them", () => {
    expect(shieldsOf(50, 37)).toEqual(["full"]);
    expect(shieldsOf(50, 1)).toEqual(["last"]);
  });
});

describe("livesFieldMessage", () => {
  const RUN = [
    { id: "a", game: "Elden Ring", runLosses: 2 },
    { id: "b", game: "Celeste", runLosses: 0 },
  ];

  it("says the range", () => {
    expect(livesFieldMessage("lives-out-of-range", livesFloor(false, RUN), en)).toBe("From 1 to 99.");
    expect(livesFieldMessage("lives-out-of-range", livesFloor(false, RUN), de)).toBe("Von 1 bis 99.");
  });

  it("says Shared's floor by the Run's Losses", () => {
    expect(livesFieldMessage("lives-below-floor", livesFloor(false, RUN), en)).toBe("At least 3: this Run has lost 2.");
    expect(livesFieldMessage("lives-below-floor", livesFloor(false, RUN), de)).toBe("Mindestens 3: Dieser Run hat 2 verloren.");
  });

  it("says Per Challenge's floor by the Challenge with the most Losses in the Run", () => {
    expect(livesFieldMessage("lives-below-floor", livesFloor(true, RUN), en)).toBe("At least 3: Elden Ring has lost 2 in this Run.");
    expect(livesFieldMessage("lives-below-floor", livesFloor(true, RUN), de)).toBe("Mindestens 3: Elden Ring hat in diesem Run 2 verloren.");
  });
});

describe("lossSentences", () => {
  const standard = { gameMode: "standard" as const, lives: 1, livesPerChallenge: false };

  it("keeps a Standard Winnie's toast and announcements", () => {
    const challenges = [
      {
        id: "a",
        game: "Celeste",
        losses: 3,
        runLosses: 0,
      },
    ];

    expect(lossSentences({ ...standard, challenges }, "a", en)).toEqual({
      recorded: "Loss recorded. Celeste is at 3 Losses.",
      announced: "Loss recorded for Celeste. 3 so far.",
      undone: "Loss taken back. Celeste is at 3.",
    });
  });

  it("names the unit in a Standard Winnie's toast, one Loss in the singular, in both languages (spec #791)", () => {
    const one = [
      {
        id: "a",
        game: "Celeste",
        losses: 1,
        runLosses: 0,
      },
    ];
    const three = [
      {
        id: "a",
        game: "Celeste",
        losses: 3,
        runLosses: 0,
      },
    ];
    expect(lossSentences({ ...standard, challenges: one }, "a", en).recorded).toBe("Loss recorded. Celeste is at 1 Loss.");
    expect(lossSentences({ ...standard, challenges: one }, "a", de).recorded).toBe("Niederlage gezählt. Celeste steht bei 1 Niederlage.");
    expect(lossSentences({ ...standard, challenges: three }, "a", de).recorded).toBe("Niederlage gezählt. Celeste steht bei 3 Niederlagen.");
  });

  it("names a Gauntlet's Lives left, from the Shared pool", () => {
    const gauntlet = { gameMode: "gauntlet" as const, lives: 5, livesPerChallenge: false };
    const challenges = [
      {
        id: "a",
        game: "Elden Ring",
        losses: 4,
        runLosses: 2,
      },
      {
        id: "b",
        game: "Celeste",
        losses: 0,
        runLosses: 1,
      },
    ];

    expect(lossSentences({ ...gauntlet, challenges }, "a", en)).toEqual({
      recorded: "Loss on Elden Ring. 2 of 5 Lives left.",
      announced: "Loss recorded for Elden Ring. 2 of 5 Lives left.",
      undone: "Loss taken back on Elden Ring. 2 of 5 Lives left.",
    });
    expect(lossSentences({ ...gauntlet, challenges }, "a", de).recorded).toBe("Niederlage bei Elden Ring. Noch 2 von 5 Leben.");
  });

  it("names a Per Challenge Gauntlet's Lives left of that Challenge, and one Life as one", () => {
    const gauntlet = { gameMode: "gauntlet" as const, lives: 3, livesPerChallenge: true };
    const challenges = [
      {
        id: "a",
        game: "Elden Ring",
        losses: 1,
        runLosses: 1,
      },
      {
        id: "b",
        game: "Celeste",
        losses: 2,
        runLosses: 2,
      },
    ];

    expect(lossSentences({ ...gauntlet, challenges }, "a", en).recorded).toBe("Loss on Elden Ring. 2 of 3 Lives left.");
    expect(lossSentences({
      ...gauntlet,
      lives: 1,
      challenges: [
        {
          id: "a",
          game: "Tunic",
          losses: 0,
          runLosses: 0,
        },
      ],
    }, "a", en).recorded)
      .toBe("Loss on Tunic. 1 of 1 Life left.");
  });
});

describe("switchGoes", () => {
  const gauntlet = {
    gameMode: "gauntlet" as const,
    lives: 1,
    livesPerChallenge: false,
    inOrder: false,
    runNumber: 1,
  };

  it("names the Lives and Per Challenge with this Winnie's numbers, and the ended Runs", () => {
    expect(switchGoes({
      ...gauntlet,
      lives: 5,
      livesPerChallenge: true,
      inOrder: true,
      runNumber: 4,
    }, en)).toEqual([
      "5 Lives, Per Challenge",
      "In order",
      "Runs: 3 ended Runs and their record",
    ]);
    expect(switchGoes({
      ...gauntlet,
      lives: 5,
      livesPerChallenge: true,
      inOrder: true,
      runNumber: 4,
    }, de)).toEqual([
      "5 Leben, Pro Challenge",
      "Der Reihe nach",
      "Runs: 3 beendete Runs und ihre Aufzeichnung",
    ]);
  });

  it("names only what is not the default", () => {
    expect(switchGoes({ ...gauntlet, lives: 3 }, en)).toEqual(["3 Lives"]);
    expect(switchGoes({ ...gauntlet, livesPerChallenge: true }, en)).toEqual(["1 Life, Per Challenge"]);
    expect(switchGoes({ ...gauntlet, runNumber: 2 }, en)).toEqual(["Runs: 1 ended Run and its record"]);
    expect(switchGoes(gauntlet, en)).toEqual([]);
  });
});
