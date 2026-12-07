import type { WinnieState } from "./winnie-state";

/** A Winnie as the admin panel lists it (#584): whose it is, and where it stands. */
export interface AdminWinnie {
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
export interface AdminWinnieDetail {
  id: string;
  name: string;
  /** Its Owner. */
  owner: { id: string; name: string };
  /** Its Winnie state (`GLOSSARY.md`). */
  state: WinnieState;
  /** Its Challenges, in the Owner's order. */
  challenges: AdminChallenge[];
}
