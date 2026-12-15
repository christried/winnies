<script setup lang="ts">
// The Delete Winnie modal, frames 14a to 14c (#400), a sheet on a phone (14a-phone, #674). Presentational: the container (`WorkspaceDeleteWinnieModal`) deletes and
// says whether it is `pending` or has `failed`, so the component tests render every frame without the store.
const props = defineProps<{
  /** The Winnie's name, in the title. */
  name: string;
  /** How many Challenges go with it, in the body. */
  challengeCount: number;
  /** The delete is in flight: "Deleting…", and Esc, the scrim and Cancel do nothing. */
  pending?: boolean;
  /** The last delete failed and removed nothing: the error shows and the action reads Try again. */
  failed?: boolean;
}>();

const emit = defineEmits<{
  /** Delete Winnie or Try again was held for the whole hold (#507): a click only hints. */
  confirm: [];
}>();

const { t } = useI18n();
const modal = useTemplateRef("modal");
const body = computed(() => deleteWinnieBody(t, props.challengeCount));

defineExpose({
  open: () => modal.value?.open(),
  close: () => modal.value?.close(),
});
</script>

<template>
  <UiModal
    ref="modal"
    :title="t('workspace.deleteWinnie.title', { name })"
    icon="delete"
    :action-label="t(failed ? 'common.tryAgain' : 'workspace.deleteWinnie.action')"
    :busy-label="t('workspace.deleteWinnie.busy')"
    destructive
    hold
    sheet
    :pending="pending"
    @action="emit('confirm')"
  >
    <p class="m-0">
      {{ body }}
    </p>
    <!-- The handoff's error box (WinniesWorkspace, `data-merr`). It exists only after a failure, so its insert is announced. -->
    <div
      v-if="failed"
      role="alert"
      class="flex items-start gap-2.5 rounded-lg bg-danger-surface px-4 py-3.5 text-danger-text shadow-[0_0_0_2px_var(--color-danger)]"
    >
      <UiIcon name="error" fill />
      <span class="min-w-0 text-[15px] leading-[1.45] [font-weight:var(--font-weight-strong)] [text-wrap:pretty]">
        {{ t(DELETE_WINNIE_ERROR) }}
      </span>
    </div>
  </UiModal>
</template>
