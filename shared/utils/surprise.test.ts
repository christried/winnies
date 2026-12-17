import type { SurpriseCandidate } from "./surprise";
import { describe, expect, it } from "vitest";
import { drawSuggestion, drawSurprise, keptTarget, mostUnits, pickTarget, rerollSurprise } from "./surprise";

const HOUR = 3600;

/** A list of Genres' keys, as the server reads today's from the database (ADR 0014): Action comes before RPG. */
const LIST = ["action", "rpg", "horror"];

/**
 * A Variant of the pool, its own Game unless given one.
 * @param id its id
 * @param expectedSeconds its Expected time
 * @param more its Game, Genres and distinct Owners
 * @returns the candidate
 */
function wc(id: string, expectedSeconds: number, more: Partial<Omit<SurpriseCandidate, "id" | "expectedSeconds">> = {}): SurpriseCandidate {
  return {
    id,
    gameId: `game-${id}`,
    genres: [],
    owners: 1,
    expectedSeconds,
    ...more,
  };
}

/**
 * A fixed source of randomness: a small linear congruential generator, the same numbers for the same seed.
 * @param seed where it starts
 * @returns numbers from 0 up to 1, 1 excluded
 */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

/**
 * A source that always gives the first candidate of a pick.
 * @returns 0, the bottom of every pick
 */
const FIRST = () => 0;

/**
 * The times of a draw added up: each Expected time times its Target.
 * @param picked the drawn candidates, with their Targets
 * @returns the sum in seconds
 */
function sum(picked: readonly (SurpriseCandidate & { target: number })[]): number {
  return picked.reduce((total, one) => total + one.target * one.expectedSeconds, 0);
}

