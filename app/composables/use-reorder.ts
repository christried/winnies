import type { Ref } from "vue";
import type { Group } from "#shared/utils/sort-challenge";
import type { GroupPlace, ReorderRow } from "~/utils/reorder";
import { nextTick, onScopeDispose, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  cancelledSentence,
  dragSlot,
  droppedSentence,
  edgeScroll,
  edgeSentence,
  groupPlace,
  keyStep,
  moved,
  movedSentence,
  NOT_DRAGGED,
  pickedSentence,
  pressDrags,
  pressMayDrag,
  roomShifts,
  slotTop,
} from "~/utils/reorder";

// Reordering a list's rows (#421, #181): the one module that moves them, on pointer events and the engine's recipes.
// The arithmetic is `~/utils/reorder`; this file measures the rows, follows the pointer and plays R19 to R22.
//
// A row is the list's own element (the "outer", which travels) around a `data-mid` block (which tilts and squashes).
// While a row is dragged it follows the pointer by its `transform` (direct manipulation is not an animation), its
// neighbours make room (`m.over`, R20) and the dashed slot shows where it would land. The slot never leaves the row's
// Group. The order is saved on drop; a save that fails puts the saved order back and flies the row home (`m.revert`).
//
// The grip takes hold of its row at once (`grab`). A mouse or a pen pressed anywhere else on a row but its controls
// (`press`, #663) takes hold of it once the press has moved past the threshold (`pressDrags`), and from then on it is the
// same drag; a press that moves less is a click, so the game's click still opens the edit card. A finger keeps to the
// grip, so the list still scrolls. While a row is held nothing on the page is selected or dragged by the browser, and
// the click the browser sends where the row is let go clicks nothing. A row carried near the window's top or bottom edge
// scrolls the page with it, a frame at a time (`edgeScroll`, #670), the row staying under the pointer.
//
// The keyboard (#422) drives the same module from the focused grip (WorkspaceP6.dc.html `gripKey`): Space or Enter picks
// the row up (R19 plus the chip's pop) and drops it (R21), the arrows step it through its Group (a FLIP of the swap) and
// shake it at the Group's edge, Escape puts the starting order back, and Tab drops it on the way out. Focus leaving the
// grip any other way (a press elsewhere) puts the starting order back as Escape does. The focus stays on the grip throughout, and every step is said in the live region (`~/utils/reorder`'s sentences). The order is
// saved on the drop, as a pointer's is. No other key does anything: there are no single-key shortcuts.

/** What the list gives the module. */
export interface ReorderOptions {
  /** Every row with its key, in the list's order. Read again after `commit`, because the list has moved. */
  rows: () => [string, HTMLElement][];
  /** The Group of every row, in the list's order (`groupOf`). */
  groups: () => Group[];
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
  /** The game of a row, for what the keyboard's steps announce. */
  gameOf?: (id: string) => string;
  /** Says a keyboard step in the page's live region. */
  announce?: (text: string) => void;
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
  /** A pointer went down on a row, not on its grip: a drag once it moves, unless it is a finger or on a control (#663). */
  press: (event: PointerEvent, id: string) => void;
  /** Puts the rows in an order, the others sliding to their places (FLIP) and the moved row landing (R21). */
  settle: (ids: string[], id: string) => Promise<void>;
  /** Saves an order; on failure puts `saved` back, the moved row flying home (R22). */
  persist: (ids: string[], saved: string[], id: string) => Promise<void>;
  /** Where the row picked up with the keyboard stands in its Group, else null. */
  place: Ref<GroupPlace | null>;
  /** A key pressed on a row's grip. */
  key: (event: KeyboardEvent, id: string) => void;
  /** The focus left a row's grip, not by Tab: a row picked up with the keyboard goes back where it started. */
  leave: (id: string) => void;
}

/** A row picked up with the keyboard. */
interface Held {
  id: string;
  /** The order when it was picked up: Escape puts it back, and the drop saves only a different one. */
  saved: string[];
  /** R19's held tilt. */
  pick: Animation | null;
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
  /** Where the pointer was last, for the frames that scroll the page while it rests near an edge. */
  last: PointerEvent;
  /** The next frame of the edge scroll. */
  frame: number;
}

