import type { SurpriseDraw, SurpriseEntry, SurpriseReroll } from "../../shared/utils/surprise";
import type { SignedInOwner } from "../support/owner";
import type { Made } from "./helpers";
import { describe, expect, it } from "vitest";
import { recordCreations } from "../support/creations";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { catalogued, createWinnie, expectError, expectValidationError, giveReview, listWinnies, postChallenge, postWinnie, readChallenges, setExpectedTime, winnieWith } from "./helpers";

// The Surprise on the server (spec #655 stories 17, 20, 25–31, 33–34 and 39–49, #713): drawn and rerolled from the
// pool only, never answering a time, a count of Owners or who played what; and Create Winnie with the drawn list. The
// Catalog is one for the whole run, so each test draws from a Genre no other test file gives a Game, and makes its
// own Games.

const HOUR = 3600;

function askDraw(owner: SignedInOwner | undefined, body: unknown): Promise<Response> {
  return api("/api/surprise/draw", { as: owner, method: "POST", json: body });
}

function askReroll(owner: SignedInOwner | undefined, body: unknown): Promise<Response> {
  return api("/api/surprise/reroll", { as: owner, method: "POST", json: body });
}

async function draw(owner: SignedInOwner, body: { hours: number; genres?: string[] }): Promise<SurpriseDraw> {
  const response = await askDraw(owner, body);
  expect(response.status).toBe(200);
  return response.json();
}

async function reroll(owner: SignedInOwner, body: { hours: number; genres?: string[]; listed: string[]; replace: string; target?: number }): Promise<SurpriseEntry | null> {
  const response = await askReroll(owner, body);
  expect(response.status).toBe(200);
  const answer: SurpriseReroll = await response.json();
  return answer.entry;
}

/**
 * The entries of a test's own Variants, by id.
 * @param entries what was drawn
 * @param made the test's own
 * @returns their ids, sorted
 */
function ownIds(entries: SurpriseEntry[], made: Made[]): string[] {
  const ids = made.map(one => one.winConditionId);
  return entries.map(entry => entry.id).filter(id => ids.includes(id)).sort();
}

