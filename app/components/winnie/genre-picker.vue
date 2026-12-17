<script setup lang="ts">
import type { Language } from "#shared/constants";
import type { CountedGenre, GenreSize } from "#shared/utils/genres";
import { genreBands } from "#shared/utils/genres";

// The Genre picker (spec #849 stories 27–29 and 35, #858): the Genres the Surprise can draw from, each a toggle chip
// sized by how many Games it has to draw from, in three bands one under another, large first (`genreBands`). The
// Surprise in Create Winnie, the empty Winnie's Surprise and the Suggestion dialog choose Genres with it. It holds no
// choice of its own: the chosen keys come in and go out, in the order of the Genres it is given (the list's). Its root is
// the group, which the parent names (`aria-labelledby` or `aria-label`) and may hide.
const props = defineProps<{
  /** The Genres to offer, with their counts, in the list's order (`GET /api/catalog/genres`). */
  genres: readonly CountedGenre[];
  /** The chosen Genres' keys. */
  modelValue: readonly string[];
  /** Stops every chip. */
  disabled?: boolean;
}>();

const emit = defineEmits<{
  /** The chosen Genres' keys after a press, in the order of `genres`. */
  "update:modelValue": [keys: string[]];
}>();

const { locale } = useI18n();
const language = computed(() => locale.value as Language);
const bands = computed(() => genreBands(props.genres, language.value));

/** The chip's size of each band. */
const CHIP_SIZES = {
  large: "lg",
  normal: "md",
  small: "sm",
} as const satisfies Record<GenreSize, "sm" | "md" | "lg">;

/**
 * Turns a Genre on or off.
 * @param key the Genre's key
 */
function toggle(key: string) {
  const on = props.modelValue.includes(key);
  emit("update:modelValue", props.genres
    .map(genre => genre.key)
    .filter(one => one === key
      ? !on
      : props.modelValue.includes(one)));
}
</script>

<template>
  <div role="group" class="flex flex-col gap-y-2.5">
    <div
      v-for="band in bands"
      :key="band.size"
      class="flex flex-wrap items-center gap-x-2 gap-y-2.5"
    >
      <UiToggleChip
        v-for="genre in band.genres"
        :key="genre.key"
        :size="CHIP_SIZES[band.size]"
        :pressed="modelValue.includes(genre.key)"
        :disabled="disabled"
        @toggle="toggle(genre.key)"
      >
        {{ genre.name[language] }}
      </UiToggleChip>
    </div>
  </div>
</template>
