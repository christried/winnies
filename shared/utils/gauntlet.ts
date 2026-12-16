import type { ChallengeStatus, GameMode } from "../constants";
import type { ApiErrorCode, FieldErrorCode } from "./api-error";
import type { SortableChallenge } from "./sort-challenge";
import type { TimerStatus } from "./timer";
import { DEFAULT_LIVES, MAX_LIVES, MIN_LIVES } from "../constants";
import { sortChallenges } from "./sort-challenge";
import { elapsedSeconds, hasStarted } from "./timer";

// The Gauntlet rule (spec #698, GLOSSARY.md): a Gauntlet's Lives, the Loss that is the Reset, the lowest Lives the Owner
// may set mid-Run, whether Losses are tracked and whether a switch of Game Mode drops something. One pure module that
// the server refuses by and the Workspace predicts by, as the Loss and Counter rules are; its cases are one table
// (`tests/support/gauntlet-cases.ts`) that both sides run. In order (#739) adds the playable Challenge and the lock of the
// order.
//
// A Run's numbers are a Challenge's own: its Losses in the current Run (`runLosses`), beside its total, and its time in
// the Run, its Challenge Timer less its time when the Run began (`runTimer`). The Reset (#735) is the Loss that takes the
// last Life: the Owner confirms it first (`resetRefusal`), and it opens the next Run (`resetChallenge`, `resetWinnie`),
// as the server writes it in one transaction (`server/db/queries/reset.ts`).

/**
 * Whether a Winnie plays by the Gauntlet rule: a Gauntlet has Lives and Runs, and its Losses count in the Run; a Standard
 * Winnie has none of them (spec #698). The rule's one test of the Game Mode, for every check that means the rule rather
 * than what a surface shows.
 * @param winnie its Game Mode
 * @param winnie.gameMode Standard or Gauntlet; none in a Standard Winnie's snapshot of before the Game Mode
 * @returns true for a Gauntlet
 */
export function isGauntlet<W extends { gameMode?: GameMode }>(winnie: W): winnie is W & { gameMode: "gauntlet" } {
  return winnie.gameMode === "gauntlet";
}

/** What the rule reads of a Winnie's Lives. */
export interface GauntletLives {
  gameMode: GameMode;
  /** How many Losses a Run can take, 1 to 99 */
  lives: number;
  /** The Lives are each Challenge's own; else one pool for the whole Winnie (Shared) */
  livesPerChallenge: boolean;
}

/** What the rule reads of a Challenge. */
export interface RunChallenge {
  id: string;
  /** Its Losses in the current Run */
  runLosses: number;
}

/**
 * The Lives left: Shared, the Lives less every Challenge's Losses in the Run; Per Challenge, the Lives less the
 * Challenge's own. Never below 0.
 * @param winnie its Lives, Shared or Per Challenge
 * @param challenges its Challenges
 * @param challengeId Per Challenge, the Challenge whose Lives are asked for; Shared reads the pool and needs none
 * @returns the Lives not yet lost in the Run
 */
export function livesLeft(winnie: GauntletLives, challenges: readonly RunChallenge[], challengeId?: string): number {
  const lost = winnie.livesPerChallenge
    ? challenges.find(challenge => challenge.id === challengeId)?.runLosses ?? 0
    : challenges.reduce((sum, challenge) => sum + challenge.runLosses, 0);
  return Math.max(0, winnie.lives - lost);
}

/**
 * Whether the next Loss on a Challenge is the Reset: the Loss that takes the last Life, of the pool (Shared) or of the
 * Challenge (Per Challenge). Never in a Standard Winnie.
 * @param winnie its Game Mode and Lives
 * @param challenges its Challenges
 * @param challengeId the Challenge the Loss is for
 * @returns true when that Loss ends the Run
 */
export function isResetLoss(winnie: GauntletLives, challenges: readonly RunChallenge[], challengeId: string): boolean {
  return isGauntlet(winnie) && livesLeft(winnie, challenges, challengeId) <= 1;
}

