import type { Genre } from "../../../shared/utils/genres";
import { and, desc, eq, inArray, isNull, ne, notExists, or, sql } from "drizzle-orm";
import { db } from "..";
import { genreListFingerprint } from "../../../shared/utils/genres";
import { game, gameGenre } from "../schema";
import { gameName } from "./catalog";

// What sorting into Genres (spec #655, #712) reads and writes of the Catalog. Nothing here checks who asks: the routes
// that call it are `defineAdminEventHandler`s.

/** A Game Winnies may write Genres to: Approved (a Game merged away is no more), and no Genres an Admin set. */
const winniesMayWrite = and(eq(game.review, "approved"), ne(game.genresSetBy, "admin"));

/**
 * The Games Winnies may sort: Approved (a Game merged away is no more), no Genre an Admin set, no Genres, and not marked
 * "fits no Genre" against today's list. One marked against another list is sorted again.
 * @returns the condition on `game`
 */
function sortable() {
  return and(
    winniesMayWrite,
    notExists(db.select({ gameId: gameGenre.gameId }).from(gameGenre).where(eq(gameGenre.gameId, game.id))),
    or(isNull(game.fitsNoGenreFingerprint), ne(game.fitsNoGenreFingerprint, genreListFingerprint())),
  );
}

/**
 * The Games the next press sends, the newest first.
 * @param limit how many at most
 * @returns each Game's id and the name the Catalog shows it by
 */
export function findGamesToSort(limit: number): Promise<{ id: string; name: string }[]> {
  return db.select({ id: game.id, name: gameName })
    .from(game)
    .where(sortable())
    .orderBy(desc(game.createdAt), game.id)
    .limit(limit);
}

/**
 * How many Games Winnies may sort.
 * @returns their count
 */
export async function countGamesToSort(): Promise<number> {
  const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(game).where(sortable());
  return row!.count;
}

/**
 * Writes Claude's answer for the Games of one request, in one transaction: one to three Genres become the Game's, set by
 * Winnies; none marks it "fits no Genre" against today's list. A Game an Admin gave Genres or another Review meanwhile
 * is left as it is, by the same statement that writes the others; one merged away is no more.
 * @param answers each Game's id and its Genres, of the list and each once
 * @returns how many got Genres, and how many were marked
 */
export async function writeGenreSorting(answers: readonly { id: string; genres: readonly Genre[] }[]): Promise<{ sorted: number; fitNoGenre: number }> {
  if (answers.length === 0)
    return { sorted: 0, fitNoGenre: 0 };

  return db.transaction(async (tx) => {
    // The Games' rows first, in id order as a merge locks them, so the two never deadlock; an Owner's new
    // Challenge of one does not wait
    await tx.select({ id: game.id })
      .from(game)
      .where(inArray(game.id, answers.map(answer => answer.id)))
      .orderBy(game.id)
      .for("no key update");

    const writable = (ids: string[]) => and(inArray(game.id, ids), winniesMayWrite);
    const withGenres = answers.filter(answer => answer.genres.length > 0);
    const withNone = answers.filter(answer => answer.genres.length === 0);
    const sorted = withGenres.length === 0
      ? []
      : await tx.update(game)
          .set({ genresSetBy: "winnies", fitsNoGenreFingerprint: null })
          .where(writable(withGenres.map(answer => answer.id)))
          .returning({ id: game.id });
    const marked = withNone.length === 0
      ? []
      : await tx.update(game)
          .set({
            genresSetBy: "none",
            fitsNoGenreFingerprint: genreListFingerprint(),
          })
          .where(writable(withNone.map(answer => answer.id)))
          .returning({ id: game.id });

    const written = [
      ...sorted,
      ...marked,
    ].map(row => row.id);
    if (written.length > 0)
      await tx.delete(gameGenre).where(inArray(gameGenre.gameId, written));
    const rows = sorted.flatMap(({ id }) => withGenres.find(answer => answer.id === id)!.genres.map(genre => ({ gameId: id, genre })));
    if (rows.length > 0)
      await tx.insert(gameGenre).values(rows);

    return { sorted: sorted.length, fitNoGenre: marked.length };
  });
}
