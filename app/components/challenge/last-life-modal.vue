<script setup lang="ts">
import type { LastLifeDialog } from "~/utils/reset";

// The last-Life dialog (spec #698, #735, frame 25f, 03-components.md Part 10 "Last-Life dialog"): the Loss that would take
// a Gauntlet's last Life asks first. The kit's modal at 600px with the Cherry broken heart in its ringed disc, the Lives
// left as a small line, "This ends Run 4 and resets everything. This can't be undone.", what resets and what stays with
// this Winnie's names (`lastLifeDialog`), Cancel, and "End Run 4", the kit's Cocoa `btn--heavy` held for a second (#507),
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

const { t } = useI18n();
const modal = useTemplateRef("modal");

defineExpose({
  open: () => modal.value?.open(),
  close: () => modal.value?.close(),
});

const PANEL = "m-0 flex min-w-0 list-none flex-col gap-1.5 rounded-[22px] bg-surface-sunken px-4 pt-3 pb-3.5 font-body text-sm leading-[1.35] font-bold text-text";
const HEADING = "font-body text-[12.5px] leading-[1.2] [font-weight:var(--font-weight-heavy)] tracking-[.04em] text-text-muted uppercase";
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
    <div class="grid grid-cols-2 gap-3 max-sm:grid-cols-1 max-sm:gap-2">
      <div :class="PANEL" data-last-life-resets>
        <h3 :class="HEADING" class="m-0">
          {{ t("workspace.reset.dialog.resets") }}
        </h3>
        <ul class="m-0 flex list-none flex-col gap-1.5 p-0">
          <li
            v-for="line in words.resets"
            :key="line"
            class="flex items-start gap-2"
          >
            <UiIcon
              name="restart_alt"
              size="sm"
              fill
              :weight="600"
              class="mt-px"
            />{{ line }}
          </li>
        </ul>
      </div>
      <div :class="PANEL" data-last-life-stays>
        <h3 :class="HEADING" class="m-0">
          {{ t("workspace.reset.dialog.stays") }}
        </h3>
        <ul class="m-0 flex list-none flex-col gap-1.5 p-0">
          <li
            v-for="line in words.stays"
            :key="line"
            class="flex items-start gap-2"
          >
            <UiIcon
              name="check_circle"
              size="sm"
              fill
              :weight="600"
              class="mt-px"
            />{{ line }}
          </li>
        </ul>
      </div>
    </div>
  </UiModal>
</template>
