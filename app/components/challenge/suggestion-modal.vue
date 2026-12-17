<script setup lang="ts">
import type { CountedGenre } from "#shared/utils/genres";
import type { SurpriseEntry } from "#shared/utils/surprise";
import type { ChallengeRow } from "~/stores/winnies";

// The Suggestion dialog (spec #849 stories 33–41, #860; GLOSSARY.md Suggestion), from the kit: no Claude Design hand-off.
// The add row's die opens it, and it draws a first Suggestion from all Genres at once. Under the Genre picker (#858) the
// Suggestion shows as the Challenge row it would become (`ChallengeRow`'s `preview`): game, Variant and its Counter with
// the Target, never a time. The die rerolls with the chosen Genres, naming the one shown last so it does not come again;
// the check mark takes it into the Winnie and closes the dialog. When nothing is left, the dialog says so and only the
// die stays. The draw and the take are the container's (`ChallengeList`): a refused take leaves the dialog open, and the
// container says why.
const props = defineProps<{
  /** The Genres to pick from, with their counts (`GET /api/catalog/genres`). */
  genres: readonly CountedGenre[];
  /** Draws one Suggestion for the chosen Genres, none for all, leaving out the one shown last; null when none is left. */
  suggest: (genres: string[], last?: string) => Promise<SurpriseEntry | null>;
  /** Takes the Suggestion into the Winnie; resolves true once it is there, false when it was refused. */
  take: (entry: SurpriseEntry) => Promise<boolean>;
}>();

const { t } = useI18n();
const modal = useTemplateRef("modal");
const genresId = useId();

/** The chosen Genres' keys; none for all. */
const chosen = ref<string[]>([]);
/** The Suggestion shown; null before the first answer and when none is left. */
const entry = ref<SurpriseEntry | null>(null);
/** An answer came: with no entry, none is left. */
const answered = ref(false);
const rolling = ref(false);
const taking = ref(false);

/** The row the Suggestion would become: not started, nothing counted, a Counter for a Target above 1. */
const row = computed<ChallengeRow | null>(() => entry.value && {
  id: entry.value.id,
  winnieId: "",
  game: entry.value.game,
  gameId: "",
  spec: entry.value.winCondition,
  winConditionId: entry.value.id,
  note: null,
  status: "todo",
  pinned: false,
  allPlayers: false,
  position: 0,
  target: entry.value.target > 1
    ? entry.value.target
    : 0,
  count: 0,
  losses: 0,
  runLosses: 0,
  runStartSeconds: 0,
  accumulatedSeconds: 0,
  runningSince: null,
  resumeOnStart: false,
  createdAt: "",
  updatedAt: "",
});

/** Draws a Suggestion with the chosen Genres; a failed draw keeps what is shown, and the container says why. */
async function roll() {
  rolling.value = true;
  try {
    entry.value = await props.suggest([...chosen.value], entry.value?.id);
    answered.value = true;
  }
  catch {}
  finally {
    rolling.value = false;
  }
}

/** Takes the Suggestion into the Winnie, and closes once it is there. */
async function takeIt() {
  if (!entry.value)
    return;
  taking.value = true;
  try {
    if (await props.take(entry.value))
      modal.value?.close();
  }
  finally {
    taking.value = false;
  }
}

/** Opens the dialog anew, from all Genres, with its first Suggestion on the way. */
function open() {
  chosen.value = [];
  entry.value = null;
  answered.value = false;
  modal.value?.open();
  void roll();
}

defineExpose({
  open,
  close: () => modal.value?.close(),
});
</script>

<template>
  <UiModal
    ref="modal"
    :title="t('workspace.suggestion.title')"
    icon="casino"
    :action-label="t('workspace.suggestion.take')"
    :busy-label="t('workspace.suggestion.take')"
    :pending="taking"
    wide
    sheet
  >
    <div class="flex flex-col gap-2.5">
      <p class="m-0 font-body text-sm [font-weight:var(--font-weight-heavy)] text-text">
        <span :id="genresId">{{ t("workspace.suggestion.genres") }}</span>
        <span class="font-bold text-text-muted">- {{ t("workspace.suggestion.optional") }}</span>
      </p>
      <WinnieGenrePicker
        v-model="chosen"
        :genres="genres"
        :disabled="rolling || taking"
        :aria-labelledby="genresId"
      />
    </div>
    <div aria-live="polite" class="mt-3 min-h-(--row-h)">
      <div
        v-if="row"
        role="group"
        :aria-label="t('workspace.suggestion.preview')"
        :aria-busy="rolling ? 'true' : undefined"
        data-suggestion
      >
        <ChallengeRow
          :challenge="row"
          winnie-state="not-started"
          preview
        >
          <template v-if="row.target > 0" #counter>
            <UiCounter
              :value="0"
              :target="row.target"
              :subject="row.game"
              disabled
            />
          </template>
        </ChallengeRow>
      </div>
      <div
        v-else-if="answered"
        data-suggestion-none
        class="flex flex-col gap-1 py-2"
      >
        <p class="m-0 font-body text-md [font-weight:var(--font-weight-heavy)] text-text">
          {{ t("workspace.suggestion.none") }}
        </p>
        <p class="m-0">
          {{ t("workspace.suggestion.noneHelp") }}
        </p>
      </div>
    </div>
    <template #actions>
      <UiIconButton
        data-reroll
        icon="casino"
        :label="t('workspace.suggestion.reroll')"
        :busy="rolling"
        :disabled="taking"
        @click="roll"
      />
      <UiIconButton
        data-take
        icon="check"
        variant="primary"
        :label="t('workspace.suggestion.take')"
        :busy="taking"
        :disabled="!entry || rolling"
        @click="takeIt"
      />
    </template>
  </UiModal>
</template>
