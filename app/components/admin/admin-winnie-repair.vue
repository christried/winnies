<script lang="ts" setup>
import type { AdminChallenge, AdminWinnieDetail } from "#shared/utils/admin-winnie";
import type { AdminChallengeForm } from "~/utils/admin-challenge-form";
import type { AdminWinnieActions } from "~/utils/admin-winnie-actions";
import { MAX_WINNIE_NAME_LENGTH } from "#shared/constants";
import { adminChallengeForm } from "~/utils/admin-challenge-form";
import { apiErrorMessage, serverFieldError } from "~/utils/api-error";
import { deleteCompletes } from "~/utils/delete-challenge";
import { renameOutcome } from "~/utils/winnie-name";

// The admin panel's Winnie (#585, spec #566 stories 35 to 43): any Owner's Winnie with its Challenges in the Owner's
// order, each with its game, Variant, Note, Counter and Target and whether it is Won. The Admin renames the Winnie
// and deletes it, edits a Challenge in a dialog and deletes it. Each delete asks first, in the Workspace's own dialogs:
// Delete Winnie names the Winnie and how many Challenges go with it, Delete Challenge the game and what goes with it.
// It draws and asks: the writes are the page's (`actions`), so a component test renders it with its own. A plain table on a
// raised card in the Workspace's look, as the list of Winnies; the hand-off has no admin panel
// (`docs/design-deviations.md`).
const props = defineProps<{
  /** The Winnie as the admin API answered it. */
  winnie: AdminWinnieDetail;
  /** The writes. */
  actions: AdminWinnieActions;
}>();

const { t } = useI18n();
const toast = useToast();

const HEAD = "px-4 py-3 text-left text-xs [font-weight:var(--font-weight-heavy)] text-text-muted hyphens-auto";
const CELL = "px-4 py-3.5 align-top text-sm [font-weight:var(--font-weight-strong)] text-text";

// Rename: the Workspace summary's rule (an empty or unchanged name cancels, one past the limit is refused).
const renaming = ref(false);
const renameError = ref<string>();
const renameDraft = ref<string>();

/**
 * Saves the name the rename was given.
 * @param draft the text in the rename's input
 */
async function rename(draft: string) {
  const outcome = renameOutcome(t, draft, props.winnie.name);
  if (outcome.action === "cancel") {
    renaming.value = false;
    return;
  }
  if (outcome.action === "refuse") {
    renameError.value = outcome.message;
    return;
  }
  try {
    await props.actions.rename(outcome.name);
  }
  catch (error) {
    renameDraft.value = outcome.name;
    renameError.value = serverFieldError(error, "name", t) ?? apiErrorMessage(error, t);
    return;
  }
  renameError.value = undefined;
  renameDraft.value = undefined;
  renaming.value = false;
  toast.success(t("admin.winnie.renamed", { name: outcome.name }));
}

watch(renaming, (on) => {
  if (!on) {
    renameError.value = undefined;
    renameDraft.value = undefined;
  }
});

// Delete Winnie: the Workspace's dialog, held for a second (#507). A failure removes nothing and offers Try again.
const deleteWinnieModal = useTemplateRef("deleteWinnieModal");
const deletingWinnie = ref(false);
const deleteWinnieFailed = ref(false);

/** Opens Delete Winnie, without the last attempt's error. */
function askDeleteWinnie() {
  deleteWinnieFailed.value = false;
  deleteWinnieModal.value?.open();
}

/** Deletes the Winnie once the hold confirmed it; the page then leaves for the list. A failure offers Try again. */
async function confirmDeleteWinnie() {
  if (deletingWinnie.value)
    return;
  deletingWinnie.value = true;
  deleteWinnieFailed.value = false;
  try {
    await props.actions.deleteWinnie();
  }
  catch {
    deleteWinnieFailed.value = true;
    return;
  }
  finally {
    deletingWinnie.value = false;
  }
  deleteWinnieModal.value?.close();
}

// Edit: one form per opened dialog, on the Challenge as it was when it opened.
const editModal = useTemplateRef("editModal");
/** The Challenge the edit dialog is open on, and its form. */
interface Editing {
  /** The Challenge as it was when the dialog opened. */
  challenge: AdminChallenge;
  /** The dialog's form. */
  form: AdminChallengeForm;
}
const editing = shallowRef<Editing>();

