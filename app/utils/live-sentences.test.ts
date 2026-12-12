import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { allPlaceSentence, connectionSentence, offSentence, placeSentence, sharedSentence, winnieStateSentence, wonSentence } from "./live-sentences";

const en = translatorFor("en");
const de = translatorFor("de");

// What the Workspace's live region says when the Winnie starts or pauses (#412; the maintainer's wording, without the
// Winnie's name).
describe("winnieStateSentence", () => {
  it.each([
    ["not-started", "running", "Winnie started."],
    ["paused", "running", "Winnie started."],
    ["running", "paused", "Winnie paused."],
    // A pause in the Total Timer's first second leaves nothing on it: the Winnie reads as Not started, and was paused.
    ["running", "not-started", "Winnie paused."],
    // Given up (spec #165): giving up, from Running or Paused, and picking up again
    ["running", "given-up", "Winnie given up."],
    ["paused", "given-up", "Winnie given up."],
    ["given-up", "paused", "Winnie picked up again."],
  ] as const)("%s to %s says %s", (from, to, sentence) => {
    expect(winnieStateSentence(en, from, to)).toBe(sentence);
  });

  it.each([
    ["running", "running"],
    ["paused", "paused"],
    ["complete", "complete"],
    ["complete", "paused"],
    ["not-started", "paused"],
  ] as const)("%s to %s says nothing: an un-win's Pause is not a pause", (from, to) => {
    expect(winnieStateSentence(en, from, to)).toBeNull();
  });

  // The maintainer's wording (#424), whatever the Winnie was before.
  it.each([
    ["running"],
    ["paused"],
    ["not-started"],
  ] as const)("%s to complete says Complete", (from) => {
    expect(winnieStateSentence(en, from, "complete")).toBe("Complete. Every Challenge Won!");
  });

  it("says each in German", () => {
    expect(winnieStateSentence(de, "paused", "running")).toBe("Winnie gestartet.");
    expect(winnieStateSentence(de, "running", "paused")).toBe("Winnie pausiert.");
    expect(winnieStateSentence(de, "running", "complete")).toBe("Fertig. Jede Challenge gewonnen!");
    expect(winnieStateSentence(de, "paused", "given-up")).toBe("Winnie aufgegeben.");
    expect(winnieStateSentence(de, "given-up", "paused")).toBe("Weiter geht’s mit der Winnie.");
  });
});

// A Won with the progress (#420; 07-accessibility.md, frame 07: "Elden Ring Won. 4 / 8 won.").
describe("wonSentence", () => {
  it("says the game, Won, and how many of how many are won", () => {
    expect(wonSentence(en, "Elden Ring", 4, 8)).toBe("Elden Ring Won. 4 / 8 won.");
  });

  it("says it in German", () => {
    expect(wonSentence(de, "Elden Ring", 4, 8)).toBe("Elden Ring gewonnen. 4 / 8 gewonnen.");
  });

  // The Won that completes the Winnie is said by the Complete sentence instead (#424).
  it("says nothing for the last Won", () => {
    expect(wonSentence(en, "Hades", 8, 8)).toBeNull();
  });
});

// What the Shared View's live region says when its poll loses and regains the connection (#441, #173): Reconnecting
// and Back live, and never the seconds counter.
describe("connectionSentence", () => {
  it("says Reconnecting and Back live in German", () => {
    expect(connectionSentence(de, "live", "reconnecting")).toBe("Verbinde neu…");
    expect(connectionSentence(de, "reconnecting", "live")).toBe("Wieder live.");
  });

  it("says Reconnecting when a live page loses its connection", () => {
    expect(connectionSentence(en, "live", "reconnecting")).toBe("Reconnecting…");
  });

  it("says Back live when a Reconnecting page answers again", () => {
    expect(connectionSentence(en, "reconnecting", "live")).toBe("Back live.");
  });

  it.each([
    ["live", "live"],
    ["reconnecting", "reconnecting"],
    ["live", "gone"],
    ["reconnecting", "gone"],
  ] as const)("%s to %s says nothing", (from, to) => {
    expect(connectionSentence(en, from, to)).toBeNull();
  });
});

