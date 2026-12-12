import type { PollSnapshots } from "./shared-poll";
import type { Snapshot, SnapshotChallenge } from "./snapshot-comparison";
import { describe, expect, it } from "vitest";
import { snapshotsAfter } from "./shared-poll";
import { compareSnapshots, snapshotComparison } from "./snapshot-comparison";

const RUNNING = "2026-03-01T12:00:00.000Z";
const COMPLETED = "2026-03-01T13:00:00.000Z";

/**
 * A Challenge of a share payload: Open, never started, with a Counter at 0 of 10.
 * @param id what the comparison knows it by across snapshots
 * @param position its stored position
 * @param fields what differs from that
 * @returns the Challenge as the payload carries it
 */
function challenge(id: string, position: number, fields: Partial<SnapshotChallenge> = {}): SnapshotChallenge {
  return {
    id,
    game: `Game ${id}`,
    spec: "no hits",
    note: null,
    status: "todo",
    pinned: false,
    position,
    target: 10,
    count: 0,
    losses: 0,
    accumulatedSeconds: 0,
    runningSince: null,
    ...fields,
  };
}

/**
 * A share payload's Winnie.
 * @param challenges its Challenges
 * @param firstCompletedAt when it first became Complete
 * @returns the Winnie, named "Souls run"
 */
function snapshot(challenges: SnapshotChallenge[], firstCompletedAt: string | null = null): Snapshot {
  return { name: "Souls run", firstCompletedAt, challenges };
}

const NOTHING = {
  challenges: [],
  wons: [],
  firstCompletion: false,
  summary: null,
  briefing: null,
};

