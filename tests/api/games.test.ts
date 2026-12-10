import type { ChallengeRow, WinnieRow } from "../support/rows";
import { readdirSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { game } from "../../server/db/schema";
import { catalogKey } from "../../shared/utils/catalog-key";
import { createTestDb } from "../support/db";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { copyApiPath } from "../support/share-address";
import { api } from "./api";
import { createChallenge, createWinnie, deleteChallenge, duplicateChallenge, patchChallenge, winnieWith } from "./helpers";

// Every Challenge points to a Game (ADR 0011, spec #213, #678): one per key of the game's text, across all Owners, named
// after the spelling most of its Challenges use. Nothing an Owner or a Viewer sees changes.

// Games whose texts differ only where the key does not look, and texts that have to stay a Game of their own: the
// migration's SQL has to make the same keys as `catalogKey` for all of them.
const KEYED_TEXTS = [
  "Pokémon",
  "POKEMON",
  "Assassin's Creed",
  "Assassin’s Creed",
  "Counter-Strike 2",
  "  Elden   Ring ",
  "Ｓｕｐｅｒ　Ｍａｒｉｏ",
  "Tom Clancy’s Rainbow Six® Siege",
  "Half-Life²",
  "Ōkami",
  "Việt Nam",
  "Straße",
  "ΟΔΥΣΣΕΑΣ",
  "Ведьмак 3",
  "ゼルダの伝説",
  "ポケモン",
  "메이플스토리",
  "لعبة ٣",
  "हिन्दी",
  "🎮🏆",
  " ?!? ",
];

const { db, pool } = createTestDb();
afterAll(() => pool.end());

/**
 * A word no other test's game has: the Catalog is one for the whole run, and the files run side by side.
 * @returns a word of letters and digits
 */
function uniqueWord(): string {
  return `w${crypto.randomUUID().slice(0, 8)}`;
}

/**
 * The Game a Challenge points to, as the database holds it: no answer of the API names a Game yet.
 * @param challenge the Challenge as the API answered it
 * @returns the Game's key and name
 */
async function gameOf(challenge: Pick<ChallengeRow, "gameId">) {
  const [found] = await db.select({ key: game.key, name: game.name }).from(game).where(eq(game.id, challenge.gameId));
  expect(found).toBeDefined();
  return found!;
}

describe("a Challenge points to a Game", () => {
  it("adding one points it to the Game whose key its game has, across Owners, and makes a new Game when none has", async () => {
    const word = uniqueWord();
    const owner = await signInAsOwner();
    const other = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const othersWinnie = await createWinnie(other);

    const first = await createChallenge(owner, winnie.id, { game: `Pokémon ${word}` });
    const same = await createChallenge(other, othersWinnie.id, { game: `  pokemon-${word.toUpperCase()}!` });
    const another = await createChallenge(owner, winnie.id, { game: `Pokémon ${word} 2` });

    expect(same.gameId).toBe(first.gameId);
    expect(another.gameId).not.toBe(first.gameId);
    expect(await gameOf(first)).toEqual({ key: `pokemon ${word}`, name: `Pokémon ${word}` });
    expect(await gameOf(another)).toEqual({ key: `pokemon ${word} 2`, name: `Pokémon ${word} 2` });
    // The Challenge keeps the text its Owner typed
    expect(same.game).toBe(`  pokemon-${word.toUpperCase()}!`);
  });

  it("changing its game points it to the Game of the new text, a new one when none has it; other changes keep it", async () => {
    const word = uniqueWord();
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const celeste = await createChallenge(owner, winnie.id, { game: `Celeste ${word}` });
    const challenge = await createChallenge(owner, winnie.id, { game: `Hollow Knight ${word}` });

    const toKnown = await (await patchChallenge(owner, challenge.id, { game: `celeste ${word}` })).json();
    const toNew = await (await patchChallenge(owner, challenge.id, { game: `Hades ${word}` })).json();
    const elsewhere = await (await patchChallenge(owner, challenge.id, {
      spec: "No hits",
      note: "Hard",
      target: 3,
      pinned: true,
    })).json();

    expect(toKnown.gameId).toBe(celeste.gameId);
    expect(toNew.gameId).not.toBe(celeste.gameId);
    expect(await gameOf(toNew)).toEqual({ key: `hades ${word}`, name: `Hades ${word}` });
    expect(elsewhere.gameId).toBe(toNew.gameId);
  });
});

describe("a Copy's Challenges point to the same Games", () => {
  it("by Duplicate, of a Challenge and of a Winnie, and by Play this myself!, and count toward the Games' names", async () => {
    const word = uniqueWord();
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const { winnie, challenges: [zelda, metroid] } = await winnieWith(owner, [
      { game: `Zelda ${word}` },
      { game: `Metroid ${word}` },
    ]);
    const { challenges: [shouted] } = await winnieWith(viewer, [
      { game: `ZELDA ${word}` },
      { game: `ZELDA ${word}` },
    ]);
    expect((await gameOf(zelda)).name).toBe(`ZELDA ${word}`);

    const twin: ChallengeRow = await (await duplicateChallenge(owner, metroid.id)).json();
    const duplicate: WinnieRow = await (await api(`/api/winnies/${winnie.id}/duplicate`, { as: owner, method: "POST", json: {} })).json();
    const played: WinnieRow = await (await api(copyApiPath(winnie), {
      as: viewer,
      method: "POST",
      json: { name: "Mine" },
    })).json();

    expect(twin.gameId).toBe(metroid.gameId);
    for (const copy of [duplicate, played])
      expect(copy.challenges.map(challenge => challenge.gameId)).toEqual([zelda.gameId, metroid.gameId, metroid.gameId]);
    // Three Challenges of the Owner's spelling against two of the Viewer's
    expect(shouted.gameId).toBe(zelda.gameId);
    expect((await gameOf(zelda)).name).toBe(`Zelda ${word}`);
  });
});

describe("an Admin's repair of a Challenge", () => {
  it("points it to the Game of its new game and names both Games again", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [typo, other] } = await winnieWith(owner, [
      { game: `Celste ${word}` },
      { game: `CELESTE ${word}` },
    ]);

    const repaired = await api(`/api/admin/challenges/${typo.id}`, {
      as: admin,
      method: "PATCH",
      json: { game: `Celeste ${word}` },
    });
    expect(repaired.status).toBe(200);

    expect((await repaired.json()).gameId).toBe(other.gameId);
    // A tie: the spelling of the repaired Challenge, the older one
    expect((await gameOf(other)).name).toBe(`Celeste ${word}`);
  });
});

