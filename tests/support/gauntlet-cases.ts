// The Gauntlet rule (spec #698) as one table of cases, as `rule-cases.ts` holds the Workspace's other rules: the server
// refuses by `shared/utils/gauntlet.ts` and the Workspace predicts by it. Both run every case here: the shared module in
// its unit test, the server in `tests/api/gauntlet-rule.test.ts`, which builds each case's Run through the routes. A
// rule changed on one side only fails the other side's test. The Reset's confirmation (#735) runs on each case's
// `reset`: the Loss that is the Reset needs it, every other Loss refuses it. In order (#739) adds its cases here.

/** A Gauntlet in the middle of a Run, and what the rule says of it. */
export interface LivesCase {
  name: string;
  lives: number;
  livesPerChallenge: boolean;
  /** Each Challenge's Losses in the Run, in list order */
  runLosses: readonly number[];
  /** The Lives left: Shared, the pool; Per Challenge, each Challenge's own, in list order */
  left: number | readonly number[];
  /** Whether the next Loss on each Challenge is the Reset, which needs the Owner's confirmation, in list order */
  reset: readonly boolean[];
  /** The lowest Lives allowed now */
  floor: number;
}

export const LIVES_CASES: readonly LivesCase[] = [
  {
    name: "Shared, 5 Lives, nothing lost yet",
    lives: 5,
    livesPerChallenge: false,
    runLosses: [0, 0, 0],
    left: 5,
    reset: [false, false, false],
    floor: 1,
  },
  {
    name: "Shared, 5 Lives, 3 lost over two Challenges",
    lives: 5,
    livesPerChallenge: false,
    runLosses: [2, 1, 0],
    left: 2,
    reset: [false, false, false],
    floor: 4,
  },
  {
    name: "Shared, 5 Lives, the last one left",
    lives: 5,
    livesPerChallenge: false,
    runLosses: [3, 1, 0],
    left: 1,
    reset: [true, true, true],
    floor: 5,
  },
  {
    name: "Shared, 1 Life, the default",
    lives: 1,
    livesPerChallenge: false,
    runLosses: [0, 0],
    left: 1,
    reset: [true, true],
    floor: 1,
  },
  {
    name: "Per Challenge, 3 Lives, nothing lost yet",
    lives: 3,
    livesPerChallenge: true,
    runLosses: [0, 0, 0],
    left: [3, 3, 3],
    reset: [false, false, false],
    floor: 1,
  },
  {
    name: "Per Challenge, 3 Lives, one Challenge on its last",
    lives: 3,
    livesPerChallenge: true,
    runLosses: [2, 1, 0],
    left: [1, 2, 3],
    reset: [true, false, false],
    floor: 3,
  },
  {
    name: "Per Challenge, 2 Lives, more lost in all than one Challenge has",
    lives: 2,
    livesPerChallenge: true,
    runLosses: [1, 1, 1],
    left: [1, 1, 1],
    reset: [true, true, true],
    floor: 2,
  },
];

/** Where a Winnie stands before a switch of its Game Mode, and whether the switch drops something. */
export interface SwitchCase {
  name: string;
  from: { gameMode: "standard" | "gauntlet"; lives: number; livesPerChallenge: boolean; runNumber: number };
  to: "standard" | "gauntlet";
  drops: boolean;
}

const GAUNTLET_AT_START = {
  gameMode: "gauntlet",
  lives: 1,
  livesPerChallenge: false,
  runNumber: 1,
} as const;

export const SWITCH_CASES: readonly SwitchCase[] = [
  {
    name: "Standard to Gauntlet",
    from: {
      gameMode: "standard",
      lives: 1,
      livesPerChallenge: false,
      runNumber: 1,
    },
    to: "gauntlet",
    drops: false,
  },
  {
    name: "a Gauntlet at its defaults in Run 1 to Standard",
    from: GAUNTLET_AT_START,
    to: "standard",
    drops: false,
  },
  {
    name: "a Gauntlet with 3 Lives to Standard",
    from: { ...GAUNTLET_AT_START, lives: 3 },
    to: "standard",
    drops: true,
  },
  {
    name: "a Gauntlet with Per Challenge to Standard",
    from: { ...GAUNTLET_AT_START, livesPerChallenge: true },
    to: "standard",
    drops: true,
  },
  {
    name: "a Gauntlet in Run 2 to Standard",
    from: { ...GAUNTLET_AT_START, runNumber: 2 },
    to: "standard",
    drops: true,
  },
  {
    name: "a Gauntlet to Gauntlet",
    from: { ...GAUNTLET_AT_START, lives: 3, runNumber: 4 },
    to: "gauntlet",
    drops: false,
  },
];
