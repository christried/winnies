<script setup lang="ts">
import type { ResetNote } from "~/utils/reset";

// The note a Reset leaves under the card (spec #698, #735, frame 25f, 03-components.md Part 10 `reset-note`): the Cocoa
// ringed card with the Reset's disc, "Run 4 is over. Elden Ring took the last Life." and what was reset, and Dismiss. It
// stays until dismissed or the next Run is played (the container's call). Screen readers hear it through the Workspace's
// polite live region when it comes, so the note itself is no live region of its own. Its Runs button opens Runs (#736).
// It stands 20px under the card, as the add row does, the frame's gap (spec #791). On the Workspace's first paint it
// comes in with the page's entrance, after the summary, in both Looks (#729, #821). It only draws.
defineProps<{
  /** What it says, from `resetNote`. */
  note: ResetNote;
}>();

const emit = defineEmits<{
  /** Runs was pressed (#736). */
  runs: [];
  /** Dismiss was pressed. */
  dismiss: [];
}>();

const { t } = useI18n();
</script>

<template>
  <section
    data-reset-note
    data-entrance="rise"
    :aria-label="note.title"
    class="mt-3 flex items-center gap-3.5 rounded-[30px] bg-surface py-3 pr-3 pl-3.5 shadow-[var(--shadow-raised),inset_0_0_0_3px_var(--color-text)] max-sm:flex-wrap max-sm:items-start max-sm:rounded-[26px] max-sm:p-3"
  >
    <span
      aria-hidden="true"
      class="flex size-11 flex-none items-center justify-center rounded-full bg-danger-surface text-danger-text shadow-[inset_0_0_0_2px_var(--color-danger)]"
    >
      <UiIcon
        name="restart_alt"
        fill
        :weight="600"
      />
    </span>
    <span class="flex min-w-0 flex-1 flex-col gap-[3px]">
      <span class="[font-family:var(--font-display)] text-[17px] leading-[1.3] [font-weight:var(--font-weight-display)] text-text">{{ note.title }}</span>
      <span class="font-body text-sm leading-[1.4] font-semibold [text-wrap:pretty] text-text-muted">{{ note.body }}</span>
    </span>
    <UiButton
      variant="secondary"
      icon="history"
      class="flex-none"
      @click="emit('runs')"
    >
      {{ t("runs.open") }}
    </UiButton>
    <UiIconButton
      icon="close"
      variant="ghost"
      :label="t('common.dismiss')"
      class="flex-none"
      @click="emit('dismiss')"
    />
  </section>
</template>
