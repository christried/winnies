import type { WonMotion } from "./win-motion";
import { describe, expect, it, vi } from "vitest";
import { countedChallenge, nextCount } from "#shared/utils/counter";
import { playWon, winsByCount } from "./win-motion";

// The engine's own recipes are tested by R1; here a hand-made spy stands in for them, so what is pinned is C01's start
// and how long the row waits before it leaves. The travel that follows is `row-travel.ts`'s.

const JELLY = 700;

function rig({ cel = true } = {}) {
  const calls: string[] = [];
  const m = {
    won: vi.fn((..._a: unknown[]) => {
      calls.push("won");
    }),
    wait: vi.fn(async (_ms: number) => {
      calls.push("wait");
    }),
    on: vi.fn((tier: string) => tier === "cel"
      ? cel
      : true),
    T: vi.fn(() => ({
      D: { jelly: JELLY },
    })),
  } as unknown as WonMotion;
  return { m, calls };
}

const mid = { name: "mid" } as unknown as HTMLElement;
const face = { name: "face" } as unknown as HTMLElement;

describe("playWon", () => {
  it("plays C01 on the row's mid and Face, then waits", async () => {
    const r = rig();
    await playWon(r.m, mid, face);
    expect(r.calls).toEqual(["won", "wait"]);
    expect(r.m.won).toHaveBeenCalledWith(mid, face, false);
  });

  it("waits 0.9 of the jelly, so the row leaves as the squash ends", async () => {
    const r = rig();
    await playWon(r.m, mid, face);
    expect(r.m.wait).toHaveBeenCalledWith(JELLY * 0.9);
  });

  it("does not wait when the celebratory tier is off", async () => {
    const r = rig({ cel: false });
    await playWon(r.m, mid, face);
    expect(r.m.wait).toHaveBeenCalledWith(0);
  });
});

describe("winsByCount", () => {
  // A Counter of 19, as Cuphead's: what a step or a typed count does by the count rule, and whether C01 plays for it.
  const counter = (count: number, status: "todo" | "active" | "won" = "active") => ({
    count,
    target: 19,
    status,
    runningSince: null,
  });
  const step = (shown: ReturnType<typeof counter>, delta: 1 | -1) => countedChallenge(shown, nextCount(shown, delta));

  it("plays C01 on the + that reaches the Target", () => {
    const shown = counter(18);
    expect(winsByCount(shown, step(shown, 1))).toBe(true);
  });

  it("plays C01 on a typed count that reaches the Target or goes past it", () => {
    expect(winsByCount(counter(12), countedChallenge(counter(12), 19))).toBe(true);
    expect(winsByCount(counter(12, "todo"), countedChallenge(counter(12, "todo"), 25))).toBe(true);
  });

  it("plays nothing on a + past the Target", () => {
    const shown = counter(19, "won");
    expect(winsByCount(shown, step(shown, 1))).toBe(false);
  });

  it("plays nothing on a count that stays Won, also at a Target the Win toggle reached", () => {
    expect(winsByCount(counter(25, "won"), countedChallenge(counter(25, "won"), 19))).toBe(false);
    expect(winsByCount(counter(19, "won"), countedChallenge(counter(19, "won"), 19))).toBe(false);
  });

  it("plays nothing below the Target or on the − that un-wins", () => {
    const below = counter(12);
    expect(winsByCount(below, step(below, 1))).toBe(false);
    const won = counter(19, "won");
    expect(winsByCount(won, step(won, -1))).toBe(false);
  });
});