describe("drawing a Surprise", () => {
  it("draws only Approved Variants of Approved Games with an Expected time, of the chosen Genres", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const rhythm: string[] = ["rhythm"];

    const inPool = await catalogued(admin, "Beat Saber", { winCondition: "Expert+", seconds: 1800, genres: rhythm });
    const unreviewed = await catalogued(admin, "Osu", {
      winCondition: "All S",
      review: "unreviewed",
      gameReview: "approved",
      genres: rhythm,
    });
    const rejected = await catalogued(admin, "Taiko", {
      winCondition: "Joke run",
      review: "rejected",
      gameReview: "approved",
      genres: rhythm,
    });
    const rejectedGame = await catalogued(admin, "Guitar Hero", { winCondition: "Expert", gameReview: "rejected", genres: rhythm });
    const unreviewedGame = await catalogued(admin, "Rock Band", { winCondition: "Expert", gameReview: "unreviewed", genres: rhythm });
    const noTime = await catalogued(admin, "Thumper", { winCondition: "Any%", seconds: null, genres: rhythm });
    const otherGenre = await catalogued(admin, "FIFA", {
      winCondition: "Win a cup",
      genres: ["sports"],
    });

    // A Variant merged away is gone; the one kept is drawn in its place
    const kept = await catalogued(admin, "Crypt of the NecroDancer", { winCondition: "Cadence", genres: rhythm });
    const { challenges: [mergedAway] } = await winnieWith(await signInAsOwner(), [
      { game: kept.game, spec: "Cadence run" },
    ]);
    await giveReview(admin, `win-conditions/${mergedAway.winConditionId}`, "approved");
    expect((await setExpectedTime(admin, mergedAway.winConditionId, HOUR)).status).toBe(200);
    expect((await api(`/api/admin/catalog/win-conditions/${mergedAway.winConditionId}/merge`, {
      as: admin,
      method: "POST",
      json: { into: kept.winConditionId },
    })).status).toBe(200);
    const merged = { ...kept, winConditionId: mergedAway.winConditionId };

    // 24 hours are more than the Genre has: every Game of it is drawn
    const drawn = await draw(owner, { hours: 24, genres: rhythm });

    const made = [
      inPool,
      unreviewed,
      rejected,
      rejectedGame,
      unreviewedGame,
      noTime,
      otherGenre,
      kept,
      merged,
    ];
    expect(ownIds(drawn.entries, made)).toEqual([inPool.winConditionId, kept.winConditionId].sort());
    expect(drawn.entries.find(entry => entry.id === inPool.winConditionId)).toEqual({
      id: inPool.winConditionId,
      game: inPool.game,
      winCondition: "Expert+",
      genres: ["rhythm"],
      target: 1,
    } satisfies SurpriseEntry);
    expect(drawn.short).toBe(true);
  });

  it("answers only the entries and whether they fall short: never a time, a count of Owners or who played", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    await catalogued(admin, "Just Dance", {
      winCondition: "Megastar",
      genres: ["party"],
    });

    for (const body of [
      { hours: 6 },
      {
        hours: 24,
        genres: ["party"],
      },
    ]) {
      const response = await askDraw(owner, body);
      expect(response.status).toBe(200);
      const answer = await response.json();

      expect(Object.keys(answer).sort()).toEqual(["entries", "short"]);
      expect(answer.entries.length).toBeGreaterThan(0);
      for (const entry of answer.entries) {
        expect(Object.keys(entry).sort()).toEqual([
          "game",
          "genres",
          "id",
          "target",
          "winCondition",
        ]);
      }
    }
  });

  it("gives a Countable Variant a Counter within two hours, and never one to a Variant that isn't Countable (#840)", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const strategy: string[] = ["strategy"];
    const wins = await catalogued(admin, "Mystery Heroes", {
      winCondition: "Wins",
      seconds: 1800,
      genres: strategy,
      countable: true,
    });
    const anyPercent = await catalogued(admin, "Into the Breach", {
      winCondition: "Any%",
      seconds: 600,
      genres: strategy,
      countable: false,
    });
    const longUnit = await catalogued(admin, "Civilization", {
      winCondition: "Domination",
      seconds: 3 * HOUR,
      genres: strategy,
      countable: true,
    });

    // Twenty draws of a day: the Target is drawn anew each time, from 1 to the 4 half hours that fit in two hours
    const targets = new Map<string, number[]>();
    for (let drawn = 0; drawn < 20; drawn++) {
      const { entries } = await draw(owner, { hours: 24, genres: strategy });
      for (const entry of entries) {
        targets.set(entry.id, [
          ...targets.get(entry.id) ?? [],
          entry.target,
        ]);
      }
    }

    const winsTargets = targets.get(wins.winConditionId)!;
    expect(winsTargets).toHaveLength(20);
    for (const target of winsTargets)
      expect(target).toBeGreaterThanOrEqual(1);
    expect(Math.max(...winsTargets)).toBeLessThanOrEqual(4);
    expect(winsTargets.some(target => target > 1)).toBe(true);
    // Not Countable, however short; Countable, but its one Unit takes longer than two hours
    expect(new Set(targets.get(anyPercent.winConditionId))).toEqual(new Set([1]));
    expect(new Set(targets.get(longUnit.winConditionId))).toEqual(new Set([1]));
  });

  it("draws nothing for Genres with nothing in the pool, and says it falls short", async () => {
    expect(await draw(await signInAsOwner(), {
      hours: 6,
      genres: ["sandbox"],
    })).toEqual({ entries: [], short: true });
  });

  it("refuses hours that are not whole from 6 to 99, unknown Genres, and nobody signed in", async () => {
    const owner = await signInAsOwner();

    for (const hours of [0, 5, 100, 6.5, "6", undefined])
      await expectValidationError(await askDraw(owner, { hours }), "hours", "invalid");
    await expectValidationError(await askDraw(owner, {
      hours: 6,
      genres: ["polka"],
    }), "genres", "invalid");
    await expectError(await askDraw(undefined, { hours: 6 }), 401, "not-signed-in");
  });

  it("counts against no Quota", async () => {
    const owner = await signInAsOwner();
    await recordCreations(owner, "winnie", 10);
    await recordCreations(owner, "challenge", 200);

    expect((await askDraw(owner, { hours: 6 })).status).toBe(200);
  });

  it("takes 6 and 99 hours, the bounds", async () => {
    const owner = await signInAsOwner();

    for (const hours of [6, 99])
      expect((await askDraw(owner, { hours })).status).toBe(200);
  });
});