const midOf = (el: HTMLElement) => el.querySelector<HTMLElement>("[data-mid]");

/** Adds a listener to the window, or removes it. */
type Toggle = <K extends keyof WindowEventMap>(type: K, listener: (event: WindowEventMap[K]) => void) => void;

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
  const place = ref<GroupPlace | null>(null);

  let drag: Drag | null = null;
  // A grip was pressed, or a press on a row moved past the threshold, and the list is still answering `onPick`: the row
  // is not in the hand yet. `last` is where the pointer has gone meanwhile, for the row to follow once it is.
  let grabbing: { pointerId: number; last: PointerEvent | null } | null = null;
  // A press on a row that has not moved past the threshold (#663): no drag yet, and maybe a click.
  let pressed: { id: string; down: PointerEvent } | null = null;
  // The drag-over animations still running, so a row that turns round starts from where it is.
  const overs = new Map<HTMLElement, Animation>();
  // A row is held, on its way into the hand, or its order is being saved: nothing else is picked up meanwhile.
  const busy = () => Boolean(drag || grabbing || saving.value || picked.value);

  // While a pointer drags a row (the slot is open), the whole page shows the closed hand, since the pointer leaves the
  // grip on the way (#630, `cursors.css`, the export's `cursors.md`).
  const showDragging = (dragging: boolean) => document.documentElement.toggleAttribute("data-dragging", dragging);
  watch(() => slot.value !== null, showDragging);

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
    if (event.pointerId === grabbing?.pointerId)
      grabbing.last = event;
    const d = drag;
    if (!d || event.pointerId !== d.pointerId)
      return;
    d.last = event;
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
    cancelAnimationFrame(d.frame);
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
    if (event.pointerId === drag?.pointerId || event.pointerId === grabbing?.pointerId)
      swallowClick();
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

  /**
   * The click the browser sends where a held row is let go, on the row it carried: it clicks nothing, so a drag from the
   * game opens no edit card (#663). It comes in the same task as the release, or not at all.
   */
  function swallowClick() {
    const swallow = (event: MouseEvent) => {
      event.stopPropagation();
      event.preventDefault();
    };
    window.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", swallow, { capture: true }));
  }

  /** Text a press on a row's game or Win Condition selected on its way: nothing is selected while a row is held. */
  function unselect() {
    const selection = document.getSelection();
    if (selection && !selection.isCollapsed)
      selection.removeAllRanges();
  }

  /**
   * The browser's own drag of a selection or a picture, which would take the pointer away from the held row.
   * @param event the browser's drag starting
   */
  function noBrowserDrag(event: DragEvent) {
    event.preventDefault();
  }

  /**
   * A pointer's listeners on the window, added or removed together, with the browser's own drag kept off meanwhile.
   * @param move the pointer moving
   * @param up the pointer's release
   * @param cancel the pointer being taken away
   * @returns adds them all (`true`) or removes them all (`false`)
   */
  function pointerListeners(
    move: (event: PointerEvent) => void,
    up: (event: PointerEvent) => void,
    cancel: (event: PointerEvent) => void,
  ): (add: boolean) => void {
    return (add) => {
      const toggle: Toggle = add
        ? (type, listener) => window.addEventListener(type, listener)
        : (type, listener) => window.removeEventListener(type, listener);
      toggle("pointermove", move);
      toggle("pointerup", up);
      toggle("pointercancel", cancel);
      toggle("dragstart", noBrowserDrag);
    };
  }

  const dragListeners = pointerListeners(onMove, onUp, onCancel);
  const pressListeners = pointerListeners(onPressMove, onPressEnd, onPressEnd);

  function listen() {
    dragListeners(true);
    document.addEventListener("selectionchange", unselect);
  }

  function stopListening() {
    dragListeners(false);
    document.removeEventListener("selectionchange", unselect);
  }

  /**
   * Takes hold of a row: the list answers `onPick`, then the row is in the hand.
   * @param down the pointer going down, where the row is held from
   * @param id the row
   * @param last where the pointer has gone since, for a press that moved: the row follows it at once
   */
  async function take(down: PointerEvent, id: string, last: PointerEvent | null) {
    if (busy())
      return;
    const mine = { pointerId: down.pointerId, last };
    grabbing = mine;
    picked.value = id;
    listen();
    await o.onPick?.(id);
    if (grabbing !== mine)
      return;
    grabbing = null;
    if (!start(down, id)) {
      stopListening();
      picked.value = null;
      return;
    }
    if (mine.last)
      onMove(mine.last);
  }

  const grab = (event: PointerEvent, id: string) => take(event, id, null);

  // A PRESS ON A ROW (#663)

  function press(event: PointerEvent, id: string) {
    const target = event.target instanceof Element
      ? event.target
      : null;
    if (pressed || busy() || !pressMayDrag(event) || target?.closest(NOT_DRAGGED))
      return;
    pressed = { id, down: event };
    pressListeners(true);
  }

  /**
   * The pressed pointer moving: past the threshold it takes hold of the row, from where it went down.
   * @param event the pointer moving
   */
  function onPressMove(event: PointerEvent) {
    const p = pressed;
    if (!p || event.pointerId !== p.down.pointerId || !pressDrags(event.clientX - p.down.clientX, event.clientY - p.down.clientY))
      return;
    stopPressing();
    unselect();
    void take(p.down, p.id, event);
  }

  /**
   * The press ended before it moved far enough: it was a click, and the click goes on as one.
   * @param event the pointer's release, or its being taken away
   */
  function onPressEnd(event: PointerEvent) {
    if (event.pointerId === pressed?.down.pointerId)
      stopPressing();
  }

  function stopPressing() {
    pressed = null;
    pressListeners(false);
  }

  /**
   * Takes the row in the hand: measures the list as it lies now and lifts the row (R19).
   * @param event the pointer that went down on the grip, or on the row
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
      return { top: rect.top, height: rect.height, group: groups[index] ?? null };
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
      last: event,
      frame: requestAnimationFrame(scrollAtEdge),
    };
    slot.value = { top: measured[from]!.top - listTop, height: measured[from]!.height };
    return true;
  }

  /** A frame of a drag: near the window's top or bottom edge the page scrolls, and the row with it (#670). */
  function scrollAtEdge() {
    const d = drag;
    if (!d)
      return;
    const by = edgeScroll(d.last.clientY, window.innerHeight);
    if (by) {
      const before = window.scrollY;
      window.scrollBy(0, by);
      if (window.scrollY !== before)
        onMove(d.last);
    }
    d.frame = requestAnimationFrame(scrollAtEdge);
  }

  // THE KEYBOARD (#422)

  let held: Held | null = null;
  // A step is moving the rows: the grip may lose the focus while the list moves it, which is no leaving.
  let stepping = false;

  const ids = () => o.rows().map(([key]) => key);
  const rowOf = (id: string) => o.rows().find(([key]) => key === id)?.[1] ?? null;
  const placeOf = (id: string) => groupPlace(o.groups(), ids().indexOf(id));
  const { t } = useI18n();
  const say = (text: string) => o.announce?.(text);
  const gameOf = (id: string) => o.gameOf?.(id) ?? "";

  /**
   * Gives the focus back to a row's grip, without scrolling: the list moved it.
   * @param id the row
   */
  function focusGrip(id: string) {
    rowOf(id)?.querySelector<HTMLElement>("[data-grip]")?.focus({ preventScroll: true });
  }

  /**
   * Puts the rows in an order while the focus stays on the moved row's grip, the others sliding to their places.
   * @param order every row's key
   * @param id the moved row
   * @param refocus whether the focus goes back to the moved row's grip: not when it has left for something the pointer pressed
   */
  async function step(order: string[], id: string, refocus = true) {
    stepping = true;
    try {
      const prev = m.capture(o.rows());
      await o.commit(order);
      m.flip(prev, o.rows());
      if (refocus)
        focusGrip(id);
    }
    finally {
      stepping = false;
    }
  }

  /**
   * Picks a row up (R19): it is raised and tilted, its chip pops, and the live region says where it is.
   * @param id the row
   */
  async function keyPick(id: string) {
    if (busy())
      return;
    picked.value = id;
    await o.onPick?.(id);
    const el = rowOf(id);
    if (picked.value !== id || !el) {
      if (picked.value === id)
        picked.value = null;
      return;
    }
    el.style.zIndex = "30";
    held = {
      id,
      saved: ids(),
      pick: m.pick(midOf(el)),
    };
    place.value = placeOf(id);
    await nextTick();
    m.pop(el.querySelector<HTMLElement>("[data-pick-chip]"), 1.1);
    focusGrip(id);
    say(pickedSentence(t, gameOf(id), place.value));
  }

  /**
   * Steps the picked-up row one place up or down; at its Group's edge it shakes and stays.
   * @param h the row
   * @param direction -1 for up, 1 for down
   */
  async function keyMove(h: Held, direction: -1 | 1) {
    const order = ids();
    const from = order.indexOf(h.id);
    const to = keyStep(o.groups(), from, direction);
    if (to === null) {
      m.shake(rowOf(h.id));
      say(edgeSentence(t, direction, placeOf(h.id).group));
      return;
    }
    await step(moved(order, from, to), h.id);
    place.value = placeOf(h.id);
    say(movedSentence(t, gameOf(h.id), place.value));
  }

  /**
   * Lets the picked-up row go.
   * @param h the row
   * @returns its element, if it is still in the list
   */
  function letDown(h: Held): HTMLElement | null {
    held = null;
    picked.value = null;
    place.value = null;
    h.pick?.cancel();
    const el = rowOf(h.id);
    m.drop(el
      ? midOf(el)
      : null);
    // It stays above its neighbours until it has landed.
    void m.wait(m.T().D.travel).then(() => {
      if (el && picked.value !== h.id)
        el.style.zIndex = "";
    });
    return el;
  }

  /**
   * Drops the picked-up row where it is (R21) and saves the order, if it changed.
   * @param h the row
   * @param refocus whether the focus goes back to the grip: not when it has left for another control
   */
  function keyDrop(h: Held, refocus: boolean) {
    letDown(h);
    const order = ids();
    if (refocus)
      focusGrip(h.id);
    say(droppedSentence(t, gameOf(h.id), placeOf(h.id)));
    if (order.some((key, index) => key !== h.saved[index]))
      void persist(order, h.saved, h.id);
  }

  /**
   * Puts the starting order back and the row down in its old place.
   * @param h the row
   * @param refocus whether the focus goes back to the grip: not when it has left for something the pointer pressed
   */
  async function keyCancel(h: Held, refocus: boolean) {
    held = null;
    if (ids().some((key, index) => key !== h.saved[index]))
      await step(h.saved, h.id, refocus);
    letDown(h);
    if (refocus)
      focusGrip(h.id);
    say(cancelledSentence(t, gameOf(h.id), placeOf(h.id)));
  }

  function key(event: KeyboardEvent, id: string) {
    const k = event.key;
    const space = k === " " || k === "Enter";
    if (!held) {
      if (!space)
        return;
      event.preventDefault();
      // A held-down key repeats: it picks up once.
      if (!event.repeat && !picked.value)
        void keyPick(id);
      return;
    }
    if (held.id !== id)
      return;
    const h = held;
    if (k === "ArrowUp" || k === "ArrowDown") {
      event.preventDefault();
      if (!stepping) {
        void keyMove(h, k === "ArrowUp"
          ? -1
          : 1);
      }
    }
    else if (space) {
      event.preventDefault();
      if (!event.repeat && !stepping)
        keyDrop(h, true);
    }
    else if (k === "Escape") {
      // Escape is the row's alone: nothing around it closes.
      event.preventDefault();
      event.stopPropagation();
      if (!stepping)
        void keyCancel(h, true);
    }
    else if (k === "Tab") {
      // Tab drops the row where it is and goes on to the next control (WorkspaceP6.dc.html `gripKey`).
      if (!stepping)
        keyDrop(h, false);
    }
  }

  function leave(id: string) {
    // A window that lost the focus keeps the row picked up: the focus comes back to the grip.
    if (held?.id === id && !stepping && document.hasFocus())
      void keyCancel(held, false);
  }

  onScopeDispose(() => {
    if (slot.value)
      showDragging(false);
    stopPressing();
    stopListening();
    grabbing = null;
    if (drag)
      cancelAnimationFrame(drag.frame);
    drag?.pick?.cancel();
    drag = null;
    held?.pick?.cancel();
    held = null;
  });

  return {
    picked,
    slot,
    saving,
    grab,
    press,
    settle,
    persist,
    place,
    key,
    leave,
  };
}
