import { notInArray, sql, TransactionRollbackError } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteGenre, readGenreKeys } from "../../server/db/queries/genres";
import { game, genre } from "../../server/db/schema";
import { askForGenres } from "../../server/utils/claude";
import { sortIntoGenres } from "../../server/utils/genre-sorting";

// The list of Genres an Admin keeps (ADR 0014, #835, #836) where a request cannot bring it: a list of one Genre, or of
// none. The list is one for the whole run, and the other files use its Genres while this one runs, so these tests change
// it only inside a transaction that is rolled back, and run the server's own code here, against the test database, in
// that transaction (as `genre-sorting-off.test.ts` runs the sorting here). The transaction never waits long on another
// file's write: it gives up and is tried again, so the other file's write is never the one a deadlock ends.
//
// Claude is never asked here: its one call is a spy, which answers no Game.

// The test database, made before the server's code is imported: a query of it is built at import
const { testDb, pool, server } = await vi.hoisted(async () => {
  const { createTestDb } = await import("../support/db");
  const { db, pool } = createTestDb();
  /** The database the server's code reaches: the test database, or the transaction of the list a test plays. */
  const server: { db: unknown } = { db };
  return { testDb: db, pool, server };
});
afterAll(() => pool.end());
vi.mock("../../server/db", () => ({
  get db() {
    return server.db;
  },
}));
vi.mock("../../server/utils/claude", async importOriginal => ({
  ...await importOriginal<typeof import("../../server/utils/claude")>(),
  askForGenres: vi.fn(async () => ({ games: [] })),
}));

beforeEach(() => {
  vi.mocked(askForGenres).mockClear();
});

/** Postgres's code for a lock not had within `lock_timeout`. */
const LOCK_NOT_AVAILABLE = "55P03";

/**
 * Whether a write gave up waiting for a lock another file's write held.
 * @param error what it threw
 * @returns true for a lock timeout
 */
function gaveUpWaiting(error: unknown): boolean {
  const cause = (error as { cause?: { code?: string } }).cause;
  return (error as { code?: string }).code === LOCK_NOT_AVAILABLE || cause?.code === LOCK_NOT_AVAILABLE;
}

/**
 * Runs `run` while the list holds only these of its Genres, the server's code reaching the list as it is then: in a
 * transaction that deletes the others, and is rolled back after, whatever `run` did.
 * @param kept the keys of the Genres the list keeps
 * @param run what the test does with the list
 */
async function withListOf(kept: readonly string[], run: () => Promise<void>) {
  for (let attempt = 1; ; attempt++) {
    try {
      await testDb.transaction(async (tx) => {
        await tx.execute(sql`set local lock_timeout = '250ms'`);
        await tx.delete(genre).where(kept.length === 0
          ? undefined
          : notInArray(genre.key, [...kept]));
        server.db = tx;
        try {
          await run();
        }
        finally {
          server.db = testDb;
        }
        tx.rollback();
      });
    }
    catch (error) {
      if (error instanceof TransactionRollbackError)
        return;
      if (gaveUpWaiting(error) && attempt < 5)
        continue;
      throw error;
    }
  }
}

describe("the last Genre of the list", () => {
  it("is never deleted: the list keeps at least one", async () => {
    await withListOf(["action"], async () => {
      expect(await deleteGenre("action")).toBe("last-genre");
      expect(await readGenreKeys()).toEqual(["action"]);
    });
  });

  it("leaves a Genre the list does not have not found", async () => {
    await withListOf(["action"], async () => {
      expect(await deleteGenre("puzzle")).toBe("not-found");
    });
  });
});

describe("sorting into Genres with no Genre on the list", () => {
  it("asks Claude nothing, as no Game has a Genre to get", async () => {
    await withListOf([], async () => {
      // A Game Winnies may sort, the newest, so a press would send it
      await (server.db as typeof testDb).insert(game).values({ name: "A Game for no Genre", review: "approved" });

      const result = await sortIntoGenres("a key for Claude");

      expect(askForGenres).not.toHaveBeenCalled();
      expect(result).toMatchObject({ sorted: 0, fitNoGenre: 0, failed: 0 });
    });
  });
});
