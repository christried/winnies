<script setup lang="ts">
import type { Language } from "~~/shared/constants";
import type { DiscordSettingsForm } from "~/utils/discord-settings";
import { discordPausedWords, discordTestWords } from "~/utils/discord-settings";
import { PROVIDER_MARKS } from "~/utils/provider-marks";

// The Discord notifications of the Winnie settings (#623, spec #603), as frames 02a to 02e draw their section: the
// webhook field (empty, refused, an invite link), the saved webhook shown only masked with Send test message, Replace
// and Remove, the test message's outcome, and the switches of what posts, locked until a webhook is saved. Remove asks
// first, in place. While posting is paused after too many failures in a row (#624), the status says Failing and frame
// 02g's banner says since when and what Discord last answered, with Replace and Send test message. The Loss switch
// (spec #629) shows only while the Winnie tracks Losses; switching tracking off keeps its stored value. It only draws: the form (`discordSettingsForm`) holds the state and does the work, saving each
// action in the Winnie settings dialog and keeping it for Create in the Create Winnie dialog.

const props = defineProps<{
  /** The Discord notifications' state and actions. */
  discord: DiscordSettingsForm;
  /** Whether the Winnie tracks Losses: only then is there a Loss to post, and its switch shows. */
  trackLosses: boolean;
  /** Nothing takes a press, e.g. while the Winnie is being created. */
  disabled?: boolean;
}>();

// One form for the component's whole life, so its refs are read once.
const { summary, fieldError, refusals, busy, test, failure } = props.discord;

const { t, locale } = useI18n();

// Discord's own page on webhooks, where the Owner finds the address ("Where do I find this?").
const HELP_URL = "https://support.discord.com/hc/en-us/articles/228383668-Intro-to-Webhooks";

const url = ref("");
const replacing = ref(false);
const confirmingRemove = ref(false);

const field = useTemplateRef("field");
const confirmActions = useTemplateRef<HTMLElement>("confirmActions");
const savedActions = useTemplateRef<HTMLElement>("savedActions");
const headingId = useId();

const saved = computed(() => summary.value !== null);
const editing = computed(() => !saved.value || replacing.value);
// The switches that post: the Loss switch only while it shows.
const onCount = computed(() => Number(summary.value?.notifyWon ?? false)
  + Number(summary.value?.notifyComplete ?? false)
  + Number(props.trackLosses && (summary.value?.notifyLoss ?? false)));
// The field's info popover: while replacing, what replacing does comes first, then where to find a webhook (#664).
const fieldInfo = computed(() => replacing.value
  ? `${t("workspace.winnieSettings.discord.hintReplace")} ${t("workspace.winnieSettings.discord.info")}`
  : t("workspace.winnieSettings.discord.info"));
const masked = computed(() => `discord.com/api/webhooks/…••••••${summary.value?.webhookLastFour ?? ""}`);
const testWords = computed(() => test.value && discordTestWords(test.value, t));
const pausedWords = computed(() => discordPausedWords(summary.value, t, locale.value as Language));

// A refusal with the message already shown shakes the field once more; a new message shakes it by itself.
watch(() => [refusals.value, fieldError.value] as const, ([count, error], [before, previous]) => {
  if (count !== before && error && error === previous)
    field.value?.shake();
});

/**
 * Takes an edit of the webhook's field; an edit takes the field's message away.
 * @param value what the field holds now
 */
function edit(value: string | number | null | undefined) {
  url.value = String(value ?? "");
  props.discord.clearFieldError();
}

/** Saves the pasted webhook, or keeps it for Create; once taken, the field empties and the masked webhook shows. */
async function save() {
  if (await props.discord.save(url.value)) {
    url.value = "";
    replacing.value = false;
  }
}

/** Keep current: leaves Replace with the saved webhook untouched. */
function keepCurrent() {
  replacing.value = false;
  url.value = "";
  props.discord.clearFieldError();
}

/**
 * Esc while replacing keeps the current webhook, as Keep current does, and leaves the dialog open.
 * @param event the key press in the field
 */
function escape(event: KeyboardEvent) {
  if (!replacing.value)
    return;
  // The dialog's own Esc gives way to a key that was taken (`UiModal`).
  event.preventDefault();
  keepCurrent();
}

