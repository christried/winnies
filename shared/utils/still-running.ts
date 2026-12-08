import { STILL_RUNNING_MINUTES } from "../constants";

// Still running? (GLOSSARY.md, #622): the Workspace's question once a Winnie's Total Timer has run for 30 minutes with no
// Challenge Timer running. The server keeps the two moments it reads (`followAloneSince` and `holdStillRunning` in
// `server/db/queries/timer.ts`); every tab and device decides alike from them. Pure, so a node test runs it.

const STILL_RUNNING_MS = STILL_RUNNING_MINUTES * 60_000;

/** A moment as the server holds it or as the payload carries it. */
type Moment = string | Date | null;

/** What the question reads of a Winnie. */
export interface StillRunningWinnie {
  totalRunningSince: Moment;
  /** Since when the Total Timer has run with no Challenge Timer running; none while one runs or the Total Timer stands. */
  totalAloneSince: Moment;
  /** Until when Keep running holds the question. */
  keepRunningUntil: Moment;
  /** Its Challenges' timers: while one runs, the Total Timer does not run alone, whatever moment is stored. */
  challenges: { runningSince: Moment }[];
}

/**
 * Whether the Workspace asks Still running? of a Winnie.
 * @param winnie the shown Winnie's Total Timer and its two moments
 * @param now the surface clock's reading
 * @returns true when the Total Timer runs, has run alone for at least 30 minutes with no Challenge Timer running, and
 * Keep running does not hold
 */
export function asksStillRunning(winnie: StillRunningWinnie, now: number): boolean {
  if (winnie.totalRunningSince === null || winnie.totalAloneSince === null)
    return false;
  // A moment left by a deployment from before it was kept, with a Challenge Timer started since, asks nothing
  if (winnie.challenges.some(challenge => challenge.runningSince !== null))
    return false;
  if (now - new Date(winnie.totalAloneSince).getTime() < STILL_RUNNING_MS)
    return false;
  return winnie.keepRunningUntil === null || new Date(winnie.keepRunningUntil).getTime() <= now;
}

/**
 * The alone-since moment after a change to a Winnie's timers, as the server sets it: the Workspace predicts with it what
 * a write's answer does not carry.
 * @param winnie the Winnie after the change
 * @param winnie.totalRunningSince since when its Total Timer runs
 * @param winnie.totalAloneSince the alone-since moment before the change
 * @param winnie.challenges its Challenges' timers
 * @param now the moment of the change, by the server's clock
 * @returns none while the Total Timer stands or a Challenge Timer runs; else the moment it was, or `now` when the
 * Total Timer began running alone with this change
 */
export function aloneSinceAfter(
  winnie: { totalRunningSince: string | null; totalAloneSince: string | null; challenges: { runningSince: string | null }[] },
  now: number,
): string | null {
  if (winnie.totalRunningSince === null || winnie.challenges.some(challenge => challenge.runningSince !== null))
    return null;
  return winnie.totalAloneSince ?? new Date(now).toISOString();
}