/** Why a Loss is refused for its confirmation of the Reset. */
export type ResetRefusal = Extract<ApiErrorCode, "reset-not-confirmed" | "reset-not-due">;

/**
 * Whether a Loss may go through with the confirmation it carries: the Loss that is the Reset only with the Owner's
 * confirmation, and a confirmation only on the Loss that is the Reset, so a stale Workspace never resets by mistake or
 * keeps a dialog it no longer needs.
 * @param winnie its Game Mode and Lives
 * @param challenges its Challenges
 * @param challengeId the Challenge the Loss is for
 * @param confirmed whether the Loss carries the Owner's confirmation of the Reset
 * @returns null when it may, else the refusal
 */
export function resetRefusal(winnie: GauntletLives, challenges: readonly RunChallenge[], challengeId: string, confirmed: boolean): ResetRefusal | null {
  const reset = isResetLoss(winnie, challenges, challengeId);
  if (reset && !confirmed)
    return "reset-not-confirmed";
  if (!reset && confirmed)
    return "reset-not-due";
  return null;
}

/**
 * A timer's time in the current Run: its time less what it had when the Run began, running as the timer runs. The
 * Faces, the rows and the card of a Gauntlet read it; a Standard Winnie's Run began at zero, so it is the timer itself.
 * A timer that ran through the Reset (the Total Timer) began the Run past its banked time: its Run starts later than
 * the timer did by the difference, so it reads 0:00 at the Reset and runs on from there (spec #791).
 * @param timer a Challenge Timer, or the Total Timer
 * @param runStartSeconds its time when the Run began
 * @returns the timer of the Run, never below zero
 */
export function runTimer(timer: TimerStatus, runStartSeconds: number): TimerStatus {
  const beforeStart = runStartSeconds - timer.accumulatedSeconds;
  if (beforeStart > 0 && timer.runningSince) {
    return {
      accumulatedSeconds: 0,
      runningSince: new Date(new Date(timer.runningSince).getTime() + beforeStart * 1000).toISOString(),
    };
  }
  return {
    accumulatedSeconds: Math.max(0, -beforeStart),
    runningSince: timer.runningSince,
  };
}

/** What the Reset reads of a Challenge. */
export interface ResettingChallenge extends TimerStatus {
  status: ChallengeStatus;
  count: number;
}

/**
 * What the Reset sets on every Challenge of the Gauntlet, from its Challenge Timer's time at the Reset: Open (active once
 * its timer has run, as an un-win), its Counter at zero, its Challenge Timer paused with that time banked and nothing to
 * resume, no Loss in the new Run, and the Run begun at that time. Its total time and Losses, its Note, Pinned and place
 * stay. The server writes these fields with the time as its clock reads it (`server/db/queries/reset.ts`).
 * @param seconds the Challenge Timer's time at the Reset
 * @returns the fields the Reset changes
 */
export function resetChallengeAt(seconds: number) {
  const status: ChallengeStatus = seconds > 0
    ? "active"
    : "todo";
  return {
    status,
    count: 0,
    accumulatedSeconds: seconds,
    runningSince: null,
    resumeOnStart: false,
    runLosses: 0,
    runStartSeconds: seconds,
  };
}

/**
 * What the Reset sets on every Challenge of the Gauntlet (`resetChallengeAt`), with its time read off the timer now.
 * @param challenge the Challenge before the Reset
 * @param now the moment of the Reset
 * @returns the fields the Reset changes
 */
export function resetChallenge(challenge: ResettingChallenge, now: number) {
  return resetChallengeAt(elapsedSeconds(challenge, now));
}

