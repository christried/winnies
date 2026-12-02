// The invented data the run's stories render (spec #406): the handoff's sample Winnie "Kitty vs. the world" with its eight
// Challenges (README § Sample data), and frame 03's Winnie without any. The first ticket that needed them made this file
// (#414); later ones extend it. The shell's data stays in `shell-fixtures.ts`, which this file builds on, so the nav of a
// run frame shows the same Owner and Winnies as the shell's stories. Every name here is made up.

import type { AddChallengeBody } from "../../app/utils/add-challenge-form";
import type { ChallengeStatus } from "../../shared/constants";
import type { FixtureWinnie } from "./shell-fixtures";
import { CURRENT_WINNIE, WINNIES } from "./shell-fixtures";

/**
 * A Challenge as `/api/winnies/:id` sends it (the store's `FixtureChallenge`), with ISO timestamps. Spelled out here: the
 * stories' type check cannot read the store.
 */
export interface FixtureChallenge {
  id: string;
  winnieId: string;
  game: string;
  spec: string;
  status: ChallengeStatus;
  pinned: boolean;
  position: number;
  target: number;
  count: number;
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
  shareSlug: "10000000-0000-4000-8000-000000000006",
  playersOn: false,
  totalAccumulatedSeconds: 0,
  totalRunningSince: null,
  firstCompletedAt: null,
  createdAt: MADE,
  updatedAt: MADE,
  challenges: [],
};

/** The Owner's Winnies with frame 03's on top, newest first as the store keeps them. */
export const RUN_WINNIES: readonly FixtureWinnie[] = [
  EMPTY_WINNIE,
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
    status: "todo",
    pinned: false,
    position: n,
    target: 0,
    count: 0,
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

/** Frame 04's Winnie (`04-mid-run-*.jpg`): its Total Timer runs, and so does Elden Ring's Challenge Timer. */
export const SAMPLE_WINNIE: FixtureRunWinnie = {
  ...CURRENT_WINNIE,
  totalAccumulatedSeconds: hms(14, 32, 7),
  totalRunningSince: RUNNING_SINCE,
  firstCompletedAt: null,
  challenges: [...SAMPLE_CHALLENGES],
};

/** Frame 05's Winnie (`05-everything-paused-*.jpg`): the same Winnie Paused, so no Challenge Timer runs either. */
export const PAUSED_WINNIE: FixtureRunWinnie = {
  ...SAMPLE_WINNIE,
  totalRunningSince: null,
  challenges: SAMPLE_CHALLENGES.map(c => ({ ...c, runningSince: null })),
};
