import type { RunOutcome } from "../constants";

// Runs (GLOSSARY.md, spec #698, #736): what the read of a Gauntlet's Runs answers, the Owner's under the Winnie and
// everyone's under the share code alike. The current Run is the Winnie's own, its times running as its timers run; the
// ended Runs are as the Reset that ended each wrote them, newest first.

/** A Challenge's part in a Run: its time and Losses in it, and how it ended it. */
export interface RunPart {
  challengeId: string;
  /** The Challenge's game as it reads now */
  game: string;
  /** Its time in the Run: banked, plus the time since `runningSince` in the current Run */
  seconds: number;
  /** Its Losses in the Run */
  losses: number;
  /** Won, the one whose Loss ended the Run, or Open; the current Run's are Won or Open */
  outcome: RunOutcome;
}

/** A Challenge's part in the current Run, whose timer may be running. */
export interface CurrentRunPart extends RunPart {
  runningSince: string | null;
}

/** The current Run, running. */
export interface CurrentRun {
  number: number;
  /** Its time by the Total Timer: banked, plus the time since `runningSince` */
  seconds: number;
  runningSince: string | null;
  /** The pool's Lives left; null Per Challenge, where each Challenge has its own */
  livesLeft: number | null;
  challenges: CurrentRunPart[];
}

/** A Run that has ended. */
export interface EndedRun {
  number: number;
  /** How long it lasted, by the Total Timer */
  seconds: number;
  endedAt: string;
  /** The game of the Challenge whose Loss took the last Life, as it read then */
  endedBy: string;
  /** Every Challenge's part in it, in the Winnie's order; a deleted Challenge's is gone */
  challenges: RunPart[];
}

/** A Gauntlet's Runs. */
export interface Runs {
  lives: number;
  livesPerChallenge: boolean;
  current: CurrentRun;
  /** Newest first */
  ended: EndedRun[];
}

/**
 * How many of a Run's Challenges were Won in it, of how many: "2 / 4 won".
 * @param run a Run, ended or current
 * @param run.challenges its Challenges' parts
 * @returns the Won ones and all
 */
export function wonInRun(run: { challenges: readonly Pick<RunPart, "outcome">[] }): { won: number; total: number } {
  return {
    won: run.challenges.filter(part => part.outcome === "won").length,
    total: run.challenges.length,
  };
}
