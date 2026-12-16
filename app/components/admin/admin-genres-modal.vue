<script setup lang="ts">
import type { Language } from "#shared/constants";
import type { Genre } from "#shared/utils/genres";
import { inGenreOrder, MAX_GENRES, MIN_GENRES } from "#shared/utils/genres";

// The admin panel's Genres of a Game (spec #655 stories 9 and 14, #711): every Genre of Winnies' list (the database's,
// ADR 0014) as a toggle, named in the page's language, one to three on, opening with the Game's Genres now. Built from the kit on the app's modal, as the Expected time
// (`admin-expected-time-modal.vue`): the toggles are small secondary `UiButton`s that hold their press-down look while on
// (`aria-pressed`), with `check` before the name, and once three are on the others wait. The hand-off has no admin
// panel (`docs/design-deviations.md`). Presentational: saving with none is refused here, under the toggles, and the page
// writes, says whether it is `pending`, and words the server's refusal into `error`.
const props = defineProps<{
  /** The Game's name, in the title. */
  name: string;
  /** The list of Genres, a toggle each, in its order. */
  list: readonly Genre[];
  /** The Game's Genres' keys now, what the toggles open with. */
  genres: readonly string[];
  /** The write is in flight: "Saving…", and the toggles wait. */
  pending?: boolean;
  /** The last write's refusal, worded, under the toggles. */
  error?: string;
}>();

const emit = defineEmits<{
  /** Save was pressed with one to three on: their keys, in the list's order. The page closes it once it is written. */
  save: [genres: string[]];
  /** The dialog has played its leave and given the focus back. */
  closed: [];
}>();

const { t, locale } = useI18n();
const language = computed(() => locale.value as Language);
const modal = useTemplateRef("modal");
const keys = computed(() => props.list.map(genre => genre.key));
const chosen = ref<string[]>([]);
/** The refusal of none, before anything is written. */
const refused = ref(false);

/** Turns on the Game's Genres now, and nothing else. */
function fill() {
  chosen.value = [...props.genres];
  refused.value = false;
}

/**
 * Turns a Genre on or off; with three on, another stays off.
 * @param genre the key of the Genre whose toggle was pressed
 */
function toggle(genre: string) {
  refused.value = false;
  if (chosen.value.includes(genre))
    chosen.value = chosen.value.filter(one => one !== genre);
  else if (chosen.value.length < MAX_GENRES)
    chosen.value = inGenreOrder(keys.value, [...chosen.value, genre]);
}

/** Saves one to three, and refuses none under the toggles. */
function save() {
  refused.value = chosen.value.length < MIN_GENRES;
  if (!refused.value)
    emit("save", inGenreOrder(keys.value, chosen.value));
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
            v-for="genre in list"
            :key="genre.key"
            size="sm"
            variant="secondary"
            :data-genre="genre.key"
            :icon="chosen.includes(genre.key) ? 'check' : undefined"
            :aria-pressed="chosen.includes(genre.key) ? 'true' : 'false'"
            :disabled="pending || (!chosen.includes(genre.key) && chosen.length >= MAX_GENRES)"
            @click="toggle(genre.key)"
          >
            {{ genre.name[language] }}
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