describe("a Game's name", () => {
  it("follows when a Winnie, an account or an Owner goes with its Challenges", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hades] } = await winnieWith(owner, [
      { game: `Hades ${word}` },
    ]);

    /**
     * Lets another Owner outnumber the Owner's spelling with two Challenges of their own.
     * @param spelling the other Owner's spelling
     * @returns the other Owner and their Winnie
     */
    async function outnumbered(spelling: string) {
      const other = await signInAsOwner();
      const { winnie } = await winnieWith(other, [
        { game: spelling },
        { game: spelling },
      ]);
      expect((await gameOf(hades)).name).toBe(spelling);
      return { other, winnie };
    }

    const deletedByOwner = await outnumbered(`HADES ${word}`);
    expect((await api(`/api/winnies/${deletedByOwner.winnie.id}`, { as: deletedByOwner.other, method: "DELETE" })).status).toBe(200);
    expect((await gameOf(hades)).name).toBe(`Hades ${word}`);

    const deletedByAdmin = await outnumbered(`hades ${word}`);
    expect((await api(`/api/admin/winnies/${deletedByAdmin.winnie.id}`, { as: admin, method: "DELETE" })).status).toBe(200);
    expect((await gameOf(hades)).name).toBe(`Hades ${word}`);

    const leaving = await outnumbered(`HaDeS ${word}`);
    expect((await api("/api/user", { as: leaving.other, method: "DELETE" })).status).toBe(204);
    expect((await gameOf(hades)).name).toBe(`Hades ${word}`);

    const removed = await outnumbered(`hAdEs ${word}`);
    expect((await api(`/api/admin/owners/${removed.other.user.id}`, { as: admin, method: "DELETE" })).status).toBe(200);
    expect((await gameOf(hades)).name).toBe(`Hades ${word}`);
  });

  it("is the trimmed spelling most of its Challenges use, the oldest Challenge's on a tie, and follows the majority", async () => {
    const word = uniqueWord();
    const owner = await signInAsOwner();
    const other = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const othersWinnie = await createWinnie(other);

    const oldest = await createChallenge(owner, winnie.id, { game: ` Elden Ring ${word} ` });
    expect((await gameOf(oldest)).name).toBe(`Elden Ring ${word}`);

    // A tie: the oldest Challenge's spelling, although the other sorts first
    const lower = await createChallenge(other, othersWinnie.id, { game: `elden ring ${word}` });
    expect((await gameOf(oldest)).name).toBe(`Elden Ring ${word}`);

    // Added: two to one
    const lowerAgain = await createChallenge(owner, winnie.id, { game: `elden ring ${word}` });
    expect((await gameOf(oldest)).name).toBe(`elden ring ${word}`);

    // Removed: a tie again
    expect((await deleteChallenge(other, lower.id)).status).toBe(200);
    expect((await gameOf(oldest)).name).toBe(`Elden Ring ${word}`);

    // Changed: the other spelling wins, and the Game it left is named again
    await patchChallenge(owner, oldest.id, { game: `ELDEN RING ${word}` });
    await patchChallenge(owner, lowerAgain.id, { game: `ELDEN RING ${word}` });
    expect((await gameOf(oldest)).name).toBe(`ELDEN RING ${word}`);

    const moved = await (await patchChallenge(owner, lowerAgain.id, { game: `Dark Souls ${word}` })).json();
    expect((await gameOf(oldest)).name).toBe(`ELDEN RING ${word}`);
    expect((await gameOf(moved)).name).toBe(`Dark Souls ${word}`);
  });

  it("stays when the Game's last Challenge is deleted", async () => {
    const word = uniqueWord();
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const first = await createChallenge(owner, winnie.id, { game: `Celeste ${word}` });
    const second = await createChallenge(owner, winnie.id, { game: `CELESTE ${word}` });
    const third = await createChallenge(owner, winnie.id, { game: `CELESTE ${word}` });

    await deleteChallenge(owner, first.id);
    await deleteChallenge(owner, second.id);
    await deleteChallenge(owner, third.id);

    expect(await gameOf(first)).toEqual({ key: `celeste ${word}`, name: `CELESTE ${word}` });
  });
});