describe("rerolling one Challenge", () => {
  it("brings one of a similar Expected time from another Game, else the closest, and then nothing", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const racing: string[] = ["racing"];
    const replaced = await catalogued(admin, "Mario Kart", { winCondition: "150cc cups", seconds: HOUR, genres: racing });
    const sameGame = await catalogued(admin, "Mario Kart", { of: replaced, winCondition: "200cc", seconds: HOUR });
    const similar = await catalogued(admin, "F-Zero", { winCondition: "Grand Prix", seconds: 1.2 * HOUR, genres: racing });
    const far = await catalogued(admin, "Gran Turismo", { winCondition: "Licenses", seconds: 10 * HOUR, genres: racing });
    // Another Genre is not drawn, however close
    await catalogued(admin, "Rocket League", {
      winCondition: "Champion",
      seconds: HOUR,
      genres: ["sports"],
    });

    expect(sameGame.gameId).toBe(replaced.gameId);
    const listed = [replaced.winConditionId];
    const first = await reroll(owner, {
      hours: 6,
      genres: racing,
      listed,
      replace: replaced.winConditionId,
    });
    expect(first).toEqual({
      id: similar.winConditionId,
      game: similar.game,
      winCondition: "Grand Prix",
      genres: ["racing"],
      target: 1,
    } satisfies SurpriseEntry);

    // The replaced one's Game is in the list: its other Variant, as close as it is, never comes
    const second = await reroll(owner, {
      hours: 6,
      genres: racing,
      listed: [...listed, similar.winConditionId],
      replace: replaced.winConditionId,
    });
    expect(second?.id).toBe(far.winConditionId);
    expect(Object.keys(second!).sort()).toEqual([
      "game",
      "genres",
      "id",
      "target",
      "winCondition",
    ]);

    expect(await reroll(owner, {
      hours: 6,
      genres: racing,
      listed: [...listed, similar.winConditionId, far.winConditionId],
      replace: replaced.winConditionId,
    })).toBeNull();
  });

  it("draws the Target again, near the replaced one's time with its Counter (#840)", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const survival: string[] = ["survival"];
    // Three Units of 20 minutes: the replaced one stands for an hour
    const replaced = await catalogued(admin, "Don't Starve", {
      winCondition: "Days",
      seconds: 1200,
      genres: survival,
      countable: true,
    });
    const stars = await catalogued(admin, "Subnautica", {
      winCondition: "Biomes",
      seconds: 900,
      genres: survival,
      countable: true,
    });
    // An hour, but not Countable: a Target of 3 on the replaced one leaves it far
    await catalogued(admin, "The Long Dark", { winCondition: "Any%", seconds: 0.5 * HOUR, genres: survival });

    const targets = new Set<number>();
    for (let rerolled = 0; rerolled < 12; rerolled++) {
      const entry = await reroll(owner, {
        hours: 6,
        genres: survival,
        listed: [replaced.winConditionId],
        replace: replaced.winConditionId,
        target: 3,
      });
      expect(entry?.id).toBe(stars.winConditionId);
      targets.add(entry!.target);
    }

    // 45 to 75 minutes of 15-minute Units: 3 to 5, drawn each time
    for (const target of targets)
      expect([3, 4, 5]).toContain(target);
    expect(targets.size).toBeGreaterThan(1);
  });

  it("keeps out the Game of a listed Variant merged away since, also after a second merge", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const fighting: string[] = ["fighting"];
    const replaced = await catalogued(admin, "Street Fighter", { winCondition: "Arcade", genres: fighting });
    const listed = await catalogued(admin, "Tekken", { winCondition: "Arcade", genres: fighting });
    const keptFirst = await catalogued(admin, "Tekken", { of: listed, winCondition: "Story" });
    const keptLast = await catalogued(admin, "Tekken", { of: listed, winCondition: "Ranked" });

    // The listed one goes into Story, and Story into Ranked: the list still names the first
    for (const [from, into] of [
      [listed, keptFirst],
      [keptFirst, keptLast],
    ] as const) {
      expect((await api(`/api/admin/catalog/win-conditions/${from.winConditionId}/merge`, {
        as: admin,
        method: "POST",
        json: { into: into.winConditionId },
      })).status).toBe(200);
    }

    // Tekken is in the list all the same: its Ranked, the one Variant left of the Genre's other Games, never comes
    expect(await reroll(owner, {
      hours: 6,
      genres: fighting,
      listed: [replaced.winConditionId, listed.winConditionId],
      replace: replaced.winConditionId,
    })).toBeNull();

    // Replacing the merged-away one keeps its Game out too
    expect(await reroll(owner, {
      hours: 6,
      genres: fighting,
      listed: [replaced.winConditionId, listed.winConditionId],
      replace: listed.winConditionId,
    })).toBeNull();
  });

  it("refuses hours outside 6 to 99, an id that is none, and nobody signed in", async () => {
    const owner = await signInAsOwner();
    const id = crypto.randomUUID();

    for (const hours of [5, 100]) {
      await expectValidationError(await askReroll(owner, {
        hours,
        listed: [id],
        replace: id,
      }), "hours", "invalid");
    }
    await expectValidationError(await askReroll(owner, {
      hours: 6,
      listed: ["nope"],
      replace: id,
    }), "listed", "invalid-id");
    await expectError(await askReroll(undefined, {
      hours: 6,
      listed: [id],
      replace: id,
    }), 401, "not-signed-in");
  });
});

