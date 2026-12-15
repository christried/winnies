import type { ProfileWinnie } from "./profile-winnies";
import { describe, expect, it } from "vitest";
import { filterProfileWinnies, profileViewQuery, readProfileView, sortProfileWinnies, toggleProfileState } from "./profile-view";

function winnie(id: string, fields: Partial<ProfileWinnie> = {}): ProfileWinnie {
  return {
    id,
    name: id,
    createdAt: "2026-11-01T12:00:00.000Z",
    lastPlayedAt: null,
    totalAccumulatedSeconds: 0,
    totalRunningSince: null,
    givenUpAt: null,
    wonCount: 0,
    challengeCount: 2,
    ...fields,
  };
}

const ids = (winnies: { id: string }[]) => winnies.map(w => w.id);

// Four Winnies made a day apart, played in another order, and one never played.
const PLAYED_SECOND = winnie("made first, played second", { createdAt: "2026-11-01T12:00:00.000Z", lastPlayedAt: "2026-11-20T12:00:00.000Z", totalAccumulatedSeconds: 60 });
const PLAYED_FIRST = winnie("made second, played first", { createdAt: "2026-11-02T12:00:00.000Z", lastPlayedAt: "2026-11-10T12:00:00.000Z", totalAccumulatedSeconds: 60 });
const RUNNING = winnie("made third, running", { createdAt: "2026-11-03T12:00:00.000Z", lastPlayedAt: "2026-11-05T12:00:00.000Z", totalRunningSince: "2026-11-05T12:00:00.000Z" });
const NEVER_OLD = winnie("made fourth, never played", { createdAt: "2026-11-04T12:00:00.000Z" });
const NEVER_NEW = winnie("made fifth, never played", { createdAt: "2026-11-05T12:00:00.000Z" });
const ALL = [
  NEVER_OLD,
  PLAYED_FIRST,
  RUNNING,
  NEVER_NEW,
  PLAYED_SECOND,
];

// The Profile's four sorts (spec #165 stories 108 to 116, #725).
describe("sortProfileWinnies", () => {
  it("last played, newest first, is today's order: a Running Winnie first, the never played last, newest created first", () => {
    expect(ids(sortProfileWinnies(ALL, "played-newest"))).toEqual([
      RUNNING.id,
      PLAYED_SECOND.id,
      PLAYED_FIRST.id,
      NEVER_NEW.id,
      NEVER_OLD.id,
    ]);
  });

  it("last played, oldest first: a Running Winnie last of the played, the never played still last, newest created first", () => {
    expect(ids(sortProfileWinnies(ALL, "played-oldest"))).toEqual([
      PLAYED_FIRST.id,
      PLAYED_SECOND.id,
      RUNNING.id,
      NEVER_NEW.id,
      NEVER_OLD.id,
    ]);
  });

  it("last played, oldest first, puts the one started first of two Running Winnies first", () => {
    const early = winnie("started early", { lastPlayedAt: "2026-12-05T09:00:00.000Z", totalRunningSince: "2026-12-05T09:00:00.000Z" });
    const late = winnie("started late", { lastPlayedAt: "2026-12-05T10:00:00.000Z", totalRunningSince: "2026-12-05T10:00:00.000Z" });
    expect(ids(sortProfileWinnies([late, early], "played-oldest"))).toEqual([early.id, late.id]);
  });

  it("created, newest first, whether played or not", () => {
    expect(ids(sortProfileWinnies(ALL, "created-newest"))).toEqual([
      NEVER_NEW.id,
      NEVER_OLD.id,
      RUNNING.id,
      PLAYED_FIRST.id,
      PLAYED_SECOND.id,
    ]);
  });

  it("created, oldest first, whether played or not", () => {
    expect(ids(sortProfileWinnies(ALL, "created-oldest"))).toEqual([
      PLAYED_SECOND.id,
      PLAYED_FIRST.id,
      RUNNING.id,
      NEVER_OLD.id,
      NEVER_NEW.id,
    ]);
  });

  it("leaves the list it was given as it was", () => {
    const given = [NEVER_OLD, NEVER_NEW];
    sortProfileWinnies(given, "created-newest");
    expect(ids(given)).toEqual([NEVER_OLD.id, NEVER_NEW.id]);
  });
});

