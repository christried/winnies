// A clock a play function moves by hand, for what the app does after a wait (#453). It stands in for the real time and
// timers of a countdown: nothing runs until `advance` says that time has passed, so a story checks an exact moment, not
// a measured interval on a loaded runner.
import type { TimerClock } from "../../../app/utils/timer-clock";

/** A `TimerClock` that only `advance` moves. */
export interface FakeClock extends TimerClock {
  /**
   * Moves the time on and runs every timer that falls due on the way, in order, each at its own moment.
   *
   * @param ms how far
   */
  advance: (ms: number) => void;
}

/**
 * A clock that starts at 0.
 *
 * @returns the clock
 */
export function createFakeClock(): FakeClock {
  let time = 0;
  let nextId = 1;
  const timers = new Map<number, { at: number; run: () => void }>();

  return {
    now: () => time,
    setTimeout(run, ms) {
      const id = nextId++;
      timers.set(id, { at: time + ms, run });
      return id;
    },
    clearTimeout(handle) {
      timers.delete(handle as number);
    },
    advance(ms) {
      const target = time + ms;
      for (;;) {
        // The earliest due timer; a tie goes to the one set first (Map keeps insertion order).
        let due: [number, { at: number; run: () => void }] | undefined;
        for (const entry of timers) {
          if (entry[1].at <= target && (due === undefined || entry[1].at < due[1].at))
            due = entry;
        }
        if (due === undefined)
          break;
        timers.delete(due[0]);
        time = Math.max(time, due[1].at);
        due[1].run();
      }
      time = target;
    },
  };
}
