import type { ChallengeRow, WinnieRow } from "../support/rows";
import { readdirSync, readFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { catalogKey } from "../../shared/utils/catalog-key";
import { createTestDb } from "../support/db";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { copyApiPath } from "../support/share-address";
import { api } from "./api";
import { createChallenge, createWinnie, deleteChallenge, duplicateChallenge, KEYED_TEXTS, patchChallenge, suggestWinConditions, uniqueWord, winnieWith } from "./helpers";

// Every Challenge points to a Win Condition of its Game (ADR 0012, spec #654, #701): one per Game and key of the Win
// Condition's text, none included, across all Owners, named after the spelling most of its Challenges use. Nothing an
// Owner or a Viewer sees changes.

const { pool } = createTestDb();
afterAll(() => pool.end());

describe("a Challenge points to a Win Condition", () => {
  it("adding one points it to its Game's Win Condition whose key its text has, across Owners, a new one when none has, the empty one too", async () => {
    const word = uniqueWord();
    const owner = await signInAsOwner();
    const other = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const othersWinnie = await createWinnie(other);

    const first = await createChallenge(owner, winnie.id, { game: `Celeste ${word}`, spec: "No hits" });
    const same = await createChallenge(other, othersWinnie.id, { game: `CELESTE ${word}`, spec: "  no-HITS! " });
    // What the body names as a record is not the Owner's to set
    const another = await createChallenge(owner, winnie.id, { game: `Celeste ${word}`, spec: "Golden", winConditionId: first.winConditionId });
    const none = await createChallenge(owner, winnie.id, { game: `Celeste ${word}` });
    const blank = await createChallenge(other, othersWinnie.id, { game: `celeste ${word}`, spec: "   " });
    // The same Win Condition in another Game is that Game's own
    const elsewhere = await createChallenge(owner, winnie.id, { game: `Hades ${word}`, spec: "No hits" });

    expect(first.winConditionId).toEqual(expect.any(String));
    expect(same.winConditionId).toBe(first.winConditionId);
    expect(another.winConditionId).not.toBe(first.winConditionId);
    expect(blank.winConditionId).toBe(none.winConditionId);
    expect(none.winConditionId).not.toBe(first.winConditionId);
    expect(none.winConditionId).not.toBe(another.winConditionId);
    expect(elsewhere.winConditionId).not.toBe(first.winConditionId);
    // The Challenge keeps the text its Owner typed
    expect(same.spec).toBe("  no-HITS! ");
  });

  it("adding the same new game or Win Condition at once, from several Owners, points them all to one record", async () => {
    const word = uniqueWord();
    const owners = await Promise.all(Array.from({ length: 6 }, () => signInAsOwner()));
    const winnies = await Promise.all(owners.map(owner => createWinnie(owner)));

    /**
     * Adds the same Challenge to every Owner's Winnie at once.
     * @param body the Challenge
     * @param body.game its game
     * @param body.spec its Win Condition
     * @returns the added Challenges
     */
    function addAtOnce(body: { game: string; spec: string }): Promise<ChallengeRow[]> {
      return Promise.all(owners.map((owner, index) => createChallenge(owner, winnies[index]!.id, body)));
    }

    // A new Game with a new Win Condition, and then a new Win Condition of the Game
    const newGame = await addAtOnce({ game: `Celeste ${word}`, spec: "No hits" });
    const newWinCondition = await addAtOnce({ game: `Celeste ${word}`, spec: "Golden" });

    expect(new Set(newGame.map(challenge => challenge.gameId)).size).toBe(1);
    expect(new Set(newGame.map(challenge => challenge.winConditionId)).size).toBe(1);
    expect(new Set(newWinCondition.map(challenge => challenge.gameId))).toEqual(new Set([newGame[0]!.gameId]));
    expect(new Set(newWinCondition.map(challenge => challenge.winConditionId)).size).toBe(1);
    expect((await suggestWinConditions(owners[0]!, `Celeste ${word}`)).toSorted()).toEqual(["Golden", "No hits"]);
  });

  it("changing its Win Condition or its game points it to the new Game's Win Condition of its text; other changes keep it", async () => {
    const word = uniqueWord();
    const owner = await signInAsOwner();
    const { challenges: [noHits, golden, celeste, hades] } = await winnieWith(owner, [
      { game: `Celeste ${word}`, spec: "No hits" },
      { game: `Celeste ${word}`, spec: "Golden" },
      { game: `Celeste ${word}` },
      { game: `Hades ${word}`, spec: "No hits" },
    ]);

    const toKnown = await (await patchChallenge(owner, golden.id, { spec: "no hits" })).json();
    const toNew = await (await patchChallenge(owner, golden.id, { spec: "Any%" })).json();
    const toNone = await (await patchChallenge(owner, golden.id, { spec: "" })).json();
    // The same Win Condition's text in another Game: that Game's, also when the text stays
    const toOtherGame = await (await patchChallenge(owner, noHits.id, { game: `hades ${word}` })).json();
    const sentAsItIs = await (await patchChallenge(owner, noHits.id, {
      game: `hades ${word}`,
      spec: "No hits",
      note: "Hard",
      target: 3,
      pinned: true,
      winConditionId: celeste.winConditionId,
    })).json();

    expect(toKnown.winConditionId).toBe(noHits.winConditionId);
    expect(toNew.winConditionId).not.toBe(golden.winConditionId);
    expect([noHits.winConditionId, celeste.winConditionId]).not.toContain(toNew.winConditionId);
    expect(toNone.winConditionId).toBe(celeste.winConditionId);
    expect(toOtherGame.gameId).toBe(hades.gameId);
    expect(toOtherGame.winConditionId).toBe(hades.winConditionId);
    expect(sentAsItIs.winConditionId).toBe(hades.winConditionId);
  });
});

describe("a Copy's Challenges point to the same Win Conditions", () => {
  it("by Duplicate, of a Challenge and of a Winnie, and by Play this myself!", async () => {
    const word = uniqueWord();
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const { winnie, challenges: [noHits, none] } = await winnieWith(owner, [
      { game: `Zelda ${word}`, spec: "No hits" },
      { game: `Zelda ${word}` },
    ]);

    const twin: ChallengeRow = await (await duplicateChallenge(owner, noHits.id)).json();
    const duplicate: WinnieRow = await (await api(`/api/winnies/${winnie.id}/duplicate`, { as: owner, method: "POST", json: {} })).json();
    const played: WinnieRow = await (await api(copyApiPath(winnie), {
      as: viewer,
      method: "POST",
      json: { name: "Mine" },
    })).json();

    expect(twin.winConditionId).toBe(noHits.winConditionId);
    for (const copy of [duplicate, played]) {
      expect(copy.challenges.map(challenge => challenge.winConditionId))
        .toEqual([noHits.winConditionId, noHits.winConditionId, none.winConditionId]);
    }
  });
});

describe("an Admin's repair of a Challenge", () => {
  it("points it to the Win Condition of its new texts", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [typo, other, elsewhere] } = await winnieWith(owner, [
      { game: `Celeste ${word}`, spec: "No hist" },
      { game: `Celeste ${word}`, spec: "No hits" },
      { game: `Hades ${word}`, spec: "Any%" },
    ]);

    /**
     * Repairs the typo's texts as an Admin.
     * @param texts what to set
     * @param texts.game the game, if it changes
     * @param texts.spec the Win Condition, if it changes
     * @returns the repaired Challenge
     */
    async function repair(texts: { game?: string; spec?: string }): Promise<ChallengeRow> {
      const repaired = await api(`/api/admin/challenges/${typo.id}`, { as: admin, method: "PATCH", json: texts });
      expect(repaired.status).toBe(200);
      return repaired.json();
    }

    expect((await repair({ spec: "No hits" })).winConditionId).toBe(other.winConditionId);
    expect((await repair({ game: `Hades ${word}`, spec: "any %" })).winConditionId).toBe(elsewhere.winConditionId);
  });
});

