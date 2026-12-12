// The invented data the run's stories render (spec #406): the handoff's sample Winnie "Kitty vs. the world" with its eight
// Challenges (README § Sample data), and frame 03's Winnie without any. The first ticket that needed them made this file
// (#414); later ones extend it. The shell's data stays in `shell-fixtures.ts`, which this file builds on, so the nav of a
// run frame shows the same Owner and Winnies as the shell's stories. Every name here is made up.

import type { AddChallengeBody } from "../../app/utils/add-challenge-form";
import type { ChallengeStatus } from "../../shared/constants";
import type { FixtureWinnie } from "./shell-fixtures";
import { challengeQuotaError } from "../../tests/support/fetch-error";
import { CURRENT_WINNIE, STANDARD, WINNIES } from "./shell-fixtures";

/**
 * A Challenge as `/api/winnies/:id` sends it (the store's `FixtureChallenge`), with ISO timestamps. Spelled out here: the
 * stories' type check cannot read the store.
 */
export interface FixtureChallenge {
  id: string;
  winnieId: string;
  game: string;
  spec: string;
  note: string | null;
  status: ChallengeStatus;
  pinned: boolean;
  /** All (#684): the whole team plays it. */
  allPlayers: boolean;
  position: number;
  target: number;
  count: number;
  // The Challenge's Losses (#619)
  losses: number;
  /** A Gauntlet's: its Losses in the current Run and its timer's time when the Run began (spec #698). */
  runLosses: number;
  runStartSeconds: number;
  accumulatedSeconds: number;
  runningSince: string | null;
  resumeOnStart: boolean;
  createdAt: string;
  updatedAt: string;
}

/** A Winnie with its Challenges, as the Workspace loads it (the store's `WinnieWithChallenges`). */
export interface FixtureRunWinnie extends FixtureWinnie {
  firstCompletedAt: string | null;
  challenges: FixtureChallenge[];
}

/** When every fixture row was made and last changed. */
const MADE = "2026-10-03T18:00:00.000Z";

/**
 * Frame 03's Winnie (`03-no-challenges-*.jpg`): just created, never started, no Challenges.
 */
export const EMPTY_WINNIE: FixtureRunWinnie = {
  id: "00000000-0000-4000-8000-000000000006",
  name: "Retro weekend",
  ownerId: CURRENT_WINNIE.ownerId,
  shareCode: "x7k2qg",
  shareSlug: "10000000-0000-4000-8000-000000000006",
  playersOn: false,
  severalAtOnce: false,
  trackLosses: false,
  ...STANDARD,
  totalAccumulatedSeconds: 0,
  totalRunningSince: null,
  firstCompletedAt: null,
  lastPlayedAt: null,
  givenUpAt: null,
  createdAt: MADE,
  updatedAt: MADE,
  challenges: [],
};

/**
 * Frame 09's Winnie (`09-limit-reached-*.jpg`): 50 Challenges, so the add row is locked. Its Challenges are
 * `FULL_CHALLENGES`, below the sample's.
 */
export const FULL_WINNIE: FixtureRunWinnie = {
  ...EMPTY_WINNIE,
  id: "00000000-0000-4000-8000-000000000007",
  name: "Fifty-game gauntlet",
  shareCode: "x7k2qh",
  shareSlug: "10000000-0000-4000-8000-000000000007",
  challenges: [],
};

/** The Owner's Winnies with frame 03's on top, newest first as the store keeps them. */
export const RUN_WINNIES: readonly FixtureWinnie[] = [
  EMPTY_WINNIE,
  ...WINNIES,
];

/** The Owner's Winnies with frame 09's on top. */
export const FULL_RUN_WINNIES: readonly FixtureWinnie[] = [
  FULL_WINNIE,
  ...WINNIES,
];

/** The Challenge Timer's clock time a running fixture row started at: the fake clock's start (`FAKE_START`). */
const RUNNING_SINCE = "2026-01-01T09:59:50.000Z";

/**
 * One Challenge of a fixture Winnie.
 * @param n its number, which makes its id and its position
 * @param winnieId the Winnie it is on
 * @param fields what differs from a new, untouched Challenge
 * @returns the row
 */
