import type { PreviewWinnie } from "./preview";
import { describe, expect, it } from "vitest";
import { winnieState } from "../../../shared/utils/winnie-state";
import { challengeRowLook } from "../challenge-row";
import { colourDemo } from "./colour-demo";

// The preview's colour demo (#830, spec #807 stories 21 to 24): what the preview draws for a few seconds after a change
// of palette or colour.

const AT = new Date("2026-12-16T10:00:00.000Z");

/**
 * A Challenge of the previewed Winnie, made up.
 * @param id its id
 * @param position its stored position
 * @param more what differs from an open, unstarted one
 * @returns the Challenge, as the snapshot carries it
 */
function challenge(id: string, position: number, more: Partial<PreviewWinnie["challenges"][number]> = {}): PreviewWinnie["challenges"][number] {
  return {
    id,
    game: id,
    status: "todo",
    pinned: false,
    count: 0,
    target: 0,
    losses: 0,
    accumulatedSeconds: 0,
    runningSince: null,
    position,
    ...more,
  };
}

/**
 * A paused Winnie with these Challenges.
 * @param challenges its Challenges
 * @returns the Winnie, as the snapshot carries it
 */
function paused(challenges: PreviewWinnie["challenges"]): PreviewWinnie {
  return {
    name: "Kitty vs. the world",
    totalAccumulatedSeconds: 600,
    totalRunningSince: null,
    givenUpAt: null,
    challenges,
  };
}

/**
 * The ids of a Winnie's running Challenges.
 * @param winnie the Winnie the preview draws
 * @returns their ids, in its order
 */
const runningIds = (winnie: PreviewWinnie) => winnie.challenges.filter(c => challengeRowLook(c).state === "running").map(c => c.id);

describe("the preview's colour demo", () => {
  it("runs a Paused Winnie and its first Open Challenge, in the Overlay's order, from where its timers stand", () => {
    const winnie = paused([
      challenge("won", 0, { status: "won" }),
      challenge("second", 2, { accumulatedSeconds: 90 }),
      challenge("first", 1, { accumulatedSeconds: 30 }),
      challenge("pinned", 3, { pinned: true }),
    ]);
    const demo = colourDemo(winnie, AT);
    expect(winnieState(demo)).toBe("running");
    expect(runningIds(demo)).toEqual(["pinned"]);
    expect(demo.totalAccumulatedSeconds).toBe(600);
    expect(demo.totalRunningSince).toBe(AT.toISOString());

    const unpinned = colourDemo(paused(winnie.challenges.filter(c => c.id !== "pinned")), AT);
    expect(runningIds(unpinned)).toEqual(["first"]);
    expect(unpinned.challenges.find(c => c.id === "first")!.accumulatedSeconds).toBe(30);
  });

  it("runs the first Challenge of a Complete Winnie, open again", () => {
    const winnie = paused([
      challenge("b", 1, { status: "won" }),
      challenge("a", 0, { status: "won", accumulatedSeconds: 45 }),
    ]);
    const demo = colourDemo(winnie, AT);
    expect(winnieState(demo)).toBe("running");
    expect(runningIds(demo)).toEqual(["a"]);
    expect(demo.challenges.find(c => c.id === "b")!.status).toBe("won");
  });

  it("runs a Given up Winnie too, and keeps a Running one's timers", () => {
    const since = "2026-12-16T09:00:00.000Z";
    const winnie = {
      ...paused([
        challenge("a", 0, { status: "active", runningSince: since }),
        challenge("b", 1),
      ]),
      totalRunningSince: since,
    };
    expect(colourDemo(winnie, AT)).toEqual(winnie);
    const givenUp = {
      ...paused(winnie.challenges),
      givenUpAt: since,
    };
    expect(winnieState(colourDemo(givenUp, AT))).toBe("running");
  });

  it("leaves a Winnie without Challenges as it is, and the snapshot untouched", () => {
    const empty = paused([]);
    expect(colourDemo(empty, AT)).toBe(empty);
    const winnie = paused([
      challenge("a", 0),
    ]);
    const before = structuredClone(winnie);
    colourDemo(winnie, AT);
    expect(winnie).toEqual(before);
  });
});
