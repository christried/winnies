<script setup lang="ts">
// The Give up dialog (spec #165, frame 23b, `phone-part5.md` `give-up-modal`): the kit's modal as Delete Winnie's, its
// confirm held for a second (#507), but on Mist with the flag and in the plain control colour, since nothing is lost. Its
// line says the Winnie can be picked up again. On a phone it is a sheet with the Mist disc (D36, #674). Presentational: the container (`WorkspaceGiveUpModal`) gives up and closes
// it at once, as the give up shows at once (spec #517), so the dialog is never busy and shows no error: a refused give up
// goes back with the toast. The component tests render it without the store.
defineProps<{
  /** The Winnie's name, in the title. */
  name: string;
}>();

const emit = defineEmits<{
  /** Give up was held for the whole hold: a click only hints. */
  confirm: [];
}>();

const { t } = useI18n();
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
    :title="t('workspace.giveUp.title', { name })"
    icon="flag"
    :action-label="t('workspace.giveUp.action')"
    :busy-label="t('workspace.giveUp.action')"
    mist
    hold
    sheet
    @action="emit('confirm')"
  >
    <p class="m-0">
      {{ t("workspace.giveUp.body") }}
    </p>
  </UiModal>
</template>