/**
 * What the Reset sets on the Gauntlet, from the Total Timer's time at the Reset: the next Run, begun at that time and not
 * played yet. The Total Timer keeps its time and keeps running if it ran. The server writes these fields with the time as
 * its clock reads it (`server/db/queries/reset.ts`).
 * @param winnie the Gauntlet before the Reset
 * @param winnie.runNumber the Run that ends
 * @param totalSeconds the Total Timer's time at the Reset
 * @returns the fields the Reset changes
 */
export function resetWinnieAt(winnie: { runNumber: number }, totalSeconds: number) {
  return {
    runNumber: winnie.runNumber + 1,
    runStartSeconds: totalSeconds,
    runPlayed: false,
  };
}

/**
 * What the Reset sets on the Gauntlet (`resetWinnieAt`), with the Total Timer's time read off it now.
 * @param winnie the Gauntlet before the Reset
 * @param winnie.runNumber the Run that ends
 * @param winnie.totalAccumulatedSeconds the Total Timer's banked time
 * @param winnie.totalRunningSince since when the Total Timer runs, if it does
 * @param now the moment of the Reset
 * @returns the fields the Reset changes
 */
export function resetWinnie(
  winnie: { runNumber: number; totalAccumulatedSeconds: number; totalRunningSince: string | Date | null },
  now: number,
) {
  return resetWinnieAt(winnie, elapsedSeconds({ accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince }, now));
}

/** The lowest Lives the Owner may set now, and the Losses that set it. */
export interface LivesFloor<Challenge extends RunChallenge = RunChallenge> {
  /** The lowest Lives allowed */
  min: number;
  /** The Losses in the Run it is one above: Shared, all of them; Per Challenge, the most one Challenge has */
  lost: number;
  /** Per Challenge, the Challenge with the most Losses in the Run; none when no Challenge has lost one */
  challenge: Challenge | null;
}

/**
 * The lowest Lives allowed now, so changing them, or switching between Shared and Per Challenge, never causes a Reset:
 * Shared, the Run's Losses of all Challenges plus one; Per Challenge, the most Losses of one Challenge plus one; never
 * below 1.
 * @param livesPerChallenge whether the Lives are, or are to be, Per Challenge
 * @param challenges the Winnie's Challenges, in list order
 * @returns the floor, with the Losses and, Per Challenge, the Challenge it comes from
 */
export function livesFloor<Challenge extends RunChallenge>(livesPerChallenge: boolean, challenges: readonly Challenge[]): LivesFloor<Challenge> {
  if (!livesPerChallenge) {
    const lost = challenges.reduce((sum, challenge) => sum + challenge.runLosses, 0);
    return {
      min: Math.max(MIN_LIVES, lost + 1),
      lost,
      challenge: null,
    };
  }
  let worst: Challenge | null = null;
  for (const challenge of challenges) {
    if (challenge.runLosses > (worst?.runLosses ?? 0))
      worst = challenge;
  }
  const lost = worst?.runLosses ?? 0;
  return {
    min: Math.max(MIN_LIVES, lost + 1),
    lost,
    challenge: worst,
  };
}

/** Why Lives are refused, as the field's code. */
export type LivesRefusal = Extract<FieldErrorCode, "lives-out-of-range" | "lives-below-floor">;

/**
 * Whether Lives may be set now, and why not: a whole number from 1 to 99 first, then not below the floor.
 * @param lives the Lives asked for
 * @param floor the floor now (`livesFloor`), for the Lives as Shared or Per Challenge as they are to be
 * @returns null when they may, else the field's code
 */
export function livesRefusal(lives: number, floor: Pick<LivesFloor, "min">): LivesRefusal | null {
  if (!Number.isInteger(lives) || lives < MIN_LIVES || lives > MAX_LIVES)
    return "lives-out-of-range";
  if (lives < floor.min)
    return "lives-below-floor";
  return null;
}

/**
 * Whether a Winnie's Losses are tracked: a Gauntlet always, whatever Track losses says; a Standard Winnie by Track
 * losses. The Loss rule (`lossRefusal`) reads this in place of the switch.
 * @param winnie whose Losses are asked about
 * @param winnie.gameMode its Game Mode
 * @param winnie.trackLosses its Track losses
 * @returns true when its Challenges count Losses
 */
