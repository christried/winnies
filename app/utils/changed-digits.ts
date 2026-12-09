import type { TickKind, WinniesMotion } from "./motion/types";

// The digits a change hops (T03 at a minute's beat): only the slots whose character the change turned, so a running
// timer's own second stays its clock's to move. The Shared View's change highlight (#438) and the Workspace's for a
// change from another device (#671) read the timers before the change shows and hop what differs after it.

/** A timer to watch: its element (a row or the summary) and how its digits hop. */
export interface WatchedTimer {
  /** The element that holds the timer's `[data-digits]` */
  el: Element | null;
  /** A row's Challenge Timer or the Total Timer */
  kind: TickKind;
}

/**
 * The text of every slot of the timers in an element, by the timer and the slot.
 * @param root the element
 * @returns each slot's character, keyed "{timer}:{pos}"
 */
function timerSlots(root: Element): Map<string, string> {
  const slots = new Map<string, string>();
  root.querySelectorAll("[data-digits]").forEach((digits, timer) => {
    digits.querySelectorAll<HTMLElement>("[data-pos]").forEach(slot => slots.set(`${timer}:${slot.dataset.pos}`, slot.textContent));
  });
  return slots;
}

/**
 * The slots of the timers in an element whose character differs from before.
 * @param root the element
 * @param before its slots before (`timerSlots`)
 * @returns the slots that changed
 */
function changedSlots(root: Element, before: Map<string, string>): HTMLElement[] {
  const changed: HTMLElement[] = [];
  root.querySelectorAll("[data-digits]").forEach((digits, timer) => {
    digits.querySelectorAll<HTMLElement>("[data-pos]").forEach((slot) => {
      const was = before.get(`${timer}:${slot.dataset.pos}`);
      if (was !== undefined && was !== slot.textContent)
        changed.push(slot);
    });
  });
  return changed;
}

/**
 * Reads the timers before a change shows.
 * @param watched the timers whose changed digits are to hop
 * @returns what hops them, to call once the change shows
 */
export function holdDigits(watched: readonly WatchedTimer[]): (m: Pick<WinniesMotion, "tick">) => void {
  const timers = watched.flatMap(({ el, kind }) => el
    ? [
        {
          el,
          kind,
          slots: timerSlots(el),
        },
      ]
    : []);
  return (m) => {
    for (const { el, kind, slots } of timers) {
      m.tick(changedSlots(el, slots), kind, "min", kind === "total"
        ? el.querySelector<HTMLElement>("[role=timer]")
        : undefined);
    }
  };
}
