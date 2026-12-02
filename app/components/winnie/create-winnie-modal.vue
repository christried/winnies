<script setup lang="ts">
import type { CreateWinnieQuota } from "~/utils/create-winnie-form";

// The Create Winnie modal, frames 13a to 13e (#398). It only draws: the form's state comes in as props from
// `createWinnieForm` (the product's container is `WorkspaceCreateWinnieModal`), so a story renders every state from fixtures.

const props = withDefaults(defineProps<{
  /** The message on the field. */
  error?: string;
  /** Refused submits so far: each one shakes the field. */
  refusals?: number;
  /** A failure that is not the name's, under the field. */
  formError?: string;
  /** The request is in flight. */
  pending?: boolean;
  /** Set when the Winnie Quota refused: the form is replaced by the notice and "Got it". */
  quota?: CreateWinnieQuota | null;
}>(), {
  error: undefined,
  refusals: 0,
  formError: undefined,
  pending: false,
  quota: null,
});

const emit = defineEmits<{
  /** Enter in the field or Create Winnie. The caller checks and sends. */
  submit: [];
}>();

const name = defineModel<string>("name", { required: true });

const modal = useTemplateRef("modal");
const actions = useTemplateRef<HTMLElement>("actions");

// The form goes from under the focus when the Quota state replaces it: the focus moves to "Got it", its one action.
watch(() => props.quota, async (quota, before) => {
  if (!quota || before)
    return;
  await nextTick();
  actions.value?.querySelector("button")?.focus();
});

defineExpose({
  open: () => modal.value?.open(),
  close: () => modal.value?.close(),
});
</script>

<template>
  <UiModal
    ref="modal"
    title="Create Winnie"
    icon="add"
    action-label="Create Winnie"
    busy-label="Creating…"
    :pending="pending"
    @action="emit('submit')"
  >
    <WinnieQuotaNotice
      v-if="quota"
      :message="quota.message"
      :retry="quota.retry"
    />
    <form
      v-else
      class="flex flex-col gap-4"
      novalidate
      @submit.prevent="emit('submit')"
    >
      <p class="m-0">
        Name it after the challenge you’re taking on. You can rename it any time.
      </p>
      <div class="flex flex-col">
        <WinnieNameField
          v-model="name"
          autofocus
          :error="error"
          :refusals="refusals"
          :readonly="pending"
        />
        <UiFieldMessage v-if="formError" variant="error">
          {{ formError }}
        </UiFieldMessage>
      </div>
    </form>
    <template v-if="quota" #actions>
      <div ref="actions" class="contents">
        <UiButton @click="modal?.close()">
          Got it
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>
