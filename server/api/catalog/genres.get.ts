import type { CountedGenre } from "../../../shared/utils/genres";
import { readGenres } from "../../db/queries/genres";
import { poolGenreCounts } from "../../db/queries/surprise";

// The Catalog's Genres (ADR 0014, #835), for the Surprise's picker: each Genre's key, its name in every language and how
// many distinct Games the Surprise can draw from it (spec #849, #858), in the list's order. A Genre with none is left
// out. The lines Winnies sorts by stay on the server; the admin panel reads the whole list from its own route.
export default defineAuthenticatedEventHandler(async (): Promise<CountedGenre[]> => {
  const [genres, counts] = await Promise.all([
    readGenres(),
    poolGenreCounts(),
  ]);
  return genres
    .map(({ key, name }) => ({ key, name, count: counts.get(key) ?? 0 }))
    .filter(genre => genre.count > 0);
});
