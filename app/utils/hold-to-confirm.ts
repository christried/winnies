// The rule of a button that is held instead of clicked (#507): when a hold starts, when it confirms and when it ends
// without confirming, and the hint a press too short gets. `UiHoldButton` turns its pointer, key and focus events into
// these calls and draws what the events say. Explicit imports only, so a node test runs it.
import type { InjectionKey } from "vue";
import type { TimerClock } from "./timer-clock";
import type { MessageKey } from "./translate";
import { realTimerClock } from "./timer-clock";

/** How long the button is held before it confirms. */
export const HOLD_MS = 1000;
/** How long "Hold to confirm" stays at the button after a press that was too short. */
export const HOLD_HINT_MS = 1600;
/** The hint's words, in the button's tooltip bubble. */
export const HOLD_HINT: MessageKey = "ui.hold.hint";

/** What holds the button: a pointer (mouse, pen, finger) or Space or Enter. */
export type HoldSource = "pointer" | "key";

/** What a hold reports. */
export interface HoldEvents {
  /** A hold began: the fill starts. */
  started: () => void;
  /** The hold lasted the duration: the action starts, without waiting for the release. */
  confirmed: () => void;
  /** The hold ended before the duration. `progress` is how far it got, 0 to 1, for the fill to empty from. */
  cancelled: (progress: number) => void;
  /** The hint shows (`true`) or goes again (`false`). */
  hint: (shown: boolean) => void;
}

/** What a press may carry. */
export interface HoldPress {
  /** A key's auto-repeat: never starts or restarts a hold. */
  repeat?: boolean;
  /** The button is disabled or busy: never starts a hold. */
  inert?: boolean;
  /**
   * Asked before a hold starts, once per press that could start one; false vetoes it, with no fill and no hint after.
   * The Copy dialog checks its name here and shows the field's error (#509).
   */
  mayStart?: () => boolean;
}

/** The calls the button makes. */
export interface Hold {
  /** Pointer down, or Space or Enter down. Starts a hold unless one runs, it repeats, the button is inert or the caller vetoes it. */
  press: (source: HoldSource, press?: HoldPress) => void;
  /** Pointer up or key up of the source that holds: before the duration it cancels and shows the hint. */
  release: (source: HoldSource) => void;
  /** Pointer leave or cancel, blur, the dialog closing, the button going busy: cancels, without a hint. */
  cancel: () => void;
  /** The button goes away: cancels and takes the hint with it. Nothing fires after this. */
  stop: () => void;
}

/** What a story provides to give the hold buttons below it a clock it moves by hand; the default is the browser's. */
export const holdClockKey: InjectionKey<TimerClock> = Symbol("hold-clock");

/**
 * One button's hold.
 *
 * @param on what the hold reports
 * @param clock the time and the timers it uses; a test or a story passes one it moves by hand
 * @returns the calls the button makes
 */
export function createHold(on: HoldEvents, clock: TimerClock = realTimerClock): Hold {
  let holder: HoldSource | null = null;
  let startedAt = 0;
  let confirm: unknown;
  let hintTimer: unknown;
  let hinted = false;

  function end(): number {
    clock.clearTimeout(confirm);
    confirm = undefined;
    holder = null;
    return Math.min(1, Math.max(0, (clock.now() - startedAt) / HOLD_MS));
  }

  function hideHint() {
    clock.clearTimeout(hintTimer);
    hintTimer = undefined;
    if (!hinted)
      return;
    hinted = false;
    on.hint(false);
  }

  return {
    press(source, { repeat = false, inert = false, mayStart } = {}) {
      if (holder || repeat || inert || (mayStart && !mayStart()))
        return;
      hideHint();
      holder = source;
      startedAt = clock.now();
      confirm = clock.setTimeout(() => {
        end();
        on.confirmed();
      }, HOLD_MS);
      on.started();
    },
    release(source) {
      if (holder !== source)
        return;
      on.cancelled(end());
      hinted = true;
      on.hint(true);
      clock.clearTimeout(hintTimer);
      hintTimer = clock.setTimeout(hideHint, HOLD_HINT_MS);
    },
    cancel() {
      if (holder)
        on.cancelled(end());
    },
    stop() {
      if (holder)
        end();
      clock.clearTimeout(hintTimer);
      hintTimer = undefined;
      hinted = false;
    },
  };
}
