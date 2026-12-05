import type { RowChallenge } from "./challenge-row";
import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { challengeRowLook, controlName } from "./challenge-row";

const RUNNING_SINCE = "2026-12-02T09:00:00.000Z";

function challenge(over: Partial<RowChallenge> = {}): RowChallenge {
  return {
    status: "todo",
    pinned: false,
    accumulatedSeconds: 0,
    runningSince: null,
    ...over,
  };
}

// The three cues of each state (07-accessibility.md, "Non-colour cues"): a colour, a shape or an icon, and a word. The
// colour and the shape are the row's; this reads which state it is in. No state has a pill any more (#499): the
// Challenge Timer's spoken state, the toggles' names and the Face say it.
describe("challengeRowLook", () => {
  it("reads an Open Challenge that never ran as open and not started", () => {
    expect(challengeRowLook(challenge())).toEqual({
      state: "open",
      timer: "notStarted",
      tape: false,
    });
  });

  it("reads a Challenge with time that is not running as open and paused", () => {
    expect(challengeRowLook(challenge({ status: "active", accumulatedSeconds: 61 }))).toMatchObject({
      state: "open",
      timer: "paused",
    });
  });

  it("reads a running Challenge as running", () => {
    expect(challengeRowLook(challenge({ status: "active", runningSince: RUNNING_SINCE }))).toEqual({
      state: "running",
      timer: "running",
      tape: false,
    });
  });

  it("reads a Won Challenge as Won, also when its timer still says running", () => {
    for (const runningSince of [null, RUNNING_SINCE]) {
      expect(challengeRowLook(challenge({ status: "won", accumulatedSeconds: 4000, runningSince }))).toEqual({
        state: "won",
        timer: "complete",
        tape: false,
      });
    }
  });

  it("gives a Pinned Open Challenge the tape", () => {
    expect(challengeRowLook(challenge({ pinned: true, status: "active", runningSince: RUNNING_SINCE }))).toEqual({
      state: "running",
      timer: "running",
      tape: true,
    });
  });

  it("gives a Won Pinned Challenge no tape: it sits in the Won Group", () => {
    expect(challengeRowLook(challenge({ pinned: true, status: "won", accumulatedSeconds: 30 }))).toEqual({
      state: "won",
      timer: "complete",
      tape: false,
    });
  });

  it("returns no pills in any state (#499)", () => {
    for (const pinned of [false, true]) {
      for (const over of [
        {},
        { status: "active" as const, accumulatedSeconds: 61 },
        { status: "active" as const, runningSince: RUNNING_SINCE },
        { status: "won" as const, accumulatedSeconds: 30 },
      ])
        expect(challengeRowLook(challenge({ pinned, ...over }))).not.toHaveProperty("pills");
    }
  });
});

// The maintainer's wording (#416): the control's own label, then the game.
describe("controlName", () => {
  it("puts the game after the label", () => {
    expect(controlName(translatorFor("en"), "Start", "Elden Ring")).toBe("Start, Elden Ring");
    expect(controlName(translatorFor("en"), "Won · undo", "Hades")).toBe("Won · undo, Hades");
  });

  it("puts the game after the label in German", () => {
    expect(controlName(translatorFor("de"), "Starten", "Elden Ring")).toBe("Starten, Elden Ring");
  });

  it("leaves the label alone without a game", () => {
    expect(controlName(translatorFor("en"), "Mark Won", undefined)).toBe("Mark Won");
    expect(controlName(translatorFor("en"), "Mark Won", "")).toBe("Mark Won");
  });
});
