<script lang="ts" setup>
import { MAX_DISPLAY_NAME_LENGTH } from "~~/shared/constants";
import { displayNameProblem } from "~/utils/display-name";
import { softCounter } from "~/utils/winnie-name";

// The Profile's Display name part (#613, spec #602 stories 54 to 58), as it draws: a field with the counter and the
// over-limit message of the Winnie name field (#172), saved with Enter or Save. A name the field refuses is never sent;
// the caller (`profile-display-name.vue`) saves what it sends and says how it went. A name over 30 characters from the
// first sign-in shows as it is, Cherry counter and all, until the Owner saves one that fits. Built from the kit
// (`docs/design-deviations.md`).
const props = withDefaults(defineProps<{
  /** The Display name as it is saved. */
  name: string;
  /** While the save runs. */
  busy?: boolean;
  /** The caller's message for a save that failed. */
  error?: string;
  /** The count of saves that went through: each one says so under the field. */
  saves?: number;
}>(), {
  busy: false,
  error: undefined,
  saves: 0,
});

const emit = defineEmits<{
  /** A name that fits, trimmed. */
  save: [name: string];
}>();

const { t } = useI18n();

const draft = ref(props.name);
// A save stores the name trimmed: the field shows what was stored.
watch(() => props.name, (name) => {
  draft.value = name;
});

const refusal = ref<string>();
const refusals = ref(0);
const saved = ref(false);

// Each save that went through says so once, in the field's polite message; typing takes it away, so the next save says
// it again.
watch(() => props.saves, () => {
  saved.value = true;
});

/** Typing takes the last refusal and the last "saved" away. */
function typed() {
  refusal.value = undefined;
  saved.value = false;
}

const message = computed(() => refusal.value ?? props.error);

const field = useTemplateRef("field");
// The input shakes by itself when its message appears or changes; a refusal with the same message is shaken here.
watch(() => [refusals.value, message.value] as const, ([count, text], [before, previous]) => {
  if (count !== before && text && text === previous)
    field.value?.shake();
});

const counter = computed(() => softCounter(draft.value, MAX_DISPLAY_NAME_LENGTH)
  ? MAX_DISPLAY_NAME_LENGTH
  : undefined);

/** Sends a name that fits, trimmed; refuses any other in the field, and shakes it. */
function submit() {
  if (props.busy)
    return;
  const problem = displayNameProblem(t, draft.value);
  refusal.value = problem ?? undefined;
  if (problem) {
    refusals.value++;
    return;
  }
  emit("save", draft.value.trim());
}
</script>

<template>
  <section
    data-profile-part="display-name"
    aria-labelledby="profile-display-name-heading"
    class="flex flex-col gap-5 rounded-(--card-radius) bg-surface px-7 py-8 shadow-raised-lg max-sm:gap-3.5 max-sm:px-[18px] max-sm:pt-5 max-sm:pb-[22px]"
  >
    <div class="flex flex-col gap-1.5 px-1">
      <h2
        id="profile-display-name-heading"
        class="m-0 [font-family:var(--font-display)] text-[28px] leading-(--leading-label) [font-weight:var(--font-weight-display)] text-text max-sm:text-[24px]"
      >
        {{ $t("profile.displayName.heading") }}
      </h2>
      <p class="m-0 text-sm [font-weight:var(--font-weight-strong)] text-text-muted max-sm:text-[15px] max-sm:leading-normal">
        {{ $t("profile.displayName.lead") }}
      </p>
    </div>

    <form
      class="flex items-start gap-3 max-sm:flex-col max-sm:items-stretch"
      novalidate
      @submit.prevent="submit"
    >
      <UiTextInput
        ref="field"
        v-model="draft"
        class="flex-1"
        :label="$t('profile.displayName.label')"
        hide-label
        :counter
        :error="message"
        :success="saved && !message ? $t('profile.displayName.saved') : undefined"
        :readonly="busy"
        autocomplete="nickname"
        @input="typed"
      />
      <UiButton
        type="submit"
        variant="primary"
        icon="check"
        class="mt-0.5 max-sm:mt-0"
        :busy
        :busy-label="$t('profile.displayName.saving')"
      >
        {{ $t("profile.displayName.save") }}
      </UiButton>
    </form>
  </section>
</template>
