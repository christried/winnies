import type { ExampleChange, ExampleRunState } from "../utils/example-run";
import { onBeforeUnmount, onMounted, ref, shallowRef } from "vue";
import { EXAMPLE_LEAD_MS, EXAMPLE_SCRIPT, exampleRunAfter, exampleRunSample, exampleRunStep } from "../utils/example-run";
import { useSurfaceClock } from "./use-surface-clock";

// The Landing's example run, played (#462, #463, spec #456): the thin part around `utils/example-run.ts`, which holds
// every rule. This file holds the one state the three parts show, plays the script's next step on a beat of the surface
// clock while Autoplay is on, takes a visitor's toggles, and resets to the sample with S06. Nothing is fetched and
// nothing is stored: a reload starts the sample again.
// Vue and the modules are imported explicitly, as `use-row-travel.ts` does, so a story can import this file.

/** How long after Autoplay is switched back on the script's next step plays (the prototype's `onAuto`, 900 ms). */
const RESUME_MS = 1_000;
/** How long after Replay demo the script's first step plays (the prototype's `onReplay`, 1500 ms). */
const REPLAY_MS = 1_500;

const second = (ms: number) => Math.floor(ms / 1_000);

/** What the run plays around a reset. */
export interface ExampleRunMoments {
  /**
   * S06: the rows leave, `swap` puts the sample in, the rows come back. Settles once the swap is done; under reduced
   * motion it swaps at once. Without it the data swaps.
   */
  reset?: (swap: () => void) => Promise<void>;
}

/**
 * Holds the example's state and plays its script on the surface clock.
 *
 * @param moments what plays around a reset, the script's or Replay demo's
 * @returns `state`, the one state every part reads; `autoplay`, whether the script plays; `setAutoplay`, the Autoplay
 * switch; `drive`, a toggle pressed by hand, which switches Autoplay off; and `replay`, Replay demo
 */
export function useExampleRun(moments: ExampleRunMoments = {}) {
  const clock = useSurfaceClock();
  // The clock's first reading rides the server's payload, so the server and the browser start the same sample.
  const state = shallowRef<ExampleRunState>(exampleRunSample(clock.now.value));
  const autoplay = ref(true);
  /** When the script's next step is due, in the clock's milliseconds. */
  let due = clock.now.value + EXAMPLE_LEAD_MS;
  /** A reset's S06 is playing: no step plays and no press is taken until the rows are back. */
  let resetting = false;

  /**
   * Plays a reset's moment around its swap.
   * @param swap puts the sample in
   */
  async function reset(swap: () => void) {
    resetting = true;
    try {
      await (moments.reset ?? (async (s: () => void) => s()))(swap);
    }
    finally {
      resetting = false;
    }
  }

  /**
   * Plays the script's next step now; its reset with S06.
   * @param now the clock's reading
   */
  function step(now: number) {
    const { change } = EXAMPLE_SCRIPT[state.value.step % EXAMPLE_SCRIPT.length]!;
    if (change.kind !== "reset") {
      const played = exampleRunStep(state.value, now);
      state.value = played.state;
      due = now + played.wait;
      return;
    }
    void reset(() => {
      const played = exampleRunStep(state.value, clock.now.value);
      state.value = played.state;
      due = clock.now.value + played.wait;
    });
  }

  let stop: (() => void) | undefined;
  onMounted(() => {
    // The run starts in the browser: the server's render is not the moment the sample shows.
    due = clock.now.value + EXAMPLE_LEAD_MS;
    stop = clock.onBeat((_beat, now) => {
      // By the second: a beat lands a few milliseconds before or after its second.
      if (!autoplay.value || resetting || second(now) < second(due))
        return;
      step(now);
    });
  });
  onBeforeUnmount(() => stop?.());

  /**
   * Switches Autoplay. Off, the script stops where it is; running Challenge Timers run on, as a Winnie's do. On, the
   * script goes on from the state as it stands.
   * @param on whether the script plays
   */
  function setAutoplay(on: boolean) {
    autoplay.value = on;
    if (on)
      due = clock.now.value + RESUME_MS;
  }

  return {
    state,
    autoplay,
    setAutoplay,
    /**
     * A toggle pressed by hand: the change is made now, at the surface clock's latest reading, and Autoplay goes off, so
     * the script does not fight the visitor. The script's place is kept for when Autoplay comes back on.
     * @param change what the toggle asks for
     */
    drive(change: ExampleChange) {
      if (resetting)
        return;
      if (autoplay.value)
        setAutoplay(false);
      state.value = exampleRunAfter(state.value, change, clock.now.value);
    },
    /**
     * Replay demo: back to the sample with S06, and Autoplay on, so the example plays from its start again.
     * @returns when the rows are back
     */
    async replay() {
      if (resetting)
        return;
      await reset(() => {
        state.value = exampleRunAfter(state.value, { kind: "reset" }, clock.now.value);
      });
      autoplay.value = true;
      due = clock.now.value + REPLAY_MS;
    },
  };
}
