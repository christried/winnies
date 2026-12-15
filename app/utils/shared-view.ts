import type { ChallengeStatus, GameMode, Look } from "../../shared/constants";
import type { TimerStatus } from "../../shared/utils/timer";
import type { WinnieState } from "../../shared/utils/winnie-state";
import type { GauntletLine } from "./lives";
import type { MaterialIconName } from "./material-icons";
import type { Placement, RowWinners, ShownPlayer, Winner } from "./players";
import type { SharedReset, ViewerGauntlet } from "./shared-reset";
import type { TimerState } from "./total-timer";
import type { MessageKey, Translate } from "./translate";
import { DEFAULT_LIVES } from "../../shared/constants";
import { CHALLENGE_RUN_AT_START, livesLeft, RUN_AT_START, runTimer } from "../../shared/utils/gauntlet";
import { formatDuration } from "../../shared/utils/timer";
import { winnieState } from "../../shared/utils/winnie-state";
import { gauntletLine } from "./lives";
import { allOn, chipsOn, winnersOn } from "./players";

/**
 * A Challenge as `/api/share/:code` sends it (`findWinnieByShareCode`'s allow-listed columns), with ISO timestamps. Spelled
 * out here because the route's inferred type is not one a component test or a unit test can name.
 */
export interface SharedChallenge {
  id: string;
  game: string;
  spec: string;
  /** The Owner's Note, plain text; null for none (#581) */
  note: string | null;
  status: ChallengeStatus;
  pinned: boolean;
  position: number;
  target: number;
  count: number;
  /** Its Losses (#620), shown only while its Winnie tracks them */
  losses: number;
  accumulatedSeconds: number;
  runningSince: string | null;
  /** The whole team plays it (All, #684): sent only while its Winnie has Players on (#685) */
  allPlayers?: boolean;
  /** A Gauntlet's (spec #698, #737): its Losses in the current Run, `losses` being the total; none in Standard */
  runLosses?: number;
  /** A Gauntlet's: its Challenge Timer's time when the Run began; none in Standard */
  runStartSeconds?: number;
}

/** A Player as the snapshot carries them (#685): what the legend and a chip show. */
export type SharedPlayer = Omit<ShownPlayer, "pending">;

/** A Winnie as `/api/share/:code` sends it: no Owner, no share code (#184). */
export interface SharedWinnie {
  name: string;
  /** Whether the Winnie tracks Losses (#618): the Shared View and the Overlay show them only then. */
  trackLosses: boolean;
  /** Its Briefing (#740): null for none. The Overlay never shows it. */
  briefing: string | null;
  totalAccumulatedSeconds: number;
  totalRunningSince: string | null;
  /** When the Owner gave it up: null unless it is Given up (spec #165). */
  givenUpAt: string | null;
  firstCompletedAt: string | null;
  createdAt: string;
  challenges: SharedChallenge[];
  /** The team, in the order added: sent only while Players is on (spec #481, #685) */
  players?: SharedPlayer[];
  /** Who plays what, in the order they were put on: sent only while Players is on (#685) */
  assignments?: Placement[];
  /** Each Won Challenge's Winners, in the list's order and the record's: sent only while Players is on (#799) */
  winners?: Winner[];
  /** Standard or Gauntlet (spec #698); the rest of the Game Mode only for a Gauntlet (#737) */
  gameMode?: GameMode;
  /** A Gauntlet's Lives of a Run */
  lives?: number;
  /** A Gauntlet's Lives are Per Challenge */
  livesPerChallenge?: boolean;
  /** A Gauntlet's current Run */
  runNumber?: number;
  /** The Total Timer's time when the Run began */
  runStartSeconds?: number;
  /** The server's word that the Run has been played (#739) */
  runPlayed?: boolean;
  /** The last Reset, for the banner, the line and the Overlay's card; null before the first */
  lastReset?: SharedReset | null;
}

