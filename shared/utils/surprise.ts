import { inGenreOrder } from "./genres";

// The Surprise (GLOSSARY.md, spec #655, #713): how Winnies draws Challenges from the Catalog for the hours an Owner has,
// and how it rerolls one of them. Pure, with the randomness handed in, so a test draws with a fixed source. The server
// alone draws: the Expected times and the Owner counts it reads never leave the server. A Countable Variant may come
// with a Counter (ADR 0016, #840): its Target is the Units that fit, at most two hours' worth (`mostUnits`,
// `pickTarget`); the dialog shows the Target the server drew, and Create Winnie keeps it within the same rule.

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

/** The longest a Countable Variant is stretched to by its Counter (ADR 0016): two hours. */
export const MAX_STRETCH_SECONDS = 2 * 3600;

/**
 * A Variant of the pool as the rule reads it: an Approved Variant of an Approved Game with an Expected time.
 */
export interface SurpriseCandidate {
  id: string;
  gameId: string;
  /** Its Game's Genres' keys, in the list's order; none for a Game not sorted into any. */
  genres: readonly string[];
  /** Its Expected time: of one Unit for a Countable Variant (ADR 0016). */
  expectedSeconds: number;
  /** Whether it is Countable: it may come with a Counter. None for one that isn't. */
  countable?: boolean;
  /** How many distinct Owners have a Challenge on it: the popular ones come more often. */
  owners: number;
}

/** A drawn candidate with the Target it comes with: above 1 a Counter's, 1 for no Counter. */
export type Targeted<T extends SurpriseCandidate> = T & { target: number };

/**
 * A drawn Challenge as the Owner gets it (spec #655, Endpoints): its Variant's id, its Game's and its own name as
 * the Catalog names them (an Admin's fix, else the majority's; empty for no Variant), its Game's Genres and its
 * Target. Never a time, a count of Owners or who played it.
 */
