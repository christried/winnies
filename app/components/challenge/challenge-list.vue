<script setup lang="ts">
import type { DeletedChallenge } from "~/composables/use-delete-challenge";
import type { ChallengeRow } from "~/stores/winnies";
import { useDragAndDrop } from "@formkit/drag-and-drop/vue";
import { MAX_CHALLENGES_PER_WINNIE } from "#shared/constants";
import { addChallengeForm } from "~/utils/add-challenge-form";
import { focusAfterDelete } from "~/utils/delete-challenge";

defineEmits<{
  /** The full add row's "start a new Winnie" (#415): the page opens Create Winnie. */
  create: [];
}>();

const winnieStore = useWinnieStore();
const { challenges, currentWinnie, totalCount, pending, isComplete } = storeToRefs(winnieStore);

const m = useWinniesMotion();
const clock = useSurfaceClock();

// DRAG & DROP

const [parent, items] = useDragAndDrop(challenges.value, {
  // assigned in challenge-row component
  dragHandle: ".drag-grip",
  draggingClass: "opacity-80",
  dropZoneClass: "border-2",
  // Picking up any row closes the open edit card without saving it, as Cancel does (#419)
  onDragstart: () => winnieStore.stopEdit(),
  onDragend,
});

// Mirrors new Challenge entries into draggable items
watch(challenges, next => (items.value = [...next]));

/**
 * Clamps the Challenge order order to decisions made in sortChallenges.
 * Then sends new order to DB. Then syncronizes db into store into draggable items
 */
async function onDragend() {
  const clampedChallenges = sortChallenges(
    items.value.map((challenge, index) => ({ ...challenge, position: index })),
  );

  items.value = clampedChallenges;

  if (!currentWinnie.value)
    return;

  const orderedIds = clampedChallenges.map(challenge => challenge.id);

  try {
    await $fetch(`/api/winnies/${currentWinnie.value.id}/reorder`, {
      method: "POST",
      body: { ids: orderedIds },
    });
    winnieStore.applyChallengeOrder(orderedIds);
  }
  catch (error) {
    toastApiError(error);
    items.value = [...challenges.value];
  }
}

// THE ADD ROW (#414)

/**
 * The list's rows with their keys, as the motion engine's `capture` and `flip` take them.
 * @returns each row's id and element
 */
function rowEls(): [string, HTMLElement][] {
  const list = parent.value as HTMLElement | undefined;
  return [
    ...(list?.children ?? []),
  ]
    .filter((el): el is HTMLElement => el instanceof HTMLElement && !!el.dataset.row)
    .map(el => [el.dataset.row!, el]);
}

// A Won, an un-win, a pin and an unpin move a row to its place in its new Group (#420).
useRowTravel({
  list: () => challenges.value,
  rows: rowEls,
  announce: useLiveRegion().announce,
});

/**
 * Puts the created Challenge in the list: the new row enters and the others make room (R13).
 * @param created the row the server created
 */
async function showAdded(created: ChallengeRow) {
  const prev = m.capture(rowEls());
  winnieStore.addChallenge(created);
  await nextTick();
  m.enterRow(rowEls().find(([id]) => id === created.id)?.[1] ?? null);
  m.flip(prev, rowEls());
}

const form = addChallengeForm<ChallengeRow>({
  add: async (body) => {
    if (!currentWinnie.value)
      throw new Error("No Winnie to add the Challenge to.");
    const created = await $fetch(`/api/winnies/${currentWinnie.value.id}/challenges`, { method: "POST", body });
    return created;
  },
  onAdded: created => void showAdded(created),
  failed: thrown => toastApiError(thrown),
  now: () => clock.now.value,
});

// At 50 the row is locked (#415). The Challenge Quota never locks it ahead: the refusal of an add says so.
const full = computed(() => totalCount.value >= MAX_CHALLENGES_PER_WINNIE);

// Another Winnie gets an empty row: half-typed text belongs to the Winnie it was typed for.
watch(() => currentWinnie.value?.id, () => form.reset());

const addRow = useTemplateRef("addRow");

const showSkeleton = useDelayed(pending);

// DELETE CHALLENGE (#423)

// One modal for the whole list: a row's menu asks through `useDeleteChallenge`.
const deleteModal = useTemplateRef("deleteModal");
provideDeleteChallenge(challenge => deleteModal.value?.open(challenge));

/**
 * Takes out the row the server has deleted, once the modal has closed: the row leaves (R14), the others close the gap, and
 * the focus goes to the next row's menu button, else the previous row's, else the add row.
 * @param deleted what the delete answered
 */
async function showRemoved(deleted: DeletedChallenge) {
  const next = focusAfterDelete(deleted.id, challenges.value.map(challenge => challenge.id));
  await m.exitRow(rowEls().find(([id]) => id === deleted.id)?.[1] ?? null);
  const prev = m.capture(rowEls());
  winnieStore.removeChallenge(deleted);
  await nextTick();
  m.flip(prev, rowEls());
  const menu = next === null
    ? null
    : rowEls().find(([id]) => id === next)?.[1].querySelector<HTMLElement>("[aria-haspopup=\"menu\"]");
  if (menu)
    menu.focus();
  else
    addRow.value?.focus();
}
</script>

<template>
  <!-- A Complete Winnie takes no new Challenge (#424): the add row is gone until an un-win leaves it Paused. -->
  <template v-if="currentWinnie && !isComplete">
    <div v-if="showSkeleton" class="h-24 w-full" />
    <ChallengeAddRow
      v-else
      ref="addRow"
      :form
      :full
      @create="$emit('create')"
    />
  </template>

  <ChallengeHeading v-if="currentWinnie" />

  <ChallengeEmpty
    v-if="currentWinnie && totalCount === 0"
    @add="addRow?.focus()"
  >
    <template #face>
      <UiFace mood="ready" :size="72" />
    </template>
  </ChallengeEmpty>

  <ul
    v-show="totalCount > 0"
    ref="parent"
    class="flex flex-col gap-(--row-gap)"
  >
    <li
      v-for="challenge in items"
      :key="challenge.id"
      :data-row="challenge.id"
    >
      <WorkspaceChallengeRow :challenge="challenge" />
    </li>
  </ul>

  <WorkspaceDeleteChallengeModal ref="deleteModal" @deleted="showRemoved" />
</template>
