<script setup lang="ts">
import type { CreateWinnieQuota } from "~/utils/create-winnie-form";

// The welcome, frame 02 (#399, copy #187 as amended by #189): the Workspace's body while the Owner has no Winnies. Its
// field and Create Winnie are Create Winnie's (#398): the same `WinnieNameField` and `WinnieQuotaNotice`, fed by the same
// `createWinnieForm`. It only draws: the container is `WorkspaceWelcome`. Winniebert is left out until R3b
// (docs/design-deviations.md).

const props = withDefaults(defineProps<{
  /** The Owner's display name. */
  ownerName: string;
  /** The message on the field. */
  error?: string;
  /** Refused submits so far: each one shakes the field. */
  refusals?: number;
  /** A failure that is not the name's, under the field. */
  formError?: string;
  /** The request is in flight. */
  pending?: boolean;
  /** Set when the Winnie Quota refused: the field and the button are replaced by the notice. */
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

const STEPS = [
  { label: "Name your Winnie", disc: "bg-accent" },
  { label: "Add your Challenges", disc: "bg-pinned" },
  { label: "Share your Winnie", disc: "bg-won" },
] as const;

// The field goes from under the focus when the Quota state replaces it: the focus moves to the notice, which says why.
const notice = useTemplateRef<HTMLElement>("notice");
watch(() => props.quota, async (quota, before) => {
  if (!quota || before)
    return;
  await nextTick();
  notice.value?.focus();
});
</script>

<template>
  <section
    aria-labelledby="welcome-title"
    class="relative flex flex-col items-center gap-[18px] rounded-(--card-radius) bg-surface px-6 pt-[52px] pb-12 text-center shadow-raised-lg sm:px-10"
  >
    <h1
      id="welcome-title"
      class="m-0 [font-family:var(--font-display)] text-[44px] leading-[1.25] [font-weight:var(--font-weight-display)] [text-wrap:balance]"
    >
      Welcome, {{ ownerName }}!
    </h1>
    <p class="m-0 max-w-[600px] text-lg leading-[1.55] font-medium [text-wrap:pretty] text-text-muted">
      A Winnie is your list of gaming Challenges, with one Total Timer that runs while you play. Name your first one and
      let’s get winning.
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
      @submit.prevent="emit('submit')"
    >
      <div class="flex min-w-0 flex-1 flex-col">
        <WinnieNameField
          v-model="name"
          hide-label
          placeholder="Name your Winnie, e.g. Kitty vs. the world"
          :error="error"
          :refusals="refusals"
          :readonly="pending"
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
        busy-label="Creating…"
        class="flex-none"
      >
        Create Winnie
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
        >{{ i + 1 }}</span>{{ step.label }}
      </li>
    </ol>
  </section>
</template>
