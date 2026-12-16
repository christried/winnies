<!-- app/components/ui/player-name-field.vue -->
<script setup lang="ts">
import { MAX_PLAYER_NAME_LENGTH } from "#shared/constants";
import { initials } from "#shared/utils/initials";

// The field that names a Player (spec #481, 03-components.md `player-name-field`, frame 30d): a 44px pill with the chip
// at its start, the name all selected and the count "{n} / 20" at its end. It renames a Player in their seat's place,
// and + Player opens it empty for a new one. Enter saves, Escape cancels; an empty name can't be saved, so Enter does
// nothing then and the field keeps the focus. Leaving the field cancels too (the phone's "tapping elsewhere"). On a
// desktop a bubble under it says "Enter saves · Esc cancels"; a phone's keyboard has Done.
const props = defineProps<{
  /** The name it opens with: the Player's, or empty for a new one. */
  value: string;
  /** The Player's colour index, 0 to 11: the next free one for a new Player. */
  colour: number;
  /** The input's accessible name. */
  label: string;
}>();

const emit = defineEmits<{
  /** Enter, with the trimmed name, never empty. */
  save: [name: string];
  /** Escape, or the focus left the field. */
  cancel: [];
}>();

const draft = ref(props.value);
const input = useTemplateRef<HTMLInputElement>("input");
const phone = usePhone();
const hintId = useId();
// The chip shows the initials of what is typed, and the Player's own until then.
const shownInitials = computed(() => draft.value.trim()
  ? initials(draft.value)
  : initials(props.value || " "));
// Once saved or cancelled the field is done: the blur its removal may bring cancels nothing.
let settled = false;

onMounted(() => {
  input.value?.focus();
  input.value?.select();
});

/**
 * Enter saves a name that is not empty, Escape cancels. Neither during an input method's composition.
 * @param event the input's keydown
 */
function onKeydown(event: KeyboardEvent) {
  if (event.isComposing || settled)
    return;
  if (event.key === "Enter") {
    event.preventDefault();
    const name = draft.value.trim();
    if (!name)
      return;
    settled = true;
    emit("save", name);
  }
  else if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    settled = true;
    emit("cancel");
  }
}

/** The focus left: the field cancels, as Escape does. */
function onBlur() {
  if (settled)
    return;
  settled = true;
  emit("cancel");
}
</script>

<template>
  <span data-player-name-field class="relative inline-flex max-w-full min-w-60 flex-none max-sm:w-full">
    <span class="box-border inline-flex h-11 w-full items-center gap-2 rounded-pill bg-surface-raised py-0 pr-3.5 pl-1 shadow-[var(--shadow-well),0_0_0_3px_var(--color-focus)]">
      <UiPlayerChip
        :initials="shownInitials"
        :colour="colour"
        :size="36"
      />
      <input
        ref="input"
        v-model="draft"
        type="text"
        :aria-label="label"
        :aria-describedby="phone ? undefined : hintId"
        :maxlength="MAX_PLAYER_NAME_LENGTH"
        enterkeyhint="done"
        autocomplete="off"
        spellcheck="false"
        class="min-w-0 flex-1 appearance-none border-0 bg-transparent p-0 font-body text-[15px] leading-none font-extrabold text-text caret-focus outline-none"
        @keydown="onKeydown"
        @blur="onBlur"
      >
      <span aria-hidden="true" class="ml-auto flex-none font-body text-xs leading-none font-bold text-text-muted">
        {{ $t("workspace.bench.nameCount", { n: draft.length, max: MAX_PLAYER_NAME_LENGTH }) }}
      </span>
    </span>
    <span
      v-if="!phone"
      :id="hintId"
      class="pointer-events-none absolute top-[54px] left-2 z-50 rounded-[14px] bg-text px-[11px] py-[7px] font-body text-[13px] leading-[1.2] font-extrabold whitespace-nowrap text-page shadow-(--shadow-sticker)"
    >{{ $t("workspace.bench.renameHint") }}</span>
  </span>
</template>
