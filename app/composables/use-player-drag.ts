import type { InjectionKey, Ref } from "vue";
import type { DropTarget } from "~/utils/player-drag";
import type { PlaceTarget, ShownPlayer } from "~/utils/players";
import { computed, inject, nextTick, onScopeDispose, provide, ref, watch } from "vue";
import { chipDrags, chipMayDrag, dropChange, dropTargetOf } from "~/utils/player-drag";
import { edgeScroll } from "~/utils/reorder";

// Dragging a Player's chip (#683, frame 30e): from the Bench onto an Open row, from row to row, and off the list back to
// the Bench, with a mouse or a finger, on pointer events as the row reorder (`useReorder`). The Workspace page provides
// it; the Bench and the rows press their chips into it and read what it holds to draw the dashed ghost where the chip
// came from, the drop target (a row's dashed outline and slot, or the Bench's ring with "Back to the Bench") and the
// floating chip (`PlayerDragLayer`).
//
// A press drags once it has moved 6px (`chipDrags`); less is a click, which opens the chip's menu. The chip follows the
// pointer, 24px above a finger so the finger does not hide it. Over a Won row or the add form it lands nowhere and the
// page shows not-allowed (`data-dragging="nowhere"`); anywhere off the list it goes back to the Bench. Near the window's
// top or bottom edge the page scrolls, a frame at a time (`edgeScroll`). Escape, or the pointer taken away, cancels: the
// chip flies home. A drop that changes nothing flies home too and says nothing.
//
// The flights (`useChipFlights`): whenever who plays what changes (a drop, Put on…, a Won, another device), every chip
// that changed its place flies there from where it stood (FLIP), a dropped one from where it was let go, and lands on a
// row with one hop. A Won's chips go back to the Bench one after another, 60ms apart. None under reduced motion: the
// engine plays nothing then.

/** The chip in the hand. */
export interface HeldChip {
  /** Whose chip */
  player: ShownPlayer;
  /** The Challenge it came from, or null from the Bench */
  from: string | null;
  /** The pointer's place in the window, in px */
  x: number;
  y: number;
  /** A finger carries it: it floats above the finger */
  touch: boolean;
}

/** What the page provides to the Bench and the rows. */
export interface PlayerDrag {
  /** The chip in the hand, or null */
  held: Readonly<Ref<HeldChip | null>>;
  /** Where it would land now, only where that changes something: a row or the Bench */
  landing: Readonly<Ref<DropTarget | null>>;
  /**
   * A pointer went down on a chip.
   * @param player whose chip
   * @param from the Challenge it stands on, or null on the Bench
   * @param event the press
   */
  press: (player: ShownPlayer, from: string | null, event: PointerEvent) => void;
}

const PLAYER_DRAG: InjectionKey<PlayerDrag> = Symbol("player-drag");

/** How far above a finger the carried chip floats, in px. */
export const FINGER_OFFSET = 24;

/**
 * The chips on the page, by Player: a Bench seat or a row's chip carries `data-chip-player`.
 * @returns each Player's chip element
 */
function chipEls(): Map<string, HTMLElement> {
  return new Map([
    ...document.querySelectorAll<HTMLElement>("[data-chip-player]"),
  ].map(el => [el.dataset.chipPlayer!, el]));
}

/**
 * Where a chip element stands: the row it is in, or null on the Bench.
 * @param el the chip's element
 * @returns the row's Challenge id, or null
 */
const placeOfEl = (el: HTMLElement) => el.closest<HTMLElement>("[data-row]")?.dataset.row ?? null;

/**
 * The Workspace page's drag of Players' chips, provided to the Bench and the rows.
 * @param put puts a Player somewhere and says so (`useTeam().put`)
 * @param assignments who plays what, watched for the flights
 * @returns what the Bench and the rows read and press into
 */
