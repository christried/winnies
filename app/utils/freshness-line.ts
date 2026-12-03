import type { PollConnection } from "./shared-poll";

// The Shared View's freshness line (#437, spec #432, #173; frames 17b and 17d): what it reads and how its disc looks,
// from the age of the last good answer and the poll's connection alone, so the node tests drive it.

/** Below this the line reads "Updated just now", with a Matcha disc. */
export const FRESH_UNDER_MS = 10_000;
/** From this the line is stale: a Butter disc with a clock (T10). */
export const STALE_FROM_MS = 30_000;
/** From this the line counts in minutes. */
const MINUTES_FROM_MS = 60_000;

/** fresh: Matcha; ageing: neutral; stale: Butter with a clock; reconnecting: a spinner; loading: a neutral spinner. */
export type FreshnessTone = "fresh" | "ageing" | "stale" | "reconnecting" | "loading";

/** What the line shows. */
export interface FreshnessLook {
  tone: FreshnessTone;
  /** The line itself: "Updated 12s ago" */
  text: string;
  /** The muted line under it */
  detail: string;
}

const LIVE_DETAIL = "This page refreshes itself. No need to reload.";
const STALE_DETAIL = "Waiting for the next update. Timers keep counting.";
const CATCH_UP_DETAIL = "Catching you up on what you missed.";

const LOADING_DETAIL = "Fetching the latest.";

/**
 * The line while the page has no snapshot (#445, frame 17a): there is no age to count. While the poll is Reconnecting
 * for the first one, it says so and still names no last update.
 *
 * @param connection the poll's connection
 * @returns the line's look
 */
export function freshnessLoading(connection: PollConnection): FreshnessLook {
  return connection === "reconnecting"
    ? { tone: "reconnecting", text: "Reconnecting…", detail: LOADING_DETAIL }
    : { tone: "loading", text: "Loading…", detail: LOADING_DETAIL };
}

/**
 * The line for an age and a connection.
 *
 * @param ageMs milliseconds since the last good answer; below 0 when the clock has not reached it yet
 * @param connection the poll's connection
 * @returns the line's look
 */
export function freshnessLine(ageMs: number, connection: PollConnection): FreshnessLook {
  const seconds = Math.max(0, Math.floor(ageMs / 1000));

  if (connection === "reconnecting") {
    const m = Math.floor(seconds / 60);
    const ss = String(seconds % 60).padStart(2, "0");
    return {
      tone: "reconnecting",
      text: "Reconnecting…",
      detail: `Last update ${m}:${ss} ago. Timers keep counting from there.`,
    };
  }

  if (ageMs < FRESH_UNDER_MS)
    return { tone: "fresh", text: "Updated just now", detail: LIVE_DETAIL };

  if (ageMs < STALE_FROM_MS)
    return { tone: "ageing", text: `Updated ${seconds}s ago`, detail: LIVE_DETAIL };

  return {
    tone: "stale",
    text: ageMs < MINUTES_FROM_MS
      ? `Updated ${seconds}s ago`
      : `Updated ${Math.floor(seconds / 60)}m ago`,
    detail: STALE_DETAIL,
  };
}

/** What the line is drawn from. */
export interface FreshnessInput {
  /** Milliseconds since the last good answer */
  ageMs: number;
  connection: PollConnection;
  /** The tab is hidden, or back and its catch-up poll has neither answered nor failed (`PollState.catchingUp`) */
  catchingUp: boolean;
  /** Back live's banner shows (#441); `missed`: something changed while the page was away */
  backLive?: { missed: boolean } | null;
}

/**
 * The line after the inputs changed. While Back live's banner shows it reads Back live, and "Catching you up on what you
 * missed." only when something changed meanwhile (#441). While the tab catches up it holds what it showed, so a tab
 * hidden for a minute never flashes stale before the catch-up poll answers.
 *
 * @param shown what the line shows now; undefined before it first showed anything
 * @param input the age, the connection and whether the tab is catching up
 * @returns the line's look
 */
export function freshnessAfter(shown: FreshnessLook | undefined, input: FreshnessInput): FreshnessLook {
  if (input.backLive) {
    return {
      tone: "fresh",
      text: "Back live",
      detail: input.backLive.missed
        ? CATCH_UP_DETAIL
        : LIVE_DETAIL,
    };
  }

  if (input.catchingUp && shown)
    return shown;

  return freshnessLine(input.ageMs, input.connection);
}
