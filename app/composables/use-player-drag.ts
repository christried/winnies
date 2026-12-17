import type { InjectionKey, Ref, WatchSource } from "vue";
import type { DropTarget } from "../utils/player-drag";
import type { PlaceChange, ShownPlayer } from "../utils/players";
// Vue and the app's own modules are imported explicitly, by relative path, so a component test can import this file.
import { computed, inject, nextTick, onScopeDispose, provide, ref, watch } from "vue";
import { chipDrags, chipMayDrag, dropChange, dropTargetOf } from "../utils/player-drag";
import { ALL } from "../utils/players";
import { edgeScroll } from "../utils/reorder";
import { useWinniesMotion } from "./use-winnies-motion";

// Dragging a Player's chip (#683, frame 30e), or All's (#684): from the Bench onto an Open row, from row to row, and off
// the list, which takes the chip off its row (back to the Bench, unless "several at once" keeps the Player on another
// row; All's seat stays on the Bench whatever it is put on), with a mouse or a finger, on pointer events as the row reorder (`useReorder`). The Workspace page provides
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
// The flights: whenever who plays what changes (a drop, Put on…, a Won, another device), every chip that shows in a new
// place flies there (FLIP) from where it was let go, else from the place its Player or All left, else (an add with
// "several at once", All put on a row) from where it still stands, and lands on a row with one hop. A chip is known by
// its Player and its place, as one Player may stand on several rows (#684). A Won's chips go back to the Bench one after
// another, 60ms apart. None under reduced motion: the engine plays nothing then.

/** The chip in the hand. */
export interface HeldChip {
  /** Whose chip: a Player's id, or `ALL` */
  who: string;
  /** The Player, or null for All */
  player: ShownPlayer | null;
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
   * @param player whose chip: the Player, or `ALL`
   * @param from the Challenge it stands on, or null on the Bench
   * @param event the press
   */
  press: (player: ShownPlayer | typeof ALL, from: string | null, event: PointerEvent) => void;
}

const PLAYER_DRAG: InjectionKey<PlayerDrag> = Symbol("player-drag");

/** How far above a finger the carried chip floats, in px. */
export const FINGER_OFFSET = 24;

/**
 * Where a chip element stands: the row it is in, or null on the Bench.
 * @param el the chip's element
 * @returns the row's Challenge id, or null
 */
const placeOfEl = (el: HTMLElement) => el.closest<HTMLElement>("[data-row]")?.dataset.row ?? null;

/** A chip on the page: whose, where, and its element. */
interface ShownChip {
  /** A Player's id, or `ALL` */
  who: string;
  /** Its row's Challenge, or null on the Bench */
  place: string | null;
  el: HTMLElement;
}

/**
 * The chips on the page, by Player and place: a Bench seat or a row's chip carries `data-chip-player`, and a Player can
 * stand on several rows (#684).
 * @returns each chip, keyed by `who@place`
 */
function chipEls(): Map<string, ShownChip> {
  return new Map([
    ...document.querySelectorAll<HTMLElement>("[data-chip-player]"),
  ].map((el) => {
    const who = el.dataset.chipPlayer!;
    const place = placeOfEl(el);
    return [
      `${who}@${place ?? "bench"}`,
      { who, place, el },
    ];
  }));
}

/**
 * The Workspace page's drag of Players' chips, provided to the Bench and the rows.
 * @param put puts a Player or All somewhere and says so (`useTeam().put`)
 * @param placesOf where a Player or All stands (`useTeam().placesOf`): a seat dropped there changes nothing
 * @param places who plays what (the assignments, and where All stands), watched for the flights
 * @returns what the Bench and the rows read and press into
 */
