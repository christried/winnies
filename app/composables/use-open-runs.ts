import type { InjectionKey } from "vue";

/** Opens Runs (#736) for the shown Gauntlet. */
export type OpenRuns = () => void;

const OPEN_RUNS_KEY: InjectionKey<OpenRuns> = Symbol("open-runs");

/**
 * The Workspace hands its one Runs dialog to what opens it: the Run chip on the card, the Winnie menu's Runs and the
 * Reset's note (spec #698, frame 25g).
 * @param open opens the dialog
 */
export function provideOpenRuns(open: OpenRuns) {
  provide(OPEN_RUNS_KEY, open);
}

/**
 * What a Run chip, a menu item or the Reset's note calls to open Runs.
 * @returns the function that opens the dialog; without a Workspace above it, a no-op
 */
export function useOpenRuns(): OpenRuns {
  return inject(OPEN_RUNS_KEY, () => {});
}
