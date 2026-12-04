import type { ChallengeStatus } from "../constants";
import { describe, expect, it } from "vitest";
import { sharedCard, sharedCardAlt, sharedCardLook } from "./preview-card";

/**
 * A snapshot with the given statuses, in order.
 *
 * @param name what the Winnie is called
 * @param statuses one per Challenge
 * @returns what the Shared View's card reads of a share payload
 */
function winnie(name: string, statuses: ChallengeStatus[]) {
  return {
    name,
    challenges: statuses.map(status => ({ status })),
  };
}

/**
 * The look of a snapshot's card.
 *
 * @param name what the Winnie is called
 * @param statuses one per Challenge
 * @returns what the card draws
 */
function lookOf(name: string, statuses: ChallengeStatus[]) {
  return sharedCardLook(sharedCard(winnie(name, statuses)));
}

describe("the Shared View's Preview Card", () => {
  it("reads the name and the counts of a snapshot, and nothing that changes with time", () => {
    expect(sharedCard(winnie("Kitty vs. the world", ["won", "active", "won", "todo"]))).toEqual({
      name: "Kitty vs. the world",
      won: 2,
      total: 4,
    });
  });

  it("draws a Winnie that has not started with empty pips, an empty bar and 0 won", () => {
    expect(lookOf("Fresh", ["todo", "active", "todo"])).toEqual({
      name: "Fresh",
      nameSize: 76,
      progress: {
        pips: ["open", "open", "open"],
        barPercent: 0,
        count: "0 / 3 won",
      },
      complete: false,
    });
  });

  it("fills the pips from the left, one per Challenge won", () => {
    expect(lookOf("Halfway", ["active", "won", "todo", "won"]).progress).toEqual({
      pips: ["won", "won", "open", "open"],
      barPercent: 50,
      count: "2 / 4 won",
    });
  });

  it("gives a small share of the bar a visible minimum", () => {
    const statuses: ChallengeStatus[] = [
      "won",
      ...Array.from({ length: 49 }, () => "todo" as const),
    ];

    expect(lookOf("Long haul", statuses).progress?.barPercent).toBe(4);
  });

  it("draws a Winnie with no Challenges with its name and no progress", () => {
    expect(lookOf("Empty", [])).toEqual({
      name: "Empty",
      nameSize: 76,
      progress: null,
      complete: false,
    });
  });

  it("draws exactly 10 Challenges with 10 pips", () => {
    const statuses: ChallengeStatus[] = Array.from({ length: 10 }, (_, i) => i < 3
      ? "won"
      : "todo");

    expect(lookOf("Ten", statuses).progress).toEqual({
      pips: [
        "won",
        "won",
        "won",
        "open",
        "open",
        "open",
        "open",
        "open",
        "open",
        "open",
      ],
      barPercent: 30,
      count: "3 / 10 won",
    });
  });

  it("draws 11 Challenges with the bar and the count and no pips", () => {
    const statuses: ChallengeStatus[] = Array.from({ length: 11 }, (_, i) => i < 3
      ? "won"
      : "todo");

    expect(lookOf("Eleven", statuses).progress).toEqual({
      pips: null,
      barPercent: 27,
      count: "3 / 11 won",
    });
  });

  it("draws a Complete Winnie with the stamp and the keyline, every pip won and a full bar", () => {
    expect(lookOf("Done and dusted", ["won", "won", "won"])).toEqual({
      name: "Done and dusted",
      nameSize: 76,
      progress: {
        pips: ["won", "won", "won"],
        barPercent: 100,
        count: "3 / 3 won",
      },
      complete: true,
    });
  });

  it("keeps the large name up to 22 characters", () => {
    expect(lookOf("abcdefghijklmnopqrstuv", []).nameSize).toBe(76);
  });

  it("draws a 30-character name whole, at the smaller size", () => {
    const name = "abcdefghijklmnopqrstuvwxyz1234";

    expect(lookOf(name, ["todo"])).toMatchObject({ name, nameSize: 64 });
  });

  it("counts an emoji as one character of the name", () => {
    // 22 characters, 23 UTF-16 units: the large size still.
    expect(lookOf("Speedrun party 🏆 night", []).nameSize).toBe(76);
  });
});

describe("the Shared View's Preview Card's alt line", () => {
  it("names the Winnie and its won count, as #189 words it", () => {
    expect(sharedCardAlt({ name: "Kitty vs. the world", won: 3, total: 8 }))
      .toBe("Kitty vs. the world on Winnies: 3 of 8 Challenges won.");
  });

  it("says a Winnie with no Challenges has none yet, as its card does", () => {
    expect(sharedCardAlt({ name: "Empty", won: 0, total: 0 }))
      .toBe("Empty on Winnies: No Challenges yet.");
  });
});
