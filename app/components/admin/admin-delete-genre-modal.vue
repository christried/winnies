<script setup lang="ts">
// The Genres tab's confirm before deleting a Genre (ADR 0014, spec #808 stories 43 and 44, #836), modelled on the
// Delete Owner confirm (`admin-delete-owner-modal.vue`): it names the Genre and how many Games lose it, and the delete is
// held for a second (#507). Presentational: the page deletes and says whether it is `pending` or has `failed`.
const props = defineProps<{
  /** The Genre's name, in the title. */
  name: string;
  /** How many Games lose it, in the body. */
  gameCount: number;
  /** The delete is in flight: "Deleting…", and Esc, the scrim and Cancel do nothing. */
  pending?: boolean;
  /** The last delete failed and removed nothing: the error shows and the action reads Try again. */
  failed?: boolean;
}>();

const emit = defineEmits<{
  /** Delete Genre or Try again was held for the whole hold: a click only hints. */
  confirm: [];
}>();

const { t } = useI18n();
const modal = useTemplateRef("modal");
const body = computed(() => t("admin.catalog.deleteGenre.body", { count: props.gameCount }, props.gameCount));

defineExpose({
  open: () => modal.value?.open(),
  close: () => modal.value?.close(),
});
</script>

<template>
  <UiModal
    ref="modal"
    :title="t('admin.catalog.deleteGenre.title', { name })"
    icon="delete"
    :action-label="t(failed ? 'common.tryAgain' : 'admin.catalog.deleteGenre.action')"
    :busy-label="t('admin.catalog.deleteGenre.busy')"
    destructive
    hold
    :pending="pending"
    @action="emit('confirm')"
  >
    <p class="m-0">
      {{ body }}
    </p>
    <!-- The Delete Owner confirm's error box. It exists only after a failure, so its insert is announced. -->
    <div
      v-if="failed"
      role="alert"
      class="flex items-start gap-2.5 rounded-lg bg-danger-surface px-4 py-3.5 text-danger-text shadow-[0_0_0_2px_var(--color-danger)]"
    >
      <UiIcon name="error" fill />
      <span class="min-w-0 text-[15px] leading-[1.45] [font-weight:var(--font-weight-strong)] [text-wrap:pretty]">
        {{ t("admin.catalog.deleteGenre.error") }}
      </span>
    </div>
  </UiModal>
</template>
