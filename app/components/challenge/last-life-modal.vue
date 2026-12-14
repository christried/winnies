<script setup lang="ts">
import type { LastLifeDialog } from "~/utils/reset";

// The last-Life dialog (spec #698, #735, frame 25f, 03-components.md Part 10 "Last-Life dialog"): the Loss that would take
// a Gauntlet's last Life asks first. The kit's modal at 600px with the Cherry broken heart in its ringed disc, the Lives
// left as a small line, "This ends Run 4 and resets everything. This can't be undone." (`lastLifeDialog`; no cards of
// what resets and what stays since spec #791), Cancel, and "End Run 4", the kit's Cocoa `btn--heavy` held for a second (#507),
// weightier than a Loss and not Delete's danger. Cancel, Esc and the scrim leave everything as it was. On a phone it is a
// sheet. Presentational: the container (`WorkspaceLastLifeModal`) resets through the store and closes it at once, as
// the Reset shows at once (spec #517), so the dialog is never busy.
defineProps<{
  /** What the dialog says, from `lastLifeDialog`. */
  words: LastLifeDialog;
  /** The Lives of a Run. */
  lives: number;
  /** The Lives left before the Loss: 1 */
  left: number;
}>();

const emit = defineEmits<{
  /** "End Run N" was held for the whole hold: a click only hints. */
  confirm: [];
}>();

const modal = useTemplateRef("modal");

defineExpose({
  open: () => modal.value?.open(),
  close: () => modal.value?.close(),
});
</script>

<template>
  <!-- Never busy, so the busy word is never shown: the action's own stands in for it. -->
  <UiModal
    ref="modal"
    :title="words.title"
    disc-icon="heart_broken"
    icon="restart_alt"
    :action-label="words.action"
    :busy-label="words.action"
    heavy
    hold
    sheet
    @action="emit('confirm')"
  >
    <UiLives
      data-last-life-lives
      :lives="lives"
      :left="left"
      small
      class="self-start"
    />
    <p class="m-0 font-body text-base leading-normal font-bold text-text">
      {{ words.body }} <span class="font-semibold text-text-muted">{{ words.undoable }}</span>
    </p>
  </UiModal>
</template>