export function providePlayerDrag(put: (who: string, change: PlaceChange) => void, placesOf: (who: string) => string[], places: WatchSource[]): PlayerDrag {
  const m = useWinniesMotion();
  const held = ref<HeldChip | null>(null);
  const target = ref<DropTarget | null>(null);
  const landing = computed(() => held.value && target.value && dropChange(held.value.from, target.value, placesOf(held.value.who)) !== null
    ? target.value
    : null);

  let pressed: { who: string; player: ShownPlayer | null; from: string | null; down: PointerEvent } | null = null;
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
        who: pressed.who,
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
   * @param who whose chip: a Player's id, or `ALL`
   * @param place where it stands: its row's Challenge, or null on the Bench
   * @param from the floating chip's box
   */
  function flyHome(who: string, place: string | null, from: DOMRect | null) {
    if (!from)
      return;
    void nextTick(() => {
      const el = chipEls().get(`${who}@${place ?? "bench"}`)?.el;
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
      : dropChange(h.from, to, placesOf(h.who));
    if (change === null) {
      flyHome(h.who, h.from, box);
      return;
    }
    if (box)
      launches.set(h.who, box);
    put(h.who, change);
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
   * @param player whose chip: the Player, or `ALL`
   * @param from the Challenge it stands on, or null on the Bench
   * @param event the pointer going down
   */
  function press(player: ShownPlayer | typeof ALL, from: string | null, event: PointerEvent) {
    const shown = player === ALL
      ? null
      : player;
    if (pressed || shown?.pending || !chipMayDrag(event))
      return;
    pressed = {
      who: shown?.id ?? ALL,
      player: shown,
      from,
      down: event,
    };
    listen(true);
  }

  onScopeDispose(() => {
    stop();
    held.value = null;
  });

  // THE FLIGHTS

  // Before the page shows a change of who plays what: where every chip stands. Then, once it shows it, every chip in a
  // new place flies there.
  watch(places, () => {
    const before = chipEls();
    const boxes = new Map([
      ...before,
    ].map(([key, chip]) => [
      key,
      chip.el.getBoundingClientRect(),
    ]));
    void nextTick(() => {
      const now = chipEls();
      // The places each Player or All left, in the order they stood: a new place's flight starts at one of them
      const left = new Map<string, { place: string | null; box: DOMRect }[]>();
      for (const [key, chip] of before) {
        if (!now.has(key)) {
          left.set(chip.who, [
            ...(left.get(chip.who) ?? []),
            {
              place: chip.place,
              box: boxes.get(key)!,
            },
          ]);
        }
      }
      const benched = new Map<string, number>();
      for (const [key, { who, place, el }] of now) {
        if (before.has(key))
          continue;
        const launch = launches.get(who);
        const gone = left.get(who)?.shift();
        const stayed = [
          ...before,
        ].find(([, chip]) => chip.who === who)?.[0];
        const from = launch ?? gone?.box ?? (stayed
          ? boxes.get(stayed)
          : undefined);
        if (!from)
          continue;
        const box = el.getBoundingClientRect();
        // A Won's chips go back one after another: each row's in the order they stood.
        const toBench = place === null && gone !== undefined && gone.place !== null;
        const order = toBench
          ? (benched.get(gone.place!) ?? 0)
          : 0;
        if (toBench)
          benched.set(gone.place!, order + 1);
        const flight = m.chipFly(el, from.left - box.left, from.top - box.top, order * 60);
        if (place !== null)
          void m.done(flight).then(() => m.chipHop(el));
      }
      launches.clear();
    });
  }, { flush: "pre" });

  const drag: PlayerDrag = { held, landing, press };
  provide(PLAYER_DRAG, drag);
  return drag;
}

/**
 * The page's drag of Players' chips, for the Bench and the rows; null outside the Workspace (a component test).
 * @returns the drag, or null
 */
export function usePlayerDrag(): PlayerDrag | null {
  return inject(PLAYER_DRAG, null);
}

/**
 * One place's chips in the page's drag, the Bench's or a row's: the dashed ghost of the chip carried from there, and a
 * press on one of its chips, which may carry it. Nothing is carried from a Given up Winnie.
 * @param from the Challenge the chips stand on, or null for the Bench
 * @param chipOf the Player or All a press names, or undefined when no such chip shows there
 * @param givenUp whether the Winnie is Given up
 * @returns the ghost (whose chip: a Player's id or `ALL`, or null) and the press handler
 */
export function useChipPress(from: () => string | null, chipOf: (who: string) => ShownPlayer | typeof ALL | undefined, givenUp: () => boolean) {
  const drag = usePlayerDrag();
  const ghost = computed(() => {
    const held = drag?.held.value;
    return held && held.from === from()
      ? held.who
      : null;
  });

  /**
   * A pointer went down on a chip: it may drag the Player, or All.
   * @param who whose chip: a Player's id, or `ALL`
   * @param event the pointer going down
   */
  function press(who: string, event: PointerEvent) {
    const chip = chipOf(who);
    if (chip && !givenUp())
      drag?.press(chip, from(), event);
  }

  return { ghost, press };
}