export function lossesTracked(winnie: { gameMode: GameMode; trackLosses: boolean }): boolean {
  return isGauntlet(winnie) || winnie.trackLosses;
}

/** What a switch of Game Mode reads of the Winnie. */
export interface SwitchingWinnie extends GauntletLives {
  /** In order (#739) */
  inOrder: boolean;
  /** The current Run's number: a Run beyond Run 1 means Runs have ended */
  runNumber: number;
}

/**
 * Whether switching a Winnie's Game Mode drops something, so the Owner is asked first: only leaving a Gauntlet can, and
 * only when its settings are not the defaults (In order among them) or a Run has ended. Wins, timers, Counters, Track losses, Players and
 * Discord never go.
 * @param winnie the Winnie as it stands
 * @param to the Game Mode it is to play by
 * @returns true when the switch drops something
 */
export function switchDrops(winnie: SwitchingWinnie, to: GameMode): boolean {
  if (!isGauntlet(winnie) || to !== "standard")
    return false;
  return winnie.lives !== DEFAULT_LIVES || winnie.livesPerChallenge || winnie.inOrder || winnie.runNumber > 1;
}

/** A Gauntlet's settings as a new Winnie has them, and as a Standard Winnie holds them. */
export const GAUNTLET_DEFAULTS = { lives: DEFAULT_LIVES, livesPerChallenge: false, inOrder: false } as const;

/** A Winnie's Run at its start: Run 1, begun at the Total Timer's zero, not played, never celebrated. */
export const RUN_AT_START = {
  runNumber: 1,
  runStartSeconds: 0,
  runPlayed: false,
  celebratedRun: null,
} as const;

/** A Challenge's part of the Run at its start: no Loss in it, begun at its timer's zero. */
export const CHALLENGE_RUN_AT_START = { runLosses: 0, runStartSeconds: 0 } as const;

/** What a switch of the Game Mode reads of the Winnie. */
export interface ModeSwitchingWinnie {
  /** The Game Mode it plays by */
  gameMode: GameMode;
  /** When it was first Complete, the moment it was celebrated; null while it never was */
  firstCompletedAt: string | Date | null;
}

/**
 * What a switch of the Game Mode writes on the Winnie, beside `CHALLENGE_RUN_AT_START` on each Challenge: to Gauntlet,
 * Run 1 with every Run-start time at zero, so Run 1 holds everything played so far and the Losses before it cost no
 * Life, and Run 1 counts as celebrated when the Winnie ever was, so its Complete moment and Celebration never come twice;
 * to Standard, the Gauntlet's settings back to their defaults, In order off, and the Run to its start. Nothing else
 * changes. A Winnie that already plays by the mode is no switch.
 * @param from the Winnie as it stands: its Game Mode and whether it was ever celebrated
 * @param to the Game Mode it is to play by
 * @returns the Winnie's fields to write, or null for no switch
 */
export function switchedGameMode(from: ModeSwitchingWinnie, to: GameMode) {
  if (from.gameMode === to)
    return null;
  return to === "standard"
    ? {
        gameMode: to,
        ...GAUNTLET_DEFAULTS,
        ...RUN_AT_START,
      }
    : {
        gameMode: to,
        ...RUN_AT_START,
        celebratedRun: from.firstCompletedAt === null
          ? null
          : RUN_AT_START.runNumber,
      };
}

/** What In order (#739) reads of a Winnie. */
export interface InOrderWinnie {
  gameMode: GameMode;
  /** Its Challenges are won top to bottom */
  inOrder: boolean;
}

/** What In order reads of a Challenge: its place in the list and whether it is Open. */
export interface OrderedChallenge extends SortableChallenge {
  id: string;
}

