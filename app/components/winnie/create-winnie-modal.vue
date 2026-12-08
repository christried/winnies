<script setup lang="ts">
import type { CreateWinnieForm } from "~/utils/create-winnie-form";

// The Create Winnie modal, frames 13a to 13e (#398). It only draws: the form comes in as one prop, a
// `createWinnieForm` (the product's container is `WorkspaceCreateWinnieModal`), so a story renders every state from fixtures.
// Under the name, Advanced settings (#618) is a disclosure, collapsed whenever the modal opens: opened, it shows the
// Winnie settings, which Create sends with the name.

const props = defineProps<{
  /** The form's state and actions: the product's from `useCreateWinnie`, a story's from fixtures. */
  form: CreateWinnieForm;
}>();

// One form per modal for its whole life, so its refs are read once.
const { name, error, refusals, formError, pending, quota, settings } = props.form;

const { t } = useI18n();
const modal = useTemplateRef("modal");
const actions = useTemplateRef<HTMLElement>("actions");

const advancedOpen = ref(false);
const advancedId = useId();

// The form goes from under the focus when the Quota state replaces it: the focus moves to "Got it", its one action.
onQuotaReplacesForm(props.form, () => actions.value?.querySelector("button")?.focus());

defineExpose({
  open: () => {
    advancedOpen.value = false;
    modal.value?.open();
  },
  close: () => modal.value?.close(),
});
</script>

<template>
  <UiModal
    ref="modal"
    :title="t('workspace.createModal.title')"
    icon="add"
    :action-label="t('workspace.createModal.title')"
    :busy-label="t('workspace.createModal.busy')"
    :pending="pending"
    @action="form.submit()"
  >
    <WinnieQuotaNotice
      v-if="quota"
      :message="quota.message"
      :retry="quota.retry"
    />
    <!-- The name's form ends before Advanced settings: the Discord webhook has a form of its own, and Enter in each
         field submits only its own (#623). -->
    <div v-else class="flex flex-col gap-4">
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="form.submit()"
      >
        <p class="m-0">
          {{ t("workspace.createModal.lead") }}
        </p>
        <div class="flex flex-col">
          <WinnieNameField
            :model-value="name"
            autofocus
            :error="error"
            :refusals="refusals"
            :readonly="pending"
            @update:model-value="form.input"
          />
          <UiFieldMessage v-if="formError" variant="error">
            {{ formError }}
          </UiFieldMessage>
        </div>
      </form>
      <div class="flex flex-col gap-3">
        <UiButton
          class="self-start"
          variant="ghost"
          size="sm"
          :trailing-icon="advancedOpen ? 'expand_less' : 'expand_more'"
          :aria-expanded="advancedOpen ? 'true' : 'false'"
          :aria-controls="advancedId"
          @click="advancedOpen = !advancedOpen"
        >
          {{ t("workspace.createModal.advanced") }}
        </UiButton>
        <div v-show="advancedOpen" :id="advancedId">
          <WinnieSettings
            :settings="settings"
            :discord="form.discord"
            :disabled="pending"
            @change="form.changeSettings"
          />
        </div>
      </div>
    </div>
    <template v-if="quota" #actions>
      <div ref="actions" class="contents">
        <UiButton @click="modal?.close()">
          {{ t("workspace.createModal.gotIt") }}
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>
