import type { RowChallenge } from "./challenge-row";
import { describe, expect, it } from "vitest";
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
// colour and the shape are the row's; this reads which state it is in and the words a screen reader hears for it.
describe("challengeRowLook", () => {
  it("reads an Open Challenge that never ran as open and not started, with no word", () => {
    expect(challengeRowLook(challenge())).toEqual({
      state: "open",
      timer: "notStarted",
      pinGlyph: false,
      tape: false,
      words: [],
    });
  });

  it("reads a Challenge with time that is not running as open and paused", () => {
    expect(challengeRowLook(challenge({ status: "active", accumulatedSeconds: 61 }))).toMatchObject({
      state: "open",
      timer: "paused",
      words: [],
    });
  });

  it("reads a running Challenge as running, with the word Running", () => {
    expect(challengeRowLook(challenge({ status: "active", runningSince: RUNNING_SINCE }))).toEqual({
      state: "running",
      timer: "running",
      pinGlyph: false,
      tape: false,
      words: ["Running"],
    });
  });

  it("reads a Won Challenge as Won, also when its timer still says running", () => {
    for (const runningSince of [null, RUNNING_SINCE]) {
      expect(challengeRowLook(challenge({ status: "won", accumulatedSeconds: 4000, runningSince }))).toEqual({
        state: "won",
        timer: "complete",
        pinGlyph: false,
        tape: false,
        words: ["Won"],
      });
    }
  });

  it("gives a Pinned Challenge the tape, the pin glyph and the word Pinned", () => {
    expect(challengeRowLook(challenge({ pinned: true, status: "active", runningSince: RUNNING_SINCE }))).toEqual({
      state: "running",
      timer: "running",
      pinGlyph: true,
      tape: true,
      words: ["Pinned", "Running"],
    });
  });

  it("keeps the pin glyph of a Won Pinned Challenge, without the tape (#181)", () => {
    expect(challengeRowLook(challenge({ pinned: true, status: "won", accumulatedSeconds: 30 }))).toEqual({
      state: "won",
      timer: "complete",
      pinGlyph: true,
      tape: false,
      words: ["Pinned", "Won"],
    });
  });
});

// The maintainer's wording (#416): the control's own label, then the game.
describe("controlName", () => {
  it("puts the game after the label", () => {
    expect(controlName("Start", "Elden Ring")).toBe("Start, Elden Ring");
    expect(controlName("Won · undo", "Hades")).toBe("Won · undo, Hades");
  });

  it("leaves the label alone without a game", () => {
    expect(controlName("Mark Won", undefined)).toBe("Mark Won");
    expect(controlName("Mark Won", "")).toBe("Mark Won");
  });
});
