// The clock of the app's timers that a component test moves by hand. Explicit imports only, so a node test runs it.

/**
 * The time a countdown or a wait reads and the timers it sets: a toast's (#453), a hold's (#507) and Winniebert's
 * cheer. The app's is the browser's; a component test hands in one it moves by hand, so a countdown can be checked at an exact
 * moment without waiting for it.
 */
export interface TimerClock {
  /** The time in milliseconds; only differences between two readings mean anything. */
  now: () => number;
  /** Calls `run` once after `ms`; answers what `clearTimeout` takes. */
  setTimeout: (run: () => void, ms: number) => unknown;
  /** Cancels a call `setTimeout` set; a no-op for `undefined` or one that has run. */
  clearTimeout: (handle: unknown) => void;
}

/** The browser's own clock: what each of them uses unless something provides another. */
export const realTimerClock: TimerClock = {
  /**
   * The browser's time.
   * @returns the high-resolution time in milliseconds
   */
  now: () => performance.now(),
  /**
   * The browser's timer.
   * @param run what to call
   * @param ms how long to wait
   * @returns the handle to cancel it with
   */
  setTimeout: (run, ms) => setTimeout(run, ms),
  /**
   * Cancels a browser timer.
   * @param handle what `setTimeout` answered
   * @returns nothing
   */
  clearTimeout: handle => clearTimeout(handle as ReturnType<typeof setTimeout> | undefined),
};
