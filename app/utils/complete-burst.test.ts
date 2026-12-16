import type { CompleteBurstMotion } from "./complete-burst";
import { describe, expect, it, vi } from "vitest";
import { playCompleteBurst } from "./complete-burst";

// The engine's own recipes are tested by R1; here a hand-made spy stands in for them, so what is pinned is C02's order:
// the area waits folded while the completing row travels, then the burst plays.

const TRAVEL = 560;

function rig({ cel = true } = {}) {
  const calls: string[] = [];
  const unfurl = {
    pause: vi.fn(() => calls.push("hold unfurl")),
    play: vi.fn(() => calls.push("unfurl")),
    cancel: vi.fn(() => calls.push("drop unfurl")),
  };
  const m = {
    unfurl: vi.fn(() => {
      calls.push("start unfurl");
      return cel
        ? unfurl
        : null;
    }),
    doneRise: vi.fn(() => {
      calls.push("start rise");
      return cel
        ? unfurl
        : null;
    }),
    rain: vi.fn(() => calls.push("rain")),
    wait: vi.fn(async () => {
      calls.push("wait");
    }),
    on: vi.fn((tier: string) => tier === "cel"
      ? cel
      : true),
    T: vi.fn(() => ({
      D: { travel: TRAVEL },
    })),
  } as unknown as CompleteBurstMotion;
  const celebrate = vi.fn(() => calls.push("celebrate"));
  return { m, calls, unfurl, celebrate };
}

const area = { name: "area" } as unknown as HTMLElement;

describe("playCompleteBurst", () => {
  it("rains 24 particles on a phone, half the desktop's 48 (04-motion-and-sound.md, December 2026)", async () => {
    const r = rig();
    await playCompleteBurst(r.m, {
      area,
      celebrate: r.celebrate,
      shown: () => true,
      phone: true,
    });
    expect(r.m.rain).toHaveBeenCalledWith("cel", { n: 24 });
  });

  it("holds the area folded while the row travels, then unfurls it, rains and has the summary celebrate", async () => {
    const r = rig();
    await playCompleteBurst(r.m, {
      area,
      celebrate: r.celebrate,
      shown: () => true,
    });
    expect(r.calls).toEqual([
      "start unfurl",
      "hold unfurl",
      "wait",
      "unfurl",
      "rain",
      "celebrate",
    ]);
    expect(r.m.unfurl).toHaveBeenCalledWith(area);
    expect(r.m.rain).toHaveBeenCalledWith("cel");
  });

  it("waits 1.3 travels, as the prototype does after a Won that moved the row", async () => {
    const r = rig();
    await playCompleteBurst(r.m, {
      area,
      celebrate: r.celebrate,
      shown: () => true,
    });
    expect(r.m.wait).toHaveBeenCalledWith(TRAVEL * 1.3);
  });

  it("does not wait when the celebratory tier is off, and still asks the summary (its recipes gate themselves)", async () => {
    const r = rig({ cel: false });
    await playCompleteBurst(r.m, {
      area,
      celebrate: r.celebrate,
      shown: () => true,
    });
    expect(r.m.wait).toHaveBeenCalledWith(0);
    expect(r.celebrate).toHaveBeenCalledTimes(1);
  });

  it("plays nothing more when the Winnie is no longer shown after the wait, and lets the area go", async () => {
    const r = rig();
    await playCompleteBurst(r.m, {
      area,
      celebrate: r.celebrate,
      shown: () => false,
    });
    expect(r.calls).toEqual([
      "start unfurl",
      "hold unfurl",
      "wait",
      "drop unfurl",
    ]);
  });

  it("in Minimal holds the done card while the row travels, then has it rise, with no rain and no celebration (spec #653)", async () => {
    const r = rig();
    await playCompleteBurst(r.m, {
      area,
      celebrate: r.celebrate,
      shown: () => true,
      minimal: true,
    });
    expect(r.calls).toEqual([
      "start rise",
      "hold unfurl",
      "wait",
      "unfurl",
    ]);
    expect(r.m.doneRise).toHaveBeenCalledWith(area);
    expect(r.m.unfurl).not.toHaveBeenCalled();
    expect(r.m.rain).not.toHaveBeenCalled();
    expect(r.celebrate).not.toHaveBeenCalled();
  });
});