describe("a Win Condition's name", () => {
  it("is the trimmed spelling most of its Challenges use, the oldest Challenge's on a tie, and follows the majority", async () => {
    const word = uniqueWord();
    const game = `Elden Ring ${word}`;
    const owner = await signInAsOwner();
    const other = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const othersWinnie = await createWinnie(other);

    const oldest = await createChallenge(owner, winnie.id, { game, spec: " No Hits " });
    expect(await suggestWinConditions(owner, game)).toEqual(["No Hits"]);

    // A tie: the oldest Challenge's spelling, although the other sorts first
    const lower = await createChallenge(other, othersWinnie.id, { game, spec: "no hits" });
    expect(await suggestWinConditions(owner, game)).toEqual(["No Hits"]);

    // Added: two to one
    const lowerAgain = await createChallenge(owner, winnie.id, { game, spec: "no hits" });
    expect(await suggestWinConditions(owner, game)).toEqual(["no hits"]);

    // Removed: a tie again
    expect((await deleteChallenge(other, lower.id)).status).toBe(200);
    expect(await suggestWinConditions(owner, game)).toEqual(["No Hits"]);

    // Changed: the other spelling wins
    await patchChallenge(owner, oldest.id, { spec: "NO HITS" });
    await patchChallenge(owner, lowerAgain.id, { spec: "NO HITS" });
    expect(await suggestWinConditions(owner, game)).toEqual(["NO HITS"]);

    // Changed away, to another Win Condition and to another game: the one it left is named again
    const [third, fourth] = [
      await createChallenge(owner, winnie.id, { game, spec: "no-hits" }),
      await createChallenge(owner, winnie.id, { game, spec: "no-hits" }),
      await createChallenge(owner, winnie.id, { game, spec: "no-hits" }),
    ];
    expect(await suggestWinConditions(owner, game)).toEqual(["no-hits"]);
    await patchChallenge(owner, third!.id, { spec: "Golden" });
    expect(await suggestWinConditions(owner, game, "hits")).toEqual(["NO HITS"]);
    expect(await suggestWinConditions(owner, game, "golden")).toEqual(["Golden"]);

    await createChallenge(owner, winnie.id, { game, spec: "no-hits" });
    expect(await suggestWinConditions(owner, game, "hits")).toEqual(["no-hits"]);
    await patchChallenge(owner, fourth!.id, { game: `Dark Souls ${word}` });
    expect(await suggestWinConditions(owner, game, "hits")).toEqual(["NO HITS"]);
    expect(await suggestWinConditions(owner, `Dark Souls ${word}`)).toEqual(["no-hits"]);
  });

  it("follows when a Winnie, an account or an Owner goes with its Challenges", async () => {
    const word = uniqueWord();
    const game = `Hades ${word}`;
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    await winnieWith(owner, [
      { game, spec: "Heat 32" },
    ]);

    /**
     * Lets another Owner outnumber the Owner's spelling with two Challenges of their own.
     * @param spelling the other Owner's spelling
     * @returns the other Owner and their Winnie
     */
    async function outnumbered(spelling: string) {
      const other = await signInAsOwner();
      const { winnie } = await winnieWith(other, [
        { game, spec: spelling },
        { game, spec: spelling },
      ]);
      expect(await suggestWinConditions(owner, game)).toEqual([spelling]);
      return { other, winnie };
    }

    const deletedByOwner = await outnumbered("HEAT 32");
    expect((await api(`/api/winnies/${deletedByOwner.winnie.id}`, { as: deletedByOwner.other, method: "DELETE" })).status).toBe(200);
    expect(await suggestWinConditions(owner, game)).toEqual(["Heat 32"]);

    const deletedByAdmin = await outnumbered("heat 32");
    expect((await api(`/api/admin/winnies/${deletedByAdmin.winnie.id}`, { as: admin, method: "DELETE" })).status).toBe(200);
    expect(await suggestWinConditions(owner, game)).toEqual(["Heat 32"]);

    const leaving = await outnumbered("heat-32");
    expect((await api("/api/user", { as: leaving.other, method: "DELETE" })).status).toBe(204);
    expect(await suggestWinConditions(owner, game)).toEqual(["Heat 32"]);

    const removed = await outnumbered("HeAt 32");
    expect((await api(`/api/admin/owners/${removed.other.user.id}`, { as: admin, method: "DELETE" })).status).toBe(200);
    expect(await suggestWinConditions(owner, game)).toEqual(["Heat 32"]);
  });
});

