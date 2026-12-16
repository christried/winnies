// Sorting into Genres (spec #655, #712): an Admin presses Sort into Genres on the Catalog's page, and Winnies asks Claude
// to sort the Approved Games it may sort, up to `GENRE_SORTING_PER_PRESS` a press (`server/utils/genre-sorting.ts`).

/** How many Games one press sorts at most. */
export const GENRE_SORTING_PER_PRESS = 100;

/** What the Catalog's page shows by the button: how many Games Winnies may sort, and whether sorting is on. */
export interface GenreSortingState {
  /** The Approved Games Winnies may sort: without Genres, not set by an Admin, and not judged against today's list. */
  gamesToSort: number;
  /** Whether the server has a key for Claude: without one, sorting is off. */
  available: boolean;
}

/** What one press did, for the line under the button. */
export interface GenreSortingResult {
  /** Games that got one to three Genres, set by Winnies. */
  sorted: number;
  /** Games Claude found no Genre of the list for: marked "fits no Genre" against today's list. */
  fitNoGenre: number;
  /**
   * Games sent whose answer failed, was refused, was no answer of the list or could not be written, the list changed
   * while Claude answered: left as they were.
   */
  failed: number;
  /** Games Winnies may still sort after the press, the failed ones included. */
  left: number;
}
