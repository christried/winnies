import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { fakeVisibility } from "../../tests/support/fake-clock";
import { createExampleRun } from "./use-example-run";
import { createSurfaceClock } from "./use-surface-clock";

// The example run's player (#462, #463) on a real surface clock, driven by fake timers. The clock's `now` is the reading
// of its latest beat, so a wait must count from a beat and not from that reading: these pin that the sample, or the
// visitor's state, shows for the whole wait before the script plays on.

const START = new Date("2026-11-12T12:00:00.000Z").getTime();
const won = (run: ReturnType<typeof createExampleRun>, id: string) => run.state.value.winnie.challenges.find(c => c.id === id)!.status === "won";
/**
 * Whether the script's first step has played: Fortnite has started.
 * @param run the player
 * @returns true once Fortnite's timer runs
 */
const firstStepPlayed = (run: ReturnType<typeof createExampleRun>) => run.state.value.winnie.challenges.find(c => c.id === "fortnite")!.runningSince !== null;

/**
 * A started clock and a player on it.
 * @param served when the server rendered the page: the clock's first reading, which rides the payload
 * @returns the clock and the player
 */
function setup(served = START) {
  vi.setSystemTime(START);
  const clock = createSurfaceClock({
    source: {
      now: () => Date.now(),
    },
    now: ref(served),
    visibility: fakeVisibility(),
  });
  const run = createExampleRun(clock);
  // As on the page: the example mounts before the layout, which starts the clock.
  run.start();
  clock.start();
  return { clock, run };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("the example run's waits", () => {
  it("shows the sample for the lead after the page is up, however long ago the server rendered it", () => {
    const { clock, run } = setup(START - 2_500);

    vi.advanceTimersByTime(2_999);
    expect(run.state.value.step).toBe(0);
    expect(firstStepPlayed(run)).toBe(false);

    vi.advanceTimersByTime(1_001);
    expect(firstStepPlayed(run)).toBe(true);
    clock.stop();
  });

  it("after Replay demo, shows the sample a second at least before the script's first step", async () => {
    const { clock, run } = setup();
    run.drive({ kind: "win", id: "pratfall" });
    // Late in a second: the clock's latest reading is almost a second old.
    vi.advanceTimersByTime(4_950);

    await run.replay();
    expect(run.autoplay.value).toBe(true);
    expect(won(run, "pratfall")).toBe(false);
    vi.advanceTimersByTime(1_000);
    expect(firstStepPlayed(run)).toBe(false);

    vi.advanceTimersByTime(1_000);
    expect(firstStepPlayed(run)).toBe(true);
    clock.stop();
  });

  it("after Autoplay is switched back on, holds the state a second at least before the next step", () => {
    const { clock, run } = setup();
    run.setAutoplay(false);
    vi.advanceTimersByTime(4_950);

    run.setAutoplay(true);
    vi.advanceTimersByTime(1_000);
    expect(firstStepPlayed(run)).toBe(false);

    vi.advanceTimersByTime(1_000);
    expect(firstStepPlayed(run)).toBe(true);
    clock.stop();
  });
});