describe("compareSnapshots", () => {
  it("returns nothing for two equal snapshots", () => {
    const before = snapshot([
      challenge("a", 0),
      challenge("b", 1, { status: "won", count: 10 }),
    ]);
    const after = snapshot([
      challenge("a", 0),
      challenge("b", 1, { status: "won", count: 10 }),
    ]);

    expect(compareSnapshots(before, after)).toEqual(NOTHING);
  });

  describe("the chip of a changed Challenge", () => {
    it.each([
      [
        "Won",
        { status: "won", count: 10 },
        { status: "todo", count: 9 },
        { kind: "won" },
      ],
      [
        "Open",
        { status: "todo", count: 9 },
        { status: "won", count: 10 },
        { kind: "open" },
      ],
      [
        "a count change",
        { count: 4 },
        { count: 3 },
        { kind: "count", from: 3, to: 4 },
      ],
      [
        "a Loss recorded (#620)",
        { losses: 32 },
        { losses: 31 },
        { kind: "losses", from: 31, to: 32 },
      ],
      [
        "a Loss undone",
        { losses: 30 },
        { losses: 31 },
        { kind: "losses", from: 31, to: 30 },
      ],
      [
        "Started",
        { status: "active", runningSince: RUNNING },
        {},
        { kind: "started" },
      ],
      [
        "Paused",
        { status: "active", accumulatedSeconds: 60 },
        { status: "active", runningSince: RUNNING },
        { kind: "paused" },
      ],
    ] as const)("is %s", (_, now, was, chip) => {
      const before = snapshot([
        challenge("a", 0, was),
        challenge("b", 1),
      ]);
      const after = snapshot([
        challenge("a", 0, now),
        challenge("b", 1),
      ]);

      expect(compareSnapshots(before, after).challenges).toEqual([
        expect.objectContaining({ id: "a", kind: "changed", chip }),
      ]);
    });

    describe("of a reset Challenge Timer", () => {
      const RESTARTED = "2026-03-01T12:00:05.000Z";

      /**
       * The comparison of one Challenge between two snapshots.
       * @param was the Challenge's fields before
       * @param now its fields now
       * @returns what changed on it, or undefined for no change
       */
      function changeOf(was: Partial<SnapshotChallenge>, now: Partial<SnapshotChallenge>) {
        return compareSnapshots(snapshot([
          challenge("a", 0, was),
        ]), snapshot([
          challenge("a", 0, now),
        ])).challenges[0];
      }

      it("is Reset for a paused timer set back to zero", () => {
        expect(changeOf(
          { status: "active", accumulatedSeconds: 60 },
          { status: "active" },
        )).toEqual({
          id: "a",
          kind: "changed",
          changes: [
            { kind: "reset" },
          ],
          chip: { kind: "reset" },
        });
      });

      it("is Reset with no Paused for a running timer set back to zero, also one that never banked time", () => {
        for (const was of [
          { status: "active", runningSince: RUNNING },
          { status: "active", accumulatedSeconds: 60, runningSince: RUNNING },
        ] as const) {
          expect(changeOf(was, { status: "active" })).toEqual({
            id: "a",
            kind: "changed",
            changes: [
              { kind: "reset" },
            ],
            chip: { kind: "reset" },
          });
        }
      });

      it("is Reset with no Started for a reset followed by a start between two snapshots", () => {
        for (const was of [
          { status: "active", runningSince: RUNNING },
          { status: "active", accumulatedSeconds: 60 },
          { status: "active", accumulatedSeconds: 60, runningSince: RUNNING },
        ] as const) {
          expect(changeOf(was, { status: "active", runningSince: RESTARTED })).toEqual({
            id: "a",
            kind: "changed",
            changes: [
              { kind: "reset" },
            ],
            chip: { kind: "reset" },
          });
        }
      });

      it("is no Won and no first completion, so the Overlay plays no stamp and no moment", () => {
        const before = snapshot([
          challenge("a", 0, { status: "active", accumulatedSeconds: 60, runningSince: RUNNING }),
        ]);
        const after = snapshot([
          challenge("a", 0, { status: "active" }),
        ]);

        expect(compareSnapshots(before, after)).toEqual(expect.objectContaining({ wons: [], firstCompletion: false }));
      });

      it("knows the same start as a string and as a Date", () => {
        expect(changeOf(
          { status: "active", runningSince: RUNNING },
          {
            status: "active",
            runningSince: new Date(RUNNING),
          },
        )).toBeUndefined();
      });

      it("is the count over Reset", () => {
        expect(changeOf(
          {
            status: "active",
            count: 3,
            accumulatedSeconds: 60,
            runningSince: RUNNING,
          },
          { status: "active", count: 4 },
        )).toEqual({
          id: "a",
          kind: "changed",
          changes: [
            { kind: "count", from: 3, to: 4 },
            { kind: "reset" },
          ],
          chip: { kind: "count", from: 3, to: 4 },
        });
      });

      it("is no change for a timer at zero that stays at zero, or one that keeps running", () => {
        expect(changeOf({}, {})).toBeUndefined();
        expect(changeOf(
          { status: "active", runningSince: RUNNING },
          { status: "active", runningSince: RUNNING },
        )).toBeUndefined();
      });

      it("is Started, not Reset, for a first start", () => {
        expect(changeOf({}, { status: "active", runningSince: RUNNING })?.chip).toEqual({ kind: "started" });
      });

      it("is no Reset for a pause and a start between two snapshots, which banks time", () => {
        expect(changeOf(
          { status: "active", runningSince: RUNNING },
          { status: "active", accumulatedSeconds: 5, runningSince: RESTARTED },
        )).toBeUndefined();
      });
    });

    it("is Won over the count and the timer when the last count wins it", () => {
      const before = snapshot([
        challenge("a", 0, { status: "active", count: 9, runningSince: RUNNING }),
      ]);
      const after = snapshot([
        challenge("a", 0, { status: "won", count: 10, accumulatedSeconds: 90 }),
      ]);

      expect(compareSnapshots(before, after).challenges).toEqual([
        {
          id: "a",
          kind: "changed",
          changes: [
            { kind: "won" },
            { kind: "count", from: 9, to: 10 },
            { kind: "paused" },
          ],
          chip: { kind: "won" },
        },
      ]);
    });

    it("is Open over the count when lowering the count un-wins it", () => {
      const before = snapshot([
        challenge("a", 0, { status: "won", count: 10 }),
      ]);
      const after = snapshot([
        challenge("a", 0, { status: "todo", count: 9 }),
      ]);

      expect(compareSnapshots(before, after).challenges[0]?.chip).toEqual({ kind: "open" });
    });

    it("is the count over a Loss, and a Loss over Started", () => {
      const before = snapshot([
        challenge("a", 0, { count: 2 }),
        challenge("b", 1),
      ]);
      const after = snapshot([
        challenge("a", 0, { count: 3, losses: 1 }),
        challenge("b", 1, { status: "active", losses: 1, runningSince: RUNNING }),
      ]);

      expect(compareSnapshots(before, after).challenges).toEqual([
        {
          id: "a",
          kind: "changed",
          changes: [
            { kind: "count", from: 2, to: 3 },
            { kind: "losses", from: 0, to: 1 },
          ],
          chip: { kind: "count", from: 2, to: 3 },
        },
        {
          id: "b",
          kind: "changed",
          changes: [
            { kind: "losses", from: 0, to: 1 },
            { kind: "started" },
          ],
          chip: { kind: "losses", from: 0, to: 1 },
        },
      ]);
    });

    it("is the count over Started", () => {
      const before = snapshot([
        challenge("a", 0, { count: 2 }),
      ]);
      const after = snapshot([
        challenge("a", 0, {
          status: "active",
          count: 3,
          runningSince: RUNNING,
          game: "Elden Ring",
        }),
      ]);

      expect(compareSnapshots(before, after).challenges[0]).toEqual({
        id: "a",
        kind: "changed",
        changes: [
          { kind: "count", from: 2, to: 3 },
          { kind: "started" },
          { kind: "edited" },
        ],
        chip: { kind: "count", from: 2, to: 3 },
      });
    });

    it.each([
      [
        "the game",
        { game: "Elden Ring" },
      ],
      [
        "the Win Condition",
        { spec: "level 1" },
      ],
      [
        "the Target",
        { target: 20 },
      ],
      [
        "a new Note",
        { note: "Bleed build only." },
      ],
    ] as const)("is none for a change to %s alone, which still counts as a change", (_, now) => {
      const before = snapshot([
        challenge("a", 0),
      ]);
      const after = snapshot([
        challenge("a", 0, now),
      ]);

      expect(compareSnapshots(before, after).challenges).toEqual([
        {
          id: "a",
          kind: "changed",
          changes: [
            { kind: "edited" },
          ],
          chip: null,
        },
      ]);
    });

    it("is New for a Challenge the snapshot before did not have", () => {
      const before = snapshot([
        challenge("a", 0),
      ]);
      const after = snapshot([
        challenge("a", 0),
        challenge("b", 1),
      ]);

      expect(compareSnapshots(before, after).challenges).toEqual([
        {
          id: "b",
          kind: "new",
          changes: [],
          chip: { kind: "new" },
        },
      ]);
    });
  });

  it("reports a deleted Challenge as left, with no chip", () => {
    const before = snapshot([
      challenge("a", 0),
      challenge("b", 1),
    ]);
    const after = snapshot([
      challenge("b", 1),
    ]);

    expect(compareSnapshots(before, after)).toEqual({
      ...NOTHING,
      challenges: [
        {
          id: "a",
          kind: "left",
          changes: [],
          chip: null,
        },
      ],
    });
  });

  it("lists the changed Challenges in Workspace order, then the ones that left", () => {
    const before = snapshot([
      challenge("won", 0, { status: "won", count: 10 }),
      challenge("open", 1),
      challenge("gone", 2),
      challenge("pinned", 3, { pinned: true }),
    ]);
    const after = snapshot([
      challenge("won", 0, { status: "won", count: 10, game: "Hades" }),
      challenge("open", 1, { count: 1 }),
      challenge("pinned", 3, { pinned: true, count: 1 }),
      challenge("new", 4),
    ]);

    expect(compareSnapshots(before, after).challenges.map(change => change.id))
      .toEqual(["pinned", "open", "new", "won", "gone"]);
  });

  it.each([
    [
      "a reorder",
      [
        challenge("a", 0),
        challenge("b", 1),
      ],
      [
        challenge("a", 1),
        challenge("b", 0),
      ],
    ],
    [
      "a pin",
      [
        challenge("a", 0),
        challenge("b", 1),
      ],
      [
        challenge("a", 0),
        challenge("b", 1, { pinned: true }),
      ],
    ],
    [
      "an unpin",
      [
        challenge("a", 0, { pinned: true }),
      ],
      [
        challenge("a", 0),
      ],
    ],
  ] as const)("returns nothing for %s", (_, was, now) => {
    expect(compareSnapshots(snapshot([...was]), snapshot([...now]))).toEqual(NOTHING);
  });

  describe("the Wons", () => {
    it("lists the Challenges that became Won in Workspace order", () => {
      const before = snapshot([
        challenge("c", 0),
        challenge("a", 1, { pinned: true }),
        challenge("b", 2),
        challenge("old", 3, { status: "won", count: 10 }),
      ]);
      const after = snapshot([
        challenge("c", 0, { status: "won", count: 10 }),
        challenge("a", 1, { pinned: true, status: "won", count: 10 }),
        challenge("b", 2, { status: "won", count: 10 }),
        challenge("old", 3, { status: "won", count: 10 }),
      ]);

      expect(compareSnapshots(before, after).wons).toEqual(["c", "a", "b"]);
    });

    it("leaves out an un-win", () => {
      const before = snapshot([
        challenge("a", 0, { status: "won", count: 10 }),
      ]);
      const after = snapshot([
        challenge("a", 0, { status: "todo", count: 9 }),
      ]);

      expect(compareSnapshots(before, after).wons).toEqual([]);
    });

    // Story 94: a Challenge added and Won between two snapshots, as during an outage, is a Won like any other.
    it("lists a Challenge that was added and Won since the snapshot before, among the others in Workspace order, its chip New", () => {
      const before = snapshot([
        challenge("a", 0),
        challenge("b", 2),
      ]);
      const after = snapshot([
        challenge("a", 0, { status: "won", count: 10 }),
        challenge("added", 1, { status: "won", count: 10 }),
        challenge("b", 2, { status: "won", count: 10 }),
        challenge("added-open", 3),
      ]);

      const comparison = compareSnapshots(before, after);

      expect(comparison.wons).toEqual(["a", "added", "b"]);
      expect(comparison.challenges.find(change => change.id === "added")).toEqual({
        id: "added",
        kind: "new",
        changes: [],
        chip: { kind: "new" },
      });
    });
  });

  describe("the first completion", () => {
    it("is reported with the Won of a Challenge that was added and Won meanwhile, so its stamp comes first", () => {
      const before = snapshot([
        challenge("a", 0, { status: "won", count: 10 }),
        challenge("b", 1),
      ]);
      const after = snapshot([
        challenge("a", 0, { status: "won", count: 10 }),
        challenge("added", 2, { status: "won", count: 10 }),
      ], COMPLETED);

      expect(compareSnapshots(before, after)).toMatchObject({
        wons: ["added"],
        firstCompletion: true,
      });
    });

    it("is reported when first completed at goes from empty to set", () => {
      const before = snapshot([
        challenge("a", 0),
      ]);
      const after = snapshot([
        challenge("a", 0, { status: "won", count: 10 }),
      ], COMPLETED);

      expect(compareSnapshots(before, after)).toEqual({
        challenges: [
          expect.objectContaining({
            id: "a",
            chip: { kind: "won" },
          }),
        ],
        wons: ["a"],
        firstCompletion: true,
        summary: null,
        briefing: null,
      });
    });

    it("is not reported for a re-completion, though the win is", () => {
      const before = snapshot([
        challenge("a", 0, { status: "todo", count: 9 }),
      ], COMPLETED);
      const after = snapshot([
        challenge("a", 0, { status: "won", count: 10 }),
      ], COMPLETED);

      expect(compareSnapshots(before, after)).toEqual({
        challenges: [
          expect.objectContaining({
            id: "a",
            chip: { kind: "won" },
          }),
        ],
        wons: ["a"],
        firstCompletion: false,
        summary: null,
        briefing: null,
      });
    });
  });

  it("catches up after an outage on everything since the last good snapshot before it", () => {
    let snapshots: PollSnapshots<Snapshot> = {
      snapshot: snapshot([
        challenge("a", 0, { count: 3 }),
        challenge("b", 1),
        challenge("c", 2),
      ]),
      previous: undefined,
    };
    // Reconnecting: the Owner counts on a, wins b and deletes c, and no poll sees it.
    snapshots = snapshotsAfter(snapshots, { kind: "failure" });
    snapshots = snapshotsAfter(snapshots, { kind: "failure" });
    snapshots = snapshotsAfter(snapshots, {
      kind: "answer",
      at: 0,
      data: snapshot([
        challenge("a", 0, { count: 5 }),
        challenge("b", 1, { status: "won", count: 10 }),
      ]),
    });

    expect(compareSnapshots(snapshots.previous!, snapshots.snapshot)).toEqual({
      challenges: [
        expect.objectContaining({
          id: "a",
          chip: { kind: "count", from: 3, to: 5 },
        }),
        expect.objectContaining({
          id: "b",
          chip: { kind: "won" },
        }),
        expect.objectContaining({ id: "c", kind: "left" }),
      ],
      wons: ["b"],
      firstCompletion: false,
      summary: null,
      briefing: null,
    });
  });

  it("catches up after an outage on a Challenge Timer reset since the last good snapshot before it", () => {
    let snapshots: PollSnapshots<Snapshot> = {
      snapshot: snapshot([
        challenge("a", 0, { status: "active", runningSince: RUNNING }),
        challenge("b", 1, { status: "active", accumulatedSeconds: 60 }),
      ]),
      previous: undefined,
    };
    // Reconnecting: the Owner resets the running a and the paused b, and no poll sees it.
    snapshots = snapshotsAfter(snapshots, { kind: "failure" });
    snapshots = snapshotsAfter(snapshots, {
      kind: "answer",
      at: 0,
      data: snapshot([
        challenge("a", 0, { status: "active" }),
        challenge("b", 1, { status: "active" }),
      ]),
    });

    expect(compareSnapshots(snapshots.previous!, snapshots.snapshot).challenges).toEqual([
      expect.objectContaining({
        id: "a",
        chip: { kind: "reset" },
      }),
      expect.objectContaining({
        id: "b",
        chip: { kind: "reset" },
      }),
    ]);
  });

  it("returns nothing for a renamed Winnie", () => {
    const before = snapshot([
      challenge("a", 0),
    ]);
    const after = {
      ...snapshot([
        challenge("a", 0),
      ]),
      name: "Souls run, again",
    };

    expect(compareSnapshots(before, after)).toEqual(NOTHING);
  });

  /**
   * A Challenge as a snapshot with Players on carries it (#685), All or not.
   * @param c the Challenge
   * @param allPlayers whether the whole team plays it
   * @returns it, with its All
   */
  const withAll = (c: SnapshotChallenge, allPlayers: boolean) => ({ ...c, allPlayers });

  it("returns nothing for a change of Players: who plays what, All and the team itself get no highlight (#685)", () => {
    const chris = {
      id: "p1",
      name: "Chris",
      colour: 0,
      initials: "C",
    };
    const lars = {
      id: "p2",
      name: "Lars",
      colour: 1,
      initials: "L",
    };
    const before = {
      ...snapshot([
        withAll(challenge("a", 0), false),
        withAll(challenge("b", 1), true),
      ]),
      players: [chris],
      assignments: [
        { challengeId: "a", playerId: "p1" },
      ],
    };
    const after = {
      ...snapshot([
        withAll(challenge("a", 0), true),
        withAll(challenge("b", 1), false),
      ]),
      players: [
        { ...chris, name: "Christian" },
        lars,
      ],
      assignments: [
        { challengeId: "b", playerId: "p2" },
      ],
    };

    expect(compareSnapshots(before, after)).toEqual(NOTHING);
  });
});

