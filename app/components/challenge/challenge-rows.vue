<script setup lang="ts" generic="T extends SortableChallenge & { id: string }">
import type { SortableChallenge } from "#shared/utils/sort-challenge";

// The list of a Winnie's Challenge rows and their reordering (#421, frame 07): the rows `--row-gap` apart, and the
// dashed Lilac slot that shows where a dragged row would land. Presentational: the Challenges come in already in the
// list's order, the row is the caller's (its slot), and a new order goes out as `order` for the caller to apply and
// through `save` for it to store. `useReorder` does the dragging; a slot only opens inside the row's Group.
const props = defineProps<{
  /** The Challenges, in the list's order (`sortChallenges`) */
  challenges: T[];
  /** Saves a new order, given as every Challenge's id; a rejection puts the saved order back */
  save: (ids: string[]) => Promise<unknown>;
}>();

const emit = defineEmits<{
  /** Put the Challenges in this order: after a drop, and again with the saved order when its save failed */
  order: [ids: string[]];
  /** A row was picked up: an open editor closes */
  pick: [id: string];
  /** The new order could not be saved and the saved one is back */
  fail: [error: unknown];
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
}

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
});
const { picked, slot } = reorder;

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
    <ul ref="list" class="relative flex flex-col gap-(--row-gap)">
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
          :grab="(event: PointerEvent) => void reorder.grab(event, challenge.id)"
        />
      </li>
    </ul>
  </div>
</template>