describe("creating a Winnie from a Surprise", () => {
  it("makes a Challenge of each listed Variant still in the pool, in order, named as the Catalog names it", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const first = await catalogued(admin, "Hades", { winCondition: "Heat 32" });
    const left = await catalogued(admin, "Spelunky", { winCondition: "Low%", review: "unreviewed", gameReview: "approved" });
    const second = await catalogued(admin, "Celeste", { winCondition: "" });
    // An Admin's fix of the name is the Catalog's name
    expect((await api(`/api/admin/catalog/games/${first.gameId}/name`, {
      as: admin,
      method: "PUT",
      json: { name: `HADES ${first.game}` },
    })).status).toBe(200);

    const created = await postWinnie(owner, {
      name: "Friday",
      trackLosses: true,
      surprise: {
        hours: 6,
        winConditionIds: [first.winConditionId, left.winConditionId, second.winConditionId],
      },
    });
    expect(created.status).toBe(200);
    const winnie = await created.json();
    expect(winnie).toMatchObject({ name: "Friday", trackLosses: true });

    expect((await readChallenges(owner, winnie.id)).map(({ game, spec, gameId, winConditionId, target, count, note, position }) => ({
      game,
      spec,
      gameId,
      winConditionId,
      target,
      count,
      note,
      position,
    }))).toEqual([
      {
        game: `HADES ${first.game}`,
        spec: "Heat 32",
        gameId: first.gameId,
        winConditionId: first.winConditionId,
        target: 0,
        count: 0,
        note: null,
        position: 0,
      },
      {
        game: second.game,
        spec: "",
        gameId: second.gameId,
        winConditionId: second.winConditionId,
        target: 0,
        count: 0,
        note: null,
        position: 1,
      },
    ]);
  });

  it("gives a Challenge the Counter its Target asks, kept within two hours of a Variant still Countable (#840)", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const wins = await catalogued(admin, "Overwatch", { winCondition: "Wins", seconds: 1800, countable: true });
    const stretched = await catalogued(admin, "Rocket League", { winCondition: "Goals", seconds: 1800, countable: true });
    const notCountable = await catalogued(admin, "Celeste", { winCondition: "Any%", seconds: 1800, countable: false });
    const single = await catalogued(admin, "Tetris", { winCondition: "Sprint", seconds: 1800, countable: true });

    const created = await postWinnie(owner, {
      name: "Counters",
      surprise: {
        hours: 6,
        winConditionIds: [
          wins.winConditionId,
          stretched.winConditionId,
          notCountable.winConditionId,
          single.winConditionId,
        ],
        targets: [3, 9, 3, 1],
      },
    });
    expect(created.status).toBe(200);

    expect((await readChallenges(owner, (await created.json()).id)).map(({ winConditionId, target, count }) => ({ winConditionId, target, count }))).toEqual([
      { winConditionId: wins.winConditionId, target: 3, count: 0 },
      // Four half hours fill two hours
      { winConditionId: stretched.winConditionId, target: 4, count: 0 },
      { winConditionId: notCountable.winConditionId, target: 0, count: 0 },
      { winConditionId: single.winConditionId, target: 0, count: 0 },
    ]);
  });

  it("refuses Targets that are not one per listed Variant, or not a Target", async () => {
    const owner = await signInAsOwner();
    const ids = [
      crypto.randomUUID(),
      crypto.randomUUID(),
    ];

    for (const [targets, code] of [
      [
        [3],
        "invalid",
      ],
      [
        [3, 1, 1],
        "invalid",
      ],
      [
        [0, 1],
        "target-out-of-range",
      ],
      [
        [1.5, 1],
        "target-out-of-range",
      ],
    ] as const) {
      await expectValidationError(await postWinnie(owner, {
        name: "Targets",
        surprise: { hours: 6, winConditionIds: ids, targets },
      }), "surprise", code);
    }
    expect(await listWinnies(owner)).toEqual([]);
  });

  it("names a Winnie without a name after the hours, in the Owner's language", async () => {
    const admin = await signInAsAdmin();
    const listed = await catalogued(admin, "Hollow Knight", { winCondition: "Steel Soul" });
    const surprise = {
      hours: 10,
      winConditionIds: [listed.winConditionId],
    };

    const english = await signInAsOwner();
    expect(await (await postWinnie(english, { surprise })).json()).toMatchObject({ name: "Surprise - 10 h" });
    expect(await (await postWinnie(english, { name: "  ", surprise })).json()).toMatchObject({ name: "Surprise - 10 h" });

    const german = await signInAsOwner();
    expect((await api("/api/user/language", {
      as: german,
      method: "PUT",
      json: { language: "de" },
    })).status).toBe(200);
    expect(await (await postWinnie(german, { name: "", surprise })).json()).toMatchObject({ name: "Überraschung - 10 Std." });
  });

  it("creates the Winnie with no Challenges when none is in the pool any more", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const gone = await catalogued(admin, "Cuphead", { winCondition: "S rank", review: "rejected", gameReview: "approved" });

    const created = await postWinnie(owner, {
      name: "Thin",
      surprise: {
        hours: 6,
        winConditionIds: [
          gone.winConditionId,
          crypto.randomUUID(),
        ],
      },
    });

    expect(created.status).toBe(200);
    expect(await readChallenges(owner, (await created.json()).id)).toEqual([]);
  });

  it("counts the Winnie and its Challenges into the Quotas, and is refused as any creation", async () => {
    const admin = await signInAsAdmin();
    const listed = await Promise.all(["Ori", "Inside", "Limbo"].map(game => catalogued(admin, game, { winCondition: "Any%" })));
    const winConditionIds = listed.map(one => one.winConditionId);

    const owner = await signInAsOwner();
    await recordCreations(owner, "challenge", 198);
    const refused = await postWinnie(owner, {
      name: "Too many",
      surprise: { hours: 6, winConditionIds },
    });
    expect(refused.status).toBe(429);
    expect(await refused.json()).toMatchObject({
      data: { code: "challenge-quota", left: 2, asked: 3 },
    });
    expect(await listWinnies(owner)).toEqual([]);

    expect((await postWinnie(owner, {
      name: "Fits",
      surprise: {
        hours: 6,
        winConditionIds: winConditionIds.slice(0, 2),
      },
    })).status).toBe(200);
    const { id } = (await listWinnies(owner))[0]!;
    await expectError(await postChallenge(owner, id, { game: "One more" }), 429, "challenge-quota");

    const full = await signInAsOwner();
    for (let made = 0; made < 10; made++)
      await createWinnie(full, `Winnie ${made}`);
    await expectError(await postWinnie(full, {
      name: "Eleventh",
      surprise: { hours: 6, winConditionIds },
    }), 429, "winnie-quota");
  });

  it("refuses more than 50 Variants, or none", async () => {
    const owner = await signInAsOwner();
    const ids = Array.from({ length: 51 }, () => crypto.randomUUID());

    await expectValidationError(await postWinnie(owner, {
      name: "Many",
      surprise: { hours: 24, winConditionIds: ids },
    }), "surprise", "invalid");
    await expectValidationError(await postWinnie(owner, {
      name: "None",
      surprise: { hours: 24, winConditionIds: [] },
    }), "surprise", "invalid");
    for (const hours of [5, 100]) {
      await expectValidationError(await postWinnie(owner, {
        name: "Hours",
        surprise: {
          hours,
          winConditionIds: ids.slice(0, 1),
        },
      }), "surprise", "invalid");
    }
    expect(await listWinnies(owner)).toEqual([]);
  });

  it("still asks for a name without a Surprise", async () => {
    await expectValidationError(await postWinnie(await signInAsOwner(), { name: "" }), "name", "name-required");
  });
});

