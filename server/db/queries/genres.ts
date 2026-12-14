import { sql } from "drizzle-orm";
import { game, gameGenre } from "../schema";

// A Game's Genres (spec #655, #711) in a query, for the admin panel and the Surprise.

/** The query's Game's Genre keys, as stored; `inGenreOrder` puts them in the list's order without keys it lacks. */
export const genreKeys = sql<string[]>`array(select ${gameGenre.genre} from ${gameGenre} where ${gameGenre.gameId} = ${game.id})`;