export function challenge(n: number, winnieId: string, fields: Partial<FixtureChallenge> & Pick<FixtureChallenge, "game">): FixtureChallenge {
  return {
    id: `20000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    winnieId,
    spec: "",
    note: null,
    status: "todo",
    pinned: false,
    allPlayers: false,
    position: n,
    target: 0,
    count: 0,
    losses: 0,
    runLosses: 0,
    runStartSeconds: 0,
    accumulatedSeconds: 0,
    runningSince: null,
    resumeOnStart: false,
    createdAt: MADE,
    updatedAt: MADE,
    ...fields,
  };
}

/** `h:mm:ss` as seconds, for reading the handoff's times. */
const hms = (h: number, m: number, s: number) => (h * 60 + m) * 60 + s;

/** The handoff's eight Challenges of "Kitty vs. the world": 3 / 8 Won, Elden Ring Pinned and running. */
export const SAMPLE_CHALLENGES: readonly FixtureChallenge[] = [
  challenge(0, CURRENT_WINNIE.id, {
    game: "Elden Ring",
    spec: "Malenia, no summons",
    status: "active",
    pinned: true,
    accumulatedSeconds: hms(3, 12, 44),
    runningSince: RUNNING_SINCE,
  }),
  challenge(1, CURRENT_WINNIE.id, {
    game: "Super Mario 64",
    spec: "All stars",
    status: "active",
    target: 120,
    count: 87,
    accumulatedSeconds: hms(4, 1, 10),
  }),
  challenge(2, CURRENT_WINNIE.id, {
    game: "Cuphead",
    spec: "Expert, every boss",
    status: "active",
    target: 19,
    count: 12,
    accumulatedSeconds: hms(1, 48, 2),
  }),
  challenge(3, CURRENT_WINNIE.id, { game: "Celeste", spec: "Farewell, golden strawberry" }),
  challenge(4, CURRENT_WINNIE.id, {
    game: "Dark Souls III",
    spec: "Soul Level 1 Nameless King",
    status: "active",
    accumulatedSeconds: hms(2, 20, 31),
  }),
  challenge(5, CURRENT_WINNIE.id, {
    game: "Hollow Knight",
    spec: "Pantheon of Hallownest",
    status: "won",
    accumulatedSeconds: hms(1, 15, 9),
  }),
  challenge(6, CURRENT_WINNIE.id, {
    game: "Hades",
    spec: "Heat 16 clear",
    status: "won",
    accumulatedSeconds: hms(0, 52, 40),
  }),
  challenge(7, CURRENT_WINNIE.id, {
    game: "Tetris Effect",
    spec: "150 lines, Marathon",
    status: "won",
    target: 150,
    count: 150,
    accumulatedSeconds: hms(0, 41, 51),
  }),
];

/**
 * The server adds the Challenge to frame 03's Winnie, as `/api/winnies/:id/challenges` answers.
 * @param body what the add row sends
 * @returns the created row
 */
export async function added(body: AddChallengeBody): Promise<FixtureChallenge> {
  return challenge(100, EMPTY_WINNIE.id, { game: body.game, spec: body.spec, target: body.target ?? 0 });
}

/**
 * The server never answers: the add row stays busy.
 * @returns a promise that never settles
 */
export function hangingAdd(): Promise<FixtureChallenge> {
  return new Promise(() => {});
}

/** Frame 09's games after the sample's eight (WW `fifty()`): 42 more, so the Winnie holds 50. */
const FIFTY_GAMES = [
  "Sekiro",
  "Bloodborne",
  "Ori and the Will of the Wisps",
  "Katamari Damacy",
  "Spelunky 2",
  "Balatro",
  "Kirby and the Forgotten Land",
  "Super Meat Boy",
  "Shovel Knight",
  "Dead Cells",
  "Returnal",
  "Pizza Tower",
  "Super Mario Odyssey",
  "Metroid Dread",
  "Portal 2",
  "Hitman 3",
  "Doom Eternal",
  "Sonic Mania",
  "Mega Man 2",
  "Castlevania",
  "Contra",
  "DuckTales",
  "Crash Bandicoot",
  "Spyro the Dragon",
  "Rayman Legends",
  "Donkey Kong Country",
  "Banjo-Kazooie",
  "Super Metroid",
  "A Link to the Past",
  "Ocarina of Time",
  "Breath of the Wild",
  "Stardew Valley",
  "Pikmin 4",
  "Unpacking",
  "Tunic",
  "Inscryption",
  "Neon White",
  "Outer Wilds",
  "Animal Well",
  "Lies of P",
  "Armored Core VI",
  "Astro Bot",
];
const FIFTY_CONDITIONS = [
  "Any%",
  "No deaths",
  "100%",
  "All bosses",
  "Hard mode",
  "No upgrades",
  "Every collectible",
  "True ending",
];

/** Frame 09's 50 Challenges: the sample's eight, then WW's 42, every third of them Won. */
export const FULL_CHALLENGES: readonly FixtureChallenge[] = [
  ...SAMPLE_CHALLENGES.map(c => ({ ...c, winnieId: FULL_WINNIE.id })),
  ...FIFTY_GAMES.map((game, i) => challenge(8 + i, FULL_WINNIE.id, {
    game,
    spec: FIFTY_CONDITIONS[i % FIFTY_CONDITIONS.length],
    status: i % 3 === 2
      ? "won"
      : "active",
    accumulatedSeconds: i % 5 === 3
      ? 0
      : (i * 7919) % 14000 + 300,
  })),
];

/** The clock the Challenge Quota's wait is worded by in the stories. */
export const QUOTA_NOW = Date.UTC(2026, 11, 2, 10, 0, 0);

/**
 * The Challenge Quota refuses the add, as `/api/winnies/:id/challenges` does at the 200th creation in 24 hours: the
 * oldest one frees up in 3 h 11 min 20 s, which the row words as 3 h 12 min.
 * @returns never; it throws what `$fetch` throws
 */
export async function atChallengeQuota(): Promise<FixtureChallenge> {
  const retryAt = new Date(QUOTA_NOW + ((3 * 60 + 11) * 60 + 20) * 1000).toISOString();
  throw challengeQuotaError(retryAt);
}

/**
 * The handoff's sample Winnie, frame 04's (`04-mid-run-*.jpg`): "Kitty vs. the world", created 03.10.26, its Total Timer
 * at 14:32:07 and running at the fake clock's start, 3 / 8 Won, Elden Ring running.
 */
export const SAMPLE_WINNIE: FixtureRunWinnie = {
  ...CURRENT_WINNIE,
  totalAccumulatedSeconds: hms(14, 32, 7),
  totalRunningSince: RUNNING_SINCE,
  firstCompletedAt: null,
  createdAt: MADE,
  updatedAt: MADE,
  challenges: [...SAMPLE_CHALLENGES],
};

/** Frame 05's (`05-everything-paused-*.jpg`): the sample Winnie paused, its Total Timer and Elden Ring stopped. */
export const PAUSED_WINNIE: FixtureRunWinnie = {
  ...SAMPLE_WINNIE,
  totalRunningSince: null,
  challenges: SAMPLE_CHALLENGES.map(c => ({ ...c, runningSince: null })),
};

/**
 * Frame 07a's (`07a-counter-overshoot-*.jpg`, #621): the sample Winnie with Super Mario 64 past its Target, 132 / 120 and
 * so Won, beside Tetris Effect at its Target, 150 / 150. 4 / 8 Won.
 */
export const OVERSHOOT_WINNIE: FixtureRunWinnie = {
  ...SAMPLE_WINNIE,
  challenges: SAMPLE_CHALLENGES.map(c => c.game === "Super Mario 64"
    ? { ...c, status: "won", count: 132 }
    : c),
};

// Frame 06a's Loss counter (#619): the sample Winnie tracks Losses, with the prototype's counts on three Challenges, one
// of them Won and so locked, and none on the rest.
const SAMPLE_LOSSES: Record<string, number> = { "Elden Ring": 31, "Celeste": 22, "Hades": 17 };
export const LOSSES_WINNIE: FixtureRunWinnie = {
  ...SAMPLE_WINNIE,
  trackLosses: true,
  challenges: SAMPLE_CHALLENGES.map(c => ({ ...c, losses: SAMPLE_LOSSES[c.game] ?? 0 })),
};

/** The Owner's Winnies with the sample Winnie on top, as frames 04 to 06a show them in the picker. */
export const SAMPLE_WINNIES: readonly FixtureWinnie[] = [
  SAMPLE_WINNIE,
  ...WINNIES.slice(1),
];

/** A game of the full 80 characters (frame 12; WW's `LONG_GAME`, one character shorter than the limit allows). */
export const LONG_GAME = "The Legend of Heroes: Trails of Cold Steel IV – The End of Saga (Nightmare Mode)";
/** A Win Condition of the full 80 characters. */
export const LONG_SPEC = "Every boss on Nightmare without upgrades, healing items, summons or a lone death";
/** A second game of 80 characters, with a Win Condition of 80 (frame 12's Counter row). */
const LONG_GAME_TWO = "Hatsune Miku: Project DIVA Mega Mix+ — Every Song on Extreme with a Perfect Rank";
const LONG_SPEC_TWO = "Extreme and Extra Extreme, no Help items, no Sudden Death retries allowed at all";

/** A Winnie name of the full 30 characters. */
export const LONG_NAME = "The Neverending Soulslike Saga";

/**
 * Frame 12's Challenges (`12-long-content-*.jpg`): the sample's, with the first (Elden Ring, Pinned and running) and the
 * second (Super Mario 64, with its Counter) given games and Win Conditions of 80 characters, as WW's `long` scenario does.
 */
export const LONG_CHALLENGES: readonly FixtureChallenge[] = SAMPLE_CHALLENGES.map((c, i) => {
  if (i === 0)
    return { ...c, game: LONG_GAME, spec: LONG_SPEC };
  if (i === 1) {
    return {
      ...c,
      game: LONG_GAME_TWO,
      spec: LONG_SPEC_TWO,
      count: 143,
      target: 253,
    };
  }
  return c;
});

/** Frame 12's Winnie: the sample Winnie with a name of 30 characters and its two long Challenges. */
export const LONG_WINNIE: FixtureRunWinnie = {
  ...SAMPLE_WINNIE,
  name: LONG_NAME,
  challenges: [...LONG_CHALLENGES],
};

/**
 * Frame 10's Winnie (`10-complete-*.jpg`): the sample Winnie Complete, every Challenge Won and every Counter at its
 * Target, the Total Timer stopped at 14:31:57.
 */
export const COMPLETE_WINNIE: FixtureRunWinnie = {
  ...SAMPLE_WINNIE,
  totalAccumulatedSeconds: hms(14, 31, 57),
  totalRunningSince: null,
  firstCompletedAt: "2026-10-04T08:30:00.000Z",
  challenges: SAMPLE_CHALLENGES.map(c => ({
    ...c,
    status: "won",
    count: c.target,
    runningSince: null,
    accumulatedSeconds: c.runningSince
      ? hms(3, 12, 34)
      : c.accumulatedSeconds,
  })),
};

/**
 * Frame 23c's (spec #165): the sample Winnie given up a while ago, every timer stopped as it stood, its Losses tracked as
 * the frame draws them, and Celeste with a Note, which is still read.
 */
export const GIVEN_UP_WINNIE: FixtureRunWinnie = {
  ...LOSSES_WINNIE,
  totalRunningSince: null,
  lastPlayedAt: "2026-01-01T09:30:00.000Z",
  givenUpAt: "2026-01-01T09:30:00.000Z",
  challenges: LOSSES_WINNIE.challenges.map(c => ({
    ...c,
    runningSince: null,
    note: c.game === "Celeste"
      ? "Golden strawberries only"
      : c.note,
  })),
};

/**
 * The hand-off's Briefing (frames 31c–31e, #766): line breaks and two web addresses, one in the middle of a line and one
 * at its end.
 */
export const BRIEFING = [
  "Before Saturday:",
  "1. Download all eight games and let them update.",
  "2. Make an account at https://www.speedrun.com so your times count.",
  "3. Join our Discord: https://discord.gg/kittyvsworld",
].join("\n");

/** A Briefing at the limit, 1000 characters with its line breaks (frame 31d's fourth card). */
export const BRIEFING_FULL = `${BRIEFING}\n\n${"Bring snacks, water and a lot of patience for the last boss of the night. ".repeat(20)}`
  .slice(0, 1000)
  .trimEnd()
  .padEnd(1000, "!");
