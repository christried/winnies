import type { ChallengeStatus } from "../constants";
import type { TimerStatus } from "./timer";
import type { StateWinnie, WinnieState } from "./winnie-state";
import { runTimer } from "./gauntlet";
import { elapsedSeconds, hasStarted, isRunning } from "./timer";
import { winnieState } from "./winnie-state";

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
export type FaceMood = "ready" | "snooze" | FatigueStageName | WonMood | "party" | "glum";

/** What the Mood of a Face reads of a Challenge: its status and its Challenge Timer. */
export interface MoodChallenge extends TimerStatus {
  status: ChallengeStatus;
  /**
   * Its Challenge Timer's time when the current Run began (spec #698): a Gauntlet's Face reads the Run's time. A Standard
   * Winnie's Run begins at 0, and a Challenge without it is read as one.
   */
  runStartSeconds?: number;
}

/** A Won Challenge is Too easy under this many seconds of its Challenge Timer (1 hour). */
const TOO_EASY_UNDER = 3600;
/** A Won Challenge is Finally from this many seconds of its Challenge Timer (3 hours). */
const FINALLY_FROM = 10800;

/**
 * The Mood of a Challenge's Face.
 * @param challenge The Challenge: its status and its Challenge Timer.
 * @param winnie Where its Winnie stands.
 * @param winnie.state Where the Winnie stands, as `winnieState` reads it; only Complete and Given up count here.
 * @param winnie.now The time to read a running Challenge Timer at, in ms since the epoch (the surface clock's).
 * @returns Party while the Winnie is Complete; Glum while it is Given up, Won and never started included (spec #763,
 * frame 32a); once Won, Too easy under 1 hour, Won from 1 hour, Finally from 3 hours; running, its Fatigue stage; Snooze
 * with time and not running; Ready never started (or reset). Each by the Challenge Timer's time in the current Run: a
 * Gauntlet's Faces are Ready again after a Reset (spec #698).
 */
export function faceMood(challenge: MoodChallenge, winnie: { state: WinnieState; now: number }): FaceMood {
  if (winnie.state === "complete")
    return "party";
  if (winnie.state === "given-up")
    return "glum";

  const timer = runTimer(challenge, challenge.runStartSeconds ?? 0);
  const seconds = elapsedSeconds(timer, winnie.now);
  if (challenge.status === "won") {
    if (seconds < TOO_EASY_UNDER)
      return "too-easy";
    return seconds < FINALLY_FROM
      ? "won"
      : "finally";
  }
  if (isRunning(timer))
    return fatigueStage(seconds);
  return hasStarted(timer)
    ? "snooze"
    : "ready";
}

/** What Winniebert's Mood reads of a Winnie: its Total Timer and its Challenges. */
export interface MoodWinnie extends StateWinnie {
  challenges: MoodChallenge[];
}

/** The expression Winniebert shows for a Winnie. Cheer is not one: it is asked for from outside, after a Won. */
export type WinniebertMood = "ready" | "snooze" | FatigueStageName | "party" | "glum";

/**
 * Winniebert's Mood for a Winnie.
 * @param winnie The Winnie: its Total Timer and its Challenges.
 * @param now The time to read running Challenge Timers at, in ms since the epoch (the surface clock's).
 * @returns Ready when Not started; when Running, the Fatigue stage of the running Challenge with the most
 * accumulated time, or Fired up with none running; Snooze when Paused; Glum when Given up (spec #763); Party when
 * Complete.
 */
export function winniebertMood(winnie: MoodWinnie, now: number): WinniebertMood {
  switch (winnieState(winnie)) {
    case "not-started":
      return "ready";
    case "paused":
      return "snooze";
    case "given-up":
      return "glum";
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
