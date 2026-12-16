import { readGenreKeys } from "../db/queries/genres";

/**
 * Today's list of Genres (ADR 0014, #835) for a request that names Genres: each it names must be on the list, or the
 * request is refused as its schema refuses a field, `invalid` on `genres`.
 * @param keys the Genre keys the request names
 * @returns the list's keys, in its order
 */
export async function genreListNaming(keys: readonly string[]): Promise<string[]> {
  const list = await readGenreKeys();
  if (!keys.every(key => list.includes(key)))
    throw fieldError("genres", "invalid");
  return list;
}