/** Who plays what on the Shared View (#685): the legend's team, and each row's chips or All. */
export interface SharedTeam {
  /** The team, in the order added */
  players: SharedPlayer[];
  /**
   * A row's chips: its Players in the order they were put on, none on a Won row.
   * @param challengeId the row's Challenge
   * @returns its Players
   */
  chipsOn: (challengeId: string) => SharedPlayer[];
  /**
   * Whether a row shows All: an Open Challenge the whole team plays.
   * @param challengeId the row's Challenge
   * @returns true for All
   */
  allOn: (challengeId: string) => boolean;
}

/**
 * A Won Challenge's Winners on a snapshot (#799): its greyed chips, or its greyed All with the colours of the Winners still
 * on the team. None while Players is off, whose snapshot carries none; still there once every Player was removed.
 * @param winnie the snapshot's Winnie
 * @param challengeId the row's Challenge
 * @returns its Winners, or null for none
 */
export function sharedWinners(winnie: SharedWinnie, challengeId: string): RowWinners | null {
  return winnersOn({ players: winnie.players ?? [], challenges: winnie.challenges, winners: winnie.winners }, challengeId);
}

/**
 * Who plays what on a snapshot (#685). None while Players is off, whose snapshot carries no team, or while the team is
 * nobody: the page then shows neither chips nor the legend, as without Players (spec #481).
 * @param winnie the snapshot's Winnie
 * @returns its team, or null
 */
export function sharedTeam(winnie: SharedWinnie): SharedTeam | null {
  const { players, assignments } = winnie;
  if (!players?.length)
    return null;
  const team = { players, challenges: winnie.challenges, assignments: assignments ?? [] };
  return {
    players,
    chipsOn: challengeId => chipsOn(team, challengeId),
    allOn: challengeId => allOn(team, challengeId),
  };
}

/** What the Shared View's summary reads of a snapshot. */
export interface SharedSummary {
  /** The Winnie state, which picks the Total Timer's ink and its spoken state */
  state: WinnieState;
  /** Won Challenges */
  won: number;
  /** All Challenges */
  count: number;
}

/**
 * The Shared View's summary of one snapshot (frame 17b). The list's heading carries no count (#572).
 * @param winnie the snapshot's Winnie
 * @returns its state, its won count and its Challenge count
 */
export function sharedSummary(winnie: SharedWinnie): SharedSummary {
  const count = winnie.challenges.length;
  return {
    state: winnieState(winnie),
    won: winnie.challenges.filter(c => c.status === "won").length,
    count,
  };
}

/**
 * The line on the Shared View's Complete card (frame 17i, #440). The handoff's "{owner} won all {n} Challenges. The
 * Total Timer stopped at {time}." without the Owner, whom no public surface names (#184; `docs/design-deviations.md`).
 * @param t the Viewer's translate function
 * @param won how many Challenges are Won: all of them, as the Winnie is Complete
 * @param totalSeconds the Total Timer's seconds
 * @returns "{n} Challenges Won. The Total Timer stopped at {time}.", the time as the Total Timer shows it
 */
export function sharedCompleteLine(t: Translate, won: number, totalSeconds: number): string {
  return t("shared.complete.line", {
    count: won,
    time: formatDuration(totalSeconds),
  }, won);
}

/** The status chip of a Shared View row on a phone. */
export interface StatusChip {
  /** Its word */
  word: MessageKey;
  /** Its icon */
  icon: MaterialIconName;
  /** Its colours: the accent for running, the sunken well for paused and not started, Matcha for Won */
  tone: "running" | "paused" | "won" | "not-started";
}

/**
 * The status chip a Shared View row leads its chips with on a phone (17b-phone, D52; #672): Running, Paused or Won,
 * each with its icon, read off the Challenge Timer's state as the row's look gives it. A Challenge never started has
 * none, as the desktop row has no word for it (#435). In Minimal (spec #653, frames 26e and 26e-phone) every row shows
 * its chip, on a desktop too, and a Challenge never started says Not started with the empty circle.
 * @param timer the row's Challenge Timer state, from `challengeRowLook`
 * @param look the Look in force; Kawaii when not given
 * @returns the chip, or null
 */