// The Shared View says Complete when a snapshot shows the Winnie become Complete, a first Complete or a later one, and
// nothing about starting or pausing (spec #432: Reconnecting, Back live, a Won and Complete, nothing else).
describe("sharedSentence", () => {
  const news = {
    from: "running",
    to: "running",
    wonGames: [],
    won: 3,
    total: 8,
  } as const;

  it("says a Won with the progress", () => {
    expect(sharedSentence(en, {
      ...news,
      wonGames: ["Elden Ring"],
      won: 4,
    })).toBe("Elden Ring won. 4 of 8.");
  });

  it("says each Won of one snapshot in Workspace order and the progress once", () => {
    expect(sharedSentence(en, {
      ...news,
      wonGames: ["Elden Ring", "Hades"],
      won: 5,
    })).toBe("Elden Ring won. Hades won. 5 of 8.");
  });

  it.each(["not-started", "running", "paused"] as const)("%s to Complete says Complete", (from) => {
    expect(sharedSentence(en, {
      ...news,
      from,
      to: "complete",
      won: 8,
    })).toBe("Complete. Every Challenge Won!");
  });

  it("says the Won that completes the Winnie and then Complete, in place of the progress", () => {
    expect(sharedSentence(en, {
      ...news,
      to: "complete",
      wonGames: ["Elden Ring"],
      won: 8,
    }))
      .toBe("Elden Ring won. Complete. Every Challenge Won!");
  });

  it("says nothing for a snapshot with no Won and no Complete: counts, Started, Paused, an un-win", () => {
    expect(sharedSentence(en, news)).toBeNull();
    expect(sharedSentence(en, { ...news, from: "paused", to: "running" })).toBeNull();
    expect(sharedSentence(en, { ...news, from: "running", to: "paused" })).toBeNull();
    expect(sharedSentence(en, {
      ...news,
      from: "complete",
      to: "paused",
      won: 7,
    })).toBeNull();
    expect(sharedSentence(en, {
      ...news,
      from: "complete",
      to: "complete",
      won: 8,
    })).toBeNull();
  });

  it("says a give up and a pick up again in one sentence each (spec #165, #723)", () => {
    expect(sharedSentence(en, { ...news, to: "given-up" })).toBe("The Winnie was given up.");
    expect(sharedSentence(en, { ...news, from: "paused", to: "given-up" })).toBe("The Winnie was given up.");
    expect(sharedSentence(en, { ...news, from: "given-up", to: "paused" })).toBe("The Winnie was picked up again and is paused.");
    expect(sharedSentence(de, { ...news, to: "given-up" })).toBe("Die Winnie wurde aufgegeben.");
    expect(sharedSentence(de, { ...news, from: "given-up", to: "paused" })).toBe("Mit der Winnie geht es weiter, sie ist pausiert.");
  });

  it("says nothing for a Winnie that stays Given up", () => {
    expect(sharedSentence(en, { ...news, from: "given-up", to: "given-up" })).toBeNull();
  });

  it("says that the Briefing was updated, alone or after the snapshot's other sentence (#766)", () => {
    expect(sharedSentence(en, { ...news, briefing: true })).toBe("The Briefing was updated.");
    expect(sharedSentence(de, { ...news, briefing: true })).toBe("Das Briefing wurde geändert.");
    expect(sharedSentence(en, {
      ...news,
      wonGames: ["Elden Ring"],
      won: 4,
      briefing: true,
    })).toBe("Elden Ring won. 4 of 8. The Briefing was updated.");
    expect(sharedSentence(en, { ...news, to: "given-up", briefing: true })).toBe("The Winnie was given up. The Briefing was updated.");
    expect(sharedSentence(en, { ...news, briefing: false })).toBeNull();
  });

  it("says the Won, the progress and Complete in the Viewer's German", () => {
    expect(sharedSentence(de, {
      ...news,
      wonGames: ["Elden Ring", "Hades"],
      won: 5,
    }))
      .toBe("Elden Ring gewonnen. Hades gewonnen. 5 von 8.");
    expect(sharedSentence(de, {
      ...news,
      to: "complete",
      wonGames: ["Elden Ring"],
      won: 8,
    }))
      .toBe("Elden Ring gewonnen. Fertig. Jede Challenge gewonnen!");
  });
});

// What the live region says when the Owner puts a Player on a Challenge or back on the Bench (#683, spec #481 story 34).
describe("placeSentence", () => {
  it("says the Player is on the Challenge's game, in English and in German", () => {
    expect(placeSentence(en, "Lars", "Elden Ring")).toBe("Lars is on Elden Ring.");
    expect(placeSentence(de, "Lars", "Elden Ring")).toBe("Lars ist auf Elden Ring.");
  });

  it("says the Player is back on the Bench, in English and in German", () => {
    expect(placeSentence(en, "Big Tom", null)).toBe("Big Tom is back on the Bench.");
    expect(placeSentence(de, "Big Tom", null)).toBe("Big Tom ist zurück auf der Bank.");
  });
});

// A Player taken off one Challenge while they stay on another, and All put on or taken off (#684).
describe("offSentence and allPlaceSentence", () => {
  it("says a Player is off a Challenge, in English and in German", () => {
    expect(offSentence(en, "Lars", "Elden Ring")).toBe("Lars is off Elden Ring.");
    expect(offSentence(de, "Lars", "Elden Ring")).toBe("Lars ist von Elden Ring runter.");
  });

  it("says All is on a Challenge, off it, and off every Challenge, in English and in German", () => {
    expect(allPlaceSentence(en, "Elden Ring", true)).toBe("All Players are on Elden Ring.");
    expect(allPlaceSentence(de, "Elden Ring", true)).toBe("Alle Spieler sind auf Elden Ring.");
    expect(allPlaceSentence(en, "Elden Ring", false)).toBe("All Players are off Elden Ring.");
    expect(allPlaceSentence(de, "Elden Ring", false)).toBe("Alle Spieler sind von Elden Ring runter.");
    expect(allPlaceSentence(en, null, false)).toBe("All Players are off every Challenge.");
    expect(allPlaceSentence(de, null, false)).toBe("Alle Spieler sind von allen Challenges runter.");
  });
});
