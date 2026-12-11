import type { Snapshot, SnapshotChallenge } from "./snapshot-comparison";
import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { chipWords, rowHighlights } from "./change-highlight";
import { compareSnapshots } from "./snapshot-comparison";

const RUNNING = "2026-03-01T12:00:00.000Z";

/**
 * A Challenge of a share payload: Open, never started, with a Counter at 87 of 120.
 * @param id what the comparison knows it by across snapshots
 * @param position its stored position
 * @param fields what differs from that
 * @returns the Challenge as the payload carries it
 */
function challenge(id: string, position: number, fields: Partial<SnapshotChallenge> = {}): SnapshotChallenge {
  return {
    id,
    game: `Game ${id}`,
    spec: "All stars",
    note: null,
    status: "todo",
    pinned: false,
    position,
    target: 120,
    count: 87,
    losses: 31,
    accumulatedSeconds: 0,
    runningSince: null,
    ...fields,
  };
}

/**
 * The highlights between two lists of Challenges of one Winnie.
 * @param before the Challenges before
 * @param after the Challenges now
 * @param language the Viewer's language, English by default
 * @returns the highlighted rows, each with its chip's words
 */
function highlights(before: SnapshotChallenge[], after: SnapshotChallenge[], language: "en" | "de" = "en") {
  const winnie = (challenges: SnapshotChallenge[]): Snapshot => ({ name: "Souls run", firstCompletedAt: null, challenges });
  const t = translatorFor(language);
  return rowHighlights(compareSnapshots(winnie(before), winnie(after)))
    .map(({ id, chip }) => ({ id, chip: chip && chipWords(t, chip) }));
}

