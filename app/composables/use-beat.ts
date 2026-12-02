import type { ClockBeat, SurfaceClock } from "./use-surface-clock";
// The scoped beat (#326, #409, #429): a component's subscription to its surface clock's beat, which ends with the
// component. A beat moves something, so it is never heard in a hidden tab, nor on the tick that catches up when the tab
// comes back: that tick carries every boundary crossed while nobody looked (`SurfaceClock.hidden`). Vue is imported
// explicitly, as `use-surface-clock.ts` does, so the node tests load this file.
import { onBeforeUnmount, onMounted } from "vue";
import { useSurfaceClock } from "./use-surface-clock";

/** What a beat listener hears: the beat the tick crossed and the clock's reading at it. */
export type BeatListener = (beat: ClockBeat, now: number) => void;

/**
 * Listens to a clock's beat while the tab is shown.
 *
 * @param clock the surface clock
 * @param listener called on every tick of a shown tab
 * @returns the unsubscribe
 */
export function subscribeBeat(clock: SurfaceClock, listener: BeatListener): () => void {
  return clock.onBeat((beat, now) => {
    if (!clock.hidden.value)
      listener(beat, now);
  });
}

/**
 * Listens to the surface clock's beat from the component's mount to its unmount, never on the server. Call it in a
 * component's `<script setup>`.
 *
 * @param listener called on every tick while the tab is shown, after the clock's `now` and `beat` are set
 */
export function useBeat(listener: BeatListener): void {
  const clock = useSurfaceClock();
  let unsubscribe: (() => void) | null = null;
  onMounted(() => {
    unsubscribe = subscribeBeat(clock, listener);
  });
  onBeforeUnmount(() => {
    unsubscribe?.();
    unsubscribe = null;
  });
}