describe("drawSurprise", () => {
  it("adds up to 90–110 % of the hours when the pool allows", () => {
    // Forty Games of 20 to 59 minutes: plenty for 5 hours, whatever is drawn
    const pool = Array.from({ length: 40 }, (_, i) => wc(`w${i}`, (20 + i) * 60));

    for (const seed of [1, 2, 3, 42, 1000]) {
      const drawn = drawSurprise({
        pool,
        hours: 5,
        genres: [],
        list: LIST,
        random: seeded(seed),
      });

      expect(sum(drawn.picked)).toBeGreaterThanOrEqual(0.9 * 5 * HOUR);
      expect(sum(drawn.picked)).toBeLessThanOrEqual(1.1 * 5 * HOUR);
      expect(drawn.short).toBe(false);
    }
  });

  it("takes each Game once, whichever of its Variants comes", () => {
    // Three Variants of each of ten Games, an hour each: 11 hours take every Game, and one of each
    const pool = Array.from({ length: 30 }, (_, i) => wc(`w${i}`, HOUR, { gameId: `game-${i % 10}` }));

    for (const seed of [1, 7, 99]) {
      const drawn = drawSurprise({
        pool,
        hours: 11,
        genres: [],
        list: LIST,
        random: seeded(seed),
      });
      const games = drawn.picked.map(one => one.gameId);

      expect(new Set(games).size).toBe(games.length);
      expect(games).toHaveLength(10);
    }
  });

  it("takes the chosen Genres in turn, in the list's order, and nothing of other Genres", () => {
    const pool = [
      wc("rpg-1", HOUR, {
        genres: ["rpg"],
      }),
      wc("rpg-2", HOUR, {
        genres: ["rpg"],
      }),
      wc("rpg-3", HOUR, {
        genres: ["rpg"],
      }),
      wc("rpg-4", HOUR, {
        genres: ["rpg"],
      }),
      wc("action-1", HOUR, {
        genres: ["action"],
      }),
      wc("action-2", HOUR, {
        genres: ["action"],
      }),
      wc("horror-1", HOUR, {
        genres: ["horror"],
      }),
    ];

    const drawn = drawSurprise({
      pool,
      hours: 4,
      genres: ["rpg", "action"],
      list: LIST,
      random: FIRST,
    });

    // Action comes before RPG in the list
    expect(drawn.picked.map(one => one.id)).toEqual([
      "action-1",
      "rpg-1",
      "action-2",
      "rpg-2",
    ]);
  });

  it("takes the turns in the order of the list it is given, whatever order the Genres were chosen in", () => {
    const pool = [
      wc("action-1", HOUR, {
        genres: ["action"],
      }),
      wc("action-2", HOUR, {
        genres: ["action"],
      }),
      wc("rpg-1", HOUR, {
        genres: ["rpg"],
      }),
      wc("rpg-2", HOUR, {
        genres: ["rpg"],
      }),
    ];

    const drawn = drawSurprise({
      pool,
      hours: 4,
      genres: ["action", "rpg"],
      list: ["rpg", "action"],
      random: FIRST,
    });

    expect(drawn.picked.map(one => one.id)).toEqual([
      "rpg-1",
      "action-1",
      "rpg-2",
      "action-2",
    ]);
  });

  it("skips a chosen Genre that has nothing left, and goes on with the others", () => {
    const pool = [
      wc("action-1", HOUR, {
        genres: ["action"],
      }),
      wc("rpg-1", HOUR, {
        genres: ["rpg"],
      }),
      wc("rpg-2", HOUR, {
        genres: ["rpg"],
      }),
      wc("rpg-3", HOUR, {
        genres: ["rpg"],
      }),
    ];

    const drawn = drawSurprise({
      pool,
      hours: 4,
      genres: ["action", "rpg"],
      list: LIST,
      random: FIRST,
    });

    expect(drawn.picked.map(one => one.id)).toEqual(["action-1", "rpg-1", "rpg-2", "rpg-3"]);
    expect(drawn.short).toBe(false);
  });

  it("with no Genre chosen, mixes every Genre of the pool, the Games without Genres taking a turn after them", () => {
    const pool = [
      wc("none-1", HOUR),
      wc("none-2", HOUR),
      wc("rpg-1", HOUR, {
        genres: ["rpg"],
      }),
      wc("rpg-2", HOUR, {
        genres: ["rpg"],
      }),
      wc("action-1", HOUR, {
        genres: ["action"],
      }),
      wc("action-2", HOUR, {
        genres: ["action"],
      }),
    ];

    const drawn = drawSurprise({
      pool,
      hours: 6,
      genres: [],
      list: LIST,
      random: FIRST,
    });

    expect(drawn.picked.map(one => one.id)).toEqual([
      "action-1",
      "rpg-1",
      "none-1",
      "action-2",
      "rpg-2",
      "none-2",
    ]);
  });

  it("picks the Variants more Owners play more often", () => {
    const pool = [
      wc("popular", HOUR, { owners: 9 }),
      wc("rare", HOUR, { owners: 1 }),
    ];

    // The pick lands where the source falls on the weights: nine tenths for the popular one
    expect(drawSurprise({
      pool,
      hours: 1,
      genres: [],
      list: LIST,
      random: () => 0.89,
    }).picked.map(one => one.id)).toEqual(["popular"]);
    expect(drawSurprise({
      pool,
      hours: 1,
      genres: [],
      list: LIST,
      random: () => 0.91,
    }).picked.map(one => one.id)).toEqual(["rare"]);

    const random = seeded(5);
    const popular = Array.from({ length: 1000 }, () => drawSurprise({
      pool,
      hours: 1,
      genres: [],
      list: LIST,
      random,
    }).picked[0]!.id)
      .filter(id => id === "popular")
      .length;
    expect(popular).toBeGreaterThan(850);
    expect(popular).toBeLessThan(950);
  });

  it("never goes over 110 % of the hours, leaving out a Variant too long to fit", () => {
    const pool = [
      wc("long", 3 * HOUR),
      wc("short", 0.95 * HOUR),
    ];

    const drawn = drawSurprise({
      pool,
      hours: 1,
      genres: [],
      list: LIST,
      random: FIRST,
    });

    expect(drawn.picked.map(one => one.id)).toEqual(["short"]);
    expect(drawn.short).toBe(false);
  });

  it("stops at 50 Challenges", () => {
    const pool = Array.from({ length: 80 }, (_, i) => wc(`w${i}`, 60));

    const drawn = drawSurprise({
      pool,
      hours: 24,
      genres: [],
      list: LIST,
      random: seeded(3),
    });

    expect(drawn.picked).toHaveLength(50);
    expect(drawn.short).toBe(true);
  });

  it("draws what the pool has when it is not enough, and says it falls short", () => {
    const pool = [
      wc("one", HOUR),
      wc("two", HOUR),
    ];

    const drawn = drawSurprise({
      pool,
      hours: 10,
      genres: [],
      list: LIST,
      random: FIRST,
    });

    expect(drawn.picked.map(one => one.id).sort()).toEqual(["one", "two"]);
    expect(drawn.short).toBe(true);
  });

  it("draws nothing from an empty pool, and says it falls short", () => {
    expect(drawSurprise({
      pool: [],
      hours: 3,
      genres: ["rpg"],
      list: LIST,
      random: FIRST,
    })).toEqual({ picked: [], short: true });
  });
});

