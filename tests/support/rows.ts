import type { SelectChallenge } from "../../server/db/schema/challenge";
import type { DiscordSummary } from "../../server/db/schema/discord";
import type { SelectWinnie } from "../../server/db/schema/winnie";

// What JSON does to a row: every Date arrives as an ISO string. Derived, so a schema change breaks
// the typecheck here instead of leaving ten hand-written copies to drift.
type Json<T> = { [K in keyof T]: T[K] extends Date ? string : T[K] extends Date | null ? string | null : T[K] };

/** A Challenge as the API sends it */
export type ChallengeRow = Json<SelectChallenge>;

/** What the Owner's read sends of a Winnie's Discord notifications (#623): null without a webhook */
export type DiscordSummaryRow = Json<DiscordSummary>;

/** A Winnie as the Owner's read sends it, with its Challenges in position order and its Discord notifications */
export type WinnieRow = Json<SelectWinnie> & {
  challenges: ChallengeRow[];
  discord: DiscordSummaryRow | null;
  players: PlayerRow[];
  assignments: AssignmentRow[];
  /** Each Won Challenge's Winners (spec #791, #799), in the list's order and each record's; none while Players is off */
  winners: WinnerRow[];
  /** A Gauntlet's last Reset (#736): the Run it ended and the game that took the last Life; null before one and in Standard */
  lastReset?: { endedRun: number; game: string; endedAt: string } | null;
};

/** What a timer endpoint answers */
export interface TimerResponse {
  changed: boolean;
  winnie: WinnieRow;
  serverNow: string;
}

/** What a write that can complete a Winnie adds to its answer */
export interface CompletionResult {
  /** The Winnie's first completed at after the write */
  firstCompletedAt: string | null;
  /** Whether this write set it */
  firstCompletedNow: boolean;
}

/** A Player as the API sends it (spec #481): its name, its colour index (0–11) and the initials its chip shows */
export interface PlayerRow {
  id: string;
  name: string;
  colour: number;
  initials: string;
  createdAt: string;
}

/** A Player on a Challenge (spec #481, #683): the Winnie's read lists them in the order they were put on */
export interface AssignmentRow {
  challengeId: string;
  playerId: string;
}

/**
 * One of a Won Challenge's Winners as the reads send them (spec #791, #799): the name they had at the Won and its
 * initials, their Player while on the team (null once removed), and whether the Challenge was Won with All
 */
export interface WinnerRow {
  challengeId: string;
  playerId: string | null;
  name: string;
  initials: string;
  all: boolean;
}
