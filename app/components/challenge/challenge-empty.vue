<script setup lang="ts">
// The empty Winnie of frame 03 (#414, 03-components.md `empty-state`, WW "noCh"): in the list's place while the Winnie
// has no Challenges. Its button asks the add row to take the focus; the caller does that. Under it "Or let Winnies
// surprise you", with the die of Surprise me, asks for the empty Winnie's Surprise (spec #849 story 30, #859); the
// caller opens it. Once the Winnie has a Challenge the empty state, and the offer with it, are gone.

defineEmits<{
  /** "Add your first Challenge" was pressed. */
  add: [];
  /** "Or let Winnies surprise you" was pressed. */
  surprise: [];
}>();

const { t } = useI18n();
</script>

<template>
  <div
    data-stag
    class="flex flex-col items-center gap-3.5 rounded-(--row-radius) bg-surface-sunken px-6 pt-11 pb-[46px] text-center shadow-well sm:px-10"
  >
    <!-- The Face slot: the caller puts #408's Face there, Ready, 72px. Empty, the space is kept, so the frame does not move. -->
    <slot name="face">
      <div aria-hidden="true" class="size-[72px]" />
    </slot>
    <h3 class="m-0 mt-1.5 [font-family:var(--font-display)] text-[28px] leading-[1.3] [font-weight:var(--font-weight-display)]">
      {{ t("workspace.empty.title") }}
    </h3>
    <p class="m-0 max-w-[520px] text-[17px] leading-[1.55] font-medium [text-wrap:pretty] text-text-muted">
      {{ t("workspace.empty.lead") }}
    </p>
    <!-- A label wider than the box wraps, and its button grows taller, never the box wider than the screen: on one line
         "Oder lass dich von Winnies überraschen" alone is wider than a 390px phone, and "Add your first Challenge" than
         a 360px one (#859). One line keeps the button's own height. -->
    <UiButton
      variant="pinned"
      icon="arrow_upward"
      class="mt-1.5 h-auto! min-h-(--btn-h) py-2.5 leading-tight! [text-wrap:balance] whitespace-normal!"
      @click="$emit('add')"
    >
      {{ t("workspace.empty.add") }}
    </UiButton>
    <UiButton
      variant="ghost"
      size="sm"
      icon="casino"
      class="h-auto! min-h-(--btn-h-sm) py-2 leading-tight! [text-wrap:balance] whitespace-normal!"
      @click="$emit('surprise')"
    >
      {{ t("common.letWinniesSurprise") }}
    </UiButton>
  </div>
</template>