describe("rowHighlights", () => {
  it("highlights a Counter step with its old and new count", () => {
    expect(highlights([
      challenge("a", 0),
    ], [
      challenge("a", 0, { count: 88 }),
    ]))
      .toEqual([
        { id: "a", chip: "87 → 88" },
      ]);
  });

  it("highlights a recorded and an undone Loss with the old and new Losses (#620)", () => {
    expect(highlights([
      challenge("a", 0),
      challenge("b", 1),
      challenge("c", 2, { losses: 0 }),
    ], [
      challenge("a", 0, { losses: 32 }),
      challenge("b", 1, { losses: 30 }),
      challenge("c", 2, { losses: 1 }),
    ]))
      .toEqual([
        { id: "a", chip: "31 → 32 losses" },
        { id: "b", chip: "31 → 30 losses" },
        { id: "c", chip: "0 → 1 loss" },
      ]);
  });

  it("says Won for a Challenge that became Won, also when its count stepped to its Target", () => {
    expect(highlights([
      challenge("a", 0, { runningSince: RUNNING }),
    ], [
      challenge("a", 0, { status: "won", count: 120, accumulatedSeconds: 60 }),
    ]))
      .toEqual([
        { id: "a", chip: "Won" },
      ]);
  });

  it("says Open for a Challenge that is no longer Won", () => {
    expect(highlights([
      challenge("a", 0, { status: "won", count: 120 }),
    ], [
      challenge("a", 0, { count: 119 }),
    ]))
      .toEqual([
        { id: "a", chip: "Open" },
      ]);
  });

  it("says Started for a Challenge Timer that started and Paused for one that stopped", () => {
    expect(highlights([
      challenge("a", 0),
    ], [
      challenge("a", 0, { runningSince: RUNNING }),
    ]))
      .toEqual([
        { id: "a", chip: "Started" },
      ]);
    expect(highlights([
      challenge("a", 0, { runningSince: RUNNING }),
    ], [
      challenge("a", 0, { accumulatedSeconds: 60 }),
    ]))
      .toEqual([
        { id: "a", chip: "Paused" },
      ]);
  });

  it("says Reset for a Challenge Timer set back to zero, running or paused, and not Paused", () => {
    expect(highlights([
      challenge("a", 0, { runningSince: RUNNING }),
      challenge("b", 1, { accumulatedSeconds: 60 }),
    ], [
      challenge("a", 0),
      challenge("b", 1),
    ]))
      .toEqual([
        { id: "a", chip: "Reset" },
        { id: "b", chip: "Reset" },
      ]);
  });

  it("shows only the count's chip on a row whose count changed and that paused", () => {
    expect(highlights(
      [
        challenge("a", 0, { runningSince: RUNNING }),
      ],
      [
        challenge("a", 0, { count: 90, accumulatedSeconds: 60 }),
      ],
    )).toEqual([
      { id: "a", chip: "87 → 90" },
    ]);
  });

  it("rings an edit of the game, the Win Condition or the Target with no chip", () => {
    expect(highlights([
      challenge("a", 0),
    ], [
      challenge("a", 0, { game: "Super Mario 64" }),
    ]))
      .toEqual([
        { id: "a", chip: null },
      ]);
    expect(highlights([
      challenge("a", 0),
    ], [
      challenge("a", 0, { spec: "120 stars" }),
    ]))
      .toEqual([
        { id: "a", chip: null },
      ]);
    expect(highlights([
      challenge("a", 0),
    ], [
      challenge("a", 0, { target: 70 }),
    ]))
      .toEqual([
        { id: "a", chip: null },
      ]);
  });

  it("says New for a new Challenge", () => {
    expect(highlights([
      challenge("a", 0),
    ], [
      challenge("a", 0),
      challenge("b", 1),
    ]))
      .toEqual([
        { id: "b", chip: "New" },
      ]);
  });

  it("highlights nothing for a deleted Challenge, a reorder, a pin or an unchanged snapshot", () => {
    expect(highlights([
      challenge("a", 0),
      challenge("b", 1),
    ], [
      challenge("b", 1),
    ])).toEqual([]);
    expect(highlights([
      challenge("a", 0),
      challenge("b", 1),
    ], [
      challenge("a", 1),
      challenge("b", 0),
    ])).toEqual([]);
    expect(highlights([
      challenge("a", 0),
    ], [
      challenge("a", 0, { pinned: true }),
    ])).toEqual([]);
    expect(highlights([
      challenge("a", 0),
    ], [
      challenge("a", 0),
    ])).toEqual([]);
  });

  it("words the chips in the Viewer's German, the count's arrow as it is", () => {
    expect(highlights([
      challenge("a", 0, { runningSince: RUNNING }),
      challenge("b", 1),
      challenge("c", 2, { status: "won", count: 120 }),
      challenge("e", 4),
      challenge("f", 5, { losses: 0 }),
    ], [
      challenge("a", 0, { status: "won", count: 120, accumulatedSeconds: 60 }),
      challenge("b", 1, { count: 88 }),
      challenge("c", 2, { count: 119 }),
      challenge("d", 3),
      challenge("e", 4, { losses: 32 }),
      challenge("f", 5, { losses: 1 }),
    ], "de"))
      .toEqual([
        { id: "b", chip: "87 → 88" },
        { id: "c", chip: "Offen" },
        { id: "d", chip: "Neu" },
        { id: "e", chip: "31 → 32 Niederlagen" },
        { id: "f", chip: "0 → 1 Niederlage" },
        { id: "a", chip: "Gewonnen" },
      ]);
  });
});

describe("chipWords for the summary (spec #165, #723)", () => {
  it.each([
    ["en", "givenUp", "Given up"],
    ["en", "paused", "Paused"],
    ["de", "givenUp", "Aufgegeben"],
    ["de", "paused", "Pausiert"],
  ] as const)("in %s words %s as %s", (language, kind, words) => {
    expect(chipWords(translatorFor(language), { kind })).toBe(words);
  });
});

describe("chipWords for a Gauntlet's Reset (spec #698, #737)", () => {
  it.each(["en", "de"] as const)("in %s names the new Run", (language) => {
    expect(chipWords(translatorFor(language), { kind: "run", run: 5 })).toBe("Run 5");
  });
});