// The Shared View's rows, its live region and its Back live banner each ask about the same two snapshots.
describe("compareSnapshots and the Winnie state (spec #165, #723)", () => {
  const GIVEN_UP = "2026-03-01T14:00:00.000Z";
  const stopped = [
    challenge("a", 0, { accumulatedSeconds: 120 }),
  ];
  const given = (givenUpAt: string | null): Snapshot => ({
    ...snapshot(stopped),
    givenUpAt,
  });

  it("gives the summary the chip Given up when the Winnie is given up", () => {
    expect(compareSnapshots(given(null), given(GIVEN_UP))).toEqual({
      ...NOTHING,
      summary: { kind: "givenUp" },
    });
  });

  it("gives the summary the chip Paused when the Winnie is picked up again", () => {
    expect(compareSnapshots(given(GIVEN_UP), given(null))).toEqual({
      ...NOTHING,
      summary: { kind: "paused" },
    });
  });

  it("gives the summary no chip while the Winnie stays Given up, or stays not Given up", () => {
    expect(compareSnapshots(given(GIVEN_UP), given(GIVEN_UP)).summary).toBeNull();
    expect(compareSnapshots(given(null), given(null)).summary).toBeNull();
    // A snapshot that does not carry the moment (the Landing's example run) reads as not Given up.
    expect(compareSnapshots(snapshot(stopped), snapshot(stopped)).summary).toBeNull();
  });

  it("gives up a running Winnie: the row that stops is Paused, and the summary says Given up", () => {
    const comparison = compareSnapshots(
      {
        ...snapshot([
          challenge("a", 0, { runningSince: RUNNING }),
        ]),
        givenUpAt: null,
      },
      {
        ...snapshot([
          challenge("a", 0, { accumulatedSeconds: 60 }),
        ]),
        givenUpAt: GIVEN_UP,
      },
    );

    expect(comparison.challenges[0]?.chip).toEqual({ kind: "paused" });
    expect(comparison.summary).toEqual({ kind: "givenUp" });
  });
});

