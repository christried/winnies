import { readGenres } from "../../db/queries/genres";

// The list of Genres (ADR 0014, #835), for the Surprise's picker and the admin panel: each Genre's key and its name in
// every language, in the list's order. The lines Winnies sorts by stay on the server.
export default defineAuthenticatedEventHandler(async () => {
  const genres = await readGenres();
  return genres.map(({ key, name }) => ({ key, name }));
});
