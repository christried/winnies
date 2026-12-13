<script setup lang="ts">
import type { CatalogChoice } from "~/utils/admin-catalog-merge";

// The admin panel's merge (spec #654 stories 23, 24 and 35, #707): a Game into another Game, found by a search of the
// Catalog's Games, or a Win Condition into another of its Game, chosen among them; then the merge is held for a second,
// as the panel's delete of an Owner (#507, `admin-delete-owner-modal.vue`). The field is the kit's combobox, the add
// row's, listing what can be merged into; once one is picked, the body says what the merge does to both. Built from the
// kit on the app's modal; the hand-off has no admin panel (`docs/design-deviations.md`). Presentational: the page finds
// the choices, merges, says whether it is `pending`, and words a refusal into `error`.
const props = defineProps<{
  /** What is merged: a Game, or a Win Condition of the Game. */
  kind: "game" | "win-condition";
  /** The name of the one merged away, in the title and the body. */
  name: string;
  /**
   * What it can be merged into for a typed text, the best first, at most eight. A Win Condition's are asked for with no
   * text too, as the field takes the focus.
   */
  choices: (text: string, signal: AbortSignal) => Promise<CatalogChoice[]>;
  /** The merge is in flight: "Merging…", and the field takes no typing. */
  pending?: boolean;
  /** The last merge's refusal or failure, worded: the error box shows it, and the action reads Try again. */
  error?: string;
}>();

const emit = defineEmits<{
  /** The merge was held for the whole hold, with one picked: a click only hints. */
  confirm: [into: CatalogChoice];
  /** The dialog has played its leave and given the focus back. */
  closed: [];
}>();

const { t } = useI18n();
const modal = useTemplateRef("modal");
const field = useTemplateRef("field");

/** What is typed in the field; picking puts a choice's name there. */
const text = ref("");
/** The choices the field has listed, by name: the one whose name the field holds is the one merged into. */
const listed = ref<Record<string, CatalogChoice>>({});
/** A hold was tried with nothing picked: the field says so until one is. */
const missing = ref(false);

const chosen = computed(() => listed.value[text.value] ?? null);
const game = computed(() => props.kind === "game");

watch(chosen, (choice) => {
  if (choice)
    missing.value = false;
});

/**
 * The combobox's options for a typed text: the choices' names, each remembered to be found by its name.
 * @param typed what is typed
 * @param signal aborts a request no longer wanted
 * @returns the names
 */
async function suggest(typed: string, signal: AbortSignal): Promise<string[]> {
  const found = await props.choices(typed, signal);
  listed.value = {
    ...listed.value,
    ...Object.fromEntries(found.map(choice => [choice.name, choice])),
  };
  return found.map(choice => choice.name);
}

/**
 * Whether the hold may start: only with a choice picked; without one the field shakes and says to pick one.
 * @returns true with one picked
 */
function mayHold(): boolean {
  if (chosen.value)
    return true;
  missing.value = true;
  field.value?.shake();
  return false;
}

/** The merge was held: the choice goes to the page. */
function confirm() {
  if (chosen.value)
    emit("confirm", chosen.value);
}

defineExpose({
  open: () => {
    text.value = "";
    listed.value = {};
    missing.value = false;
    modal.value?.open();
  },
  close: () => modal.value?.close(),
});
</script>

<template>
  <UiModal
    ref="modal"
    :title="t(game ? 'admin.catalog.merge.gameTitle' : 'admin.catalog.merge.winConditionTitle', { name })"
    icon="arrow_forward"
    :action-label="t(error ? 'common.tryAgain' : 'admin.catalog.merge.action')"
    :busy-label="t('admin.catalog.merge.busy')"
    destructive
    hold
    :may-hold="mayHold"
    :pending="pending"
    @action="confirm"
    @closed="emit('closed')"
  >
    <div data-admin-merge class="flex flex-col gap-3.5 text-text">
      <UiCombobox
        ref="field"
        v-model="text"
        :kind="game ? 'game' : 'winCondition'"
        :open-on-focus="!game"
        :suggest="suggest"
        :label="t(game ? 'admin.catalog.merge.gameLabel' : 'admin.catalog.merge.winConditionLabel')"
        :list-label="t(game ? 'admin.catalog.merge.gameList' : 'admin.catalog.merge.winConditionList')"
        variant="inline"
        autocomplete="off"
        autofocus
        :readonly="pending"
        :error="missing ? t(game ? 'admin.catalog.merge.gameMissing' : 'admin.catalog.merge.winConditionMissing') : undefined"
        :hint="t(game ? 'admin.catalog.merge.gameHint' : 'admin.catalog.merge.winConditionHint')"
      />
      <!-- What the merge does, once there is one to say it of. Names are what Owners or Admins typed: never translated. -->
      <p
        v-if="chosen"
        data-admin-merge-body
        class="m-0 [overflow-wrap:anywhere]"
      >
        {{ t(game ? 'admin.catalog.merge.gameBody' : 'admin.catalog.merge.winConditionBody', { name, into: chosen.name }) }}
      </p>
      <!-- The Delete Winnie modal's error box. It exists only after a failure, so its insert is announced. -->
      <div
        v-if="error"
        role="alert"
        class="flex items-start gap-2.5 rounded-lg bg-danger-surface px-4 py-3.5 text-danger-text shadow-[0_0_0_2px_var(--color-danger)]"
      >
        <UiIcon name="error" fill />
        <span class="min-w-0 text-[15px] leading-[1.45] [font-weight:var(--font-weight-strong)] [text-wrap:pretty]">
          {{ error }}
        </span>
      </div>
    </div>
  </UiModal>
</template>