// The Shared View's Briefing card (#766, spec #763): a changed or new Briefing is highlighted, a removed one goes.
describe("compareSnapshots and the Briefing (#766)", () => {
  const rows = [
    challenge("a", 0),
  ];
  const briefed = (briefing: string | null | undefined): Snapshot => ({
    ...snapshot(rows),
    briefing,
  });

  it("reports a changed Briefing", () => {
    expect(compareSnapshots(briefed("Download it all."), briefed("Download it all first."))).toEqual({
      ...NOTHING,
      briefing: "changed",
    });
  });

  it("reports a new Briefing", () => {
    expect(compareSnapshots(briefed(null), briefed("Download it all.")).briefing).toBe("new");
  });

  it("reports a removed Briefing", () => {
    expect(compareSnapshots(briefed("Download it all."), briefed(null)).briefing).toBe("removed");
  });

  it("reports nothing for a Briefing that stays as it was, or stays none", () => {
    expect(compareSnapshots(briefed("Download it all."), briefed("Download it all.")).briefing).toBeNull();
    expect(compareSnapshots(briefed(null), briefed(null)).briefing).toBeNull();
    // A snapshot that does not carry it (the Landing's example run, the Overlay) reads as none.
    expect(compareSnapshots(briefed(undefined), briefed(undefined)).briefing).toBeNull();
  });

  it("reports a changed Briefing beside a Challenge's change", () => {
    const comparison = compareSnapshots(briefed("Download it all."), {
      ...snapshot([
        challenge("a", 0, { count: 1 }),
      ]),
      briefing: "Download it all first.",
    });

    expect(comparison.briefing).toBe("changed");
    expect(comparison.challenges[0]?.chip).toEqual({ kind: "count", from: 0, to: 1 });
  });
});

