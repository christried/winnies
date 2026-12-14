// What the Shared View's stories render (#435, spec #432): the run's invented Winnies (`run-fixtures.ts`) as a Share Link's
// snapshot carries them, `/api/share/:code`'s allow-listed fields and nothing of the Owner (#184). Every name is made up.
import type { Placement, Winner } from "../../app/utils/players";
import type { SharedChallenge, SharedWinnie } from "../../app/utils/shared-view";
import type { FixtureChallenge, FixtureRunWinnie } from "./run-fixtures";
import { initials } from "../../shared/utils/initials";
import { COMPLETE_WINNIE, GIVEN_UP_WINNIE, LONG_WINNIE, LOSSES_WINNIE, OVERSHOOT_WINNIE, PAUSED_WINNIE, SAMPLE_WINNIE } from "./run-fixtures";

/**
 * A Challenge as the snapshot carries it.
 * @param c the run's fixture
 * @returns its shared fields
 */
export function sharedChallenge(c: FixtureChallenge): SharedChallenge {
  return {
    id: c.id,
    game: c.game,
    spec: c.spec,
    note: c.note,
    status: c.status,
    pinned: c.pinned,
    position: c.position,
    target: c.target,
    count: c.count,
    losses: c.losses,
    accumulatedSeconds: c.accumulatedSeconds,
    runningSince: c.runningSince,
  };
}

/**
 * A Winnie as the snapshot carries it.
 * @param w the run's fixture
 * @returns its shared fields
 */
export function sharedWinnie(w: FixtureRunWinnie): SharedWinnie {
  return {
    name: w.name,
    trackLosses: w.trackLosses,
    briefing: w.briefing ?? null,
    totalAccumulatedSeconds: w.totalAccumulatedSeconds,
    totalRunningSince: w.totalRunningSince,
    givenUpAt: w.givenUpAt,
    firstCompletedAt: w.firstCompletedAt,
    createdAt: w.createdAt,
    challenges: w.challenges.map(sharedChallenge),
  };
}

/** Frame 17b's Winnie: the handoff's "Kitty vs. the world", running, 3 / 8 Won, Elden Ring Pinned and running. */
export const SHARED_SAMPLE = sharedWinnie(SAMPLE_WINNIE);
/** The sample Winnie paused. */
export const SHARED_PAUSED = sharedWinnie(PAUSED_WINNIE);
/** The losses Winnie Given up (spec #165): every timer stopped, the moment stored. */
export const SHARED_GIVEN_UP = sharedWinnie(GIVEN_UP_WINNIE);
/** The sample Winnie Complete. */
export const SHARED_COMPLETE = sharedWinnie(COMPLETE_WINNIE);
/** Frame 07a on the Shared View (#621): Super Mario 64 past its Target, Tetris Effect at its Target. */
export const SHARED_OVERSHOOT = sharedWinnie(OVERSHOOT_WINNIE);

/** Frame 17h's Winnie: made the same day as the sample, never started, with no Challenges. */
export const SHARED_EMPTY: SharedWinnie = {
  ...SHARED_SAMPLE,
  name: "Speedrun Saturday",
  totalAccumulatedSeconds: 0,
  totalRunningSince: null,
  challenges: [],
};
/** The sample Winnie with a 30-character name and two Challenges of 80-character games and Variants. */
export const SHARED_LONG = sharedWinnie(LONG_WINNIE);

/**
 * The next snapshot of a Winnie, with one Challenge changed.
 * @param w the snapshot before
 * @param game the game of the Challenge that changed
 * @param fields what changed on it
 * @returns the new snapshot
 */
export function changed(w: SharedWinnie, game: string, fields: Partial<SharedChallenge>): SharedWinnie {
  return {
    ...w,
    challenges: w.challenges.map(c => c.game === game
      ? {
          ...c,
          ...fields,
        }
      : c),
  };
}

/**
 * The sample with Notes on two of its Challenges (frame 09b; the notes are SharedViewP6's `NOTES`), one of them with a
 * line break.
 */
