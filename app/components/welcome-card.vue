<script setup lang="ts">
import type { CreateWinnieForm } from "~/utils/create-winnie-form";
import type { MessageKey } from "~/utils/translate";

// The welcome, frame 02 (#399, copy #187 as amended by #189): the Workspace's body while the Owner has no Winnies. Its
// field and Create Winnie are Create Winnie's (#398): the same `WinnieNameField` and `WinnieQuotaNotice`, fed by the same
// `createWinnieForm`. It only draws: the container is `WorkspaceWelcome`. Winniebert (#410) stands above the title, Ready: the
// page does not know a Winnie, so his Mood is fixed.

const props = defineProps<{
  /** The Owner's display name. */
  ownerName: string;
  /** The form's state and actions: the product's from `useCreateWinnie`, a story's from fixtures. */
  form: CreateWinnieForm;
}>();

// One form per card for its whole life, so its refs are read once.
const { name, error, refusals, formError, pending, quota } = props.form;

const { t } = useI18n();
const look = useLook();

/** One of the three steps under the form. */
interface WelcomeStep {
  /** The step's words. */
  label: MessageKey;
  /** The number's disc colour. */
  disc: string;
}

const STEPS: readonly WelcomeStep[] = [
  { label: "workspace.welcome.steps.name", disc: "bg-accent" },
  { label: "workspace.welcome.steps.add", disc: "bg-pinned" },
  { label: "workspace.welcome.steps.share", disc: "bg-won" },
];

// The field goes from under the focus when the Quota state replaces it: the focus moves to the notice, which says why.
const notice = useTemplateRef<HTMLElement>("notice");
onQuotaReplacesForm(props.form, () => notice.value?.focus());
</script>

<template>
  <section
    aria-labelledby="welcome-title"
    class="relative flex flex-col items-center gap-[18px] rounded-(--card-radius) bg-surface px-6 pt-[52px] pb-12 text-center shadow-raised-lg sm:px-10"
  >
    <!-- In Minimal (frame 26b) no Winniebert: the welcome starts with its heading. -->
    <div v-if="look === 'kawaii'" class="relative mb-2">
      <UiWinniebert mood="ready" />
    </div>
    <h1
      id="welcome-title"
      class="m-0 [font-family:var(--font-display)] text-[44px] leading-[1.25] [font-weight:var(--font-weight-display)] [text-wrap:balance] [overflow-wrap:break-word] max-sm:text-[28px]"
    >
      {{ t("workspace.welcome.title", { name: ownerName }) }}
    </h1>
    <p class="m-0 max-w-[600px] text-lg leading-[1.55] font-medium [text-wrap:pretty] text-text-muted">
      {{ t("workspace.welcome.lead") }}
    </p>

    <div
      v-if="quota"
      ref="notice"
      tabindex="-1"
      class="mt-2 w-full max-w-[620px] rounded-[28px] text-left outline-none"
    >
      <WinnieQuotaNotice :message="quota.message" :retry="quota.retry" />
    </div>
    <form
      v-else
      class="mt-2 flex w-full max-w-[620px] flex-col items-stretch gap-3 text-left sm:flex-row sm:items-start"
      novalidate
      @submit.prevent="form.submit()"
    >
      <div class="flex min-w-0 flex-1 flex-col">
        <WinnieNameField
          :model-value="name"
          hide-label
          :placeholder="t('workspace.welcome.placeholder')"
          :error="error"
          :refusals="refusals"
          :readonly="pending"
          @update:model-value="form.input"
        />
        <UiFieldMessage v-if="formError" variant="error">
          {{ formError }}
        </UiFieldMessage>
      </div>
      <UiButton
        type="submit"
        variant="primary"
        icon="add"
        :busy="pending"
        :busy-label="t('workspace.welcome.creating')"
        class="flex-none"
      >
        {{ t("nav.createWinnie") }}
      </UiButton>
    </form>

    <ol class="m-0 mt-2.5 flex list-none flex-wrap justify-center gap-x-7 gap-y-2.5 p-0 text-[15px] [font-weight:var(--font-weight-strong)] text-text-muted">
      <li
        v-for="(step, i) in STEPS"
        :key="step.label"
        class="flex items-center gap-2"
      >
        <span
          aria-hidden="true"
          class="flex size-7 flex-none items-center justify-center rounded-full [font-family:var(--font-display)] text-[13px] leading-none [font-weight:var(--font-weight-display)] text-on-accent"
          :class="step.disc"
        >{{ i + 1 }}</span>{{ t(step.label) }}
      </li>
    </ol>
  </section>
</template>
