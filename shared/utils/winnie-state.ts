import type { TimerStatus } from "./timer";
import { hasStarted, isRunning } from "./timer";

/** Where a Winnie stands (GLOSSARY "Winnie state", #176): read off its Total Timer, with Complete beating the rest. */
export type WinnieState = "notStarted" | "running" | "paused" | "complete";

/**
 * Reads where a Winnie stands off its Total Timer and its Challenges.
 * @param total the Winnie's Total Timer
 * @param complete whether every Challenge of the Winnie is Won (`isWinnieComplete`)
 * @returns "complete" when Complete, otherwise "running" while the Total runs, "paused" once it has run, else "notStarted"
 */
export function winnieState(total: TimerStatus, complete: boolean): WinnieState {
  if (complete)
    return "complete";
  if (isRunning(total))
    return "running";
  return hasStarted(total)
    ? "paused"
    : "notStarted";
}