export function statusChip(timer: TimerState, look: Look = "kawaii"): StatusChip | null {
  switch (timer) {
    case "notStarted":
      return look === "minimal"
        ? { word: "shared.list.status.notStarted", icon: "radio_button_unchecked", tone: "not-started" }
        : null;
    case "running":
      return { word: "shared.list.status.running", icon: "timer", tone: "running" };
    case "paused":
      return { word: "shared.list.status.paused", icon: "pause", tone: "paused" };
    case "complete":
      return { word: "shared.list.status.won", icon: "check_circle", tone: "won" };
    default:
      return null;
  }
}

/** A row's own Lives, Per Challenge: the Lives of a Run and the ones left (`UiLifePill`). */
export interface RowLives {
  lives: number;
  left: number;
}

/** What the Shared View and the Overlay show of a Gauntlet (spec #698, #737). */
export interface SharedGauntlet {
  /** The line under the name: the Run, the Lives and the pool's Lives left (`WinnieGauntletLine`) */
  line: GauntletLine;
  /** The Run's time by the Total Timer, "This Run" */
  run: TimerStatus;
  /** What the Reset's banner, line and card read */
  reset: ViewerGauntlet;
  /**
   * A row's own Lives, Per Challenge.
   * @param challengeId the row's Challenge
   * @returns its Lives, or undefined while the Lives are Shared
   */
  rowLives: (challengeId: string) => RowLives | undefined;
}

/**
 * What a snapshot shows of a Gauntlet, by the shared Gauntlet rule, as the Workspace reads it.
 * @param winnie the snapshot's Winnie
 * @returns the Gauntlet's line, its Run's time, its Reset and its rows' Lives; null for a Standard Winnie
 */
export function sharedGauntlet(winnie: SharedWinnie): SharedGauntlet | null {
  if (winnie.gameMode !== "gauntlet")
    return null;
  const settings = { gameMode: winnie.gameMode, lives: winnie.lives ?? DEFAULT_LIVES, livesPerChallenge: winnie.livesPerChallenge ?? false };
  const challenges = winnie.challenges.map(challenge => ({
    ...challenge,
    runLosses: challenge.runLosses ?? CHALLENGE_RUN_AT_START.runLosses,
    runStartSeconds: challenge.runStartSeconds ?? CHALLENGE_RUN_AT_START.runStartSeconds,
  }));
  return {
    line: gauntletLine({ ...settings, runNumber: winnie.runNumber ?? RUN_AT_START.runNumber, challenges }),
    run: runTimer({
      accumulatedSeconds: winnie.totalAccumulatedSeconds,
      runningSince: winnie.totalRunningSince,
    }, winnie.runStartSeconds ?? RUN_AT_START.runStartSeconds),
    reset: {
      runPlayed: winnie.runPlayed ?? RUN_AT_START.runPlayed,
      lastReset: winnie.lastReset ?? null,
      challenges,
    },
    rowLives: challengeId => settings.livesPerChallenge
      ? {
          lives: settings.lives,
          left: livesLeft(settings, challenges, challengeId),
        }
      : undefined,
  };
}

/**
 * A Gauntlet's Challenge as it stands in the current Run, for the Overlay, whose rows show no totals (frame 25i): its
 * Losses and its Challenge Timer in the Run, which its Face reads too.
 * @param challenge the Challenge as the snapshot carries it
 * @returns the same Challenge with its Run's Losses and time in place of its totals
 */
export function runView<C extends TimerStatus & { losses: number; runLosses?: number; runStartSeconds?: number }>(challenge: C): C {
  return {
    ...challenge,
    ...runTimer(challenge, challenge.runStartSeconds ?? 0),
    losses: challenge.runLosses ?? 0,
    runStartSeconds: 0,
  };
}
