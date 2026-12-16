import type { ChallengeStatus, Language } from "../constants";
import type { SharedCardPayload } from "./preview-card";
import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { LANDING_CARD_PATH, landingCardPath, sharedCard, sharedCardAlt, sharedCardLook } from "./preview-card";

const NOW = "2026-12-07T12:00:00.000Z";

/** A Challenge of a snapshot: its game, its status, whether it is Pinned and its place in the Owner's order. */
interface ChallengeAt {
  game: string;
  status: ChallengeStatus;
  pinned?: boolean;
  position?: number;
}

/**
 * A share payload with the given Challenges, in the Owner's order unless a position says otherwise.
 *
 * @param name what the Winnie is called
 * @param challenges its Challenges, or only their statuses
 * @param more what else the payload holds: the Total Timer and the Owner's language
 * @param more.totalAccumulatedSeconds the Total Timer's banked seconds
 * @param more.totalRunningSince when the Total Timer started, or null while it stands
 * @param more.language the Owner's language
 * @returns what the share API answers
 */
function payload(
  name: string,
  challenges: (ChallengeStatus | ChallengeAt)[],
  more: { totalAccumulatedSeconds?: number; totalRunningSince?: string | null; language?: Language } = {},
): SharedCardPayload {
  return {
    language: more.language ?? "en",
    serverNow: NOW,
    winnie: {
      name,
      totalAccumulatedSeconds: more.totalAccumulatedSeconds ?? 0,
      totalRunningSince: more.totalRunningSince ?? null,
      challenges: challenges.map((challenge, index) => {
        const at = typeof challenge === "string"
          ? { game: `Game ${index + 1}`, status: challenge }
          : challenge;
        return { pinned: false, position: index, ...at };
      }),
    },
  };
}

/**
 * The look of a snapshot's card.
 *
 * @param name what the Winnie is called
 * @param challenges its Challenges, or only their statuses
 * @param more the Total Timer and the Owner's language
 * @returns what the card draws
 */
function lookOf(name: string, challenges: (ChallengeStatus | ChallengeAt)[], more: Parameters<typeof payload>[2] = {}) {
  const card = sharedCard(payload(name, challenges, more));
  return sharedCardLook(card, translatorFor(card.language));
}

// The Landing's card in each language (#641): the Changelog names the one in its own language. The address is
// nuxt-og-image's static form, the component and, for German, its one prop.
describe("the Landing's Preview Card's address", () => {
  it("is the English card's address in English, the one the Landing and Gone name", () => {
    expect(landingCardPath("en")).toBe("/_og/s/c_LandingCard.png");
    expect(LANDING_CARD_PATH).toBe("/_og/s/c_LandingCard.png");
  });

  it("names the German card by its language", () => {
    expect(landingCardPath("de")).toBe("/_og/s/c_LandingCard,language_de.png");
  });
});

