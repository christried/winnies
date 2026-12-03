import type { Ref } from "vue";
import type { ReorderRow } from "~/utils/reorder";
import { onScopeDispose, ref } from "vue";
import { dragSlot, moved, roomShifts, slotTop } from "~/utils/reorder";

// Reordering a list's rows (#421, #181): the one module that moves them, on pointer events and the engine's recipes.
// The arithmetic is `~/utils/reorder`; this file measures the rows, follows the pointer and plays R19 to R22.
//
// A row is the list's own element (the "outer", which travels) around a `data-mid` block (which tilts and squashes).
// While a row is dragged it follows the pointer by its `transform` (direct manipulation is not an animation), its
// neighbours make room (`m.over`, R20) and the dashed slot shows where it would land. The slot never leaves the row's
// Group. The order is saved on drop; a save that fails puts the saved order back and flies the row home (`m.revert`).
//
// The keyboard (#422) drives the same module: it sets `picked`, moves with `settle` and saves with `persist`.

/** What the list gives the module. */
export interface ReorderOptions {
  /** Every row with its key, in the list's order. Read again after `commit`, because the list has moved. */
  rows: () => [string, HTMLElement][];
  /** The Group of every row, in the list's order (`groupOf`). */
  groups: () => number[];
  /** The dashed slot's element, which glides from one slot to the next. */
  slotEl?: () => HTMLElement | null;
  /** Puts the rows in the given order and resolves once the DOM shows it (`await nextTick()`). */
  commit: (ids: string[]) => Promise<void> | void;
  /** Saves the order; a rejection puts the saved one back. */
  save: (ids: string[]) => Promise<unknown>;
  /**
   * A row is being picked up. The rows are measured once this has resolved, so what it changes in the list (an open edit
   * card closes, #419) is in the DOM by then (`await nextTick()`).
   */
  onPick?: (id: string) => Promise<void> | void;
  /** The save failed and the saved order is back. */
  onFail?: (error: unknown) => void;
}

/** Where the dashed slot sits, in px from the list's top. */
export interface ReorderSlot {
  top: number;
  height: number;
}

/** What the list gets back. */
export interface Reorder {
  /** The key of the row that is picked up, by a pointer or (#422) the keyboard. */
  picked: Ref<string | null>;
  /** The dashed slot while a pointer drags a row, else null. */
  slot: Ref<ReorderSlot | null>;
  /** An order is on its way to the server: nothing is picked up until it has answered. */
  saving: Ref<boolean>;
  /** Starts a drag: the grip's `grab`. */
  grab: (event: PointerEvent, id: string) => Promise<void>;
  /** Puts the rows in an order, the others sliding to their places (FLIP) and the moved row landing (R21). */
  settle: (ids: string[], id: string) => Promise<void>;
  /** Saves an order; on failure puts `saved` back, the moved row flying home (R22). */
  persist: (ids: string[], saved: string[], id: string) => Promise<void>;
}

/** One drag, from the pointer going down to its release. */
interface Drag {
  id: string;
  pointerId: number;
  from: number;
  to: number;
  /** Where the pointer and the page's scroll were when it started. */
  y0: number;
  scroll0: number;
  dy: number;
  els: [string, HTMLElement][];
  /** The rows as they lay at the start: the slot is worked out on these, whatever has moved since. */
  measured: ReorderRow[];
  listTop: number;
  shifts: number[];
  el: HTMLElement;
  mid: HTMLElement | null;
  /** R19's held tilt. */
  pick: Animation | null;
}

const midOf = (el: HTMLElement) => el.querySelector<HTMLElement>("[data-mid]");

/**
 * Reordering for one list. Call it in the list component's `<script setup>`.
 * @param o how the list is read, changed and saved
 * @returns the drag's state and its entry points
 */
