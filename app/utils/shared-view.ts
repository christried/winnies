import type { ChallengeStatus } from "../../shared/constants";
import type { WinnieState } from "../../shared/utils/winnie-state";
import type { MaterialIconName } from "./material-icons";
import type { Placement, ShownPlayer } from "./players";
import type { TimerState } from "./total-timer";
import type { MessageKey, Translate } from "./translate";
import { formatDuration } from "../../shared/utils/timer";
import { winnieState } from "../../shared/utils/winnie-state";
import { allOn, chipsOn } from "./players";

/**
 * A Challenge as `/api/share/:code` sends it (`findWinnieByShareCode`'s allow-listed columns), with ISO timestamps. Spelled
 * out here because the route's inferred type is not one a story or a test can name.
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
}

/** A Player as the snapshot carries them (#685): what the legend and a chip show. */
export type SharedPlayer = Omit<ShownPlayer, "pending">;

/** A Winnie as `/api/share/:code` sends it: no Owner, no share code (#184). */
export interface SharedWinnie {
  name: string;
  /** Whether the Winnie tracks Losses (#618): the Shared View and the Overlay show them only then. */
  trackLosses: boolean;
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
  /** Its colours: the accent for running, the sunken well for paused, Matcha for Won */
  tone: "running" | "paused" | "won";
}

/**
 * The status chip a Shared View row leads its chips with on a phone (17b-phone, D52; #672): Running, Paused or Won,
 * each with its icon, read off the Challenge Timer's state as the row's look gives it. A Challenge never started has
 * none, as the desktop row has no word for it (#435).
 * @param timer the row's Challenge Timer state, from `challengeRowLook`
 * @returns the chip, or null
 */
export function statusChip(timer: TimerState): StatusChip | null {
  switch (timer) {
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
