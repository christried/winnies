import type { ChallengeStatus } from "../constants";
import type { TimerStatus } from "./timer";
import { elapsedSeconds, hasStarted, isRunning } from "./timer";
import { isWinnieComplete } from "./winnie-completion";

/** The six Fatigue stages in order, from a fresh Challenge Timer to one past 4 hours. */
export const FATIGUE_STAGES = [
  "fired-up",
  "locked-in",
  "sweating",
  "fumes",
  "grumpy",
  "fuming",
] as const;

/** A Fatigue stage: the part of a Mood that depends on a Challenge Timer's accumulated time. */
export type FatigueStageName = typeof FATIGUE_STAGES[number];

/**
 * The tokens `--fatigue-threshold-1…5` in seconds: each is where the next Fatigue stage starts. A test pins them to
 * `winnies-tokens.css`.
 */
export const FATIGUE_THRESHOLDS: readonly number[] = Object.freeze([1200, 3600, 7200, 10800, 14400]);

/**
 * The Fatigue stage of a Challenge Timer.
 * @param seconds The timer's accumulated time in seconds, the current run included (`elapsedSeconds`).
 * @returns The stage: Fired up under 20 minutes, then Locked in, Sweating, Fumes, Grumpy, and Fuming from 4 hours.
 */
export function fatigueStage(seconds: number): FatigueStageName {
  const reached = FATIGUE_THRESHOLDS.filter(threshold => seconds >= threshold).length;
  return FATIGUE_STAGES[reached] ?? "fired-up";
}

/** The Mood a Won Challenge's Face shows, by how long its Challenge Timer ran: Too easy, the Won Mood, Finally. */
export type WonMood = "too-easy" | "won" | "finally";

/** The expression a Face shows on a Challenge's row. */
export type FaceMood = "ready" | "snooze" | FatigueStageName | WonMood | "party";

/** What the Mood of a Face reads of a Challenge: its status and its Challenge Timer. */
export interface MoodChallenge extends TimerStatus {
  status: ChallengeStatus;
}

/** A Won Challenge is Too easy under this many seconds of its Challenge Timer (1 hour). */
const TOO_EASY_UNDER = 3600;
/** A Won Challenge is Finally from this many seconds of its Challenge Timer (3 hours). */
const FINALLY_FROM = 10800;

/**
 * The Mood of a Challenge's Face.
 * @param challenge The Challenge: its status and its Challenge Timer.
 * @param winnie Where its Winnie stands.
 * @param winnie.state Not started, Running, Paused or Complete, as `winnieState` reads it; only Complete counts here.
 * @param winnie.now The time to read a running Challenge Timer at, in ms since the epoch (the surface clock's).
 * @returns Party while the Winnie is Complete; once Won, Too easy under 1 hour, Won from 1 hour, Finally from 3
 * hours; running, its Fatigue stage; Snooze with time and not running; Ready never started (or reset).
 */
export function faceMood(challenge: MoodChallenge, winnie: { state: WinnieState; now: number }): FaceMood {
  if (winnie.state === "complete")
    return "party";

  const seconds = elapsedSeconds(challenge, winnie.now);
  if (challenge.status === "won") {
    if (seconds < TOO_EASY_UNDER)
      return "too-easy";
    return seconds < FINALLY_FROM
      ? "won"
      : "finally";
  }
  if (isRunning(challenge))
    return fatigueStage(seconds);
  return hasStarted(challenge)
    ? "snooze"
    : "ready";
}

/** The Winnie state: Not started, Running, Paused or Complete (`GLOSSARY.md`). */
export type WinnieState = "not-started" | "running" | "paused" | "complete";

/** What Winniebert's Mood reads of a Winnie: its Total Timer and its Challenges. */
export interface MoodWinnie {
  totalAccumulatedSeconds: number;
  totalRunningSince: string | Date | null;
  challenges: MoodChallenge[];
}

/**
 * Where a Winnie stands, read off its Total Timer, with Complete beating the other three.
 * @param winnie The Winnie: its Total Timer and its Challenges.
 * @returns `complete` when every Challenge is Won; else `running` while the Total Timer runs, `paused` once it has
 * run, `not-started` before.
 */
export function winnieState(winnie: MoodWinnie): WinnieState {
  if (isWinnieComplete(winnie.challenges))
    return "complete";
  const total: TimerStatus = { accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince };
  if (isRunning(total))
    return "running";
  return hasStarted(total)
    ? "paused"
    : "not-started";
}

/** The expression Winniebert shows for a Winnie. Cheer is not one: it is asked for from outside, after a Won. */
export type WinniebertMood = "ready" | "snooze" | FatigueStageName | "party";

/**
 * Winniebert's Mood for a Winnie.
 * @param winnie The Winnie: its Total Timer and its Challenges.
 * @param now The time to read running Challenge Timers at, in ms since the epoch (the surface clock's).
 * @returns Ready when Not started; when Running, the Fatigue stage of the running Challenge with the most
 * accumulated time, or Fired up with none running; Snooze when Paused; Party when Complete.
 */
export function winniebertMood(winnie: MoodWinnie, now: number): WinniebertMood {
  switch (winnieState(winnie)) {
    case "not-started":
      return "ready";
    case "paused":
      return "snooze";
    case "complete":
      return "party";
    case "running": {
      const longest = Math.max(0, ...winnie.challenges
        .filter(challenge => isRunning(challenge))
        .map(challenge => elapsedSeconds(challenge, now)));
      return fatigueStage(longest);
    }
  }
}
