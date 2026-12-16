import type { GenreWithDescription } from "./genres";
import { and, desc, eq, inArray, isNull, ne, notExists, or, sql } from "drizzle-orm";
import { db } from "..";
import { genreListFingerprint } from "../../../shared/utils/genres";
import { game, gameGenre } from "../schema";
import { gameName } from "./catalog";
import { holdGenreList } from "./genres";

// What sorting into Genres (spec #655, #712) reads and writes of the Catalog. Nothing here checks who asks: the routes
// that call it are `defineAdminEventHandler`s.

/** A Game Winnies may write Genres to: Approved (a Game merged away is no more), and no Genres an Admin set. */
const winniesMayWrite = and(eq(game.review, "approved"), ne(game.genresSetBy, "admin"));

/**
 * The Games Winnies may sort: Approved (a Game merged away is no more), no Genre an Admin set, no Genres, and not marked
 * "fits no Genre" against today's list. One marked against another list is sorted again.
 * @param fingerprint today's list of Genres' (`todaysGenreFingerprint`)
 * @returns the condition on `game`
 */
function sortable(fingerprint: string) {
  return and(
    winniesMayWrite,
    notExists(db.select({ gameId: gameGenre.gameId }).from(gameGenre).where(eq(gameGenre.gameId, game.id))),
    or(isNull(game.fitsNoGenreFingerprint), ne(game.fitsNoGenreFingerprint, fingerprint)),
  );
}

/**
 * The Games the next press sends, the newest first.
 * @param limit how many at most
 * @param fingerprint today's list of Genres' (`todaysGenreFingerprint`)
 * @returns each Game's id and the name the Catalog shows it by
 */
export function findGamesToSort(limit: number, fingerprint: string): Promise<{ id: string; name: string }[]> {
  return db.select({ id: game.id, name: gameName })
    .from(game)
    .where(sortable(fingerprint))
    .orderBy(desc(game.createdAt), game.id)
    .limit(limit);
}

/**
 * How many Games Winnies may sort.
 * @param fingerprint today's list of Genres' (`todaysGenreFingerprint`)
 * @returns their count
 */
export async function countGamesToSort(fingerprint: string): Promise<number> {
  const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(game).where(sortable(fingerprint));
  return row!.count;
}

/**
 * Whether two lists of Genres are the same: the same Genres in the same order, with the same names and lines.
 * @param one a list
 * @param other another
 * @returns true when nothing of them differs
 */
function sameList(one: readonly GenreWithDescription[], other: readonly GenreWithDescription[]): boolean {
  return JSON.stringify(one) === JSON.stringify(other);
}

/**
 * Writes Claude's answer for the Games of one request, in one transaction: one to three Genres become the Game's, set by
 * Winnies; none marks it "fits no Genre" against today's list. A Game an Admin gave Genres or another Review meanwhile
 * is left as it is, by the same statement that writes the others; one merged away is no more. The answer is written
 * against the list as it is now (`holdGenreList`), which an Admin may have changed while Claude answered: a Genre deleted
 * meanwhile is no Game's, and a Game left with none of the list's is left as it was; and a changed list marks no Game, as
 * a change asks them all again (spec #808 story 45).
 * @param answers each Game's id and its Genres' keys, of the list and each once
 * @param asked the list the answers were asked against, in its order
 * @returns how many got Genres, how many were marked, and how many were left as they were for the list's change
 */
export async function writeGenreSorting(answers: readonly { id: string; genres: readonly string[] }[], asked: readonly GenreWithDescription[]): Promise<{ sorted: number; fitNoGenre: number; left: number }> {
  if (answers.length === 0)
    return { sorted: 0, fitNoGenre: 0, left: 0 };

  return db.transaction(async (tx) => {
    // The list first, as an Admin's delete of a Genre locks it, then the Games' rows, in id order as a merge locks them,
    // so none of them deadlock; an Owner's new Challenge of one does not wait
    const today = await holdGenreList(tx);
    const changed = !sameList(asked, today);
    const listed = answers.flatMap((answer) => {
      if (answer.genres.length === 0) {
        return changed
          ? []
          : [answer];
      }
      const genres = answer.genres.filter(key => today.some(one => one.key === key));
      return genres.length === 0
        ? []
        : [
            { id: answer.id, genres },
          ];
    });
    const left = answers.length - listed.length;
    if (listed.length === 0)
      return { sorted: 0, fitNoGenre: 0, left };
    const fingerprint = genreListFingerprint(today.map(one => one.key));

    await tx.select({ id: game.id })
      .from(game)
      .where(inArray(game.id, listed.map(answer => answer.id)))
      .orderBy(game.id)
      .for("no key update");

    const writable = (ids: string[]) => and(inArray(game.id, ids), winniesMayWrite);
    const withGenres = listed.filter(answer => answer.genres.length > 0);
    const withNone = listed.filter(answer => answer.genres.length === 0);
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
            fitsNoGenreFingerprint: fingerprint,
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

    return { sorted: sorted.length, fitNoGenre: marked.length, left };
  });
}
