<script setup lang="ts">
import type { Language } from "~~/shared/constants";
import type { ResetPostFacts } from "~~/shared/utils/discord-posts";
import type { DiscordSettingsForm } from "~/utils/discord-settings";
import { discordResetPost } from "~~/shared/utils/discord-posts";
import { discordPausedWords, discordTestWords } from "~/utils/discord-settings";
import { discordOnCount, discordSummaryWords } from "~/utils/settings-summaries";

// The Discord notifications of the Winnie settings (#623, spec #603), a group of their own (#727, frames 20a and 13a):
// the heading, its line and the status (Not set up, Configured, Failing) on the left; on the right the webhook field
// (empty, refused, an invite link), the saved webhook shown only masked with Send test message, Replace and Remove in
// one row, the test message's outcome, and the list of what posts, locked until a webhook is saved. Remove asks first,
// in place. While posting is paused after too many failures in a row (#624), the status says Failing and frame 02g's
// banner says since when and what Discord last answered, with Replace and Send test message. The Loss switch (spec #629)
// is out of reach and off while the Winnie tracks no Losses, and says why (#727); switching tracking off keeps its
// stored value. Folded, the group says in one line whether it posts (#797). The give up switch (spec #165, #724) is the fourth row, a Mist disc with `flag`. It only draws: the form (`discordSettingsForm`) holds the state and does the work, saving each action
// in the Winnie settings dialog and keeping it for Create in the Create Winnie dialog. A Gauntlet (spec #698, #738, frame
// 25j) gets a fifth row, "A Run is reset", a Cocoa disc with `restart_alt` and the Gauntlet chip, and the Celebration's
// line says once per Run; while Reset is on, the post the channel would get if the Run ended now shows under the list,
// in Discord's own dark look: the post's own words (`discordResetPost`), as plain text as it is posted.

