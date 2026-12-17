<script setup lang="ts">
import type { CountedGenre } from "#shared/utils/genres";
import type { SuggestionAnswer, SurpriseEntry } from "#shared/utils/surprise";
import type { ChallengeRow } from "~/stores/winnies";
import { MAX_CHALLENGES_PER_WINNIE } from "#shared/constants";
import { catalogKey } from "#shared/utils/catalog-key";
import { orderLocked } from "#shared/utils/gauntlet";
import { winnieState } from "#shared/utils/winnie-state";
import { addChallengeForm } from "~/utils/add-challenge-form";
import { focusAfterDelete } from "~/utils/delete-challenge";
import { elsewhereSentence } from "~/utils/elsewhere-change";
import { REORDER_FAILED } from "~/utils/reorder";
import { cloneRow } from "~/utils/row-travel";

defineEmits<{
  /** The full add row's "start a new Winnie" (#415): the page opens Create Winnie. */
  create: [];
}>();

const winnieStore = useWinnieStore();
const { challenges, currentWinnie, totalCount, isComplete, takenBack, changedElsewhere } = storeToRefs(winnieStore);

const m = useWinniesMotion();
const clock = useSurfaceClock();
const { t } = useI18n();
const look = useLook();

// THE ROWS AND THEIR ORDER (#421)

/** What `ChallengeRows` exposes. */
interface RowsHandle {
  /** Every row with its key, as the motion engine's `capture` and `flip` take them */
  rows: () => [string, HTMLElement][];
}
const rows = useTemplateRef<RowsHandle>("rows");
const rowEls = () => rows.value?.rows() ?? [];

const toast = useToast();

/**
 * Stores a dragged row's new order. The list already shows it; a rejection makes `ChallengeRows` put the saved one back.
 * @param ids every Challenge's id, in the new order
 */
async function saveOrder(ids: string[]) {
  if (!currentWinnie.value)
    return;
  await $fetch(`/api/winnies/${currentWinnie.value.id}/reorder`, {
    method: "POST",
    body: { ids },
  });
}

const { announce } = useLiveRegion();

// A Won, an un-win, a pin and an unpin move a row to its place in its new Group (#420). The list draws the travel's
// order: a Won row stays where it is while its moment plays (#521).
const { shown } = useRowTravel({
  list: () => challenges.value,
  rows: rowEls,
  announce,
  takenBack: () => takenBack.value,
});

// A change from another device (#671) is said once, in the Workspace's own sentence (F13): after the render, so it takes
// the place of what the Won and the Winnie state would say about the same change.
watch(changedElsewhere, (change) => {
  const sentence = change && currentWinnie.value && elsewhereSentence(t, change, currentWinnie.value);
  if (sentence)
    announce(sentence);
}, { flush: "post" });

// DUPLICATE (#418)

// A row's menu makes the copy; the list puts it below its original, sliding in from on top of it while the rows below
// make room (R15), on the same capture and FLIP as a travel.
provideShowDuplicate(async (copy, originalId) => {
  const prev = m.capture(rowEls());
  winnieStore.insertDuplicateChallenge(copy);
  await nextTick();
  cloneRow(m, prev, rowEls(), { id: copy.id, original: originalId });
});

// THE ADD ROW (#414)

// The Catalog's suggestions (spec #213) for the game and Variant fields of the add row and of the edit cards below
provideCatalog({
  games: (text, signal) => $fetch<string[]>("/api/catalog/games", {
    query: { text },
    signal,
  }),
  // No game, no Game: nothing to ask
  winConditions: async (game, text, signal) => catalogKey(game)
    ? $fetch<string[]>("/api/catalog/win-conditions", {
        query: {
          game,
          ...(text
            ? { text }
            : {}),
        },
        signal,
      })
    : [],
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
  t,
});

// At 50 the row is locked (#415). The Challenge Quota never locks it ahead: the refusal of an add says so.
const full = computed(() => totalCount.value >= MAX_CHALLENGES_PER_WINNIE);
// A Given up Winnie takes no new Challenge either (spec #165): the row is locked and says why.
const givenUp = computed(() => currentWinnie.value !== null && winnieState(currentWinnie.value) === "given-up");

// In order (#739): once the Run is played the order is locked until the Reset.
const locked = computed(() => currentWinnie.value !== null && orderLocked(currentWinnie.value));

// Another Winnie gets an empty row: half-typed text belongs to the Winnie it was typed for.
watch(() => currentWinnie.value?.id, () => form.reset());

const addRow = useTemplateRef("addRow");

// THE SUGGESTION (spec #849 stories 33–41, #860)

// The add row's die opens the dialog. The Genres are read the first time it opens, and again after a failed read. A
// Suggestion is drawn for the Winnie on the server; taking it is an add like Add's, so the Quota and the 50 refuse it
// alike, and the new row lands at the bottom of the Open Challenges.
const suggestionModal = useTemplateRef("suggestionModal");
const { data: genreList, status: genreStatus, execute: readGenres } = useFetch<CountedGenre[]>("/api/catalog/genres", {
  server: false,
  immediate: false,
  default: () => [],
});

/** Opens the Suggestion dialog. */
function openSuggestion() {
  if (genreStatus.value === "idle" || genreStatus.value === "error")
    void readGenres();
  suggestionModal.value?.open();
}

/**
 * Draws a Suggestion for the Winnie.
 * @param genres the chosen Genres' keys, none for all
 * @param last the one shown last
 * @returns the Suggestion, or null when none is left
 */