describe("filling an empty Winnie from a Surprise", () => {
  function fill(owner: SignedInOwner | undefined, winnieId: string, body: unknown): Promise<Response> {
    return api(`/api/winnies/${winnieId}/surprise`, { as: owner, method: "POST", json: body });
  }

  it("makes a Challenge of each listed Variant still in the pool, in order, and keeps the Winnie's name and settings", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const first = await catalogued(admin, "Dead Cells", { winCondition: "5 Boss Cells" });
    const left = await catalogued(admin, "Noita", { winCondition: "Sun quest", review: "rejected", gameReview: "approved" });
    const counted = await catalogued(admin, "Rocket League", { winCondition: "Wins", seconds: 1800, countable: true });
    const created = await postWinnie(owner, { name: "Kept", trackLosses: true });
    expect(created.status).toBe(200);
    const winnie = await created.json();

    const filled = await fill(owner, winnie.id, {
      hours: 12,
      winConditionIds: [first.winConditionId, left.winConditionId, counted.winConditionId],
      targets: [1, 1, 3],
    });

    expect(filled.status).toBe(200);
    const answer = await filled.json();
    expect(answer).toMatchObject({ id: winnie.id, name: "Kept", trackLosses: true });
    expect(answer.challenges.map(({ winConditionId }: { winConditionId: string }) => winConditionId)).toEqual([first.winConditionId, counted.winConditionId]);
    expect((await readChallenges(owner, winnie.id)).map(({ game, spec, winConditionId, target, position }) => ({
      game,
      spec,
      winConditionId,
      target,
      position,
    }))).toEqual([
      {
        game: first.game,
        spec: "5 Boss Cells",
        winConditionId: first.winConditionId,
        target: 0,
        position: 0,
      },
      {
        game: counted.game,
        spec: "Wins",
        winConditionId: counted.winConditionId,
        target: 3,
        position: 1,
      },
    ]);
    expect((await listWinnies(owner)).map(one => one.name)).toEqual(["Kept"]);
  });

  it("refuses a Winnie that has a Challenge, and adds nothing", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const listed = await catalogued(admin, "Katana Zero", { winCondition: "Any%" });
    const { winnie, challenges: [already] } = await winnieWith(owner, [
      { game: "Already here" },
    ]);

    await expectError(await fill(owner, winnie.id, {
      hours: 6,
      winConditionIds: [listed.winConditionId],
    }), 409, "winnie-not-empty");

    expect((await readChallenges(owner, winnie.id)).map(one => one.id)).toEqual([already.id]);
  });

  it("counts the Challenges into the Quota, and is refused when they don't fit", async () => {
    const admin = await signInAsAdmin();
    const listed = await Promise.all(["Gris", "Journey", "Abzu"].map(game => catalogued(admin, game, { winCondition: "Any%" })));
    const winConditionIds = listed.map(one => one.winConditionId);
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Quota");
    await recordCreations(owner, "challenge", 198);

    const refused = await fill(owner, winnie.id, { hours: 6, winConditionIds });
    expect(refused.status).toBe(429);
    expect(await refused.json()).toMatchObject({
      data: { code: "challenge-quota", left: 2, asked: 3 },
    });
    expect(await readChallenges(owner, winnie.id)).toEqual([]);

    expect((await fill(owner, winnie.id, {
      hours: 6,
      winConditionIds: winConditionIds.slice(0, 2),
    })).status).toBe(200);
    expect(await readChallenges(owner, winnie.id)).toHaveLength(2);
    const other = await createWinnie(owner, "Other");
    await expectError(await postChallenge(owner, other.id, { game: "One more" }), 429, "challenge-quota");
  });

  it("refuses more than 50 Variants or none, another Owner's Winnie, and nobody signed in", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Mine");
    const ids = Array.from({ length: 51 }, () => crypto.randomUUID());

    await expectValidationError(await fill(owner, winnie.id, { hours: 24, winConditionIds: ids }), "winConditionIds", "invalid");
    await expectValidationError(await fill(owner, winnie.id, { hours: 24, winConditionIds: [] }), "winConditionIds", "invalid");
    await expectError(await fill(await signInAsOwner(), winnie.id, {
      hours: 6,
      winConditionIds: ids.slice(0, 1),
    }), 403, "not-your-winnie");
    await expectError(await fill(undefined, winnie.id, {
      hours: 6,
      winConditionIds: ids.slice(0, 1),
    }), 401, "not-signed-in");
    expect(await readChallenges(owner, winnie.id)).toEqual([]);
  });
});
