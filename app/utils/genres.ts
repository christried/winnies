import type { Genre } from "#shared/utils/genres";

// The Genres by name (ADR 0014, #835), for every surface that names one: the admin panel and the Surprise. The names are
// the list's, which the admin panel reads whole (`GET /api/admin/catalog/genres`) and the Surprise with its counts
// (`GET /api/catalog/genres`), not the message files'.

/**
 * The Genres of these keys, each with its names from the list. A key the list read does not have (one added since)
 * is named by its key until the list is read again.
 * @param list the list of Genres as read
 * @param keys the keys, in the order to show
 * @returns the Genres, in the keys' order
 */
export function namedGenres(list: readonly Genre[], keys: readonly string[]): Genre[] {
  return keys.map(key => list.find(genre => genre.key === key) ?? {
    key,
    name: { en: key, de: key },
  });
}
