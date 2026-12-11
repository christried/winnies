import type { ResetWinnie } from "./reset";
import type { Translate } from "./translate";
import { runIsPlayed } from "../../shared/utils/gauntlet";

// A Reset as the Viewers see it (spec #698, #737; frames 25h and 25i): the Shared View's banner for about 20 seconds,
// then a line in the summary until the next Run is played (the Workspace note's rule, Chris's call on #698); the
// Overlay's card for about 8 seconds. Both read the time since the Reset off the surface clock against the moment the
// snapshot carries, so a Viewer who opens the link later sees only the line. Pure, so a node test runs it in both
// languages.

/** How long the Shared View's banner shows after a Reset. */
export const RESET_BANNER_MS = 20_000;

/** How long the Overlay's Reset card shows after a Reset. */
export const RESET_CARD_MS = 8_000;

/** A Gauntlet's last Reset as the snapshot carries it. */
export interface SharedReset {
  /** The Run it ended */
  endedRun: number;
  /** The game of the Challenge whose Loss took the last Life, as it read then */
  game: string;
  /** When, by the server's clock */
  endedAt: string;
}

/** What the Reset's look reads of a Gauntlet's snapshot. */
export interface ViewerGauntlet extends Pick<ResetWinnie, "runPlayed" | "challenges"> {
  /** Its last Reset; null before the first */
  lastReset: SharedReset | null;
}

/** Where the Shared View's Reset stands: its banner with the share of its 20 seconds left, its line, or nothing. */
export type ResetPhase = { phase: "banner"; left: number } | { phase: "line" } | null;

/**
 * Milliseconds since the Gauntlet's last Reset.
 * @param reset the last Reset
 * @param now the surface clock's time
 * @returns how long ago it was, never below 0
 */
function sinceReset(reset: SharedReset, now: number): number {
  return Math.max(0, now - Date.parse(reset.endedAt));
}

/**
 * Where the Shared View's Reset stands: the banner for its first 20 seconds, whatever happens meanwhile; then the line,
 * until the next Run is played (a timer start, a Won, a Counter step or a Loss); then nothing.
 * @param winnie the Gauntlet as the snapshot has it
 * @param now the surface clock's time, in ms since the epoch
 * @returns the phase, with the banner's share of its time left (1 to 0), or null
 */
export function sharedResetPhase(winnie: ViewerGauntlet, now: number): ResetPhase {
  const reset = winnie.lastReset;
  if (!reset)
    return null;
  const since = sinceReset(reset, now);
  if (since < RESET_BANNER_MS)
    return { phase: "banner", left: 1 - since / RESET_BANNER_MS };
  return runIsPlayed(winnie)
    ? null
    : { phase: "line" };
}

/**
 * Whether the Overlay shows its Reset card: for 8 seconds after the Reset.
 * @param winnie the Gauntlet as the snapshot has it
 * @param winnie.lastReset its last Reset; null before the first
 * @param now the surface clock's time, in ms since the epoch
 * @returns true while the card shows
 */
export function overlayResetCard(winnie: { lastReset: SharedReset | null }, now: number): boolean {
  return !!winnie.lastReset && sinceReset(winnie.lastReset, now) < RESET_CARD_MS;
}

/** What the Shared View's banner says, and its live region with it. */
export interface ResetBannerWords {
  /** "Run 4 is over!" */
  title: string;
  /** "Elden Ring took the last Life. Everything starts over in Run 5." */
  sub: string;
  /** "Run 4 is over. Elden Ring took the last Life. Run 5 has begun." */
  announced: string;
}

/**
 * What the Shared View's banner says (frame 25h), and what screen readers hear once: the next Run has begun (Chris's
 * call on #698, as the Workspace's note says it).
 * @param reset the last Reset
 * @param t the reader's translate function
 * @returns its title, the line under it and the live region's sentence
 */
export function resetBannerWords(reset: SharedReset, t: Translate): ResetBannerWords {
  const values = { run: reset.endedRun, next: reset.endedRun + 1, game: reset.game };
  return {
    title: t("shared.reset.title", values),
    sub: t("shared.reset.sub", values),
    announced: t("shared.reset.announced", values),
  };
}

/**
 * The line the banner leaves in the summary (frame 25h): which Run ended, how long ago, and which Challenge took the
 * last Life. Under a minute it ended just now, under an hour minutes ago, else hours ago.
 * @param reset the last Reset
 * @param now the surface clock's time, in ms since the epoch
 * @param t the reader's translate function
 * @returns "Run 4 ended 3 min ago · Elden Ring took the last Life"
 */
export function resetLine(reset: SharedReset, now: number, t: Translate): string {
  const minutes = Math.floor(sinceReset(reset, now) / 60_000);
  const values = { run: reset.endedRun, game: reset.game };
  if (minutes < 1)
    return t("shared.reset.lineNow", values);
  if (minutes < 60)
    return t("shared.reset.lineMinutes", { ...values, minutes }, minutes);
  const hours = Math.floor(minutes / 60);
  return t("shared.reset.lineHours", { ...values, hours }, hours);
}
