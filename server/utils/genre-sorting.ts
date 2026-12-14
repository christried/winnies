import type { GenreSortingResult, GenreSortingState } from "../../shared/utils/genre-sorting";
import type { Genre } from "../../shared/utils/genres";
import type { SortingAnswer } from "./claude";
import Anthropic from "@anthropic-ai/sdk";
import { GENRE_SORTING_PER_PRESS } from "../../shared/utils/genre-sorting";
import { inGenreOrder, MAX_GENRES } from "../../shared/utils/genres";
import { countGamesToSort, findGamesToSort, writeGenreSorting } from "../db/queries/genre-sorting";
import { askForGenres, claudeClient } from "./claude";

// Sorting into Genres (spec #655 stories 1 to 7, #712): one press takes up to `GENRE_SORTING_PER_PRESS` of the Games
// Winnies may sort, asks Claude for their Genres in requests of `PER_REQUEST`, `AT_ONCE` at a time, and writes each
// request's answer as it comes. A request that fails or is refused, and a Game the answer has no keys of the list for,
// leave those Games as they were, for the next press. Takes the key as given, so the routes read the environment and
// a test can sort without one.

const PER_REQUEST = 25;
const AT_ONCE = 4;

/** Sorting is off: the server has no key for Claude. */
export interface SortingOff { off: "no-claude-key" }

/**
 * What the Catalog's page shows by the button.
 * @param apiKey the server's key for Claude, if it has one
 * @returns how many Games Winnies may sort, and whether it can
 */
export async function genreSortingState(apiKey: string | undefined): Promise<GenreSortingState> {
  return {
    gamesToSort: await countGamesToSort(),
    available: apiKey !== undefined,
  };
}

/**
 * Reads Claude's answer for the Games of one request: each Game sent and answered once, with up to `MAX_GENRES` keys,
 * gets those (none marks it "fits no Genre"). An id that was not sent is no Game's; a Game answered twice or with more
 * keys, or not at all, fails.
 * @param sent the ids of the Games sent
 * @param answer Claude's answer
 * @returns the Games' Genres, in the list's order
 */
function readAnswer(sent: readonly string[], answer: SortingAnswer): { id: string; genres: Genre[] }[] {
  return sent.flatMap((id) => {
    const answered = answer.games.filter(game => game.id === id);
    if (answered.length !== 1)
      return [];
    const genres = inGenreOrder(answered[0]!.genres);
    return genres.length > MAX_GENRES
      ? []
      : [
          { id, genres },
        ];
  });
}

/**
 * Sorts the Games of one request: asks Claude, and writes what it answered.
 * @param client the Claude client
 * @param games the Games, each with its id and name
 * @returns how many got Genres, were marked "fits no Genre" and failed
 */
async function sortRequest(client: Anthropic, games: readonly { id: string; name: string }[]): Promise<Omit<GenreSortingResult, "left">> {
  let answer: SortingAnswer | null;
  try {
    answer = await askForGenres(client, games);
  }
  catch (error) {
    // The status alone, never the request or the answer: the log is no place for either
    const why = error instanceof Anthropic.APIError
      ? error.status ?? "no answer"
      : "answer unreadable";
    console.error(`Sorting into Genres: a request for ${games.length} Games failed (${why})`);
    answer = null;
  }

  const answers = answer === null
    ? []
    : readAnswer(games.map(game => game.id), answer);
  const written = await writeGenreSorting(answers);
  return { ...written, failed: games.length - answers.length };
}

/**
 * One press of Sort into Genres.
 * @param apiKey the server's key for Claude, if it has one
 * @returns what the press did, or that sorting is off
 */
export async function sortIntoGenres(apiKey: string | undefined): Promise<GenreSortingResult | SortingOff> {
  if (apiKey === undefined)
    return { off: "no-claude-key" };

  const client = claudeClient(apiKey);
  const games = await findGamesToSort(GENRE_SORTING_PER_PRESS);
  const requests: (typeof games)[] = [];
  for (let start = 0; start < games.length; start += PER_REQUEST)
    requests.push(games.slice(start, start + PER_REQUEST));

  // `AT_ONCE` lanes, each taking the next request when its last is done
  const done: Omit<GenreSortingResult, "left">[] = [];
  let next = 0;
  async function lane() {
    while (next < requests.length)
      done.push(await sortRequest(client, requests[next++]!));
  }
  await Promise.all(Array.from({
    length: Math.min(AT_ONCE, requests.length),
  }, lane));

  return {
    sorted: done.reduce((sum, one) => sum + one.sorted, 0),
    fitNoGenre: done.reduce((sum, one) => sum + one.fitNoGenre, 0),
    failed: done.reduce((sum, one) => sum + one.failed, 0),
    left: await countGamesToSort(),
  };
}
