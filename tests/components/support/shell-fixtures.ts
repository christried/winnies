import { SHARE_CODE_ALPHABET, shareLinks } from "../../../shared/utils/share-links";

// The invented data the shell's stories render (#394): an Owner, their Winnies and the version, as the containers
// (`app-header.vue`, the layouts) would read them from the session, the store and the runtime config. A shell
// component in a story gets these as props; no story reaches the store, the session or the router. Every name here is
// made up. A later full-screen story (the Welcome, the error pages, frame 11) takes its data from here and adds what it
// needs beside it, so the shell's stories tell one story.

/** The app's version as the stories show it: `package.json` is not read, so a release changes no story. */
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
  shareCode: string;
  shareSlug: string;
  playersOn: boolean;
  /** "A Player can be on several Challenges at once", a Winnie setting (#684). */
  severalAtOnce: boolean;
  /** Track losses, a Winnie setting (#618). */
  trackLosses: boolean;
  /** Its Briefing (#740); left out, as null, for none. */
  briefing?: string | null;
  /** The Game Mode and a Gauntlet's Lives (spec #698). */
  gameMode: "standard" | "gauntlet";
  lives: number;
  livesPerChallenge: boolean;
  /** In order (#739). */
  inOrder: boolean;
  /** A Gauntlet's current Run (spec #698). */
  runNumber: number;
  runStartSeconds: number;
  runPlayed: boolean;
  celebratedRun: number | null;
  totalAccumulatedSeconds: number;
  totalRunningSince: string | null;
  lastPlayedAt: string | null;
  /** When it was given up: null unless it is Given up (spec #165). */
  givenUpAt: string | null;
  createdAt: string;
  updatedAt: string;
}

const OWNER_ID = "00000000-0000-4000-8000-000000000001";

/** What a Standard Winnie holds of the Game Mode (spec #698): the Gauntlet's defaults, at the start of Run 1. */
export const STANDARD = {
  gameMode: "standard",
  lives: 1,
  livesPerChallenge: false,
  inOrder: false,
  runNumber: 1,
  runStartSeconds: 0,
  runPlayed: false,
  celebratedRun: null,
} as const satisfies Partial<FixtureWinnie>;

/** When the Total Timer of a Running fixture Winnie was started. */
const RUNNING_SINCE = "2026-01-01T09:00:00.000Z";

/**
 * One Winnie of the Owner.
 *
 * @param n its number, which makes its ids
 * @param name its name
 * @param createdAt when it was made, an ISO date
 * @param play its Total Timer: `running`, an ISO date when it was Last played and stopped, or nothing when it never ran
 * @returns the row
 */
function winnie(n: number, name: string, createdAt: string, play: string | null = null): FixtureWinnie {
  const hex = String(n).padStart(12, "0");
  const running = play === "running";
  return {
    id: `00000000-0000-4000-8000-${hex}`,
    name,
    ownerId: OWNER_ID,
    // Made up, in the form of a real one: the number picks the last character.
    shareCode: `x7k2q${SHARE_CODE_ALPHABET[n % SHARE_CODE_ALPHABET.length]}`,
    shareSlug: `10000000-0000-4000-8000-${hex}`,
    playersOn: false,
    severalAtOnce: false,
    trackLosses: false,
    ...STANDARD,
    totalAccumulatedSeconds: play === null
      ? 0
      : 3600 * n,
    totalRunningSince: running
      ? RUNNING_SINCE
      : null,
    lastPlayedAt: running
      ? RUNNING_SINCE
      : play,
    givenUpAt: null,
    createdAt,
    updatedAt: createdAt,
  };
}

/**
 * The Owner's Winnies, newest first as the store keeps them. The first is the current one and runs. Between them they
 * have both of the picker's lines (#569): Running and so played today, played on an earlier day, and never started.
 */
export const WINNIES: readonly FixtureWinnie[] = [
  winnie(1, "Kitty vs. the world", "2025-12-28T18:00:00.000Z", "running"),
  winnie(2, "Soulslike marathon", "2025-12-14T18:00:00.000Z", "2025-12-20T18:00:00.000Z"),
  winnie(3, "Every boss, no hits", "2025-11-30T18:00:00.000Z"),
  winnie(4, "Cozy Sunday", "2025-11-16T18:00:00.000Z", "running"),
  // The longest name a Winnie can have (30 characters): the picker cuts it and shows it whole in a tooltip (#395).
  winnie(5, "Celeste golden strawberry hunt", "2025-11-02T18:00:00.000Z", "2025-11-09T18:00:00.000Z"),
];

/**
 * An Owner with more Winnies than the picker's list shows at once (#607): it scrolls, and Create Winnie stays below it.
 * The first five are `WINNIES`, the rest never ran.
 */
export const MANY_WINNIES: readonly FixtureWinnie[] = [
  ...WINNIES,
  ...[
    "Hollow Knight Any%",
    "Elden Ring Randomizer",
    "Tunic blindfolded",
    "Hades II hell mode",
    "Outer Wilds speedrun",
    "Dark Souls no hit",
    "Portal glitchless",
    "Spelunky 2 eggplant",
    "Pizza Tower pacifist",
    "Last one standing",
  ].map((name, i) => winnie(6 + i, name, `2025-10-${String(26 - 2 * i).padStart(2, "0")}T18:00:00.000Z`)),
];

/** The Winnie with a name of the full 30 characters. */
export const LONG_NAME_WINNIE = WINNIES[4]!;

/** The Winnie the Workspace shows. */
export const CURRENT_WINNIE = WINNIES[0]!;

/** The origin the stories' Share Links are built from. */
export const STORY_ORIGIN = "https://winnies.example";

/** The Shared View address of the current Winnie, as the container builds it from the request's origin. */
export const SHARE_URL = shareLinks(STORY_ORIGIN, CURRENT_WINNIE).view;

/** What the Delete Winnie modal is told about the Winnie it deletes (#400, frames 14a to 14c). */
export interface DeleteWinnieFixture {
  name: string;
  challengeCount: number;
}

/** The handoff's Winnie of frames 14a to 14c, the current one: eight Challenges. */
export const SEVERAL_CHALLENGES: DeleteWinnieFixture = { name: CURRENT_WINNIE.name, challengeCount: 8 };
