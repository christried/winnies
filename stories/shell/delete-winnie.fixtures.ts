// Invented Winnies for the Delete Winnie frames (14a to 14c). They sit beside their stories until the shell's shared
// fixtures exist, then move there. The names are the handoff's sample names, no real person's.

/** What the Delete Winnie modal is told about the Winnie it deletes. */
export interface DeleteWinnieFixture {
  name: string;
  challengeCount: number;
}

/** The handoff's Winnie of frames 14a to 14c: eight Challenges. */
export const SEVERAL_CHALLENGES: DeleteWinnieFixture = { name: "Kitty vs. the world", challengeCount: 8 };

/** A Winnie with one Challenge: the body says it in the singular. */
export const ONE_CHALLENGE: DeleteWinnieFixture = { name: "Speedrun Saturday", challengeCount: 1 };

/** A Winnie with no Challenges: the body only says it cannot be undone. */
export const NO_CHALLENGES: DeleteWinnieFixture = { name: "Fresh start", challengeCount: 0 };
