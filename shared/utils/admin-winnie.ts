import type { GameMode } from "../constants";
import type { WinnieState } from "./winnie-state";

/**
 * A Winnie's Game Mode as the admin panel names it (spec #698): the mode, and a Gauntlet's current Run. None for a
 * Standard Winnie, which has no Run of its own.
 */
export interface AdminGameMode {
  gameMode: GameMode;
  /** The current Run's number; null for a Standard Winnie. */
  runNumber: number | null;
}

/**
 * The admin panel's naming of a Winnie's Game Mode.
 * @param winnie the Winnie as stored
 * @param winnie.gameMode its Game Mode
 * @param winnie.runNumber its current Run, which only a Gauntlet's counts
 * @returns its Game Mode, with the Run for a Gauntlet
 */
export function adminGameMode({ gameMode, runNumber }: { gameMode: GameMode; runNumber: number }): AdminGameMode {
  return {
    gameMode,
    runNumber: gameMode === "gauntlet"
      ? runNumber
      : null,
  };
}

/** A Winnie as the admin panel lists it (#584): whose it is, and where it stands. */
export interface AdminWinnie extends AdminGameMode {
  id: string;
  name: string;
  /** When it was created: a Date on the server, an ISO string once it travelled as JSON. */
  createdAt: Date | string;
  /** Its Owner. */
  owner: { id: string; name: string };
  /** How many Challenges it has. */
  challengeCount: number;
  /** Its Winnie state (`GLOSSARY.md`). */
  state: WinnieState;
}

/** A Challenge as the admin panel's Winnie page shows it (#585): what an Admin may repair, and its Counter. */
export interface AdminChallenge {
  id: string;
  game: string;
  /** Its Win Condition; `""` for none. */
  spec: string;
  /** Its Note; null for none. */
  note: string | null;
  /** The Counter's count. */
  count: number;
  /** The Counter's Target; 0 for no Counter. */
  target: number;
  /** Whether it is Won. */
  won: boolean;
}

/** A Winnie as the admin panel opens it (#585): its Owner, its Winnie state and its Challenges in the Owner's order. */
export interface AdminWinnieDetail extends AdminGameMode {
  id: string;
  name: string;
  /** Its Owner. */
  owner: { id: string; name: string };
  /** Its Winnie state (`GLOSSARY.md`). */
  state: WinnieState;
  /** Its Challenges, in the Owner's order. */
  challenges: AdminChallenge[];
}
