import type { ChallengeStatus } from "../constants";
import type { TimerStatus } from "./timer";
import { hasStarted, isRunning } from "./timer";
import { isWinnieComplete } from "./winnie-completion";

/** The Winnie state: Not started, Running, Paused, Given up or Complete (`GLOSSARY.md`). */
export type WinnieState = "not-started" | "running" | "paused" | "given-up" | "complete";

/**
 * What the Winnie state reads of a Winnie: its Total Timer, whether its Challenges are Won, and the moment it was given
 * up, which is empty unless it is Given up (spec #165). Every reader of the Winnie state (the Workspace, the Shared
 * View, the Overlay, the Profile, the admin panel, the Discord posts) reads Given up here, off that moment.
 */
export interface StateWinnie {
  totalAccumulatedSeconds: number;
  totalRunningSince: string | Date | null;
  givenUpAt: string | Date | null;
  challenges: { status: ChallengeStatus }[];
}

/**
 * Where a Winnie stands, read off its Total Timer, with Complete beating the other four and Given up the other three.
 * @param winnie The Winnie: its Total Timer, its Challenges and when it was given up.
 * @returns `complete` when every Challenge is Won; else `given-up` while it is given up; else `running` while the Total
 * Timer runs, `paused` once it has run, `not-started` before.
 */
export function winnieState(winnie: StateWinnie): WinnieState {
  if (isWinnieComplete(winnie.challenges))
    return "complete";
  if (winnie.givenUpAt !== null)
    return "given-up";
  const total: TimerStatus = { accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince };
  if (isRunning(total))
    return "running";
  return hasStarted(total)
    ? "paused"
    : "not-started";
}
