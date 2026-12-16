import { inGenreOrder } from "./genres";

// The Surprise (GLOSSARY.md, spec #655, #713): how Winnies draws Challenges from the Catalog for the hours an Owner has,
// and how it rerolls one of them. Pure, with the randomness handed in, so a test draws with a fixed source. The server
// alone runs it: the Expected times and the Owner counts it reads never leave the server.

/** The hours a Surprise is drawn for, whole ones: two digits at most, and no fewer than the Catalog fits (#795). */
export const MIN_SURPRISE_HOURS = 6;
export const MAX_SURPRISE_HOURS = 99;

/** How many Challenges a Surprise draws at most, and a Winnie made from one takes: a Winnie's limit. */
export const MAX_SURPRISE_CHALLENGES = 50;

/**
 * The hours of a Surprise as the target of its list, in seconds.
 * @param hours the hours, whole
 * @returns how many seconds the list aims for
 */
export function targetSeconds(hours: number): number {
  return hours * 3600;
}

/** A drawn list reaches its hours from this share of them on, and never goes over the upper one. */
const ENOUGH = 0.9;
const AT_MOST = 1.1;

/** A reroll looks first among Variants this close to the replaced one's Expected time, either way. */
const REROLL_SPREAD = 0.25;

/**
 * A Variant of the pool as the rule reads it: an Approved Variant of an Approved Game with an Expected time.
 */
export interface SurpriseCandidate {
  id: string;
  gameId: string;
  /** Its Game's Genres' keys, in the list's order; none for a Game not sorted into any. */
  genres: readonly string[];
  expectedSeconds: number;
  /** How many distinct Owners have a Challenge on it: the popular ones come more often. */
  owners: number;
}

/**
 * A drawn Challenge as the Owner gets it (spec #655, Endpoints): its Variant's id, its Game's and its own name as
 * the Catalog names them (an Admin's fix, else the majority's; empty for no Variant) and its Game's Genres. Never
 * a time, a count of Owners or who played it.
 */
export interface SurpriseEntry {
  id: string;
  game: string;
  winCondition: string;
  genres: string[];
}

/** What a draw answers: the drawn Challenges in order, and whether they fall short of 90 % of the hours. */
export interface SurpriseDraw {
  entries: SurpriseEntry[];
  short: boolean;
}

/** What a reroll answers: the new Challenge, or none when the pool has nothing left. */
export interface SurpriseReroll {
  entry: SurpriseEntry | null;
}

/** A source of randomness: a number from 0 up to 1, 1 excluded, as `Math.random`. */
export type Random = () => number;

/**
 * Picks one candidate at random, weighted by its distinct Owners. One that nobody plays any more still weighs one, so
 * every Variant of the pool can come.
 * @param candidates at least one
 * @param random the source of randomness
 * @returns the picked one
 */
function pickWeighted<T extends SurpriseCandidate>(candidates: readonly T[], random: Random): T {
  const weight = (one: T) => Math.max(one.owners, 1);
  let left = random() * candidates.reduce((total, one) => total + weight(one), 0);
  for (const one of candidates) {
    left -= weight(one);
    if (left < 0)
      return one;
  }
  return candidates.at(-1)!;
}

/** A Genre's turn, by its key, or the turn of the Games without Genres. */
type Turn = string | null;

/**
 * Whether a candidate's Game has the Genre of a turn: the turn of no Genre takes the Games without Genres.
 * @param candidate the Variant that may be picked
 * @param turn a Genre, or null for the Games without Genres
 * @returns true when it may be picked in the turn
 */
function fitsTurn(candidate: SurpriseCandidate, turn: Turn): boolean {
  return turn === null
    ? candidate.genres.length === 0
    : candidate.genres.includes(turn);
}

/**
 * Draws a Surprise (spec #655, Drawing a Surprise). The target is the hours in seconds. In turn over the chosen Genres,
 * or every Genre in the pool and the Games without Genres as one more turn, in the list's order, it picks at random, weighted by distinct
 * Owners, a Variant whose Game is not in the list yet, has the turn's Genre, and keeps the sum at or under 110 %
 * of the target. A turn with nothing to pick is skipped, for good: the sum only grows and Games only leave. It stops at
 * 90 % of the target or more, at `MAX_SURPRISE_CHALLENGES`, or when no turn can pick.
 * @param draw what to draw from and for
 * @param draw.pool the pool: with Genres chosen, those whose Game has one of them
 * @param draw.hours the hours, whole, `MIN_SURPRISE_HOURS` to `MAX_SURPRISE_HOURS`
 * @param draw.genres the chosen Genres' keys; none for a mix of all
 * @param draw.list today's list of Genres' keys (ADR 0014), whose order the turns take
 * @param draw.random the source of randomness
 * @returns the drawn candidates in the order drawn, and whether they fall short of 90 % of the target
 */
export function drawSurprise<T extends SurpriseCandidate>({ pool, hours, genres, list, random }: {
  pool: readonly T[];
  hours: number;
  genres: readonly string[];
  list: readonly string[];
  random: Random;
}): { picked: T[]; short: boolean } {
  const target = targetSeconds(hours);
  let turns: Turn[] = genres.length > 0
    ? inGenreOrder(list, genres)
    : [
        ...inGenreOrder(list, pool.flatMap(one => one.genres)),
        ...pool.some(one => one.genres.length === 0)
          ? [null]
          : [],
      ];

  const picked: T[] = [];
  const games = new Set<string>();
  let sum = 0;
  while (turns.length > 0 && sum < ENOUGH * target && picked.length < MAX_SURPRISE_CHALLENGES) {
    const [turn, ...later] = turns as [Turn, ...Turn[]];
    const candidates = pool.filter(one => !games.has(one.gameId) && fitsTurn(one, turn) && sum + one.expectedSeconds <= AT_MOST * target);
    if (candidates.length === 0) {
      turns = later;
      continue;
    }

    const one = pickWeighted(candidates, random);
    picked.push(one);
    games.add(one.gameId);
    sum += one.expectedSeconds;
    turns = [...later, turn];
  }

  return { picked, short: sum < ENOUGH * target };
}

/**
 * Rerolls one Challenge of a Surprise (spec #655, Rerolling one): from the pool and Genres of the draw, without the
 * Games in the list, at random weighted by distinct Owners among the Variants within ±25 % of the replaced one's
 * Expected time; else the closest one, the most played of those as close.
 * @param reroll what to reroll from
 * @param reroll.pool the pool: with Genres chosen, those whose Game has one of them
 * @param reroll.listedGames the Games in the list, the replaced one's included
 * @param reroll.expectedSeconds the replaced one's Expected time
 * @param reroll.random the source of randomness
 * @returns the new one, or null when the pool has nothing left
 */
export function rerollSurprise<T extends SurpriseCandidate>({ pool, listedGames, expectedSeconds, random }: {
  pool: readonly T[];
  listedGames: readonly string[];
  expectedSeconds: number;
  random: Random;
}): T | null {
  const candidates = pool.filter(one => !listedGames.includes(one.gameId));
  if (candidates.length === 0)
    return null;

  const distance = (one: T) => Math.abs(one.expectedSeconds - expectedSeconds);
  const close = candidates.filter(one => distance(one) <= REROLL_SPREAD * expectedSeconds);
  if (close.length > 0)
    return pickWeighted(close, random);

  return candidates.reduce((best, one) => distance(one) < distance(best) || (distance(one) === distance(best) && one.owners > best.owners)
    ? one
    : best);
}