/**
 * Whether a Winnie plays In order: a Gauntlet with In order on. Such a Winnie has no Pinned Challenge and offers no Pin.
 * @param winnie its Game Mode and In order
 * @returns true when its Challenges are won top to bottom
 */
export function playsInOrder(winnie: InOrderWinnie): boolean {
  return isGauntlet(winnie) && winnie.inOrder;
}

/**
 * The Challenge that is Up now: In order, the only playable Open Challenge, the topmost Open one in list order.
 * @param winnie its Game Mode and In order
 * @param challenges its Challenges, in any order
 * @returns that Challenge; null without In order, and when every Challenge is Won
 */
export function upNow<Challenge extends OrderedChallenge>(winnie: InOrderWinnie, challenges: readonly Challenge[]): Challenge | null {
  if (!playsInOrder(winnie))
    return null;
  return sortChallenges([...challenges]).find(challenge => challenge.status !== "won") ?? null;
}

/**
 * Whether a Challenge is locked by In order: an Open Challenge other than the one Up now. Its timer start, Won, Counter
 * and Losses are refused (`out-of-order`); pausing, un-winning and its text and Notes never are. A Won Challenge is
 * never locked.
 * @param winnie its Game Mode and In order
 * @param challenges its Challenges
 * @param challengeId the Challenge to be played
 * @returns true when it may not be played now
 */
export function outOfOrder(winnie: InOrderWinnie, challenges: readonly OrderedChallenge[], challengeId: string): boolean {
  const challenge = challenges.find(candidate => candidate.id === challengeId);
  if (!challenge || challenge.status === "won" || !playsInOrder(winnie))
    return false;
  return upNow(winnie, challenges)?.id !== challengeId;
}

/**
 * What a play writes on the Winnie: a Challenge Timer start (Start Winnie's resume of one too), a Won, a Counter change or
 * a Loss plays a Gauntlet's Run, which counts as played from then on until the Reset (spec #698, #739). A Standard Winnie
 * has no Run to play. The server writes it (`server/db/queries/run-played.ts`), the Workspace predicts it.
 * @param winnie its Game Mode
 * @param winnie.gameMode its Game Mode
 * @returns the fields to write, or null for none
 */
export function playedRun(winnie: { gameMode: GameMode }): { runPlayed: true } | null {
  return isGauntlet(winnie)
    ? { runPlayed: true }
    : null;
}

/** What `runIsPlayed` reads of a Challenge. */
export interface PlayedChallenge extends TimerStatus {
  status: ChallengeStatus;
  count: number;
  /** Its Losses in the current Run */
  runLosses: number;
  /** Its Challenge Timer's time when the Run began */
  runStartSeconds: number;
}

/**
 * Whether the Run has been played since it began: the mark a play writes (`playedRun`), or, until the mark arrives, the
 * rows themselves: a Challenge Timer started in the Run, a Won, a Counter moved or a Loss recorded.
 * @param winnie the Gauntlet as it stands
 * @param winnie.runPlayed the mark a play writes
 * @param winnie.challenges its Challenges
 * @returns true once anything of the Run has been played
 */
export function runIsPlayed(winnie: { runPlayed: boolean; challenges: readonly PlayedChallenge[] }): boolean {
  return winnie.runPlayed || winnie.challenges.some(challenge => challenge.status === "won"
    || challenge.count > 0
    || challenge.runLosses > 0
    || hasStarted(runTimer(challenge, challenge.runStartSeconds)));
}

/**
 * Whether reordering is locked: In order, from the Run's first Challenge Timer start, Won, Counter change or Loss until
 * the Reset, which begins the next Run unplayed. Switching In order off frees it at once.
 * @param winnie its Game Mode, In order and whether its Run has been played
 * @param winnie.runPlayed whether the current Run has been played
 * @returns true when the order may not change
 */
export function orderLocked(winnie: InOrderWinnie & { runPlayed: boolean }): boolean {
  return playsInOrder(winnie) && winnie.runPlayed;
}