describe("the 2.0 migration", () => {
  it("points every Challenge from before it to the Game of its key, named by the majority, and changes no text", async () => {
    const folder = "server/db/migrations";
    const migration = readdirSync(folder)
      .filter(file => file.endsWith(".sql"))
      .map(file => readFileSync(`${folder}/${file}`, "utf8"))
      .find(sql => sql.includes("CREATE TABLE \"game\""));
    expect(migration).toBeDefined();

    // Challenges from before it, oldest first: a minute apart, in this order
    const before = [
      "Elden Ring",
      "elden ring",
      " Elden Ring ",
      // A tie goes to the spelling of the oldest Challenge, also when another spelling sorts first
      "celeste",
      "Celeste",
      ...KEYED_TEXTS,
    ];

    // The migration's own statements, on a table of Challenges from before it, in a schema of its own: the app's tables
    // are not touched. The generated statements name the app's schema; here they name this one.
    const client = await pool.connect();
    try {
      await client.query("drop schema if exists game_migration cascade");
      await client.query("create schema game_migration");
      await client.query("set search_path to game_migration");
      await client.query(`create table challenge (
        id uuid primary key default gen_random_uuid(),
        game text not null,
        created_at timestamp with time zone not null default now()
      )`);
      for (const [minute, text] of before.entries()) {
        await client.query(
          "insert into challenge (game, created_at) values ($1, timestamp with time zone '2026-01-01 00:00:00+00' + make_interval(mins => $2))",
          [text, minute],
        );
      }

      for (const statement of migration!.split("--> statement-breakpoint"))
        await client.query(statement.replaceAll("\"public\".", ""));

      const { rows } = await client.query<{ game: string; key: string; name: string }>(`
        select challenge.game, game.key, game.name
        from challenge join game on game.id = challenge.game_id
        order by challenge.created_at
      `);

      // No text changed, and every Challenge points to the Game of its key
      expect(rows.map(row => row.game)).toEqual(before);
      for (const row of rows)
        expect(row.key, row.game).toBe(catalogKey(row.game));

      const named = new Map(rows.map(row => [row.game, row.name]));
      expect(named.get("elden ring")).toBe("Elden Ring");
      expect(named.get("Celeste")).toBe("celeste");
      expect(named.get("POKEMON")).toBe("Pokémon");
      expect(named.get("  Elden   Ring ")).toBe("Elden Ring");

      // One Game per key
      const { rows: games } = await client.query<{ key: string }>("select key from game");
      expect(games.map(row => row.key).sort()).toEqual([
        ...new Set(before.map(catalogKey)),
      ].sort());

      // The reference is required from then on
      await expect(client.query("insert into challenge (game) values ('No Game')")).rejects.toThrow(/game_id/);
    }
    finally {
      // The connection goes back to the file's pool, for the other tests' reads
      await client.query("drop schema if exists game_migration cascade");
      await client.query("reset search_path");
      client.release();
    }
  });
});
