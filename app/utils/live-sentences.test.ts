import { describe, expect, it } from "vitest";
import { COMPLETE_SENTENCE, connectionSentence, winnieStateSentence, wonSentence } from "./live-sentences";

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

// What the Shared View's live region says when its poll loses and regains the connection (#441, #173): Reconnecting
// and Back live, and never the seconds counter.
describe("connectionSentence", () => {
  it("says Reconnecting when a live page loses its connection", () => {
    expect(connectionSentence("live", "reconnecting")).toBe("Reconnecting…");
  });

  it("says Back live when a Reconnecting page answers again", () => {
    expect(connectionSentence("reconnecting", "live")).toBe("Back live.");
  });

  it.each([
    ["live", "live"],
    ["reconnecting", "reconnecting"],
    ["live", "gone"],
    ["reconnecting", "gone"],
  ] as const)("%s to %s says nothing", (from, to) => {
    expect(connectionSentence(from, to)).toBeNull();
  });
});
