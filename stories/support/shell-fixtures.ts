// The invented data the shell's stories render (#394): an Owner, their Winnies and the version, as the containers
// (`app-header.vue`, the layouts) would read them from the session, the store and the runtime config. A shell
// component in a story gets these as props; no story reaches the store, the session or the router. Every name here is
// made up. A later full-screen story (the Welcome, the error pages, frame 11) takes its data from here and adds what it
// needs beside it, so the shell's stories tell one story.

/** The app's version as the stories show it: `package.json` is not read, so a release does not redraw a baseline. */
export const VERSION = "0.9.0";

/** A signed-in Owner as the nav gets them: the session's name and Discord picture. */
export interface FixtureOwner {
  name: string;
  image: string | null;
}

/** The Owner of every shell story. No picture, so the avatar draws the initial and no image is fetched. */
export const OWNER: FixtureOwner = { name: "kittyspeedruns", image: null };

/** A Winnie as `/api/winnies` sends it (the store's `WinnieRow`), with ISO timestamps. */
export interface FixtureWinnie {
  id: string;
  name: string;
  ownerId: string;
  shareSlug: string;
  playersOn: boolean;
  totalAccumulatedSeconds: number;
  totalRunningSince: string | null;
  createdAt: string;
  updatedAt: string;
}

const OWNER_ID = "00000000-0000-4000-8000-000000000001";

/**
 * One Winnie of the Owner.
 *
 * @param n its number, which makes its ids
 * @param name its name
 * @param createdAt when it was made, an ISO date
 * @param running whether its Total Timer runs
 * @returns the row
 */
function winnie(n: number, name: string, createdAt: string, running = false): FixtureWinnie {
  const hex = String(n).padStart(12, "0");
  return {
    id: `00000000-0000-4000-8000-${hex}`,
    name,
    ownerId: OWNER_ID,
    shareSlug: `10000000-0000-4000-8000-${hex}`,
    playersOn: false,
    totalAccumulatedSeconds: 3600 * n,
    totalRunningSince: running
      ? "2026-01-01T09:00:00.000Z"
      : null,
    createdAt,
    updatedAt: createdAt,
  };
}

/** The Owner's Winnies, newest first as the store keeps them. The first is the current one and runs. */
export const WINNIES: readonly FixtureWinnie[] = [
  winnie(1, "Kitty vs. the world", "2025-12-28T18:00:00.000Z", true),
  winnie(2, "Soulslike marathon", "2025-12-14T18:00:00.000Z"),
  winnie(3, "Every boss, no hits", "2025-11-30T18:00:00.000Z"),
  winnie(4, "Cozy Sunday", "2025-11-16T18:00:00.000Z", true),
  // The longest name a Winnie can have (30 characters): the picker cuts it and shows it whole in a tooltip (#395).
  winnie(5, "Celeste golden strawberry hunt", "2025-11-02T18:00:00.000Z"),
];

/** The Winnie with a name of the full 30 characters. */
export const LONG_NAME_WINNIE = WINNIES[4]!;

/** The Winnie the Workspace shows. */
export const CURRENT_WINNIE = WINNIES[0]!;

/** The Shared View address of the current Winnie, as the container builds it from the request's origin. */
export const SHARE_URL = `https://winnies.example/shared/${CURRENT_WINNIE.shareSlug}`;

/** What the Delete Winnie modal is told about the Winnie it deletes (#400, frames 14a to 14c). */
export interface DeleteWinnieFixture {
  name: string;
  challengeCount: number;
}

/** The handoff's Winnie of frames 14a to 14c, the current one: eight Challenges. */
export const SEVERAL_CHALLENGES: DeleteWinnieFixture = { name: CURRENT_WINNIE.name, challengeCount: 8 };