describe("snapshotComparison", () => {
  const before = snapshot([
    challenge("a", 0),
  ]);
  const after = snapshot([
    challenge("a", 0, { count: 1 }),
  ]);

  it("answers as compareSnapshots does", () => {
    expect(snapshotComparison(before, after)).toEqual(compareSnapshots(before, after));
  });

  it("compares a pair of snapshots once, however many ask", () => {
    expect(snapshotComparison(before, after)).toBe(snapshotComparison(before, after));
  });

  it("compares again when either snapshot is another one", () => {
    const later = snapshot([
      challenge("a", 0, { count: 2 }),
    ]);

    expect(snapshotComparison(before, later).challenges[0]).toMatchObject({
      chip: { kind: "count", from: 0, to: 2 },
    });
    expect(snapshotComparison(after, later).challenges[0]).toMatchObject({
      chip: { kind: "count", from: 1, to: 2 },
    });
    expect(snapshotComparison(before, after).challenges[0]).toMatchObject({
      chip: { kind: "count", from: 0, to: 1 },
    });
  });
});

describe("compareSnapshots and a Gauntlet's Reset (spec #698, #737)", () => {
  const run = (runNumber: number, challenges: SnapshotChallenge[]): Snapshot => ({
    ...snapshot(challenges),
    runNumber,
  });

  it("takes a Reset as one change: the summary's chip with the new Run, and no row of its own", () => {
    const before = run(4, [
      challenge("a", 0, {
        status: "won",
        count: 10,
        losses: 2,
        accumulatedSeconds: 600,
      }),
      challenge("b", 1, { losses: 3, runningSince: RUNNING }),
    ]);
    const after = run(5, [
      challenge("a", 0, { count: 0, losses: 2, accumulatedSeconds: 600 }),
      challenge("b", 1, { losses: 4, accumulatedSeconds: 300 }),
    ]);

    expect(compareSnapshots(before, after)).toEqual({
      ...NOTHING,
      summary: { kind: "run", run: 5 },
    });
  });

  it("still names a Challenge added or deleted with the Reset", () => {
    const comparison = compareSnapshots(
      run(4, [
        challenge("a", 0),
        challenge("b", 1),
      ]),
      run(5, [
        challenge("a", 0),
        challenge("c", 2),
      ]),
    );

    expect(comparison.challenges.map(change => [change.id, change.kind])).toEqual([
      ["c", "new"],
      ["b", "left"],
    ]);
    expect(comparison.summary).toEqual({ kind: "run", run: 5 });
  });

  it("is no Reset while the Run stays, nor for a Standard Winnie's snapshot, which carries no Run", () => {
    const rows = [
      challenge("a", 0, { losses: 1 }),
    ];
    expect(compareSnapshots(run(4, []), run(4, rows)).summary).toBeNull();
    expect(compareSnapshots(snapshot([]), snapshot(rows)).summary).toBeNull();
  });
});
