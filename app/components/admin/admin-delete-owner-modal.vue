<script setup lang="ts">
// The admin panel's confirm before deleting an Owner (#586, spec #566 story 49), modelled on the Delete Winnie modal
// (`winnie/delete-winnie-modal.vue`, frames 14a to 14c): it names the Owner and how many Winnies go with them, and the
// delete is held for a second (#507). Presentational: the page deletes and says whether it is `pending` or has `failed`.
const props = defineProps<{
  /** The Owner's name, in the title. */
  name: string;
  /** How many Winnies go with them, in the body. */
  winnieCount: number;
  /** The delete is in flight: "Deleting…", and Esc, the scrim and Cancel do nothing. */
  pending?: boolean;
  /** The last delete failed and removed nothing: the error shows and the action reads Try again. */
  failed?: boolean;
}>();

const emit = defineEmits<{
  /** Delete Owner or Try again was held for the whole hold: a click only hints. */
  confirm: [];
}>();

const { t } = useI18n();
const modal = useTemplateRef("modal");
const body = computed(() => deleteOwnerBody(t, props.winnieCount));

defineExpose({
  open: () => modal.value?.open(),
  close: () => modal.value?.close(),
});
</script>

<template>
  <UiModal
    ref="modal"
    :title="t('admin.deleteOwner.title', { name })"
    icon="delete"
    :action-label="t(failed ? 'common.tryAgain' : 'admin.deleteOwner.action')"
    :busy-label="t('admin.deleteOwner.busy')"
    destructive
    hold
    :pending="pending"
    @action="emit('confirm')"
  >
    <p class="m-0">
      {{ body }}
    </p>
    <!-- The Delete Winnie modal's error box. It exists only after a failure, so its insert is announced. -->
    <div
      v-if="failed"
      role="alert"
      class="flex items-start gap-2.5 rounded-lg bg-danger-surface px-4 py-3.5 text-danger-text shadow-[0_0_0_2px_var(--color-danger)]"
    >
      <UiIcon name="error" fill />
      <span class="min-w-0 text-[15px] leading-[1.45] [font-weight:var(--font-weight-strong)] [text-wrap:pretty]">
        {{ t("admin.deleteOwner.error") }}
      </span>
    </div>
  </UiModal>
</template>