export const SHARED_NOTES: SharedWinnie = changed(
  changed(SHARED_SAMPLE, "Elden Ring", { note: "Bleed build only. Chat voted no Mimic Tear either,\nso it’s just me and my ego." }),
  "Super Mario 64",
  { note: "BLJs allowed. Save-state cheese is not." },
);

/**
 * Frame 06a on the Shared View (#620, SharedViewP6.dc.html): the sample tracks Losses, 31 on Elden Ring, 22 on Celeste
 * and 17 on Hades, 0 on the rest, with Super Mario 64 past its Target (132 / 120), so one row holds its Losses beside an
 * Overshoot.
 */
export const SHARED_LOSSES: SharedWinnie = changed(sharedWinnie(LOSSES_WINNIE), "Super Mario 64", { status: "won", count: 132 });
/** The same Winnie with Track losses switched off: its counts are kept, and nothing shows them. */
export const SHARED_LOSSES_OFF: SharedWinnie = { ...SHARED_LOSSES, trackLosses: false };

/** The team of frame 30g (#685), in the order added: two share the initials BO and tell apart by colour. */
export const SHARED_PLAYERS: NonNullable<SharedWinnie["players"]> = [
  {
    id: "p-chris",
    name: "Chris",
    initials: "C",
    colour: 0,
  },
  {
    id: "p-lars",
    name: "Lars",
    initials: "L",
    colour: 1,
  },
  {
    id: "p-tom",
    name: "Big Tom",
    initials: "BT",
    colour: 2,
  },
  {
    id: "p-steffi",
    name: "Steffi",
    initials: "S",
    colour: 3,
  },
  {
    id: "p-mia",
    name: "Mia Sophie",
    initials: "MS",
    colour: 4,
  },
  {
    id: "p-max",
    name: "Max",
    initials: "M",
    colour: 5,
  },
  {
    id: "p-ben",
    name: "Ben Okafor",
    initials: "BO",
    colour: 8,
  },
  {
    id: "p-bea",
    name: "Bea Ortiz",
    initials: "BO",
    colour: 9,
  },
];

/**
 * Who plays a Challenge of the sample, by game and names.
 * @param game the Challenge's game
 * @param names its Players, in the order they were put on
 * @returns the assignments
 */
function playing(game: string, names: string[]): Placement[] {
  const challengeId = SHARED_SAMPLE.challenges.find(c => c.game === game)!.id;
  return names.map(name => ({ challengeId, playerId: SHARED_PLAYERS.find(p => p.name === name)!.id }));
}

/**
 * Frame 30g's Winnie (#685): the sample with Players on. Lars on Elden Ring; six on Super Mario 64, so its chips overlap;
 * All on Cuphead; Ben and Bea on Celeste; a stale assignment on Won Hades, which shows no chips.
 */
export const SHARED_TEAM: SharedWinnie = {
  ...SHARED_SAMPLE,
  challenges: SHARED_SAMPLE.challenges.map(c => ({ ...c, allPlayers: c.game === "Cuphead" })),
  players: SHARED_PLAYERS,
  assignments: [
    ...playing("Elden Ring", ["Lars"]),
    ...playing("Super Mario 64", [
      "Chris",
      "Big Tom",
      "Steffi",
      "Mia Sophie",
      "Max",
      "Lars",
    ]),
    ...playing("Celeste", ["Ben Okafor", "Bea Ortiz"]),
    ...playing("Hades", ["Chris"]),
  ],
};

/**
 * One Won Challenge's record of winners, as the snapshot carries it (#799).
 * @param game the Challenge's game
 * @param who each Winner's name at the Won and their id, or null for a Player since removed
 * @param all whether All won it
 * @returns the Winners, in the record's order
 */
function won(game: string, who: [string, string | null][], all = false): Winner[] {
  const challengeId = SHARED_SAMPLE.challenges.find(c => c.game === game)!.id;
  return who.map(([name, playerId]) => ({
    challengeId,
    playerId,
    name,
    initials: initials(name),
    all,
  }));
}

