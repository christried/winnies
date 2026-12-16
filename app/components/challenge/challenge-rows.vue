<script setup lang="ts" generic="T extends SortableChallenge & { id: string; game: string }">
import type { SortableChallenge } from "#shared/utils/sort-challenge";
import type { GroupPlace } from "~/utils/reorder";
import { KEYBOARD_REORDER } from "~/utils/reorder";
import { TOOLTIPS_OFF } from "~/utils/tooltip";

// The list of a Winnie's Challenge rows and their reordering (#421, frame 07): the rows `--row-gap` apart, and the
// dashed Lilac slot that shows where a dragged row would land. Presentational: the Challenges come in already in the
// list's order, the row is the caller's (its slot), and a new order goes out as `order` for the caller to apply and
// through `save` for it to store. `useReorder` does the dragging; a slot only opens inside the row's Group.
//
// The keyboard (#422) reorders from a row's grip: the list hears the keys of every grip (`data-grip`) and the focus
// leaving one, describes the keys once for all of them (the prototype's visually hidden `kbd-desc`), and hands what each
// step says out as `announce` for the page's live region.
//
// In order once the Run is played (#739) the order is locked: no row is picked up, by a pointer or by a key.
const props = defineProps<{
  /** The Challenges, in the list's order (`sortChallenges`) */
  challenges: T[];
  /** Saves a new order, given as every Challenge's id; a rejection puts the saved order back */
  save: (ids: string[]) => Promise<unknown>;
  /** The order is locked (In order, #739): nothing is picked up */
  locked?: boolean;
}>();

const emit = defineEmits<{
  /** Put the Challenges in this order: after a drop, and again with the saved order when its save failed */
  order: [ids: string[]];
  /** A row was picked up: an open editor closes */
  pick: [id: string];
  /** The new order could not be saved and the saved one is back */
  fail: [error: unknown];
  /** A keyboard step to say in the live region */
  announce: [text: string];
}>();

defineSlots<{
  /** One row */
  default: (props: RowSlotProps) => unknown;
}>();

/** What a row gets from the list. */
interface RowSlotProps {
  /** The Challenge the row shows */
  challenge: T;
  /** The row is the one that is picked up */
  dragging: boolean;
  /** Takes the `grab` of the row's grip */
  grab: (event: PointerEvent) => void;
  /** Takes the row's `press`: a pointer that went down on it, not on its grip (#663) */
  press: (event: PointerEvent) => void;
  /** The row is picked up with the keyboard, and where it stands in its Group; else null */
  pickedUp: GroupPlace | null;
  /** The id of the keys' description, for the row's grip */
  gripDescription: string;
}

const { t } = useI18n();
const list = useTemplateRef<HTMLElement>("list");
const slotEl = useTemplateRef<HTMLElement>("dropSlot");

/**
 * The list's rows with their keys, as the motion engine's `capture` and `flip` take them.
 * @returns each row's id and element, in the list's order
 */
function rows(): [string, HTMLElement][] {
  return [
    ...(list.value?.children ?? []),
  ]
    .filter((el): el is HTMLElement => el instanceof HTMLElement && !!el.dataset.row)
    .map(el => [el.dataset.row!, el]);
}

const reorder = useReorder({
  rows,
  groups: () => props.challenges.map(groupOf),
  slotEl: () => slotEl.value,
  commit: async (ids) => {
    emit("order", ids);
    await nextTick();
  },
  save: ids => props.save(ids),
  onPick: async (id) => {
    emit("pick", id);
    await nextTick();
  },
  onFail: error => emit("fail", error),
  gameOf: id => props.challenges.find(challenge => challenge.id === id)?.game ?? "",
  announce: text => emit("announce", text),
});
const { picked, slot, place } = reorder;

// Story 48: while a row is dragged or picked up, no row's tooltip shows under the pointer.
provide(TOOLTIPS_OFF, computed(() => picked.value !== null));

const description = useId();

/**
 * The row whose grip an event comes from.
 * @param event a key or a focus change inside the list
 * @returns the row's key, or null when the event is not a grip's
 */
function gripRow(event: Event): string | null {
  const target = event.target instanceof Element
    ? event.target
    : null;
  if (!target?.closest("[data-grip]"))
    return null;
  return target.closest<HTMLElement>("[data-row]")?.dataset.row ?? null;
}

/**
 * A key on a grip: the keyboard's reorder.
 * @param event the key going down
 */
function onKeydown(event: KeyboardEvent) {
  const id = gripRow(event);
  if (id && !props.locked)
    reorder.key(event, id);
}

/**
 * The focus leaving a grip, not by Tab, puts a row picked up with the keyboard back where it started.
 * @param event the focus going away
 */
function onFocusout(event: FocusEvent) {
  const id = gripRow(event);
  if (id)
    reorder.leave(id);
}

defineExpose({
  /** Every row with its key, for the list moves the container plays (R13). */
  rows,
});
</script>

<template>
  <div class="relative">
    <!-- The drop slot (03-components.md `challenge-row`, the prototype's `data-ghost`): where the row lands. -->
    <div
      v-show="slot"
      ref="dropSlot"
      data-drop-slot
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-0 top-0 rounded-(--row-radius) bg-[color-mix(in_oklab,var(--color-pinned)_22%,transparent)] outline-3 -outline-offset-3 outline-pinned-lip outline-dashed"
      :style="slot ? { height: `${slot.height}px`, transform: `translateY(${slot.top}px)` } : undefined"
    />
    <span :id="description" class="sr-only">{{ t(KEYBOARD_REORDER) }}</span>
    <ul
      ref="list"
      class="relative flex flex-col gap-(--row-gap)"
      @keydown="onKeydown"
      @focusout="onFocusout"
    >
      <li
        v-for="challenge in challenges"
        :key="challenge.id"
        :data-row="challenge.id"
        data-stag
        class="relative"
      >
        <slot
          :challenge="challenge"
          :dragging="picked === challenge.id"
          :grab="(event: PointerEvent) => locked || void reorder.grab(event, challenge.id)"
          :press="(event: PointerEvent) => locked || reorder.press(event, challenge.id)"
          :picked-up="picked === challenge.id ? place : null"
          :grip-description="description"
        />
      </li>
    </ul>
  </div>
</template>
