<script setup lang="ts">
import type { Language } from "#shared/constants";

// Still running? (GLOSSARY.md, #622): the Workspace's question once the shown Winnie's Total Timer has run for 30 minutes
// with no Challenge Timer running. The hand-off has no such dialog (`docs/design-deviations.md`): it is the app's
// confirm dialog with its own two actions. Presentational: the container (`WorkspaceStillRunning`) decides when it
// shows and takes the answers, so the component tests render it without the store. On a phone it is a sheet, Pause lowest
// (20d-phone, #674).
const props = defineProps<{
  /** Its alone-since moment: since when only the Total Timer has run. */
  aloneSince: string;
  /** The surface clock's reading, which says whether that moment was today. */
  now: number;
  /** The time zone the moment is read in; the reader's own unless given (a component test pins it). */
  timeZone?: string;
}>();

const emit = defineEmits<{
  /** Pause was pressed: pause the Winnie as of the alone-since moment. */
  pause: [];
  /** Keep running was pressed. */
  keep: [];
  /** The dialog has closed, by an answer, by Esc, the scrim or the close button, or because the container closed it. */
  closed: [];
}>();

const { t, locale } = useI18n();
const modal = useTemplateRef("modal");
const since = computed(() => stillRunningSince(t, locale.value as Language, props.aloneSince, props.now, props.timeZone));
const hint = computed(() => stillRunningHint(t, locale.value as Language, props.aloneSince, props.now, props.timeZone));

defineExpose({
  open: () => modal.value?.open(),
  close: () => modal.value?.close(),
});
</script>

<template>
  <!-- The action's labels are the modal's own contract; the two buttons below replace its Cancel and action. -->
  <UiModal
    ref="modal"
    :title="t('workspace.stillRunning.title')"
    icon="timer"
    sheet
    :action-label="t('workspace.stillRunning.pause')"
    :busy-label="t('workspace.stillRunning.pause')"
    @closed="emit('closed')"
  >
    <p class="m-0">
      {{ since }}
    </p>
    <p class="m-0">
      {{ hint }}
    </p>
    <template #actions>
      <!-- Keep running comes first and takes the focus: a key meant for the page behind the question pauses nothing. -->
      <UiButton
        variant="ghost"
        type="button"
        @click="emit('keep')"
      >
        {{ t("workspace.stillRunning.keepRunning") }}
      </UiButton>
      <UiButton
        variant="primary"
        icon="pause"
        type="button"
        @click="emit('pause')"
      >
        {{ t("workspace.stillRunning.pause") }}
      </UiButton>
    </template>
  </UiModal>
</template>