/**
 * Opens the edit dialog on a Challenge, with a form of its own.
 * @param challenge the row's Challenge
 */
async function openEdit(challenge: AdminChallenge) {
  editing.value = {
    challenge,
    form: adminChallengeForm(challenge, {
      save: body => props.actions.editChallenge(challenge.id, body),
      failed: error => toast.error(apiErrorMessage(error, t)),
      t,
    }),
  };
  await nextTick();
  editModal.value?.open();
}

/** Closes the edit dialog once it saved, and says so. */
function edited() {
  const game = editing.value?.form.game.value.trim();
  editModal.value?.close();
  if (game)
    toast.success(t("admin.winnie.saved", { game }));
}

// Delete Challenge: the Workspace's dialog, with its "Delete and complete" variant. It closes on the confirm; a refused
// delete says so in a toast and leaves the row where it is.
const deleteChallengeModal = useTemplateRef("deleteChallengeModal");
const deleting = shallowRef<AdminChallenge>();

/**
 * Opens Delete Challenge on a Challenge.
 * @param challenge the row's Challenge
 */
async function askDeleteChallenge(challenge: AdminChallenge) {
  deleting.value = challenge;
  await nextTick();
  deleteChallengeModal.value?.open();
}

const deletingCompletes = computed(() => {
  const challenge = deleting.value;
  if (!challenge)
    return undefined;
  const statuses = props.winnie.challenges.map(c => ({
    id: c.id,
    status: c.won ? "won" as const : "todo" as const,
  }));
  return deleteCompletes(challenge.id, statuses)
    ? props.winnie.name
    : undefined;
});

/** Closes Delete Challenge and deletes; a refusal is a toast, and the row stays. */
async function confirmDeleteChallenge() {
  const challenge = deleting.value;
  deleteChallengeModal.value?.close();
  if (!challenge)
    return;
  try {
    await props.actions.deleteChallenge(challenge.id);
  }
  catch (error) {
    toast.error(apiErrorMessage(error, t));
    return;
  }
  toast.success(t("admin.winnie.deletedChallenge", { game: challenge.game }));
}

/**
 * A Challenge's Counter as the table shows it.
 * @param challenge the row's Challenge
 * @returns `count / Target`, or the words for no Counter
 */
function counterText(challenge: AdminChallenge) {
  return challenge.target > 0
    ? t("admin.winnie.counter", { count: challenge.count, target: challenge.target })
    : t("admin.winnie.noCounter");
}
</script>

