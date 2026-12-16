import type { InjectionKey } from "vue";
import type { TimerClock } from "./timer-clock";
import { realTimerClock } from "./timer-clock";

/** The three variants of a toast: the icon, the live-region role and the time it stays. */
export type ToastKind = "success" | "info" | "error";

/** Milliseconds before a toast dismisses itself; null stays until dismissed. Today's values (use-toast.ts before #315). */
export const TOAST_TTL: Record<ToastKind, number | null> = { success: 4000, info: 5000, error: null };

/** The controls of a running countdown. */
export interface ToastTimer {
  /** Stops the countdown; the time left is kept. No-op when paused, expired or stopped. */
  pause: () => void;
  /** Continues with the time left, not a fresh `ms`. No-op when running, expired or stopped. */
  resume: () => void;
  /** Never fires after this. */
  stop: () => void;
}

/** What a component test provides to give the toasts below it a clock of its own; `UiToast` falls back to `realTimerClock`. */
export const toastClockKey: InjectionKey<TimerClock> = Symbol("toast-clock");

/**
 * The countdown of a toast. It runs from creation and calls `onExpire` once, unless it is stopped first. Hover and focus
 * pause it, so a toast someone is reading stays until they leave.
 *
 * @param ms the time before `onExpire`
 * @param onExpire what happens when the time has run out
 * @param clock the time and the timers it uses; a test passes one it moves by hand
 * @returns the controls
 */
export function createToastTimer(ms: number, onExpire: () => void, clock: TimerClock = realTimerClock): ToastTimer {
  let left = ms;
  let startedAt = clock.now();
  let handle: unknown;
  // Neither running nor paused any more: expired or stopped.
  let over = false;

  function arm() {
    startedAt = clock.now();
    handle = clock.setTimeout(() => {
      handle = undefined;
      over = true;
      onExpire();
    }, left);
  }

  arm();

  return {
    pause() {
      if (over || handle === undefined)
        return;
      clock.clearTimeout(handle);
      handle = undefined;
      left = Math.max(0, left - (clock.now() - startedAt));
    },
    resume() {
      if (over || handle !== undefined)
        return;
      arm();
    },
    stop() {
      over = true;
      clock.clearTimeout(handle);
      handle = undefined;
    },
  };
}
