import { describe, expect, it } from "vitest";
import { COMPLETE_SENTENCE, sharedCompleteSentence, winnieStateSentence, wonSentence } from "./live-sentences";

// What the Workspace's live region says when the Winnie starts or pauses (#412; the maintainer's wording, without the
// Winnie's name).
describe("winnieStateSentence", () => {
  it.each([
    ["not-started", "running", "Winnie started."],
    ["paused", "running", "Winnie started."],
    ["running", "paused", "Winnie paused."],
    // A pause in the Total Timer's first second leaves nothing on it: the Winnie reads as Not started, and was paused.
    ["running", "not-started", "Winnie paused."],
  ] as const)("%s to %s says %s", (from, to, sentence) => {
    expect(winnieStateSentence(from, to)).toBe(sentence);
  });

  it.each([
    ["running", "running"],
    ["paused", "paused"],
    ["complete", "complete"],
    ["complete", "paused"],
    ["not-started", "paused"],
  ] as const)("%s to %s says nothing: an un-win's Pause is not a pause", (from, to) => {
    expect(winnieStateSentence(from, to)).toBeNull();
  });

  // The maintainer's wording (#424), whatever the Winnie was before.
  it.each([
    ["running"],
    ["paused"],
    ["not-started"],
  ] as const)("%s to complete says Complete", (from) => {
    expect(winnieStateSentence(from, "complete")).toBe("Complete. Every Challenge Won!");
    expect(COMPLETE_SENTENCE).toBe("Complete. Every Challenge Won!");
  });
});

// A Won with the progress (#420; 07-accessibility.md, frame 07: "Elden Ring Won. 4 / 8 won.").
describe("wonSentence", () => {
  it("says the game, Won, and how many of how many are won", () => {
    expect(wonSentence("Elden Ring", 4, 8)).toBe("Elden Ring Won. 4 / 8 won.");
  });

  // The Won that completes the Winnie is said by the Complete sentence instead (#424).
  it("says nothing for the last Won", () => {
    expect(wonSentence("Hades", 8, 8)).toBeNull();
  });
});

// The Shared View says Complete when a snapshot shows the Winnie become Complete, a first Complete or a later one, and
// nothing about starting or pausing (spec #432: Reconnecting, Back live, a Won and Complete, nothing else).
describe("sharedCompleteSentence", () => {
  it.each(["not-started", "running", "paused"] as const)("%s to Complete says Complete", (from) => {
    expect(sharedCompleteSentence(from, "complete")).toBe("Complete. Every Challenge Won!");
  });

  it.each([
    ["complete", "complete"],
    ["paused", "running"],
    ["running", "paused"],
    ["complete", "paused"],
  ] as const)("%s to %s says nothing", (from, to) => {
    expect(sharedCompleteSentence(from, to)).toBeNull();
  });
});
