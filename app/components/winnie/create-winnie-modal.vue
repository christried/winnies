<script setup lang="ts">
import type { CreateWinnieForm } from "~/utils/create-winnie-form";

// The Create Winnie modal, frames 13a to 13e (#398). It only draws: the form comes in as one prop, a
// `createWinnieForm` (the product's container is `WorkspaceCreateWinnieModal`), so a story renders every state from fixtures.
// Under the name, Advanced settings (#618) is a disclosure, collapsed whenever the modal opens: opened, it shows the
// Winnie settings in the same groups as the Winnie settings dialog (#727, frame 13a), which Create sends with the name.
// Collapsed, it says what a new Winnie gets, for as long as that is still so: Standard, Losses off and no Discord. The
// dialog keeps the kit's 520px, so the groups stack. On a phone it is a sheet, Create Winnie lowest (13a-phone, #674).
// The Game Mode group comes first (spec #698, frame 25a); while its Lives field holds a number it refused, Create waits.
// Between the name and Advanced settings, Surprise me (spec #655, #714, frames 27a–27g): once it has drawn a list, the
// name's placeholder is the name the Winnie gets without one, and Create sends the list. The body scrolls between the
// header and the actions, so Create Winnie stays in reach beside 50 drawn Challenges (27d).

const props = defineProps<{
  /** The form's state and actions: the product's from `useCreateWinnie`, a story's from fixtures. */
  form: CreateWinnieForm;
}>();

const emit = defineEmits<{
  /** The dialog has closed, created or cancelled, and its leave has played. */
  closed: [];
}>();

// One form per modal for its whole life, so its refs are read once.
const { name, error, refusals, formError, pending, quota, settings, settingsHeld, surprise } = props.form;

const { t } = useI18n();
const modal = useTemplateRef("modal");
const actions = useTemplateRef<HTMLElement>("actions");

const advancedOpen = ref(false);
const advancedId = useId();
// What the collapsed disclosure says holds only while every setting is still its default.
const defaultsKept = computed(() => settings.value.gameMode === "standard"
  && !settings.value.trackLosses
  && !settings.value.playersOn
  && props.form.discord.summary.value === null);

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
    sheet
    scrolls
    @action="form.submit()"
    @closed="emit('closed')"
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
            :placeholder="surprise?.defaultName.value ?? undefined"
            @update:model-value="form.input"
          />
          <UiFieldMessage v-if="formError" variant="error">
            {{ formError }}
          </UiFieldMessage>
        </div>
      </form>
      <WinnieCreateWinnieSurprise
        v-if="surprise"
        :surprise="surprise"
        :disabled="pending"
      />
      <div class="flex flex-col">
        <UiButton
          class="self-start"
          variant="ghost"
          size="sm"
          icon="tune"
          :trailing-icon="advancedOpen ? 'expand_less' : 'expand_more'"
          :aria-expanded="advancedOpen ? 'true' : 'false'"
          :aria-controls="advancedId"
          @click="advancedOpen = !advancedOpen"
        >
          {{ t("workspace.createModal.advanced") }}
        </UiButton>
        <p v-if="!advancedOpen && defaultsKept" class="m-0 px-2 text-sm leading-normal font-semibold text-text-muted">
          {{ t("workspace.createModal.advancedSummary") }}
        </p>
        <div v-show="advancedOpen" :id="advancedId">
          <!-- The first group under a line too, which divides the settings from the name. -->
          <WinnieSettings
            v-model:held="settingsHeld"
            class="mt-3 border-t-2 border-border"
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