async function suggest(genres: string[], last?: string): Promise<SurpriseEntry | null> {
  if (!currentWinnie.value)
    return null;
  try {
    const answer = await $fetch<SuggestionAnswer>(`/api/winnies/${currentWinnie.value.id}/suggestion`, {
      method: "POST",
      body: {
        genres,
        ...(last && { last }),
      },
    });
    return answer.entry;
  }
  catch (thrown) {
    toastApiError(thrown);
    throw thrown;
  }
}

/**
 * Takes a Suggestion into the Winnie, as Add adds a Challenge.
 * @param entry the one the dialog shows
 * @returns true once it is in the list, false when it was refused
 */
async function takeSuggestion(entry: SurpriseEntry): Promise<boolean> {
  if (!currentWinnie.value)
    return false;
  try {
    const created = await $fetch(`/api/winnies/${currentWinnie.value.id}/challenges`, {
      method: "POST",
      body: {
        game: entry.game,
        spec: entry.winCondition,
        ...(entry.target > 1 && { target: entry.target }),
      },
    });
    void showAdded(created);
    return true;
  }
  catch (thrown) {
    toastApiError(thrown);
    return false;
  }
}

// DELETE CHALLENGE (#423)

// One modal for the whole list: a row's menu asks through `useDeleteChallenge`.
const deleteModal = useTemplateRef("deleteModal");
provideDeleteChallenge(challenge => deleteModal.value?.open(challenge));

// THE LAST LIFE (#735)

// One dialog for the whole list: a row's Loss counter asks through `useAskReset` for the Loss that would be the Reset.
const lastLifeModal = useTemplateRef("lastLifeModal");

// An empty Winnie's Surprise (#859): the empty state's offer opens it.
const fillModal = useTemplateRef("fillModal");
provideAskReset(challengeId => lastLifeModal.value?.open(challengeId));

/**
 * Deletes the confirmed Challenge without waiting for the server (#524). The store sends the delete at the confirm, for
 * the Winnie it was confirmed on. Once the modal has closed the row leaves (R14), the others close the gap, and the
 * focus goes to the next row's menu button, else the previous row's, else the add row. A refused delete puts the row
 * back at its place, where it enters again, and the store's toast says so. On another Winnie, which the Owner switched
 * to meanwhile, nothing plays.
 * @param id the Challenge to delete
 * @param closed the modal has played its leave and given the focus back
 */
async function deleteConfirmed(id: string, closed: Promise<void>) {
  const winnieId = currentWinnie.value?.id;
  const onIts = () => currentWinnie.value?.id === winnieId;
  let next: string | null = null;
  let prev = new Map<string, DOMRect>();
  const leave = async () => {
    await closed;
    if (!onIts())
      return;
    next = focusAfterDelete(id, shown.value.map(challenge => challenge.id));
    await m.exitRow(rowEls().find(([rowId]) => rowId === id)?.[1] ?? null);
    prev = m.capture(rowEls());
  };
  const left = leave();
  const deleted = winnieStore.deleteChallenge(id, () => left);
  await left;
  if (!onIts())
    return;
  // The store has taken the row out by now, or does before the render.
  await nextTick();
  m.flip(prev, rowEls());
  const menu = next === null
    ? null
    : rowEls().find(([rowId]) => rowId === next)?.[1].querySelector<HTMLElement>("[aria-haspopup=\"menu\"]");
  if (menu)
    menu.focus();
  else
    addRow.value?.focus();

  if (await deleted || !onIts())
    return;
  await nextTick();
  m.enterRow(rowEls().find(([rowId]) => rowId === id)?.[1] ?? null);
}
</script>

<template>
  <!-- A Complete Winnie takes no new Challenge (#424): the add row is gone until an un-win leaves it Paused. A Player's
       chip carried over it lands nowhere (`data-no-drop`, #683). -->
  <template v-if="currentWinnie && !isComplete">
    <ChallengeAddRow
      ref="addRow"
      data-no-drop
      :form
      :full
      :given-up
      @create="$emit('create')"
      @suggest="openSuggestion"
    />
  </template>

  <ChallengeHeading v-if="currentWinnie" />

  <ChallengeEmpty
    v-if="currentWinnie && totalCount === 0"
    @add="addRow?.focus()"
    @surprise="fillModal?.open()"
  >
    <!-- In Minimal (frame 26b) no Face: the empty state's icon. -->
    <template #face>
      <UiFace
        v-if="look === 'kawaii'"
        mood="ready"
        :size="72"
      />
      <UiEmptyIcon v-else icon="playlist_add" />
    </template>
  </ChallengeEmpty>

  <!-- Picking up any row closes the open edit card without saving it, as Cancel does (#419). A row in view at the page
       load's first paint comes in (#729, `useWorkspaceEntrance`): the row inside its list item, which is what travels. -->
  <ChallengeRows
    v-show="totalCount > 0"
    ref="rows"
    v-slot="{ challenge, dragging, grab, press, pickedUp, gripDescription }"
    :challenges="shown"
    :save="saveOrder"
    :locked="locked"
    @order="winnieStore.applyChallengeOrder"
    @pick="winnieStore.stopEdit()"
    @fail="toast.error(t(REORDER_FAILED))"
    @announce="announce"
  >
    <WorkspaceChallengeRow
      data-entrance="rise"
      :challenge
      :dragging
      :picked-up
      :grip-description
      @grab="grab"
      @press="press"
    />
  </ChallengeRows>

  <WorkspaceDeleteChallengeModal ref="deleteModal" @confirmed="deleteConfirmed" />
  <WorkspaceLastLifeModal ref="lastLifeModal" />
  <WorkspaceFillWinnieModal ref="fillModal" />
  <ChallengeSuggestionModal
    ref="suggestionModal"
    :genres="genreList"
    :suggest
    :take="takeSuggestion"
  />
</template>