export function useReorder(o: ReorderOptions): Reorder {
  const m = useWinniesMotion();
  const picked = ref<string | null>(null);
  const slot = ref<ReorderSlot | null>(null);
  const saving = ref(false);

  let drag: Drag | null = null;
  // A grip was pressed and the list is still answering `onPick`: the row is not in the hand yet.
  let grabbing: { pointerId: number } | null = null;
  // The drag-over animations still running, so a row that turns round starts from where it is.
  const overs = new Map<HTMLElement, Animation>();

  /**
   * Sends a neighbour or the slot to its place (R20), from wherever it is now.
   * @param el the element
   * @param to its resting `translateY` in px
   */
  function glide(el: HTMLElement, to: number) {
    const from = new DOMMatrixReadOnly(getComputedStyle(el).transform).m42;
    overs.get(el)?.cancel();
    const animation = m.over(el, from, to);
    if (animation)
      overs.set(el, animation);
    else
      overs.delete(el);
  }

  async function settle(ids: string[], id: string) {
    const prev = m.capture(o.rows());
    await o.commit(ids);
    land(prev, id);
  }

  /**
   * FLIP from the captured places, and the moved row's squash (R21).
   * @param prev the rows' places before the change
   * @param id the moved row
   */
  function land(prev: Map<string, DOMRect>, id: string) {
    const rows = o.rows();
    m.flip(prev, rows);
    const el = rows.find(([key]) => key === id)?.[1];
    m.drop(el
      ? midOf(el)
      : null);
  }

  async function persist(ids: string[], saved: string[], id: string) {
    saving.value = true;
    try {
      await o.save(ids);
    }
    catch (error) {
      const prev = m.capture(o.rows());
      await o.commit(saved);
      m.flip(prev, o.rows(), 1, (key, el, dy) => {
        if (key !== id)
          return undefined;
        m.revert(el, midOf(el), dy);
        return true;
      });
      o.onFail?.(error);
    }
    finally {
      saving.value = false;
    }
  }

  function onMove(event: PointerEvent) {
    const d = drag;
    if (!d || event.pointerId !== d.pointerId)
      return;
    d.dy = event.clientY - d.y0 + (window.scrollY - d.scroll0);
    d.el.style.transform = `translateY(${d.dy}px)`;

    const to = dragSlot(d.measured, d.from, d.dy);
    if (to === d.to)
      return;
    d.to = to;
    const shifts = roomShifts(d.measured, d.from, to);
    d.els.forEach(([, el], index) => {
      const shift = shifts[index] ?? 0;
      if (el === d.el || shift === d.shifts[index])
        return;
      glide(el, shift);
      el.style.transform = shift
        ? `translateY(${shift}px)`
        : "";
    });
    d.shifts = shifts;

    const top = slotTop(d.measured, d.from, to) - d.listTop;
    const slotEl = o.slotEl?.();
    if (slotEl)
      glide(slotEl, top);
    slot.value = { top, height: d.measured[d.from]!.height };
  }

  /**
   * Ends the drag: the row lands in its slot and the order is saved, or it goes back where it was.
   * @param cancelled the pointer was taken away (`pointercancel`), so nothing is dropped
   */
  function end(cancelled: boolean) {
    const d = drag;
    if (!d)
      return;
    drag = null;
    stopListening();
    d.pick?.cancel();
    picked.value = null;
    slot.value = null;

    // From where everything is now, the dragged row under the pointer, to where the list puts it.
    const prev = m.capture(d.els);
    overs.forEach(animation => animation.cancel());
    overs.clear();
    d.els.forEach(([, el]) => (el.style.transform = ""));
    // The row stays above its neighbours until it has landed.
    void m.wait(m.T().D.travel).then(() => (d.el.style.zIndex = ""));

    if (cancelled || d.to === d.from) {
      land(prev, d.id);
      return;
    }
    const saved = d.els.map(([key]) => key);
    const ids = moved(saved, d.from, d.to);
    void Promise.resolve(o.commit(ids))
      .then(() => land(prev, d.id))
      .then(() => persist(ids, saved, d.id));
  }

  function onUp(event: PointerEvent) {
    if (event.pointerId === drag?.pointerId)
      end(false);
    else
      letGo(event);
  }

  function onCancel(event: PointerEvent) {
    if (event.pointerId === drag?.pointerId)
      end(true);
    else
      letGo(event);
  }

  /**
   * The pointer left before the row was in the hand: nothing was picked up.
   * @param event the pointer's release
   */
  function letGo(event: PointerEvent) {
    if (!grabbing || event.pointerId !== grabbing.pointerId)
      return;
    grabbing = null;
    stopListening();
    picked.value = null;
  }

  function stopListening() {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
  }

  async function grab(event: PointerEvent, id: string) {
    if (drag || grabbing || saving.value || picked.value)
      return;
    const mine = { pointerId: event.pointerId };
    grabbing = mine;
    picked.value = id;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    await o.onPick?.(id);
    if (grabbing !== mine)
      return;
    grabbing = null;
    if (!start(event, id)) {
      stopListening();
      picked.value = null;
    }
  }

  /**
   * Takes the row in the hand: measures the list as it lies now and lifts the row (R19).
   * @param event the pointer that went down on the grip
   * @param id the row
   * @returns false when the row is not in the list
   */
  function start(event: PointerEvent, id: string): boolean {
    const els = o.rows();
    const from = els.findIndex(([key]) => key === id);
    const el = els[from]?.[1];
    const list = el?.parentElement;
    if (!el || !list)
      return false;

    const groups = o.groups();
    const measured = els.map(([, row], index) => {
      const rect = row.getBoundingClientRect();
      return { top: rect.top, height: rect.height, group: groups[index] ?? -1 };
    });
    const listTop = list.getBoundingClientRect().top;
    const mid = midOf(el);
    el.style.zIndex = "30";
    drag = {
      id,
      pointerId: event.pointerId,
      from,
      to: from,
      y0: event.clientY,
      scroll0: window.scrollY,
      dy: 0,
      els,
      measured,
      listTop,
      shifts: els.map(() => 0),
      el,
      mid,
      pick: m.pick(mid),
    };
    slot.value = { top: measured[from]!.top - listTop, height: measured[from]!.height };
    return true;
  }

  onScopeDispose(() => {
    stopListening();
    grabbing = null;
    drag?.pick?.cancel();
    drag = null;
  });

  return {
    picked,
    slot,
    saving,
    grab,
    settle,
    persist,
  };
}