describe("the Shared View's Preview Card", () => {
  it("reads the name, the counts, the first three Challenges, the Total Timer and the language of a snapshot", () => {
    expect(sharedCard(payload("Kitty vs. the world", ["won", "active", "won", "todo"], {
      totalAccumulatedSeconds: 125,
      language: "de",
    }))).toEqual({
      name: "Kitty vs. the world",
      language: "de",
      won: 2,
      total: 4,
      challenges: ["Game 2", "Game 4", "Game 1"],
      totalSeconds: 125,
    });
  });

  it("lists the Challenges in the Shared View's order: Pinned, Open, Won, the Owner's order within each Group", () => {
    const card = sharedCard(payload("Ordered", [
      { game: "Won first", status: "won", position: 0 },
      { game: "Open late", status: "todo", position: 3 },
      {
        game: "Pinned",
        status: "active",
        pinned: true,
        position: 4,
      },
      { game: "Open early", status: "active", position: 1 },
      {
        game: "Won and pinned",
        status: "won",
        pinned: true,
        position: 2,
      },
    ]));

    expect(card.challenges).toEqual(["Pinned", "Open early", "Open late"]);
  });

  it("keeps the Owner's words, emoji and Japanese as they are", () => {
    const card = sharedCard(payload("ゆめ日記", [
      { game: "ゼルダの伝説 🗡️", status: "active" },
    ]));

    expect(card.challenges).toEqual(["ゼルダの伝説 🗡️"]);
  });

  it("reads the Total Timer as it stands when the card is made, a running one with the time since it started", () => {
    const card = sharedCard(payload("Running", ["active"], {
      totalAccumulatedSeconds: 3600,
      totalRunningSince: "2026-12-07T11:58:30.000Z",
    }));

    expect(card.totalSeconds).toBe(3690);
  });

  it("draws a Winnie that has not started with empty pips, an empty bar, 0 won and Winniebert Locked in", () => {
    expect(lookOf("Fresh", ["todo", "active", "todo"])).toEqual({
      name: "Fresh",
      nameSize: 76,
      challenges: ["Game 1", "Game 2", "Game 3"],
      more: null,
      timer: "00:00",
      progress: {
        pips: ["open", "open", "open"],
        barPercent: 0,
        count: "0 / 3 won",
      },
      emptyLine: null,
      complete: null,
      figure: "locked-in",
      footer: "Check Winnies for the full run!",
      gauntlet: null,
    });
  });

  it("says \"and more\" after the three Challenges when the Winnie has more", () => {
    expect(lookOf("Four", ["todo", "todo", "todo", "todo"])).toMatchObject({
      challenges: ["Game 1", "Game 2", "Game 3"],
      more: "and more",
    });
  });

  it("says nothing after exactly three Challenges", () => {
    expect(lookOf("Three", ["todo", "todo", "todo"]).more).toBeNull();
  });

  it("writes the Total Timer as the Total Timer does, as a plain value", () => {
    expect(lookOf("Long run", ["active"], { totalAccumulatedSeconds: 14 * 3600 + 32 * 60 + 7 }).timer).toBe("14:32:07");
    expect(lookOf("Short run", ["active"], { totalAccumulatedSeconds: 125 }).timer).toBe("02:05");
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

  it("draws a Winnie with no Challenges with its name, its line and no list, Winniebert Locked in", () => {
    expect(lookOf("Empty", [])).toEqual({
      name: "Empty",
      nameSize: 76,
      challenges: [],
      more: null,
      timer: "00:00",
      progress: null,
      emptyLine: "No Challenges yet",
      complete: null,
      figure: "locked-in",
      footer: "Check Winnies for the full run!",
      gauntlet: null,
    });
  });

  it("draws exactly 10 Challenges with 10 pips", () => {
    const statuses: ChallengeStatus[] = Array.from({ length: 10 }, (_, i) => i < 3
      ? "won"
      : "todo");

    expect(lookOf("Ten", statuses).progress?.pips).toHaveLength(10);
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

  it("draws a Complete Winnie with the stamp, the keyline and Winniebert in Party", () => {
    expect(lookOf("Done and dusted", ["won", "won", "won"], { totalAccumulatedSeconds: 3725 })).toMatchObject({
      timer: "1:02:05",
      progress: {
        pips: ["won", "won", "won"],
        barPercent: 100,
        count: "3 / 3 won",
      },
      complete: "Complete!",
      figure: "party",
    });
  });

  it("speaks the Owner's German: the count, \"und mehr\", the empty line, the stamp and the footer", () => {
    expect(lookOf("Vier", ["won", "todo", "todo", "todo"], { language: "de" })).toMatchObject({
      more: "und mehr",
      progress: { count: "1 / 4 gewonnen" },
      footer: "Für mehr Infos direkt auf Winnies nachschauen!",
    });
    expect(lookOf("Leer", [], { language: "de" }).emptyLine).toBe("Noch keine Challenges");
    expect(lookOf("Fertig", ["won"], { language: "de" }).complete).toBe("Fertig!");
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
  /**
   * The alt line of a card.
   *
   * @param card the counts and the language
   * @param card.won Challenges won
   * @param card.total Challenges in all
   * @param card.language the Owner's language
   * @returns the line
   */
  function altOf({ won, total, language = "en" }: { won: number; total: number; language?: Language }) {
    return sharedCardAlt({
      name: "Kitty vs. the world",
      language,
      won,
      total,
      challenges: [],
      totalSeconds: 0,
    }, translatorFor(language));
  }

  it("names the Winnie and its won count, as #189 words it", () => {
    expect(altOf({ won: 3, total: 8 })).toBe("Kitty vs. the world on Winnies: 3 of 8 Challenges won.");
  });

  it("says a Winnie with no Challenges has none yet, as its card does", () => {
    expect(altOf({ won: 0, total: 0 })).toBe("Kitty vs. the world on Winnies: No Challenges yet.");
  });

  it("speaks the Owner's German", () => {
    expect(altOf({ won: 3, total: 8, language: "de" })).toBe("Kitty vs. the world auf Winnies: 3 von 8 Challenges gewonnen.");
    expect(altOf({ won: 0, total: 0, language: "de" })).toBe("Kitty vs. the world auf Winnies: Noch keine Challenges.");
  });
});

describe("a Gauntlet's Preview Card (spec #698, #737)", () => {
  const gauntlet = (language: Language = "en"): SharedCardPayload => {
    const base = payload("Kitty vs. the world", ["won", "todo"], { language });
    return {
      ...base,
      winnie: { ...base.winnie, gameMode: "gauntlet", runNumber: 4 },
    };
  };

  it("names the Gauntlet and its Run on the card and in its alt line, in the Owner's language", () => {
    const card = sharedCard(gauntlet());
    expect(card.run).toBe(4);
    expect(sharedCardLook(card, translatorFor("en")).gauntlet).toBe("Gauntlet · Run 4");
    expect(sharedCardAlt(card, translatorFor("en"))).toBe("Kitty vs. the world on Winnies, a Gauntlet in Run 4: 1 of 2 Challenges won.");

    const german = sharedCard(gauntlet("de"));
    expect(sharedCardLook(german, translatorFor("de")).gauntlet).toBe("Gauntlet · Run 4");
    expect(sharedCardAlt(german, translatorFor("de"))).toBe("Kitty vs. the world auf Winnies, ein Gauntlet in Run 4: 1 von 2 Challenges gewonnen.");
  });

  it("names neither for a Standard Winnie, whose card is as before", () => {
    const card = sharedCard(payload("Kitty vs. the world", ["won", "todo"]));
    expect(card.run).toBeUndefined();
    expect(sharedCardLook(card, translatorFor("en")).gauntlet).toBeNull();
  });
});
