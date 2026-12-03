import type { ChallengeStatus } from "../constants";
import type { TimerStatus } from "./timer";
import { hasStarted, isRunning } from "./timer";
import { isWinnieComplete } from "./winnie-completion";

/** The Winnie state: Not started, Running, Paused or Complete (`GLOSSARY.md`). */
export type WinnieState = "not-started" | "running" | "paused" | "complete";

/** What the Winnie state reads of a Winnie: its Total Timer and whether its Challenges are Won. */
export interface StateWinnie {
  totalAccumulatedSeconds: number;
  totalRunningSince: string | Date | null;
  challenges: { status: ChallengeStatus }[];
}

/**
 * Where a Winnie stands, read off its Total Timer, with Complete beating the other three.
 * @param winnie The Winnie: its Total Timer and its Challenges.
 * @returns `complete` when every Challenge is Won; else `running` while the Total Timer runs, `paused` once it has
 * run, `not-started` before.
 */
export function winnieState(winnie: StateWinnie): WinnieState {
  if (isWinnieComplete(winnie.challenges))
    return "complete";
  const total: TimerStatus = { accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince };
  if (isRunning(total))
    return "running";
  return hasStarted(total)
    ? "paused"
    : "not-started";
}
