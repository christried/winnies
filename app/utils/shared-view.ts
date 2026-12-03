import type { ChallengeStatus } from "../../shared/constants";
import type { WinnieState } from "../../shared/utils/winnie-state";
import { formatDuration, isRunning } from "../../shared/utils/timer";
import { winnieState } from "../../shared/utils/winnie-state";
import { plural } from "./plural";

/**
 * A Challenge as `/api/share/:slug` sends it (`findWinnieBySlug`'s allow-listed columns), with ISO timestamps. Spelled
 * out here because the route's inferred type is not one a story or a test can name.
 */
export interface SharedChallenge {
  id: string;
  game: string;
  spec: string;
  status: ChallengeStatus;
  pinned: boolean;
  position: number;
  target: number;
  count: number;
  accumulatedSeconds: number;
  runningSince: string | null;
}

/** A Winnie as `/api/share/:slug` sends it: no Owner, no share slug (#184). */
export interface SharedWinnie {
  name: string;
  totalAccumulatedSeconds: number;
  totalRunningSince: string | null;
  firstCompletedAt: string | null;
  createdAt: string;
  challenges: SharedChallenge[];
}

/** What the Shared View's summary and the list's heading read of a snapshot. */
export interface SharedSummary {
  /** The Winnie state, which picks the state pill and the Total Timer's ink */
  state: WinnieState;
  /** Won Challenges */
  won: number;
  /** All Challenges */
  count: number;
  /** Open Challenges whose timer runs: from two the pill says how many */
  running: number;
  /** The count beside the list's heading: "1 Challenge", "8 Challenges", "0 Challenges" (#185, #187) */
  countLabel: string;
}

/**
 * The Shared View's summary of one snapshot (frame 17b). A Won Challenge never counts as running, as its row reads it
 * (`challengeRowLook`).
 * @param winnie the snapshot's Winnie
 * @returns its state, its won and running counts, and the count beside the heading
 */
export function sharedSummary(winnie: SharedWinnie): SharedSummary {
  const count = winnie.challenges.length;
  return {
    state: winnieState(winnie),
    won: winnie.challenges.filter(c => c.status === "won").length,
    count,
    running: winnie.challenges.filter(c => c.status !== "won" && isRunning(c)).length,
    countLabel: plural(count, "Challenge"),
  };
}

/**
 * The line on the Shared View's Complete card (frame 17i, #440). The handoff's "{owner} won all {n} Challenges. The
 * Total Timer stopped at {time}." without the Owner, whom no public surface names (#184; `docs/design-deviations.md`).
 * @param won how many Challenges are Won: all of them, as the Winnie is Complete
 * @param totalSeconds the Total Timer's seconds
 * @returns "{n} Challenges Won. The Total Timer stopped at {time}.", the time as the Total Timer shows it
 */
export function sharedCompleteLine(won: number, totalSeconds: number): string {
  return `${plural(won, "Challenge")} Won. The Total Timer stopped at ${formatDuration(totalSeconds)}.`;
}
