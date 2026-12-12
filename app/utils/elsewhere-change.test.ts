import type { Snapshot, SnapshotChallenge } from "./snapshot-comparison";
import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { changeElsewhere, elsewhereSentence } from "./elsewhere-change";

/**
 * A Challenge as the Workspace shows it: Open, never started, with a Counter at 87 of 120.
 * @param id what the comparison knows it by
 * @param position its stored position
 * @param fields what differs from that
 * @returns the Challenge as both sides of the comparison carry it
 */
function challenge(id: string, position: number, fields: Partial<SnapshotChallenge> = {}): SnapshotChallenge {
  return {
    id,
    game: `Game ${id}`,
    spec: "",
    note: null,
    status: "todo",
    pinned: false,
    position,
    target: 120,
    count: 87,
    losses: 0,
    accumulatedSeconds: 0,
    runningSince: null,
    ...fields,
  };
}

function winnie(challenges: SnapshotChallenge[], fields: Partial<Snapshot> = {}): Snapshot {
  return {
    name: "Souls run",
    firstCompletedAt: null,
    challenges,
    ...fields,
  };
}

const SHOWN = winnie([
  challenge("a", 0, { game: "Super Mario 64" }),
  challenge("b", 1, { game: "Celeste", target: 0, count: 0 }),
  challenge("c", 2, { game: "Hades", target: 0, count: 0 }),
]);

/**
 * The shown Winnie with one Challenge changed.
 * @param id the Challenge
 * @param fields its changed fields
 * @returns the answer
 */
function changed(id: string, fields: Partial<SnapshotChallenge>): Snapshot {
  return {
    ...SHOWN,
    challenges: SHOWN.challenges.map(c => c.id === id
      ? {
          ...c,
          ...fields,
        }
      : c),
  };
}

describe("changeElsewhere", () => {
  it("is nothing when the answer holds what the Workspace shows: this device's own changes are already in it", () => {
    expect(changeElsewhere(SHOWN, structuredClone(SHOWN))).toBeNull();
  });

  it("is nothing for a rename of the Winnie or a reorder: they show without a highlight", () => {
    const reordered = winnie([
      challenge("a", 2, { game: "Super Mario 64" }),
      challenge("b", 0, { game: "Celeste", target: 0, count: 0 }),
      challenge("c", 1, { game: "Hades", target: 0, count: 0 }),
    ], { name: "Renamed elsewhere" });

    expect(changeElsewhere(SHOWN, reordered)).toBeNull();
  });

  it("rings a Counter step with its chip and leaves the summary alone: the progress is the same", () => {
    const change = changeElsewhere(SHOWN, changed("a", { count: 88 }));

    expect(change).toMatchObject({
      rows: [
        {
          id: "a",
          chip: { kind: "count", from: 87, to: 88 },
        },
      ],
      wons: [],
      summary: false,
      firstCompletion: false,
      givenUp: false,
    });
  });

  it("rings a Won row and the summary, and names the Won for its moment", () => {
    const change = changeElsewhere(SHOWN, changed("b", { status: "won" }));

    expect(change).toMatchObject({
      rows: [
        {
          id: "b",
          chip: { kind: "won" },
        },
      ],
      wons: ["b"],
      summary: true,
    });
  });

  it("rings the summary for a Challenge added or deleted elsewhere: the progress counts it", () => {
    const added = changeElsewhere(SHOWN, winnie([
      ...SHOWN.challenges,
      challenge("d", 3),
    ]));
    const deleted = changeElsewhere(SHOWN, winnie(SHOWN.challenges.slice(0, 2)));

    expect(added).toMatchObject({
      rows: [
        {
          id: "d",
          chip: { kind: "new" },
        },
      ],
      summary: true,
    });
    expect(deleted).toMatchObject({ rows: [], summary: true });
  });

  it("rings the summary alone for a give up and a pick up elsewhere (#722): no row changed, so nothing is said", () => {
    const given = { ...SHOWN, givenUpAt: "2026-03-01T12:00:00.000Z" };
    const gaveUp = changeElsewhere({ ...SHOWN, givenUpAt: null }, given);
    const pickedUp = changeElsewhere(given, { ...SHOWN, givenUpAt: null });

    expect(gaveUp).toMatchObject({ rows: [], summary: true });
    expect(pickedUp).toMatchObject({ rows: [], summary: true });
    expect(elsewhereSentence(translatorFor("en"), gaveUp!, given)).toBeNull();
  });

  it("names a give up elsewhere for its moment (C06), and neither a pick up nor any other change", () => {
    const given = { ...SHOWN, givenUpAt: "2026-03-01T12:00:00.000Z" };

    expect(changeElsewhere({ ...SHOWN, givenUpAt: null }, given)?.givenUp).toBe(true);
    expect(changeElsewhere(given, { ...SHOWN, givenUpAt: null })?.givenUp).toBe(false);
    expect(changeElsewhere(SHOWN, changed("b", { status: "won" }))?.givenUp).toBe(false);
  });

  it("is the first completion when the answer set first completed at", () => {
    const before = winnie([
      challenge("a", 0),
    ]);
    const complete = winnie([
      challenge("a", 0, { status: "won", count: 120 }),
    ], { firstCompletedAt: "2026-03-01T12:00:00.000Z" });

    expect(changeElsewhere(before, complete)?.firstCompletion).toBe(true);
  });

  it("is no first completion again after an un-win and a second Complete: first completed at stays set", () => {
    const at = "2026-03-01T12:00:00.000Z";
    const unwon = winnie([
      challenge("a", 0),
    ], { firstCompletedAt: at });
    const again = winnie([
      challenge("a", 0, { status: "won", count: 120 }),
    ], { firstCompletedAt: at });

    expect(changeElsewhere(unwon, again)?.firstCompletion).toBe(false);
  });
});

describe("elsewhereSentence", () => {
  const en = translatorFor("en");
  const de = translatorFor("de");

  it("says a Counter step with the Challenge's count of its Target", () => {
    const answer = changed("a", { count: 88 });

    expect(elsewhereSentence(en, changeElsewhere(SHOWN, answer)!, answer))
      .toBe("Changed on another device: Super Mario 64, 88 of 120.");
    expect(elsewhereSentence(de, changeElsewhere(SHOWN, answer)!, answer))
      .toBe("Auf einem anderen Gerät geändert: Super Mario 64, 88 von 120.");
  });

  it("says any other change of a row with the Winnie's Won Challenges of all of them", () => {
    const answer = changed("b", { status: "won" });

    expect(elsewhereSentence(en, changeElsewhere(SHOWN, answer)!, answer))
      .toBe("Changed on another device: Celeste, 1 of 3.");
  });

  it("names the topmost changed row when several changed at once", () => {
    const answer = {
      ...SHOWN,
      challenges: SHOWN.challenges.map(c => c.id === "c"
        ? { ...c, runningSince: "2026-03-01T12:00:00.000Z" }
        : c.id === "a"
          ? { ...c, losses: 1 }
          : c),
    };

    expect(elsewhereSentence(en, changeElsewhere(SHOWN, answer)!, answer))
      .toBe("Changed on another device: Super Mario 64, 0 of 3.");
  });

  it("says nothing when no row changed, as for a Challenge deleted elsewhere", () => {
    const answer = winnie(SHOWN.challenges.slice(0, 2));

    expect(elsewhereSentence(en, changeElsewhere(SHOWN, answer)!, answer)).toBeNull();
  });
});