// The chips: one per Winnie state, several on at once, combined with OR (#725).
describe("filterProfileWinnies", () => {
  const notStarted = winnie("not started");
  const running = winnie("running", { totalRunningSince: "2026-12-05T11:00:00.000Z" });
  const paused = winnie("paused", { totalAccumulatedSeconds: 61 });
  const givenUp = winnie("given up", { totalAccumulatedSeconds: 61, givenUpAt: "2026-12-05T11:00:00.000Z" });
  const complete = winnie("complete", { totalAccumulatedSeconds: 61, wonCount: 2 });
  const every = [
    notStarted,
    running,
    paused,
    givenUp,
    complete,
  ];

  it("shows every Winnie with no chip on", () => {
    expect(ids(filterProfileWinnies(every, []))).toEqual(ids(every));
  });

  it("shows only the Winnies in the one state that is on", () => {
    expect(ids(filterProfileWinnies(every, ["given-up"]))).toEqual([givenUp.id]);
  });

  it("shows the Winnies in any state that is on, in the order it was given", () => {
    expect(ids(filterProfileWinnies(every, ["paused", "running"]))).toEqual([running.id, paused.id]);
  });

  it("shows nothing when no Winnie is in a state that is on", () => {
    expect(filterProfileWinnies([notStarted, running], ["complete"])).toEqual([]);
  });
});

// Pressing a chip (D8): on turns off and off turns on; the states stay in the chips' order.
describe("toggleProfileState", () => {
  it("turns a state on, in the chips' order", () => {
    expect(toggleProfileState(["complete"], "running")).toEqual(["running", "complete"]);
  });

  it("turns a state off, and the last one off leaves none on, which is All", () => {
    expect(toggleProfileState(["running", "paused"], "running")).toEqual(["paused"]);
    expect(toggleProfileState(["paused"], "paused")).toEqual([]);
  });
});

// The choice lives in the address only (D10): read on every move, written as a new entry.
describe("readProfileView", () => {
  it("is the default with nothing in the address: Last played, newest first, no chip on", () => {
    expect(readProfileView({})).toEqual({ sort: "played-newest", states: [], page: 1 });
  });

  it("reads the sort and the states, the states in the chips' order", () => {
    expect(readProfileView({ sort: "created-oldest", state: "complete,running" }))
      .toEqual({
        sort: "created-oldest",
        states: ["running", "complete"],
        page: 1,
      });
  });

  it("falls back to the default sort for one it doesn't know", () => {
    expect(readProfileView({ sort: "name" }).sort).toBe("played-newest");
    expect(readProfileView({
      sort: ["created-oldest", "x"],
    }).sort).toBe("played-newest");
  });

  it("drops a state it doesn't know and a repeated one; none known is All", () => {
    expect(readProfileView({ state: "paused,sleeping,paused" }).states).toEqual(["paused"]);
    expect(readProfileView({ state: "sleeping" }).states).toEqual([]);
    expect(readProfileView({ state: null }).states).toEqual([]);
  });

  // The page sits in the address beside the sort and the filter (#824, story 27).
  it("reads the page", () => {
    expect(readProfileView({ sort: "created-oldest", page: "3" })).toEqual({
      sort: "created-oldest",
      states: [],
      page: 3,
    });
  });

  it("falls back to page 1 for a page it can't read", () => {
    for (const page of ["0", "-2", "1.5", "two", "", null])
      expect(readProfileView({ page }).page).toBe(1);
    expect(readProfileView({
      page: ["2", "3"],
    }).page).toBe(1);
  });

  it("reads a state given twice as both", () => {
    expect(readProfileView({
      state: ["given-up", "paused"],
    }).states).toEqual(["paused", "given-up"]);
  });
});

describe("profileViewQuery", () => {
  it("writes the sort and the states, and leaves the default out", () => {
    expect(profileViewQuery({}, { sort: "played-newest", states: [], page: 1 })).toEqual({});
    expect(profileViewQuery({}, {
      sort: "created-newest",
      states: ["running", "given-up"],
      page: 1,
    }))
      .toEqual({ sort: "created-newest", state: "running,given-up" });
  });

  it("writes the page, and leaves page 1 out", () => {
    expect(profileViewQuery({}, { sort: "played-newest", states: [], page: 4 })).toEqual({ page: "4" });
    expect(profileViewQuery({ page: "4" }, { sort: "played-newest", states: [], page: 1 })).toEqual({});
  });

  it("keeps what else the address holds, and takes out what the default leaves out", () => {
    expect(profileViewQuery({
      other: "1",
      sort: "created-oldest",
      state: "paused",
      page: "2",
    }, { sort: "played-newest", states: [], page: 1 }))
      .toEqual({ other: "1" });
  });

  it("reads back what it wrote", () => {
    const view = {
      sort: "played-oldest",
      states: ["not-started", "complete"],
      page: 2,
    } as const;
    expect(readProfileView(profileViewQuery({}, view))).toEqual(view);
  });
});