describe("rerollSurprise", () => {
  const listedGames = ["game-listed", "game-replaced"];

  it("picks among those within ±25 % of the replaced one's Expected time, weighted by Owners", () => {
    const pool = [
      wc("too-short", 0.7 * HOUR, { owners: 50 }),
      wc("a-bit-short", 0.75 * HOUR),
      wc("a-bit-long", 1.25 * HOUR, { owners: 3 }),
      wc("too-long", 1.3 * HOUR, { owners: 50 }),
    ];

    expect(rerollSurprise({
      pool,
      listedGames,
      expectedSeconds: HOUR,
      random: () => 0.2,
    })?.id).toBe("a-bit-short");
    expect(rerollSurprise({
      pool,
      listedGames,
      expectedSeconds: HOUR,
      random: () => 0.3,
    })?.id).toBe("a-bit-long");
    expect(rerollSurprise({
      pool,
      listedGames,
      expectedSeconds: HOUR,
      random: () => 0.99,
    })?.id).toBe("a-bit-long");
  });

  it("never brings a Game already in the list, the replaced one's included", () => {
    const pool = [
      wc("same-game", HOUR, { gameId: "game-replaced" }),
      wc("listed", HOUR, { gameId: "game-listed" }),
      wc("other", 2 * HOUR),
    ];

    expect(rerollSurprise({
      pool,
      listedGames,
      expectedSeconds: HOUR,
      random: FIRST,
    })?.id).toBe("other");
  });

  it("takes the closest one when none is within ±25 %", () => {
    const pool = [
      wc("far", 4 * HOUR),
      wc("closest", 1.4 * HOUR),
      wc("short", 0.5 * HOUR),
    ];

    expect(rerollSurprise({
      pool,
      listedGames,
      expectedSeconds: HOUR,
      random: FIRST,
    })?.id).toBe("closest");
  });

  it("has nothing when the pool has nothing left", () => {
    const pool = [
      wc("listed", HOUR, { gameId: "game-listed" }),
    ];

    expect(rerollSurprise({
      pool,
      listedGames,
      expectedSeconds: HOUR,
      random: FIRST,
    })).toBeNull();
  });
});

describe("mostUnits", () => {
  it("is the most whole Units within two hours", () => {
    expect(mostUnits(30 * 60)).toBe(4);
    expect(mostUnits(25 * 60)).toBe(4);
    expect(mostUnits(40 * 60)).toBe(3);
    expect(mostUnits(2 * HOUR)).toBe(1);
  });

  it("is 1 for a Unit longer than two hours", () => {
    expect(mostUnits(2 * HOUR + 1)).toBe(1);
    expect(mostUnits(5 * HOUR)).toBe(1);
  });
});

