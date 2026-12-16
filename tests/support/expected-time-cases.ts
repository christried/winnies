// A Variant's Expected time per Unit and whether it is Countable (ADR 0016, #838), as one table of cases, as
// `rule-cases.ts` holds the Workspace's rules. The server reads them in SQL (`countingTimes` and `expectedTimeOf` in
// `server/db/queries/time-checks.ts`), the panel in the shared functions (`unitsOf`, `medianPerUnit`, `isCountable` in
// `shared/utils/expected-time.ts`). Both run every case: the shared functions in their unit tests, the server in
// `tests/api/expected-time-per-unit.test.ts`. A rule changed on one side only fails the other side's test.

/** A Won Challenge whose time an Admin let count, as it stood at its Time check. */
export interface CountedChallenge {
  /** Its time in seconds. */
  seconds: number;
  /** Its Counter's Target; 0 for no Counter. */
  target: number;
  /** Its Counter's count, at or over its Target: the Challenge is Won. */
  count: number;
}

/** A Variant's counted times and an Admin's Countable choice, and what its Expected time and Countable are then. */
export interface ExpectedTimeCase {
  name: string;
  counted: readonly CountedChallenge[];
  /** The Admin's Countable choice; null for none. */
  choice: boolean | null;
  /** The median of its counted times per Unit, in seconds; null for none. */
  medianSeconds: number | null;
  countable: boolean;
}

/**
 * A counted time of a Challenge without a Counter.
 * @param seconds its time
 * @returns the Challenge
 */
export function plain(seconds: number): CountedChallenge {
  return { seconds, target: 0, count: 0 };
}

/**
 * A counted time of a Challenge with a Counter.
 * @param seconds its time
 * @param target the Counter's Target
 * @param count its count, the Target unless it went past it
 * @returns the Challenge
 */
export function counted(seconds: number, target: number, count = target): CountedChallenge {
  return { seconds, target, count };
}

export const EXPECTED_TIME_CASES: readonly ExpectedTimeCase[] = [
  {
    name: "none counted: no median, and not Countable",
    counted: [],
    choice: null,
    medianSeconds: null,
    countable: false,
  },
  {
    name: "without Counters: the median of the times, as before, and not Countable",
    counted: [
      plain(3600),
      plain(5400),
      plain(1800),
    ],
    choice: null,
    medianSeconds: 3600,
    countable: false,
  },
  {
    name: "with Counters of other Targets: the median per Unit, and Countable",
    // 1200, 1400 and 1500 per Unit
    counted: [
      counted(1200, 1),
      counted(4200, 3),
      counted(3000, 2),
    ],
    choice: null,
    medianSeconds: 1400,
    countable: true,
  },
  {
    name: "a Counter past its Target: its Overshoot counts as Units",
    // 6000 over 5 Units, not over its Target of 3
    counted: [
      counted(6000, 3, 5),
    ],
    choice: null,
    medianSeconds: 1200,
    countable: true,
  },
  {
    name: "an even number: the mean of the middle two per Unit, rounded to the second; one Counter makes it Countable",
    // 333.33… and 1001 per Unit: 667.17
    counted: [
      counted(1000, 3),
      plain(1001),
    ],
    choice: null,
    medianSeconds: 667,
    countable: true,
  },
  {
    name: "an Admin's choice of not Countable holds over a Counter, and the median stays per Unit",
    counted: [
      counted(3600, 2),
      plain(2400),
    ],
    choice: false,
    medianSeconds: 2100,
    countable: false,
  },
  {
    name: "an Admin's choice of Countable holds without a Counter",
    counted: [
      plain(2400),
    ],
    choice: true,
    medianSeconds: 2400,
    countable: true,
  },
];
