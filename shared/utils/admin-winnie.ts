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
