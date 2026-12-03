import type { WonMotion } from "./win-motion";
import { describe, expect, it, vi } from "vitest";
import { playWon } from "./win-motion";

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
