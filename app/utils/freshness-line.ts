import type { PollConnection } from "./shared-poll";
import type { Translate } from "./translate";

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

/**
 * The line while the page has no snapshot (#445, frame 17a): there is no age to count. While the poll is Reconnecting
 * for the first one, it says so and still names no last update.
 *
 * @param t the Viewer's translate function
 * @param connection the poll's connection
 * @returns the line's look
 */
export function freshnessLoading(t: Translate, connection: PollConnection): FreshnessLook {
  const detail = t("shared.freshness.loadingDetail");
  return connection === "reconnecting"
    ? {
        tone: "reconnecting",
        text: t("shared.connection.reconnecting"),
        detail,
      }
    : {
        tone: "loading",
        text: t("shared.loading.text"),
        detail,
      };
}

/**
 * The line for an age and a connection.
 *
 * @param t the Viewer's translate function
 * @param ageMs milliseconds since the last good answer; below 0 when the clock has not reached it yet
 * @param connection the poll's connection
 * @returns the line's look
 */
export function freshnessLine(t: Translate, ageMs: number, connection: PollConnection): FreshnessLook {
  const seconds = Math.max(0, Math.floor(ageMs / 1000));

  if (connection === "reconnecting") {
    const m = Math.floor(seconds / 60);
    const ss = String(seconds % 60).padStart(2, "0");
    return {
      tone: "reconnecting",
      text: t("shared.connection.reconnecting"),
      detail: t("shared.freshness.reconnectingDetail", { time: `${m}:${ss}` }),
    };
  }

  const liveDetail = t("shared.freshness.liveDetail");
  if (ageMs < FRESH_UNDER_MS) {
    return {
      tone: "fresh",
      text: t("shared.freshness.justNow"),
      detail: liveDetail,
    };
  }

  if (ageMs < STALE_FROM_MS) {
    return {
      tone: "ageing",
      text: t("shared.freshness.seconds", { seconds }),
      detail: liveDetail,
    };
  }

  return {
    tone: "stale",
    text: ageMs < MINUTES_FROM_MS
      ? t("shared.freshness.seconds", { seconds })
      : t("shared.freshness.minutes", {
          minutes: Math.floor(seconds / 60),
        }),
    detail: t("shared.freshness.staleDetail"),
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
 * @param t the Viewer's translate function
 * @param shown what the line shows now; undefined before it first showed anything
 * @param input the age, the connection and whether the tab is catching up
 * @returns the line's look
 */
export function freshnessAfter(t: Translate, shown: FreshnessLook | undefined, input: FreshnessInput): FreshnessLook {
  if (input.backLive) {
    return {
      tone: "fresh",
      text: t("shared.connection.backLive"),
      detail: input.backLive.missed
        ? t("shared.freshness.catchUpDetail")
        : t("shared.freshness.liveDetail"),
    };
  }

  if (input.catchingUp && shown)
    return shown;

  return freshnessLine(t, input.ageMs, input.connection);
}