/** Remove asks first, in place, with the focus on its confirming button. */
async function askRemove() {
  confirmingRemove.value = true;
  await nextTick();
  confirmActions.value?.querySelector<HTMLElement>("[data-remove-confirm]")?.focus();
}

/** Cancel leaves the webhook and gives the focus back to Remove. */
async function cancelRemove() {
  confirmingRemove.value = false;
  await nextTick();
  savedActions.value?.querySelector<HTMLElement>("[data-remove]")?.focus();
}

/** Removes the webhook once confirmed; the question stays when the server refuses. */
async function remove() {
  if (await props.discord.remove())
    confirmingRemove.value = false;
}
</script>

<template>
  <section
    data-discord-settings
    class="flex flex-col gap-3.5"
    :aria-labelledby="`${headingId}-title`"
  >
    <header class="flex flex-wrap items-center gap-3.5">
      <span
        aria-hidden="true"
        class="flex size-[52px] flex-none items-center justify-center rounded-[18px] bg-surface-raised text-text shadow-[0_4px_0_-1px_var(--color-control-lip)]"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="currentColor"
          focusable="false"
          class="size-[30px]"
        >
          <path :d="PROVIDER_MARKS.discord" />
        </svg>
      </span>
      <div class="flex min-w-0 flex-[1_1_200px] flex-col gap-0.5">
        <h3 :id="`${headingId}-title`" class="m-0 [font-family:var(--font-display)] text-[21px] leading-[1.4] [font-weight:var(--font-weight-display)] text-text">
          {{ t("workspace.winnieSettings.discord.title") }}
        </h3>
        <p class="m-0 text-sm leading-[1.45] font-semibold [text-wrap:pretty] text-text-muted">
          {{ t("workspace.winnieSettings.discord.description") }}
        </p>
      </div>
      <span
        data-discord-status
        class="flex h-9 flex-none items-center gap-1.5 rounded-full pr-[15px] pl-2.5 text-sm font-extrabold"
        :class="pausedWords
          ? 'bg-danger-surface text-danger-text shadow-[0_0_0_2px_var(--color-danger)]'
          : saved
            ? 'bg-won text-on-accent shadow-[0_3px_0_-1px_var(--color-won-lip)]'
            : 'bg-surface-sunken text-text shadow-[inset_0_0_0_2px_var(--color-border)]'"
      >
        <UiIcon
          :name="pausedWords ? 'error' : saved ? 'check_circle' : 'link_off'"
          size="sm"
          fill
        />
        {{ pausedWords
          ? t("workspace.winnieSettings.discord.failing")
          : saved ? t("workspace.winnieSettings.discord.configured") : t("workspace.winnieSettings.discord.notSetUp") }}
      </span>
    </header>

    <div
      v-if="pausedWords"
      data-discord-paused
      role="alert"
      class="flex items-start gap-3.5 rounded-[28px] bg-danger-surface px-[18px] py-4 shadow-[0_0_0_3px_var(--color-danger)]"
    >
      <span aria-hidden="true" class="flex size-10 flex-none items-center justify-center rounded-full bg-danger text-on-accent">
        <UiIcon name="sync_problem" fill />
      </span>
      <div class="flex min-w-0 flex-1 flex-col gap-1.5">
        <p class="m-0 text-[17px] leading-[1.4] font-extrabold text-danger-text">
          {{ pausedWords.title }}
        </p>
        <p class="m-0 text-[15px] leading-normal font-semibold [text-wrap:pretty] text-text">
          {{ pausedWords.since }} {{ pausedWords.answer }} {{ pausedWords.resume }}
        </p>
        <div v-if="!replacing" class="mt-1 flex flex-wrap gap-2.5">
          <UiButton
            variant="primary"
            size="sm"
            icon="swap_horiz"
            :disabled="disabled || busy !== null"
            @click="replacing = true"
          >
            {{ t("workspace.winnieSettings.discord.replace") }}
          </UiButton>
          <UiButton
            size="sm"
            icon="send"
            :busy="busy === 'test'"
            :busy-label="t('workspace.winnieSettings.discord.testing')"
            :disabled="disabled || (busy !== null && busy !== 'test')"
            @click="discord.sendTest()"
          >
            {{ t("workspace.winnieSettings.discord.test") }}
          </UiButton>
        </div>
      </div>
    </div>

    <div class="relative flex flex-col gap-3 rounded-[26px] bg-surface-raised p-4 shadow-[0_4px_0_-1px_var(--color-lip)]">
      <template v-if="saved && !replacing">
        <div class="flex flex-wrap items-center gap-2.5">
          <span class="flex h-9 flex-none items-center gap-1.5 rounded-full bg-won pr-[15px] pl-2.5 text-sm font-extrabold text-on-accent shadow-[0_3px_0_-1px_var(--color-won-lip)]">
            <UiIcon
              name="link"
              size="sm"
              fill
            />
            {{ t("workspace.winnieSettings.discord.configured") }}
          </span>
          <p data-webhook-masked class="m-0 flex h-11 min-w-0 flex-[1_1_220px] items-center gap-2 rounded-full bg-surface-sunken px-4 text-sm font-bold text-text">
            <UiIcon
              name="lock"
              size="sm"
              fill
              class="flex-none text-text-muted"
            />
            <span class="sr-only">{{ t("workspace.winnieSettings.discord.masked") }}</span>
            <span class="truncate">{{ masked }}</span>
          </p>
        </div>
        <div
          v-if="!confirmingRemove"
          ref="savedActions"
          class="flex flex-wrap items-center gap-2.5"
        >
          <UiButton
            data-send-test
            variant="primary"
            size="sm"
            icon="send"
            :busy="busy === 'test'"
            :busy-label="t('workspace.winnieSettings.discord.testing')"
            :disabled="disabled || (busy !== null && busy !== 'test')"
            @click="discord.sendTest()"
          >
            {{ t("workspace.winnieSettings.discord.test") }}
          </UiButton>
          <UiButton
            size="sm"
            icon="swap_horiz"
            :disabled="disabled || busy !== null"
            @click="replacing = true"
          >
            {{ t("workspace.winnieSettings.discord.replace") }}
          </UiButton>
          <UiButton
            data-remove
            variant="ghost"
            size="sm"
            icon="delete"
            :disabled="disabled || busy !== null"
            @click="askRemove"
          >
            {{ t("workspace.winnieSettings.discord.remove") }}
          </UiButton>
        </div>
        <div
          v-else
          ref="confirmActions"
          data-remove-question
          class="flex flex-col gap-2.5 rounded-[20px] bg-danger-surface p-3.5"
        >
          <p class="m-0 text-sm leading-[1.4] font-bold text-danger-text">
            {{ t("workspace.winnieSettings.discord.removeQuestion") }}
          </p>
          <div class="flex flex-wrap gap-2.5">
            <UiButton
              data-remove-confirm
              variant="danger"
              size="sm"
              icon="delete"
              :busy="busy === 'remove'"
              :busy-label="t('workspace.winnieSettings.discord.removing')"
              :disabled="disabled"
              @click="remove"
            >
              {{ t("workspace.winnieSettings.discord.removeConfirm") }}
            </UiButton>
            <UiButton
              variant="ghost"
              size="sm"
              :disabled="busy === 'remove'"
              @click="cancelRemove"
            >
              {{ t("workspace.winnieSettings.discord.cancel") }}
            </UiButton>
          </div>
        </div>
      </template>

      <form
        v-if="editing"
        class="flex flex-col gap-2"
        novalidate
        @submit.prevent="save"
      >
        <a
          class="absolute top-4 right-4 flex items-center gap-1 rounded-xs text-xs font-bold text-text-accent underline underline-offset-3 focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid"
          :href="HELP_URL"
          target="_blank"
          rel="noopener"
        >
          {{ t("workspace.winnieSettings.discord.help") }}
          <UiIcon name="open_in_new" size="sm" />
        </a>
        <div class="flex flex-wrap items-start gap-2.5">
          <UiTextInput
            ref="field"
            data-webhook-field
            class="min-w-0 flex-[1_1_240px]"
            :model-value="url"
            :label="replacing ? t('workspace.winnieSettings.discord.labelNew') : t('workspace.winnieSettings.discord.label')"
            :placeholder="t('workspace.winnieSettings.discord.placeholder')"
            :error="fieldError"
            :info="fieldInfo"
            :readonly="disabled || busy === 'save'"
            type="url"
            inputmode="url"
            autocomplete="off"
            spellcheck="false"
            @update:model-value="edit"
            @keydown.esc="escape"
          />
          <!-- Level with the well, below the label row. -->
          <div class="flex flex-wrap gap-2.5 sm:mt-[26px]">
            <UiButton
              data-save-webhook
              type="submit"
              variant="primary"
              icon="check"
              :busy="busy === 'save'"
              :busy-label="t('workspace.winnieSettings.discord.saving')"
              :disabled="disabled"
            >
              {{ t("workspace.winnieSettings.discord.save") }}
            </UiButton>
            <UiButton
              v-if="replacing"
              variant="ghost"
              :disabled="busy === 'save'"
              @click="keepCurrent"
            >
              {{ t("workspace.winnieSettings.discord.keep") }}
            </UiButton>
          </div>
        </div>
      </form>

      <div
        v-if="testWords?.delivered"
        data-test-outcome="sent"
        role="status"
        class="flex items-center gap-2.5 rounded-[20px] bg-won-surface p-3 text-sm font-bold text-won-text shadow-[0_3px_0_-1px_var(--color-won-surface-lip)]"
      >
        <UiIcon
          name="check_circle"
          fill
          class="flex-none"
        />
        <span>{{ testWords.text }}</span>
      </div>
      <div
        v-else-if="testWords"
        data-test-outcome="failed"
        role="alert"
        class="flex items-start gap-2.5 rounded-[20px] bg-danger-surface p-3 text-danger-text shadow-[inset_0_0_0_2px_var(--color-danger)]"
      >
        <UiIcon
          name="error"
          fill
          class="mt-0.5 flex-none"
        />
        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
          <span class="text-sm font-extrabold">{{ testWords.title }}</span>
          <span class="text-sm leading-[1.4] font-semibold">{{ testWords.detail }}</span>
        </div>
        <UiIconButton
          size="sm"
          variant="ghost"
          icon="close"
          :label="t('workspace.winnieSettings.discord.testFailed.dismiss')"
          @click="discord.dismissTest()"
        />
      </div>
      <UiFieldMessage v-if="failure" variant="error">
        {{ failure }}
      </UiFieldMessage>
    </div>

    <div class="flex flex-col gap-3 rounded-[26px] bg-surface-raised p-4 shadow-[0_4px_0_-1px_var(--color-lip)]">
      <div class="flex items-center justify-between gap-3">
        <h4 class="m-0 [font-family:var(--font-display)] text-[17px] leading-[1.4] [font-weight:var(--font-weight-display)] text-text">
          {{ t("workspace.winnieSettings.discord.events.title") }}
        </h4>
        <span v-if="saved" class="flex items-center gap-1.5">
          <span class="text-xs font-extrabold text-text-muted">
            {{ t("workspace.winnieSettings.discord.events.count", { count: onCount }) }}
          </span>
          <UiInfoPopover
            :label="t('workspace.winnieSettings.discord.events.infoLabel')"
            :text="t('workspace.winnieSettings.discord.events.info')"
          />
        </span>
      </div>
      <p
        v-if="!saved"
        data-switches-locked
        class="m-0 flex items-center gap-1.5 text-xs font-bold text-text-muted"
      >
        <UiIcon
          name="lock"
          size="sm"
          fill
        />
        {{ t("workspace.winnieSettings.discord.events.locked") }}
      </p>
      <WinnieSettingRow
        icon="check_circle"
        :title="t('workspace.winnieSettings.discord.events.won.title')"
        :description="t('workspace.winnieSettings.discord.events.won.description')"
        :model-value="summary?.notifyWon ?? false"
        :disabled="disabled || !saved"
        @update:model-value="discord.changeSwitches({ notifyWon: $event })"
      />
      <WinnieSettingRow
        icon="emoji_events"
        :title="t('workspace.winnieSettings.discord.events.complete.title')"
        :description="t('workspace.winnieSettings.discord.events.complete.description')"
        :model-value="summary?.notifyComplete ?? false"
        :disabled="disabled || !saved"
        @update:model-value="discord.changeSwitches({ notifyComplete: $event })"
      />
      <WinnieSettingRow
        v-if="trackLosses"
        icon="heart_broken"
        :title="t('workspace.winnieSettings.discord.events.loss.title')"
        :description="t('workspace.winnieSettings.discord.events.loss.description')"
        :model-value="summary?.notifyLoss ?? false"
        :disabled="disabled || !saved"
        @update:model-value="discord.changeSwitches({ notifyLoss: $event })"
      />
    </div>
  </section>
</template>
