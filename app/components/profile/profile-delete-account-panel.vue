<script setup lang="ts">
// The Profile's Delete account part (#616, spec #602 stories 73 to 77), at the bottom of the page in the danger colour.
// Delete account asks first in a modal modelled on the Delete Winnie modal (`winnie/delete-winnie-modal.vue`, frames
// 14a to 14c): it names how many Winnies go and that their Share Links and Overlays show Gone, holds the focus, Esc
// cancels, and the delete is held for a second (#507). An Admin gets no button, but the sentence that an Admin can't
// delete their own account. A drawing only: its container (`profile-delete-account.vue`) deletes and says whether the
// delete is `pending` or has `failed`. On a phone (#675, frame 21c-phone) the button runs at the part's width and the
// confirm opens as the sheet, still held, with the hold line under it (D44).
const props = withDefaults(defineProps<{
  /** How many Winnies go with the account, in the confirm's body. */
  winnieCount: number;
  /** The Owner is an Admin: the sentence instead of the button. */
  admin?: boolean;
  /** The delete is in flight: "Deleting…", and Esc, the scrim and Cancel do nothing. */
  pending?: boolean;
  /** The last delete failed and removed nothing: the error shows and the action reads Try again. */
  failed?: boolean;
}>(), {
  admin: false,
  pending: false,
  failed: false,
});

const emit = defineEmits<{
  /** Delete account or Try again was held for the whole hold: a click only hints. */
  confirm: [];
}>();

const { t } = useI18n();
const modal = useTemplateRef("modal");
const body = computed(() => deleteAccountBody(t, props.winnieCount));
</script>

<template>
  <section
    data-profile-part="delete-account"
    aria-labelledby="profile-delete-account-heading"
    class="flex flex-col gap-5 rounded-(--card-radius) bg-surface px-7 py-8 shadow-raised-lg max-sm:gap-3.5 max-sm:px-[18px] max-sm:pt-5 max-sm:pb-[22px]"
  >
    <div class="flex flex-col gap-1.5 px-1">
      <h2
        id="profile-delete-account-heading"
        class="m-0 [font-family:var(--font-display)] text-[28px] leading-(--leading-label) [font-weight:var(--font-weight-display)] text-danger-text max-sm:text-[24px]"
      >
        {{ t("profile.deleteAccount.heading") }}
      </h2>
      <p class="m-0 text-sm [font-weight:var(--font-weight-strong)] text-text-muted max-sm:text-[15px] max-sm:leading-normal">
        {{ admin ? t("profile.deleteAccount.admin") : t("profile.deleteAccount.lead") }}
      </p>
    </div>

    <div v-if="!admin" class="px-1">
      <UiButton
        variant="danger"
        icon="delete"
        class="max-sm:w-full"
        @click="modal?.open()"
      >
        {{ t("profile.deleteAccount.action") }}
      </UiButton>
    </div>

    <UiModal
      v-if="!admin"
      ref="modal"
      :title="t('profile.deleteAccount.title')"
      icon="delete"
      :action-label="t(failed ? 'common.tryAgain' : 'profile.deleteAccount.action')"
      :busy-label="t('profile.deleteAccount.busy')"
      destructive
      hold
      sheet
      :pending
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
          {{ t("profile.deleteAccount.error") }}
        </span>
      </div>
    </UiModal>
  </section>
</template>