describe("the Win Conditions' migration", () => {
  it("keeps every Game's key leading to it, points every Challenge from before it to its Game's Win Condition of its key, named by the majority, changes no text, and leaves everything Unreviewed with nothing counted", async () => {
    // Backstage's migrations (spec #654), in their order: the Win Conditions' first, up to the Time checks' (#705)
    const folder = "server/db/migrations";
    const migrations = readdirSync(folder)
      .filter(file => file.endsWith(".sql"))
      .sort()
      .map(file => readFileSync(`${folder}/${file}`, "utf8"));
    const first = migrations.findIndex(sql => sql.includes("CREATE TABLE \"win_condition\""));
    const last = migrations.findIndex(sql => sql.includes("CREATE TABLE \"time_check\""));
    expect(first).toBeGreaterThanOrEqual(0);
    expect(last).toBeGreaterThan(first);

    // Challenges from before it, oldest first: a minute apart, in this order, each its game and its Win Condition
    const before: [string, string][] = [
      ["Elden Ring", "No hits"],
      ["Elden Ring", "no hits"],
      ["Elden Ring", " No hits "],
      // A tie goes to the spelling of the oldest Challenge, also when another spelling sorts first
      ["Elden Ring", "golden"],
      ["Elden Ring", "Golden"],
      // None, also of white space: the empty Win Condition
      ["Elden Ring", ""],
      ["Elden Ring", "   "],
      // The same Win Condition in another Game is that Game's own
      ["Celeste", "No hits"],
      ["Celeste", ""],
      ...KEYED_TEXTS.map((text): [string, string] => ["Celeste", text]),
    ];

    // The migration's own statements, on tables of Games and Challenges from before it, in a schema of its own: the
    // app's tables are not touched. The generated statements name the app's schema; here they name this one.
    const client = await pool.connect();
    try {
      await client.query("drop schema if exists win_condition_migration cascade");
      await client.query("create schema win_condition_migration");
      await client.query("set search_path to win_condition_migration");
      await client.query(`create table game (
        id uuid primary key default gen_random_uuid(),
        key text not null,
        name text not null,
        created_at timestamp with time zone not null default now()
      )`);
      await client.query("create unique index game_key_index on game using btree (key)");
      await client.query(`create table challenge (
        id uuid primary key default gen_random_uuid(),
        game text not null,
        game_id uuid not null references game (id),
        spec text not null default '',
        created_at timestamp with time zone not null default now()
      )`);
      // A Game no Challenge points to any more keeps its key too
      const { rows: games } = await client.query<{ id: string; key: string }>(
        "insert into game (key, name) values ('elden ring', 'Elden Ring'), ('celeste', 'Celeste'), ('hades', 'Hades') returning id, key",
      );
      const gameOfKey = new Map(games.map(row => [row.key, row.id]));
      for (const [minute, [game, spec]] of before.entries()) {
        await client.query(
          "insert into challenge (game, game_id, spec, created_at) values ($1, $2, $3, timestamp with time zone '2026-01-01 00:00:00+00' + make_interval(mins => $4))",
          [
            game,
            gameOfKey.get(catalogKey(game)),
            spec,
            minute,
          ],
        );
      }

      for (const migration of migrations.slice(first, last + 1)) {
        for (const statement of migration.split("--> statement-breakpoint"))
          await client.query(statement.replaceAll("\"public\".", ""));
      }

      // Every Game and Win Condition from before is Unreviewed, and no time waits as counted
      const { rows: reviews } = await client.query<{ review: string }>("select review from game union all select review from win_condition");
      expect(reviews.length).toBeGreaterThan(0);
      expect(new Set(reviews.map(row => row.review))).toEqual(new Set(["unreviewed"]));
      const { rows: [checked] } = await client.query<{ time_checks: number; counted_times: number }>(
        "select (select count(*)::int from time_check) as time_checks, (select count(*)::int from counted_time) as counted_times",
      );
      expect(checked).toEqual({ time_checks: 0, counted_times: 0 });

      // Every Game's key leads to it
      const { rows: keys } = await client.query<{ key: string; game_id: string }>("select key, game_id from game_key");
      expect(new Map(keys.map(row => [row.key, row.game_id]))).toEqual(gameOfKey);

      const { rows } = await client.query<{ game: string; spec: string; same_game: boolean; key: string; name: string; id: string }>(`
        select challenge.game, challenge.spec, win_condition.game_id = challenge.game_id as same_game, win_condition_key.key,
          win_condition.name, win_condition.id
        from challenge
        join win_condition on win_condition.id = challenge.win_condition_id
        join win_condition_key on win_condition_key.win_condition_id = win_condition.id
        order by challenge.created_at
      `);

      // No text changed, and every Challenge points to its Game's Win Condition of its key
      expect(rows.map(row => [row.game, row.spec])).toEqual(before);
      for (const row of rows) {
        expect(row.same_game, row.spec).toBe(true);
        expect(row.key, row.spec).toBe(catalogKey(row.spec));
      }

      const named = new Map(rows.map(row => [`${row.game}: ${row.spec}`, row.name]));
      expect(named.get("Elden Ring: no hits")).toBe("No hits");
      expect(named.get("Elden Ring: Golden")).toBe("golden");
      expect(named.get("Elden Ring:    ")).toBe("");
      expect(named.get("Celeste: No hits")).toBe("No hits");
      expect(named.get("Celeste: POKEMON")).toBe("Pokémon");
      expect(named.get("Celeste:   Elden   Ring ")).toBe("Elden   Ring");

      // One Win Condition per Game and key
      const conditionOf = new Map(rows.map(row => [`${row.game}: ${row.spec}`, row.id]));
      expect(conditionOf.get("Celeste: No hits")).not.toBe(conditionOf.get("Elden Ring: No hits"));
      const { rows: conditions } = await client.query<{ id: string }>("select id from win_condition");
      expect(conditions).toHaveLength(new Set(before.map(([game, spec]) => `${catalogKey(game)}: ${catalogKey(spec)}`)).size);

      // The reference is required from then on
      const hades = gameOfKey.get("hades");
      const withoutOne = client.query("insert into challenge (game, game_id) values ('Hades', $1)", [hades]);
      await expect(withoutOne).rejects.toThrow(/win_condition_id/);
    }
    finally {
      // The connection goes back to the file's pool, for the other tests' reads
      await client.query("drop schema if exists win_condition_migration cascade");
      await client.query("reset search_path");
      client.release();
    }
  });
});