const props = defineProps<{
  /** The Discord notifications' state and actions. */
  discord: DiscordSettingsForm;
  /** Whether the Winnie tracks Losses: only then is there a Loss to post, and its switch takes a press. */
  trackLosses: boolean;
  /** Nothing takes a press, e.g. while the Winnie is being created. */
  disabled?: boolean;
  /** Whether the Winnie is a Gauntlet: only then is there a Reset to post (spec #698). */
  gauntlet?: boolean;
  /** What the Reset post would name if the Run ended now; null while there is no Winnie or no Open Challenge. */
  resetPreview?: ResetPostFacts | null;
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

const saved = computed(() => summary.value !== null);
const editing = computed(() => !saved.value || replacing.value);
// The switches that post: the Loss switch only while it shows.
const facts = computed(() => ({ trackLosses: props.trackLosses, gauntlet: props.gauntlet }));
const onCount = computed(() => discordOnCount(summary.value, facts.value));
// The folded group's line (#797): Not set up, Failing, or how many switches post.
const groupSummary = computed(() => discordSummaryWords(summary.value, facts.value, t));
// The Reset post's lines as the channel would get them, the Share Link last.
const resetLines = computed(() => props.resetPreview
  ? discordResetPost(t, props.resetPreview).split("\n")
  : null);
// The field's info popover: while replacing, what replacing does comes first, then where to find a webhook (#664).
const fieldInfo = computed(() => t(replacing.value
  ? "workspace.winnieSettings.discord.infoReplace"
  : "workspace.winnieSettings.discord.info"));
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
  <WinnieSettingsGroup
    data-discord-settings
    :title="t('workspace.winnieSettings.discord.title')"
    :description="t('workspace.winnieSettings.discord.description')"
    :summary="groupSummary"
  >
    <template #status>
      <span
        data-discord-status
        class="flex h-8 flex-none items-center gap-1.5 rounded-full px-3 text-[13px] font-extrabold whitespace-nowrap"
        :class="pausedWords
          ? 'bg-danger-surface text-danger-text shadow-[0_0_0_2px_var(--color-danger)]'
          : saved
            ? 'bg-won text-on-accent shadow-[0_3px_0_-1px_var(--color-won-lip)]'
            : 'text-text-muted shadow-[inset_0_0_0_2px_var(--color-border)]'"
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
    </template>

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

    <!-- The webhook: saved, the hidden address over its three actions in one row, which wraps where a language needs it;
         on a phone Send test message runs full width with Replace webhook and Remove under it (20a-phone, D33);
         not set up or being replaced, the field and Save webhook on one line, "Where do I find this?" over the field. -->
    <div class="relative flex flex-col gap-3">
      <template v-if="saved && !replacing">
        <p data-webhook-masked class="m-0 flex h-11 min-w-0 items-center gap-2 rounded-full bg-surface-sunken px-4 text-sm font-bold text-text shadow-well">
          <UiIcon
            name="lock"
            size="sm"
            fill
            class="flex-none text-text-muted"
          />
          <span class="sr-only">{{ t("workspace.winnieSettings.discord.masked") }}</span>
          <span class="truncate">{{ masked }}</span>
        </p>
        <div
          v-if="!confirmingRemove"
          ref="savedActions"
          class="flex flex-wrap items-center gap-2"
        >
          <UiButton
            data-send-test
            class="max-sm:w-full"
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
          class="absolute top-0 right-0 flex items-center gap-1 rounded-xs text-xs font-bold text-text-accent underline underline-offset-3 focus-halo-outline"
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

    <!-- What posts: one raised list of the messages, locked until a webhook is saved. -->
    <div class="flex flex-col gap-2">
      <div class="flex min-h-11 items-center justify-between gap-3 pl-1.5">
        <h4 class="m-0 text-base leading-[1.3] font-extrabold text-text">
          {{ t("workspace.winnieSettings.discord.events.title") }}
        </h4>
        <span v-if="saved" class="flex items-center gap-1.5">
          <span class="text-sm font-extrabold text-text-muted">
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
        class="m-0 flex items-start gap-1.5 px-1.5 text-sm leading-normal font-semibold text-text-muted"
      >
        <UiIcon
          name="lock"
          size="sm"
          fill
          class="mt-0.5 flex-none"
        />
        {{ t("workspace.winnieSettings.discord.events.locked") }}
      </p>
      <WinnieSettingList>
        <WinnieSettingRow
          icon="check_circle"
          tone="won"
          :title="t('workspace.winnieSettings.discord.events.won.title')"
          :description="t('workspace.winnieSettings.discord.events.won.description')"
          :model-value="summary?.notifyWon ?? false"
          :disabled="disabled || !saved"
          @update:model-value="discord.changeSwitches({ notifyWon: $event })"
        />
        <WinnieSettingRow
          icon="emoji_events"
          tone="complete"
          :title="t('workspace.winnieSettings.discord.events.complete.title')"
          :description="gauntlet
            ? t('workspace.winnieSettings.discord.events.complete.gauntlet')
            : t('workspace.winnieSettings.discord.events.complete.description')"
          :model-value="summary?.notifyComplete ?? false"
          :disabled="disabled || !saved"
          @update:model-value="discord.changeSwitches({ notifyComplete: $event })"
        />
        <!-- Without tracking there is no Loss to post: the switch stays in the list, off and out of reach, and says why
             (#727). Its stored value is kept for when tracking is on again. -->
        <WinnieSettingRow
          icon="heart_broken"
          tone="danger"
          :title="t('workspace.winnieSettings.discord.events.loss.title')"
          :description="t('workspace.winnieSettings.discord.events.loss.description')"
          :note="trackLosses ? undefined : t('workspace.winnieSettings.discord.events.loss.needsTracking')"
          :model-value="trackLosses && (summary?.notifyLoss ?? false)"
          :disabled="disabled || !saved || !trackLosses"
          @update:model-value="discord.changeSwitches({ notifyLoss: $event })"
        />
        <WinnieSettingRow
          icon="flag"
          tone="mist"
          :title="t('workspace.winnieSettings.discord.events.giveUp.title')"
          :description="t('workspace.winnieSettings.discord.events.giveUp.description')"
          :model-value="summary?.notifyGiveUp ?? false"
          :disabled="disabled || !saved"
          @update:model-value="discord.changeSwitches({ notifyGiveUp: $event })"
        />
        <WinnieSettingRow
          v-if="gauntlet"
          data-reset-switch
          icon="restart_alt"
          tone="cocoa"
          :title="t('workspace.winnieSettings.discord.events.reset.title')"
          :description="t('workspace.winnieSettings.discord.events.reset.description')"
          :model-value="summary?.notifyReset ?? false"
          :disabled="disabled || !saved"
          @update:model-value="discord.changeSwitches({ notifyReset: $event })"
        >
          <template #badge>
            <span class="inline-flex h-[22px] items-center gap-1 rounded-full bg-(--mode-gauntlet-disc) pr-2 pl-1.5 text-[11.5px] font-extrabold text-(--mode-gauntlet-ink)">
              <UiIcon
                name="local_fire_department"
                size="sm"
                fill
                :weight="600"
              />
              {{ t("workspace.summary.gauntlet.chip") }}
            </span>
          </template>
        </WinnieSettingRow>
      </WinnieSettingList>
      <!-- The Reset post's preview (frame 25j), in Discord's own dark look whatever the app's theme. -->
      <div
        v-if="gauntlet && summary?.notifyReset"
        data-reset-preview
        class="mt-2 flex flex-col gap-2"
      >
        <span class="px-1.5 text-sm font-extrabold text-text-muted">
          {{ t("workspace.winnieSettings.discord.events.reset.preview") }}
        </span>
        <div
          v-if="resetLines"
          role="group"
          :aria-label="t('workspace.winnieSettings.discord.events.reset.preview')"
          class="flex gap-3.5 rounded-[18px] bg-[#313338] px-[18px] pt-4 pb-[18px] text-[15px] leading-[1.4] font-medium text-[#DBDEE1]"
        >
          <span aria-hidden="true" class="size-10 flex-none rounded-full bg-[#FF6FAE]" />
          <div class="flex min-w-0 flex-col gap-0.5">
            <span class="flex items-center gap-1.5 font-semibold text-[#F2F3F5]">
              {{ t("workspace.winnieSettings.discord.events.reset.previewName") }}
              <span class="rounded-[4px] bg-[#5865F2] px-[5px] py-px text-[10px] leading-[1.4] font-bold text-[#FFFFFF]">
                {{ t("workspace.winnieSettings.discord.events.reset.previewApp") }}
              </span>
            </span>
            <p
              v-for="(line, index) in resetLines"
              :key="index"
              class="m-0 [overflow-wrap:anywhere]"
              :class="index === resetLines.length - 1 && 'text-[#00A8FC]'"
            >
              {{ line }}
            </p>
          </div>
        </div>
        <p v-else class="m-0 px-1.5 text-sm leading-normal font-semibold text-text-muted">
          {{ t("workspace.winnieSettings.discord.events.reset.previewEmpty") }}
        </p>
      </div>
    </div>
  </WinnieSettingsGroup>
</template>