<template>
  <section
    aria-labelledby="admin-winnie-heading"
    class="flex flex-col gap-5 rounded-(--card-radius) bg-surface px-7 py-8 shadow-raised-lg max-sm:px-4"
  >
    <div class="flex flex-col gap-3 px-4">
      <div>
        <UiButton
          href="/admin"
          variant="ghost"
          size="sm"
          icon="arrow_back"
        >
          {{ $t("admin.winnie.back") }}
        </UiButton>
      </div>
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <UiInlineEdit
            id="admin-winnie-heading"
            v-model:editing="renaming"
            :value="winnie.name"
            :label="$t('admin.winnie.nameLabel')"
            as="h1"
            :soft-limit="MAX_WINNIE_NAME_LENGTH"
            :error="renameError"
            :draft="renameDraft"
            class="text-[34px]"
            @save="rename"
            @click="renaming = true"
          />
        </div>
        <div class="flex flex-wrap items-center gap-2.5">
          <UiButton
            icon="edit"
            size="sm"
            :disabled="renaming"
            @click="renaming = true"
          >
            {{ $t("admin.winnie.rename") }}
          </UiButton>
          <UiButton
            icon="delete"
            size="sm"
            variant="danger"
            @click="askDeleteWinnie"
          >
            {{ $t("admin.winnie.delete") }}
          </UiButton>
        </div>
      </div>
      <p class="m-0 flex flex-wrap gap-x-5 gap-y-1 text-sm [font-weight:var(--font-weight-strong)] text-text-muted">
        <span data-admin-owner class="[overflow-wrap:anywhere]">{{ $t("admin.winnie.owner", { name: winnie.owner.name }) }}</span>
        <span :data-state="winnie.state">{{ $t("admin.winnie.state", { state: $t(ADMIN_STATE_WORDS[winnie.state]) }) }}</span>
        <span :data-game-mode="winnie.gameMode">{{ $t("admin.winnie.gameMode", { mode: adminGameModeLabel(winnie, t) }) }}</span>
      </p>
    </div>

    <h2 id="admin-winnie-challenges" class="m-0 px-4 text-lg [font-weight:var(--font-weight-heavy)] text-text">
      {{ $t("admin.winnie.challenges") }}
    </h2>

    <p
      v-if="winnie.challenges.length === 0"
      data-admin-empty
      class="m-0 rounded-[22px] bg-surface-sunken px-5 py-6 text-center text-sm [font-weight:var(--font-weight-strong)] text-text-muted"
    >
      {{ $t("admin.winnie.empty") }}
    </p>

    <!-- A scroll container a keyboard user can reach, as the list of Winnies has it. -->
    <div
      v-else
      data-admin-scroll
      role="group"
      tabindex="0"
      aria-labelledby="admin-winnie-challenges"
      class="overflow-auto rounded-[22px] focus-halo-outline"
    >
      <table class="w-full table-fixed border-collapse font-body max-xl:min-w-[860px]">
        <colgroup>
          <col class="w-[22%]">
          <col class="w-[22%]">
          <col class="w-[26%]">
          <col class="w-[10%]">
          <col class="w-[10%]">
          <col class="w-[10%]">
        </colgroup>
        <thead>
          <tr class="border-0 border-b-2 border-solid border-surface-sunken">
            <th scope="col" :class="HEAD">
              {{ $t("admin.winnie.columns.game") }}
            </th>
            <th scope="col" :class="HEAD">
              {{ $t("admin.winnie.columns.spec") }}
            </th>
            <th scope="col" :class="HEAD">
              {{ $t("admin.winnie.columns.note") }}
            </th>
            <th scope="col" :class="HEAD">
              {{ $t("admin.winnie.columns.counter") }}
            </th>
            <th scope="col" :class="HEAD">
              {{ $t("admin.winnie.columns.won") }}
            </th>
            <th scope="col" :class="HEAD">
              <span class="sr-only">{{ $t("admin.winnie.columns.actions") }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="challenge in winnie.challenges"
            :key="challenge.id"
            data-admin-challenge
            class="border-0 border-b-2 border-solid border-surface-sunken last:border-b-0"
          >
            <th
              scope="row"
              class="text-left [overflow-wrap:anywhere]"
              :class="[CELL]"
            >
              {{ challenge.game }}
            </th>
            <td class="[overflow-wrap:anywhere]" :class="[CELL]">
              {{ challenge.spec }}
            </td>
            <td class="[overflow-wrap:anywhere] whitespace-pre-line" :class="[CELL]">
              {{ challenge.note }}
            </td>
            <td class="whitespace-nowrap tabular-nums" :class="[CELL]">
              {{ counterText(challenge) }}
            </td>
            <td
              class="whitespace-nowrap"
              :class="[CELL]"
              :data-won="challenge.won"
            >
              {{ $t(challenge.won ? "admin.winnie.won" : "admin.winnie.open") }}
            </td>
            <td class="whitespace-nowrap" :class="[CELL]">
              <div class="flex justify-end gap-2">
                <UiIconButton
                  icon="edit"
                  size="sm"
                  variant="ghost"
                  :label="$t('admin.winnie.editChallenge', { game: challenge.game })"
                  @click="openEdit(challenge)"
                />
                <UiIconButton
                  icon="delete"
                  size="sm"
                  variant="ghost"
                  :label="$t('admin.winnie.deleteChallenge', { game: challenge.game })"
                  @click="askDeleteChallenge(challenge)"
                />
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <WinnieDeleteWinnieModal
      ref="deleteWinnieModal"
      :name="winnie.name"
      :challenge-count="winnie.challenges.length"
      :pending="deletingWinnie"
      :failed="deleteWinnieFailed"
      @confirm="confirmDeleteWinnie"
    />
    <AdminEditChallengeModal
      v-if="editing"
      :key="editing.challenge.id"
      ref="editModal"
      :form="editing.form"
      :game="editing.challenge.game"
      @saved="edited"
      @closed="editing = undefined"
    />
    <ChallengeDeleteChallengeModal
      v-if="deleting"
      :key="deleting.id"
      ref="deleteChallengeModal"
      :game="deleting.game"
      :counter="deleting.target > 0"
      :completes="deletingCompletes"
      @confirm="confirmDeleteChallenge"
      @closed="deleting = undefined"
    />
  </section>
</template>
