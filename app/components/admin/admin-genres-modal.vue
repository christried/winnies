<script setup lang="ts">
import type { Genre } from "#shared/utils/genres";
import { GENRES, inGenreOrder, MAX_GENRES, MIN_GENRES } from "#shared/utils/genres";

// The admin panel's Genres of a Game (spec #655 stories 9 and 14, #711): every Genre of Winnies' list as a toggle, one
// to three on, opening with the Game's Genres now. Built from the kit on the app's modal, as the Expected time
// (`admin-expected-time-modal.vue`): the toggles are small secondary `UiButton`s that hold their press-down look while on
// (`aria-pressed`), with `check` before the name, and once three are on the others wait. The hand-off has no admin
// panel (`docs/design-deviations.md`). Presentational: saving with none is refused here, under the toggles, and the page
// writes, says whether it is `pending`, and words the server's refusal into `error`.
const props = defineProps<{
  /** The Game's name, in the title. */
  name: string;
  /** The Game's Genres now, what the toggles open with. */
  genres: readonly Genre[];
  /** The write is in flight: "Saving…", and the toggles wait. */
  pending?: boolean;
  /** The last write's refusal, worded, under the toggles. */
  error?: string;
}>();

const emit = defineEmits<{
  /** Save was pressed with one to three on: them, in the list's order. The page closes the dialog once it is written. */
  save: [genres: Genre[]];
  /** The dialog has played its leave and given the focus back. */
  closed: [];
}>();

const { t } = useI18n();
const modal = useTemplateRef("modal");
const chosen = ref<Genre[]>([]);
/** The refusal of none, before anything is written. */
const refused = ref(false);

/** Turns on the Game's Genres now, and nothing else. */
function fill() {
  chosen.value = [...props.genres];
  refused.value = false;
}

/**
 * Turns a Genre on or off; with three on, another stays off.
 * @param genre the Genre whose toggle was pressed
 */
function toggle(genre: Genre) {
  refused.value = false;
  if (chosen.value.includes(genre))
    chosen.value = chosen.value.filter(one => one !== genre);
  else if (chosen.value.length < MAX_GENRES)
    chosen.value = inGenreOrder([...chosen.value, genre]);
}

/** Saves one to three, and refuses none under the toggles. */
function save() {
  refused.value = chosen.value.length < MIN_GENRES;
  if (!refused.value)
    emit("save", inGenreOrder(chosen.value));
}

const message = computed(() => refused.value
  ? t("errors.fields.genresOutOfRange")
  : props.error);

fill();

defineExpose({
  open: () => {
    fill();
    modal.value?.open();
  },
  close: () => modal.value?.close(),
});
</script>

<template>
  <UiModal
    ref="modal"
    :title="t('admin.catalog.genres.title', { name })"
    icon="sell"
    wide
    :action-label="t('admin.catalog.genres.action')"
    :busy-label="t('admin.catalog.genres.busy')"
    :pending="pending"
    @action="save"
    @closed="emit('closed')"
  >
    <div data-admin-genre-picker class="flex flex-col gap-3.5 text-text">
      <p class="m-0 text-sm [font-weight:var(--font-weight-strong)] text-text-muted">
        {{ t('admin.catalog.genres.hint') }}
      </p>
      <div>
        <div
          role="group"
          :aria-label="t('admin.catalog.genres.group')"
          class="flex flex-wrap gap-2"
        >
          <UiButton
            v-for="genre in GENRES"
            :key="genre"
            size="sm"
            variant="secondary"
            :data-genre="genre"
            :icon="chosen.includes(genre) ? 'check' : undefined"
            :aria-pressed="chosen.includes(genre) ? 'true' : 'false'"
            :disabled="pending || (!chosen.includes(genre) && chosen.length >= MAX_GENRES)"
            @click="toggle(genre)"
          >
            {{ t(GENRE_WORDS[genre]) }}
          </UiButton>
        </div>
        <UiFieldMessage
          v-if="message"
          variant="error"
        >
          {{ message }}
        </UiFieldMessage>
      </div>
    </div>
  </UiModal>
</template>
