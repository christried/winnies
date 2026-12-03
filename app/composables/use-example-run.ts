import type { ExampleChange, ExampleRunState } from "../utils/example-run";
import { onBeforeUnmount, onMounted, ref, shallowRef } from "vue";
import { EXAMPLE_LEAD_MS, exampleRunAfter, exampleRunSample, exampleRunStep } from "../utils/example-run";
import { useSurfaceClock } from "./use-surface-clock";

// The Landing's example run, played (#462, spec #456): the thin part around `utils/example-run.ts`, which holds every
// rule. This file holds the one state the three parts show, and plays the script's next step on a beat of the surface
// clock while Autoplay is on. Nothing is fetched and nothing is stored: a reload starts the sample again.
// Vue and the modules are imported explicitly, as `use-row-travel.ts` does, so a story can import this file.

/** How long after Autoplay is switched back on the script's next step plays (the prototype's `onAuto`, 900 ms). */
const RESUME_MS = 1_000;

const second = (ms: number) => Math.floor(ms / 1_000);

/**
 * Holds the example's state and plays its script on the surface clock.
 *
 * @returns `state`, the one state every part reads; `autoplay`, whether the script plays; `setAutoplay`, the Autoplay
 * switch; and `apply`, which makes a change at the clock's time: the script's steps go through the same function a
 * toggle pressed by hand does (#463)
 */
export function useExampleRun() {
  const clock = useSurfaceClock();
  // The clock's first reading rides the server's payload, so the server and the browser start the same sample.
  const state = shallowRef<ExampleRunState>(exampleRunSample(clock.now.value));
  const autoplay = ref(true);
  /** When the script's next step is due, in the clock's milliseconds. */
  let due = clock.now.value + EXAMPLE_LEAD_MS;

  let stop: (() => void) | undefined;
  onMounted(() => {
    // The run starts in the browser: the server's render is not the moment the sample shows.
    due = clock.now.value + EXAMPLE_LEAD_MS;
    stop = clock.onBeat((_beat, now) => {
      // By the second: a beat lands a few milliseconds before or after its second.
      if (!autoplay.value || second(now) < second(due))
        return;
      const played = exampleRunStep(state.value, now);
      state.value = played.state;
      due = now + played.wait;
    });
  });
  onBeforeUnmount(() => stop?.());

  return {
    state,
    autoplay,
    /**
     * Switches Autoplay. Off, the script stops where it is; running Challenge Timers run on, as a Winnie's do. On, the
     * script goes on from the state as it stands.
     * @param on whether the script plays
     */
    setAutoplay(on: boolean) {
      autoplay.value = on;
      if (on)
        due = clock.now.value + RESUME_MS;
    },
    /**
     * Makes a change to the state now, at the surface clock's latest reading.
     * @param change what happens
     */
    apply(change: ExampleChange) {
      state.value = exampleRunAfter(state.value, change, clock.now.value);
    },
  };
}