/**
 * Frame 30g's Winnie with its Won Challenges' Winners (#799): Hollow Knight won by Lars, Big Tom while he was Tom, and
 * Ömer, since removed; Hades by All, while the team was Chris, Lars, Tom and Ömer, though Chris's stale assignment is
 * still there; Tetris Effect by six, whose chips overlap.
 */
export const SHARED_WINNERS: SharedWinnie = {
  ...SHARED_TEAM,
  winners: [
    ...won("Hollow Knight", [
      ["Lars", "p-lars"],
      ["Tom", "p-tom"],
      ["Ömer", null],
    ]),
    ...won("Hades", [
      ["Chris", "p-chris"],
      ["Lars", "p-lars"],
      ["Tom", "p-tom"],
      ["Ömer", null],
    ], true),
    ...won("Tetris Effect", [
      ["Chris", "p-chris"],
      ["Big Tom", "p-tom"],
      ["Steffi", "p-steffi"],
      ["Mia Sophie", "p-mia"],
      ["Max", "p-max"],
      ["Lars", "p-lars"],
    ]),
  ],
};

/** Frame 25h's moment: the stories' clock, which stands still at the run fixtures' start. */
const NOW = Date.parse("2026-01-01T09:59:50.000Z");

/**
 * The sample as a Gauntlet (spec #698, #737; frame 25h "During a Run"): Run 4 of 5 Shared Lives, 3 left, 1:31:40 into the
 * Run; Elden Ring has lost 2 in it and 9 in all, Celeste 2 in all; each Challenge 10 minutes into the Run, Elden Ring 41:20.
 */
export const SHARED_GAUNTLET: SharedWinnie = {
  ...SHARED_SAMPLE,
  gameMode: "gauntlet",
  lives: 5,
  livesPerChallenge: false,
  runNumber: 4,
  runStartSeconds: SHARED_SAMPLE.totalAccumulatedSeconds - 5500,
  runPlayed: true,
  lastReset: { endedRun: 3, game: "Celeste", endedAt: "2026-01-01T08:00:00.000Z" },
  challenges: SHARED_SAMPLE.challenges.map(c => c.game === "Elden Ring"
    ? {
        ...c,
        losses: 9,
        runLosses: 2,
        runStartSeconds: c.accumulatedSeconds - 2480,
      }
    : {
        ...c,
        losses: c.game === "Celeste"
          ? 2
          : 0,
        runLosses: 0,
        runStartSeconds: Math.max(0, c.accumulatedSeconds - 600),
      }),
};

/** The same Gauntlet with 3 Lives Per Challenge: Elden Ring has 1 left, the rest all 3. */
export const SHARED_GAUNTLET_PER_CHALLENGE: SharedWinnie = { ...SHARED_GAUNTLET, lives: 3, livesPerChallenge: true };

/**
 * Frame 25h's Reset: Elden Ring took Run 4's last Life some seconds before the clock, Run 5 has begun, every Challenge
 * Open, its Counter at 0, its timer paused and its Run's time and Losses at 0, the totals kept, the Total Timer running.
 * @param secondsAgo how long before the clock the Reset was
 * @returns the snapshot
 */
export function sharedReset(secondsAgo: number): SharedWinnie {
  return {
    ...SHARED_GAUNTLET,
    runNumber: 5,
    runStartSeconds: SHARED_SAMPLE.totalAccumulatedSeconds - secondsAgo,
    runPlayed: false,
    lastReset: {
      endedRun: 4,
      game: "Elden Ring",
      endedAt: new Date(NOW - secondsAgo * 1000).toISOString(),
    },
    challenges: SHARED_GAUNTLET.challenges.map(c => ({
      ...c,
      status: c.status === "won"
        ? "todo"
        : c.status,
      count: 0,
      runningSince: null,
      runLosses: 0,
      runStartSeconds: c.accumulatedSeconds,
      losses: c.game === "Elden Ring"
        ? 10
        : c.losses,
    })),
  };
}