export function providePlayerDrag(put: (playerId: string, target: PlaceTarget) => void, assignments: () => unknown): PlayerDrag {
  const m = useWinniesMotion();
  const held = ref<HeldChip | null>(null);
  const target = ref<DropTarget | null>(null);
  const landing = computed(() => held.value && target.value && dropChange(held.value.from, target.value) !== null
    ? target.value
    : null);

  let pressed: { player: ShownPlayer; from: string | null; down: PointerEvent } | null = null;
  let frame = 0;
  // Where a chip's flight starts instead of where it stood: the floating chip's box, where it was let go.
  const launches = new Map<string, DOMRect>();

  /**
   * What the carried chip is over.
   * @param x the pointer's place, in px from the window's left
   * @param y in px from its top
   * @returns where it would land
   */
  function targetAt(x: number, y: number): DropTarget {
    const el = document.elementFromPoint(x, y);
    const row = el?.closest<HTMLElement>("[data-row]") ?? null;
    return dropTargetOf({
      row: row?.dataset.row ?? null,
      wonRow: row?.querySelector("[data-state=\"won\"]") != null,
      noDrop: el?.closest("[data-no-drop]") != null,
    });
  }

  /**
   * The chip follows the pointer, and the page shows where it would land.
   * @param event the pointer's last move
   */
  function follow(event: PointerEvent) {
    const h = held.value;
    if (!h)
      return;
    h.x = event.clientX;
    h.y = event.clientY;
    target.value = targetAt(event.clientX, event.clientY);
    document.documentElement.setAttribute("data-dragging", target.value.kind === "none"
      ? "nowhere"
      : "");
  }

  let last: PointerEvent | null = null;

  /** A frame of a drag: near the window's top or bottom edge the page scrolls (#670's edges). */
  function scrollAtEdge() {
    if (!held.value || !last)
      return;
    const by = edgeScroll(last.clientY, window.innerHeight);
    if (by) {
      const before = window.scrollY;
      window.scrollBy(0, by);
      if (window.scrollY !== before)
        follow(last);
    }
    frame = requestAnimationFrame(scrollAtEdge);
  }

  function onMove(event: PointerEvent) {
    if (!pressed || event.pointerId !== pressed.down.pointerId)
      return;
    if (!held.value) {
      if (!chipDrags(event.clientX - pressed.down.clientX, event.clientY - pressed.down.clientY))
        return;
      held.value = {
        player: pressed.player,
        from: pressed.from,
        x: event.clientX,
        y: event.clientY,
        touch: pressed.down.pointerType === "touch",
      };
      document.getSelection()?.removeAllRanges();
      frame = requestAnimationFrame(scrollAtEdge);
    }
    event.preventDefault();
    last = event;
    follow(event);
  }

  /**
   * The floating chip's box: where a dropped or cancelled chip's flight starts.
   * @returns its box in the window, or null with no chip carried
   */
  const floatingBox = () => document.querySelector<HTMLElement>("[data-player-drag-chip]")?.getBoundingClientRect() ?? null;

  /**
   * A chip that went nowhere flies back from where it was let go to where it stands.
   * @param playerId whose chip
   * @param from the floating chip's box
   */
  function flyHome(playerId: string, from: DOMRect | null) {
    if (!from)
      return;
    void nextTick(() => {
      const el = chipEls().get(playerId);
      if (!el)
        return;
      const now = el.getBoundingClientRect();
      m.chipFly(el, from.left - now.left, from.top - now.top);
    });
  }

  /**
   * Ends a drag: the chip lands where it was let go, or flies home.
   * @param cancelled Escape, or the pointer was taken away: nothing is dropped
   */
  function end(cancelled: boolean) {
    const h = held.value;
    const to = target.value;
    stop();
    if (!h)
      return;
    const box = floatingBox();
    held.value = null;
    target.value = null;
    const change = cancelled || !to
      ? null
      : dropChange(h.from, to);
    if (change === null) {
      flyHome(h.player.id, box);
      return;
    }
    if (box)
      launches.set(h.player.id, box);
    put(h.player.id, change);
  }

  function onUp(event: PointerEvent) {
    if (!pressed || event.pointerId !== pressed.down.pointerId)
      return;
    if (held.value)
      swallowClick();
    end(false);
  }

  function onCancel(event: PointerEvent) {
    if (pressed && event.pointerId === pressed.down.pointerId)
      end(true);
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.key !== "Escape" || !held.value)
      return;
    event.preventDefault();
    event.stopPropagation();
    end(true);
  }

  /**
   * The browser's own drag of a selection or a picture, which would take the pointer away from the chip.
   * @param event the browser's drag starting
   */
  function noBrowserDrag(event: DragEvent) {
    event.preventDefault();
  }

  /** The click the browser sends where a carried chip is let go: it opens no menu. */
  function swallowClick() {
    const swallow = (event: MouseEvent) => {
      event.stopPropagation();
      event.preventDefault();
    };
    window.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", swallow, { capture: true }));
  }

  /**
   * The window's listeners of a press, added or removed together.
   * @param add whether to add them
   */
  function listen(add: boolean) {
    if (add) {
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
      window.addEventListener("keydown", onKeydown, true);
      window.addEventListener("dragstart", noBrowserDrag);
      return;
    }
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
    window.removeEventListener("keydown", onKeydown, true);
    window.removeEventListener("dragstart", noBrowserDrag);
  }

  /** The press is over, whatever it was. */
  function stop() {
    if (pressed)
      listen(false);
    pressed = null;
    last = null;
    cancelAnimationFrame(frame);
    document.documentElement.removeAttribute("data-dragging");
  }

  /**
   * A pointer went down on a chip: it drags once it moves.
   * @param player whose chip
   * @param from the Challenge it stands on, or null on the Bench
   * @param event the pointer going down
   */
  function press(player: ShownPlayer, from: string | null, event: PointerEvent) {
    if (pressed || player.pending || !chipMayDrag(event))
      return;
    pressed = { player, from, down: event };
    listen(true);
  }

  onScopeDispose(() => {
    stop();
    held.value = null;
  });

  // THE FLIGHTS

  // Before the page shows a change of who plays what: where every chip stands. Then, once it shows it, every chip that
  // changed its place flies there.
  watch(assignments, () => {
    const before = new Map([
      ...chipEls(),
    ].map(([id, el]) => [
      id,
      {
        box: el.getBoundingClientRect(),
        place: placeOfEl(el),
      },
    ]));
    void nextTick(() => {
      const benched = new Map<string, number>();
      for (const [id, el] of chipEls()) {
        const was = before.get(id);
        const launch = launches.get(id);
        launches.delete(id);
        const place = placeOfEl(el);
        if (!was || (place === was.place && !launch))
          continue;
        const from = launch ?? was.box;
        const now = el.getBoundingClientRect();
        // A Won's chips go back one after another: each row's in the order they stood.
        const order = place === null && was.place !== null
          ? (benched.get(was.place) ?? 0)
          : 0;
        if (place === null && was.place !== null)
          benched.set(was.place, order + 1);
        const flight = m.chipFly(el, from.left - now.left, from.top - now.top, order * 60);
        if (place !== null)
          void m.done(flight).then(() => m.chipHop(el));
      }
    });
  }, { flush: "pre" });

  const drag: PlayerDrag = { held, landing, press };
  provide(PLAYER_DRAG, drag);
  return drag;
}

/**
 * The page's drag of Players' chips, for the Bench and the rows; null outside the Workspace (a story).
 * @returns the drag, or null
 */
export function usePlayerDrag(): PlayerDrag | null {
  return inject(PLAYER_DRAG, null);
}
