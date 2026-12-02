import type { ClockBeat } from "./use-surface-clock";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeVisibility } from "../../tests/support/fake-clock";
import { subscribeBeat } from "./use-beat";
import { createSurfaceClock } from "./use-surface-clock";

// The scoped beat (#409, #429) on a real clock, driven by fake timers and a tab the test hides.
function setup() {
  vi.setSystemTime(new Date("2026-11-12T12:00:00.000Z"));
  const visibility = fakeVisibility();
  const clock = createSurfaceClock({
    source: {
      now: () => Date.now(),
    },
    visibility,
  });
  const beats: ClockBeat[] = [];
  const stop = subscribeBeat(clock, beat => beats.push(beat));
  clock.start();
  return { clock, visibility, beats, stop };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("a beat listener", () => {
  it("hears every beat of a shown tab", () => {
    const { clock, beats } = setup();

    vi.advanceTimersByTime(60_000);

    expect(beats).toHaveLength(60);
    expect(beats.at(-1)).toBe("min");
    clock.stop();
  });

  it("hears nothing while the tab is hidden, nor the tick that catches up on its return", () => {
    const { clock, visibility, beats } = setup();
    vi.advanceTimersByTime(2000);
    visibility.set(true);

    vi.advanceTimersByTime(5000);
    vi.setSystemTime(new Date("2026-11-12T13:00:10.500Z"));
    visibility.set(false);
    expect(beats).toEqual([
      "sec",
      "sec",
    ]);

    vi.advanceTimersByTime(500);
    expect(beats).toEqual([
      "sec",
      "sec",
      "sec",
    ]);
    clock.stop();
  });

  it("hears nothing more once it unsubscribed", () => {
    const { clock, beats, stop } = setup();
    vi.advanceTimersByTime(1000);

    stop();
    vi.advanceTimersByTime(5000);

    expect(beats).toHaveLength(1);
    clock.stop();
  });
});