describe("pickTarget", () => {
  const wins = wc("wins", 30 * 60, { countable: true });

  it("draws from 1 to the most Units for a Countable Variant", () => {
    const targets = [0, 0.3, 0.6, 0.99].map(at => pickTarget({
      candidate: wins,
      upTo: 10 * HOUR,
      random: () => at,
    }));

    expect(targets).toEqual([1, 2, 3, 4]);
  });

  it("stays within the hours left", () => {
    expect(pickTarget({
      candidate: wins,
      upTo: HOUR,
      random: () => 0.99,
    })).toBe(2);
    expect(pickTarget({
      candidate: wins,
      upTo: 10 * 60,
      random: () => 0.99,
    })).toBe(1);
  });

  it("gives 1 for a Unit longer than two hours", () => {
    const marathon = wc("marathon", 3 * HOUR, { countable: true });

    expect(pickTarget({
      candidate: marathon,
      upTo: 10 * HOUR,
      random: () => 0.99,
    })).toBe(1);
  });

  it("gives 1 for a Variant that isn't Countable, however short", () => {
    expect(pickTarget({
      candidate: wc("any", 10 * 60),
      upTo: 10 * HOUR,
      random: () => 0.99,
    })).toBe(1);
  });

  it("starts from the fewest Units asked", () => {
    expect(pickTarget({
      candidate: wins,
      upTo: 10 * HOUR,
      atLeast: 3,
      random: () => 0,
    })).toBe(3);
    expect(pickTarget({
      candidate: wins,
      upTo: 10 * HOUR,
      atLeast: 9,
      random: () => 0,
    })).toBe(4);
  });
});

describe("keptTarget", () => {
  it("keeps a Target within two hours of a Countable Variant", () => {
    const wins = wc("wins", 30 * 60, { countable: true });

    expect(keptTarget(wins, 3)).toBe(3);
    expect(keptTarget(wins, 9)).toBe(4);
    expect(keptTarget(wc("long", 3 * HOUR, { countable: true }), 3)).toBe(1);
  });

  it("gives 1 to a Variant that isn't Countable", () => {
    expect(keptTarget(wc("any", 10 * 60), 3)).toBe(1);
  });
});

describe("the Surprise's Counters", () => {
  it("gives a Countable Variant a Target within two hours, and never one to another", () => {
    // Twenty Countable Games of 10 to 29 minutes per Unit and twenty that aren't
    const pool = Array.from({ length: 40 }, (_, i) => wc(`w${i}`, (10 + (i % 20)) * 60, { countable: i < 20 }));

    for (const seed of [1, 2, 3, 42, 1000]) {
      const { picked } = drawSurprise({
        pool,
        hours: 24,
        genres: [],
        list: LIST,
        random: seeded(seed),
      });

      for (const one of picked)
        expect(one.target * one.expectedSeconds).toBeLessThanOrEqual(2 * HOUR);
      expect(picked.filter(one => !one.countable).every(one => one.target === 1)).toBe(true);
      expect(picked.some(one => one.target > 1)).toBe(true);
      expect(sum(picked)).toBeLessThanOrEqual(1.1 * 24 * HOUR);
    }
  });

  it("fills the hours with fewer Challenges when the Variants are Countable", () => {
    // One Game a Unit of 15 minutes: stretched, six hours take far fewer than twenty-four Challenges
    const pool = Array.from({ length: 40 }, (_, i) => wc(`w${i}`, 15 * 60, { countable: true }));

    const { picked, short } = drawSurprise({
      pool,
      hours: 6,
      genres: [],
      list: LIST,
      random: () => 0.99,
    });

    expect(short).toBe(false);
    expect(picked.length).toBeLessThan(24);
    expect(picked[0]!.target).toBe(8);
  });

  it("draws the Target again on a reroll, near the replaced one's time", () => {
    const pool = [
      wc("wins", 20 * 60, { countable: true }),
    ];

    const targets = [0, 0.5, 0.99].map(at => rerollSurprise({
      pool,
      listedGames: [],
      expectedSeconds: HOUR,
      random: () => at,
    })?.target);

    // 45 to 75 minutes: 3 Units of 20 minutes
    expect(targets).toEqual([3, 3, 3]);
    expect(rerollSurprise({
      pool,
      listedGames: [],
      expectedSeconds: 2 * HOUR,
      random: () => 0,
    })?.target).toBe(5);
    expect(rerollSurprise({
      pool,
      listedGames: [],
      expectedSeconds: 2 * HOUR,
      random: () => 0.99,
    })?.target).toBe(6);
  });

  it("brings a Countable Variant whose Units come close, where its one Unit would be too short", () => {
    const pool = [
      wc("one-hour", 0.5 * HOUR, { owners: 50 }),
      wc("wins", 15 * 60, { countable: true }),
    ];

    const rerolled = rerollSurprise({
      pool,
      listedGames: [],
      expectedSeconds: HOUR,
      random: () => 0,
    });

    expect(rerolled?.id).toBe("wins");
    expect(rerolled?.target).toBe(3);
  });
});