export interface SurpriseEntry {
  id: string;
  game: string;
  winCondition: string;
  genres: string[];
  /** The Target of its Counter (#840); 1 for no Counter. */
  target: number;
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

/** What a Suggestion answers (#860): one Challenge for the Winnie, or none when the pool has nothing left. */
export interface SuggestionAnswer {
  entry: SurpriseEntry | null;
}

/** A source of randomness: a number from 0 up to 1, 1 excluded, as `Math.random`. */
export type Random = () => number;

/**
 * The most Units a Countable Variant is stretched to (ADR 0016, #840): the largest whole number of Units whose time
 * stays within two hours, and at least 1, so a Unit longer than two hours gives 1.
 * @param expectedSeconds its Expected time per Unit
 * @returns the most Units, from 1
 */
export function mostUnits(expectedSeconds: number): number {
  return Math.max(1, Math.floor(MAX_STRETCH_SECONDS / Math.max(expectedSeconds, 1)));
}

/**
 * The Targets a candidate may come with (#840): 1 alone for one that isn't Countable; for a Countable one from 1 to the
 * Units that fit in `upTo` seconds, never more than `mostUnits`, and at least 1.
 * @param candidate the drawn Variant
 * @param upTo the seconds it should stay within
 * @returns the highest Target, from 1
 */
function highestTarget(candidate: SurpriseCandidate, upTo: number): number {
  return candidate.countable
    ? Math.min(mostUnits(candidate.expectedSeconds), Math.max(1, Math.floor(upTo / Math.max(candidate.expectedSeconds, 1))))
    : 1;
}

/**
 * Picks the Target a drawn Variant comes with (#840), the same rule for a draw, a reroll and Create Winnie's check: one
 * that isn't Countable always 1, and takes no randomness; a Countable one at random from `atLeast` to the most Units
 * that fit in `upTo` seconds, within two hours (`mostUnits`). Above 1 it is a Counter's Target, 1 is no Counter.
 * @param pick what to pick for
 * @param pick.candidate the drawn Variant, with its Expected time per Unit
 * @param pick.upTo the seconds it should come close to without going over: the hours left, or the replaced one's time
 * @param pick.atLeast the fewest Units worth drawing, kept within the highest; 1 unless given
 * @param pick.random the source of randomness
 * @returns the Target, from 1
 */
export function pickTarget({ candidate, upTo, atLeast = 1, random }: {
  candidate: SurpriseCandidate;
  upTo: number;
  atLeast?: number;
  random: Random;
}): number {
  const highest = highestTarget(candidate, upTo);
  if (highest === 1)
    return 1;
  const lowest = Math.min(Math.max(atLeast, 1), highest);
  return lowest + Math.floor(random() * (highest - lowest + 1));
}

/**
 * The Target a Challenge of a Surprise is made with (#840): the one the dialog showed, kept within the rule, so a
 * Variant no longer Countable, or one whose Expected time grew, never gets more than two hours.
 * @param candidate the Variant as the pool has it now
 * @param asked the Target the dialog showed, 1 for none
 * @returns the Target, 1 for no Counter
 */
export function keptTarget(candidate: SurpriseCandidate, asked: number): number {
  return candidate.countable
    ? Math.min(Math.max(Math.floor(asked), 1), mostUnits(candidate.expectedSeconds))
    : 1;
}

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
 * 90 % of the target or more, at `MAX_SURPRISE_CHALLENGES`, or when no turn can pick. A picked Countable Variant
 * draws a Target (`pickTarget`) that comes close to the hours left without going over them, and adds as many Units.
 * @param draw what to draw from and for
 * @param draw.pool the pool: with Genres chosen, those whose Game has one of them
 * @param draw.hours the hours, whole, `MIN_SURPRISE_HOURS` to `MAX_SURPRISE_HOURS`
 * @param draw.genres the chosen Genres' keys; none for a mix of all
 * @param draw.list today's list of Genres' keys (ADR 0014), whose order the turns take
 * @param draw.random the source of randomness
 * @returns the drawn candidates in the order drawn, each with its Target, and whether they fall short of 90 % of the target
 */
export function drawSurprise<T extends SurpriseCandidate>({ pool, hours, genres, list, random }: {
  pool: readonly T[];
  hours: number;
  genres: readonly string[];
  list: readonly string[];
  random: Random;
}): { picked: Targeted<T>[]; short: boolean } {
  const aim = targetSeconds(hours);
  let turns: Turn[] = genres.length > 0
    ? inGenreOrder(list, genres)
    : [
        ...inGenreOrder(list, pool.flatMap(one => one.genres)),
        ...pool.some(one => one.genres.length === 0)
          ? [null]
          : [],
      ];

  const picked: Targeted<T>[] = [];
  const games = new Set<string>();
  let sum = 0;
  while (turns.length > 0 && sum < ENOUGH * aim && picked.length < MAX_SURPRISE_CHALLENGES) {
    const [turn, ...later] = turns as [Turn, ...Turn[]];
    const candidates = pool.filter(one => !games.has(one.gameId) && fitsTurn(one, turn) && sum + one.expectedSeconds <= AT_MOST * aim);
    if (candidates.length === 0) {
      turns = later;
      continue;
    }

    const one = pickWeighted(candidates, random);
    const target = pickTarget({ candidate: one, upTo: aim - sum, random });
    picked.push({ ...one, target });
    games.add(one.gameId);
    sum += target * one.expectedSeconds;
    turns = [...later, turn];
  }

  return { picked, short: sum < ENOUGH * aim };
}

/**
 * Draws a Suggestion (GLOSSARY.md, spec #849 stories 33–41, #860): one Challenge for a Winnie, from the pool of the
 * chosen Genres, at random weighted by distinct Owners as a Surprise picks. Never a Game the Winnie has; never the Game
 * shown last while another is left, else another Variant of it while one is left, else that one again. A Countable
 * Variant draws its Target as a Surprise's does, within two hours.
 * @param suggest what to draw from
 * @param suggest.pool the pool: with Genres chosen, those whose Game has one of them
 * @param suggest.winnieGames the Games of the Winnie's Challenges
 * @param suggest.last the Variant shown last; none for the first
 * @param suggest.random the source of randomness
 * @returns the drawn one with its Target, or null when the pool has nothing left
 */
export function drawSuggestion<T extends SurpriseCandidate>({ pool, winnieGames, last, random }: {
  pool: readonly T[];
  winnieGames: readonly string[];
  last?: string;
  random: Random;
}): Targeted<T> | null {
  const left = pool.filter(one => !winnieGames.includes(one.gameId));
  const lastGame = left.find(one => one.id === last)?.gameId;
  const otherGames = left.filter(one => one.gameId !== lastGame);
  const otherVariants = left.filter(one => one.id !== last);
  const candidates = [otherGames, otherVariants, left].find(some => some.length > 0);
  if (!candidates)
    return null;

  const one = pickWeighted(candidates, random);
  return {
    ...one,
    target: pickTarget({ candidate: one, upTo: MAX_STRETCH_SECONDS, random }),
  };
}

/**
 * Rerolls one Challenge of a Surprise (spec #655, Rerolling one): from the pool and Genres of the draw, without the
 * Games in the list, at random weighted by distinct Owners among the Variants within ±25 % of the replaced one's
 * time; else the closest one, the most played of those as close. A Countable Variant is as close as its Units can
 * come within the upper end, and draws its Target again (#840): from the fewest Units that reach the lower end to the
 * most that stay within the upper, within two hours.
 * @param reroll what to reroll from
 * @param reroll.pool the pool: with Genres chosen, those whose Game has one of them
 * @param reroll.listedGames the Games in the list, the replaced one's included
 * @param reroll.expectedSeconds the replaced one's time: its Expected time, times its Target for a Countable one
 * @param reroll.random the source of randomness
 * @returns the new one with its Target, or null when the pool has nothing left
 */
export function rerollSurprise<T extends SurpriseCandidate>({ pool, listedGames, expectedSeconds, random }: {
  pool: readonly T[];
  listedGames: readonly string[];
  expectedSeconds: number;
  random: Random;
}): Targeted<T> | null {
  const candidates = pool.filter(one => !listedGames.includes(one.gameId));
  if (candidates.length === 0)
    return null;

  const upTo = (1 + REROLL_SPREAD) * expectedSeconds;
  const longest = (one: T) => highestTarget(one, upTo) * one.expectedSeconds;
  const distance = (one: T) => Math.abs(longest(one) - expectedSeconds);
  const close = candidates.filter(one => distance(one) <= REROLL_SPREAD * expectedSeconds);
  const one = close.length > 0
    ? pickWeighted(close, random)
    : candidates.reduce((best, one) => distance(one) < distance(best) || (distance(one) === distance(best) && one.owners > best.owners)
        ? one
        : best);
  const target = pickTarget({
    candidate: one,
    upTo,
    atLeast: Math.ceil((1 - REROLL_SPREAD) * expectedSeconds / Math.max(one.expectedSeconds, 1)),
    random,
  });
  return { ...one, target };
}
