import { describe, expect, it } from "vitest";
import { winnieTimerSentence, wonSentence } from "./live-sentences";

// What the Workspace's live region says when the Winnie starts or pauses (#412; the maintainer's wording, without the
// Winnie's name).
describe("winnieTimerSentence", () => {
  it.each([
    ["not-started", "running", "Winnie started."],
    ["paused", "running", "Winnie started."],
    ["running", "paused", "Winnie paused."],
    // A pause in the Total Timer's first second leaves nothing on it: the Winnie reads as Not started, and was paused.
    ["running", "not-started", "Winnie paused."],
  ] as const)("%s to %s says %s", (from, to, sentence) => {
    expect(winnieTimerSentence(from, to)).toBe(sentence);
  });

  it.each([
    ["running", "running"],
    ["paused", "paused"],
    ["running", "complete"],
    ["complete", "paused"],
    ["not-started", "complete"],
    ["not-started", "paused"],
  ] as const)("%s to %s says nothing: Complete and its undo are other moments", (from, to) => {
    expect(winnieTimerSentence(from, to)).toBeNull();
  });
});

// A Won with the progress (#420; 07-accessibility.md, frame 07: "Elden Ring Won. 4 / 8 won.").
describe("wonSentence", () => {
  it("says the game, Won, and how many of how many are won", () => {
    expect(wonSentence("Elden Ring", 4, 8)).toBe("Elden Ring Won. 4 / 8 won.");
  });

  it("says the last Won as any other", () => {
    expect(wonSentence("Hades", 8, 8)).toBe("Hades Won. 8 / 8 won.");
  });
});