describe("drawSuggestion", () => {
  /** Every number a pick can start from: the bottom, the middle and the top. */
  const SOURCES = [0, 0.25, 0.5, 0.75, 0.99];

  it("never picks a Game the Winnie has, whichever of its Variants", () => {
    const pool = [
      wc("a1", HOUR, { gameId: "a", owners: 50 }),
      wc("a2", HOUR, { gameId: "a", owners: 50 }),
      wc("b", HOUR),
      wc("c", HOUR, { owners: 9 }),
    ];

    const picked = SOURCES.map(at => drawSuggestion({
      pool,
      winnieGames: ["a", "game-c"],
      random: () => at,
    })?.id);

    expect(picked).toEqual(["b", "b", "b", "b", "b"]);
  });

  it("never picks the Game it showed last while another is left", () => {
    const pool = [
      wc("a1", HOUR, { gameId: "a", owners: 50 }),
      wc("a2", HOUR, { gameId: "a", owners: 50 }),
      wc("b", HOUR),
    ];

    const picked = SOURCES.map(at => drawSuggestion({
      pool,
      winnieGames: [],
      last: "a1",
      random: () => at,
    })?.id);

    expect(picked).toEqual(["b", "b", "b", "b", "b"]);
  });

  it("brings another Variant of the Game it showed last when no other Game is left, and the same one when nothing else is", () => {
    const pool = [
      wc("a1", HOUR, { gameId: "a" }),
      wc("a2", HOUR, { gameId: "a" }),
      wc("b", HOUR),
    ];

    expect(SOURCES.map(at => drawSuggestion({
      pool,
      winnieGames: ["game-b"],
      last: "a1",
      random: () => at,
    })?.id))
      .toEqual(["a2", "a2", "a2", "a2", "a2"]);
    expect(drawSuggestion({
      pool: [
        wc("a1", HOUR),
      ],
      winnieGames: [],
      last: "a1",
      random: FIRST,
    })?.id).toBe("a1");
  });

  it("has nothing when the Winnie has every Game of the pool, or the pool is empty", () => {
    const pool = [
      wc("a", HOUR),
      wc("b", HOUR),
    ];

    expect(drawSuggestion({
      pool,
      winnieGames: ["game-a", "game-b"],
      random: FIRST,
    })).toBeNull();
    expect(drawSuggestion({ pool: [], winnieGames: [], random: FIRST })).toBeNull();
  });

  it("picks the Variants more Owners play more often", () => {
    const pool = [
      wc("popular", HOUR, { owners: 9 }),
      wc("rare", HOUR, { owners: 1 }),
    ];

    // A weight of 9 against 1: the bottom 90 % of the source is the popular one's
    expect(drawSuggestion({
      pool,
      winnieGames: [],
      random: () => 0.85,
    })?.id).toBe("popular");
    expect(drawSuggestion({
      pool,
      winnieGames: [],
      random: () => 0.95,
    })?.id).toBe("rare");
  });

  it("gives a Countable Variant a Target within two hours as the Surprise does, and never one to another", () => {
    const countable = [
      wc("wins", 20 * 60, { countable: true }),
    ];

    const targets = SOURCES.map(at => drawSuggestion({
      pool: countable,
      winnieGames: [],
      random: () => at,
    })?.target);

    // Up to 6 Units of 20 minutes
    expect(targets).toEqual([1, 2, 4, 5, 6]);
    expect(drawSuggestion({
      pool: [
        wc("once", 20 * 60),
      ],
      winnieGames: [],
      random: () => 0.99,
    })?.target).toBe(1);
  });
});
