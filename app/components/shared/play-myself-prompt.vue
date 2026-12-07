<script setup lang="ts">
import type { MaterialIconName } from "~/utils/material-icons";
import type { CopySourceFacts, PlayMyselfPrompt } from "~/utils/play-myself-prompt";
import type { MessageKey } from "~/utils/translate";
import { backLine, canSubmit, copyContents, promptAnnouncement, readyLine, SIGN_IN_STEPS } from "~/utils/play-myself-prompt";

const props = withDefaults(defineProps<{
  /** The prompt's state and actions: the product's from the container, a story's from fixtures. */
  prompt: Omit<PlayMyselfPrompt, "start">;
  /** Play this myself! on the Shared View, or Duplicate in the Workspace (#508). */
  kind?: "play" | "duplicate";
  /** The original Winnie's name, as the Shared View shows it. */
  winnieName: string;
  /** The snapshot the Shared View shows, for the counts of "Comes with you". */
  source: CopySourceFacts;
  /** The signed-in Viewer's own display name, for 04e's chip. Never the source Owner's. */
  viewerName?: string;
}>(), { kind: "play" });

const emit = defineEmits<{
  /** "Open my Winnie" was pressed: the link opens the Workspace in a new tab, and the Shared View stays. */
  openWinnie: [];
}>();

// Play this myself!'s prompt (#489, frames 04b, 04f, 04g and 04h; 04i and the failures, #491; SharedViewP6.dc.html's `play-myself-prompt`), built
// from the kit's modal, field and buttons as Create Winnie's is. It only draws: the prompt comes in as one prop, a
// `playMyselfPrompt` (the product's container is `SharedPlayMyselfModal`), so a story renders every state from fixtures.
// Each frame is one branch on `state.step`; the steps of #490 to #492 add their own branch beside these. It never names
// the source Owner (#184): the subtitle names the Winnie alone.
// Signed out (#492, frames 04c and 04d) the body is why a Copy needs an account, the three steps and the two sign-ins,
// Discord and Twitch (#574): the one pressed stays busy while the browser leaves, and the other is dimmed. Back from that sign-in (04e) the form leads with a chip that
// names the Viewer's own display name; the Shared View's header gets no avatar.
// It is the Copy dialog of both surfaces (#508): in the Workspace (`kind="duplicate"`, container
// `WorkspaceDuplicateModal`) it is Duplicate's dialog, titled for Duplicate, with "Duplicate" for its action, no
// sign-in, no ready step and no way to another tab. The footnote "The original never changes." is gone on both.
// Its confirm, "Make my copy", "Duplicate" or "Try again", is held for one second (#509): the name is checked before a
// hold starts, and Enter in the field moves the focus to the confirm instead of submitting.

const { t } = useI18n();

// One prompt per modal for its whole life, so its refs are read once.
const { state, name, error, refusals, signInError, locked } = props.prompt;

const modal = useTemplateRef("modal");
const ownActions = useTemplateRef<HTMLElement>("ownActions");

const keepsId = useId();
const freshId = useId();

const contents = computed(() => copyContents(t, props.source));

// 04c and 04d are one body: the second is the first with its button busy and "Land back here" lit.
const signingIn = computed(() => state.value.step === "signed-out" || state.value.step === "redirecting");
const redirecting = computed(() => state.value.step === "redirecting");
const signingInWith = computed(() => state.value.step === "redirecting"
  ? state.value.provider
  : undefined);
// The prototype's discs: Accent, Ready and Pinned, in the steps' order.
const STEP_DISCS = ["bg-accent", "bg-ready", "bg-pinned"] as const;
const steps = computed(() => SIGN_IN_STEPS.map((key, index) => ({
  label: t(key),
  disc: STEP_DISCS[index],
  // The step at hand stands out: the sign-in, and the way back once the browser is leaving.
  active: index === 0 || (index === 1 && redirecting.value),
})));

/** What the two Copy dialogs say and offer where they differ (#508). */
interface KindWords {
  /** The title on the form and the sign-in. */
  title: MessageKey;
  /** The title's icon there. */
  icon: MaterialIconName;
  /** The confirm's label on the form. */
  action: MessageKey;
  /** A refusal offers the Workspace in a new tab: not from the Workspace itself. */
  workspaceLink: boolean;
  /** The button that closes a refusal or a failure no retry mends. */
  dismiss: MessageKey;
}

const KINDS: Record<"play" | "duplicate", KindWords> = {
  play: {
    title: "shared.copyDialog.play.title",
    icon: "stadia_controller",
    action: "shared.copyDialog.play.action",
    workspaceLink: true,
    dismiss: "shared.copyDialog.play.dismiss",
  },
  duplicate: {
    title: "shared.copyDialog.duplicate.title",
    icon: "control_point_duplicate",
    action: "shared.copyDialog.duplicate.action",
    workspaceLink: false,
    dismiss: "shared.copyDialog.duplicate.dismiss",
  },
};
const words = computed(() => KINDS[props.kind]);

const title = computed(() => {
  if (state.value.step === "ready")
    return t("shared.copyDialog.readyTitle");
  if (state.value.step === "refused")
    return state.value.refusal.title;
  return t(words.value.title);
});
const subtitle = computed(() => state.value.step === "ready"
  ? t("shared.copyDialog.readySubtitle", { name: props.winnieName })
  : t("shared.copyDialog.subtitle", { name: props.winnieName }));
const icon = computed(() => {
  if (state.value.step === "ready")
    return "celebration";
  if (state.value.step === "refused")
    return "schedule";
  return words.value.icon;
});

const actionLabel = computed(() => state.value.step === "failed"
  ? t("shared.copyDialog.tryAgain")
  : t(words.value.action));

// The form is shown while a name can still be sent: on the form, while copying, and after a failed request (Try again).
const formShown = computed(() => canSubmit(state.value) || state.value.step === "copying");
// What the prompt's live region says (story 50). It is in the card from the open, so a change is announced: the page's
// own region is outside the modal dialog, where a screen reader does not listen while it is open.
const announcement = computed(() => promptAnnouncement(t, state.value));

// The form goes from under the focus when a state with its own buttons replaces it: the focus moves to its way forward,
// "Open my Winnie" in 04h and "Keep watching" in 04i and after a Gone or emptied Winnie. 04h celebrates (#490): the card
// jellies and C01's fountain bursts from "Open my Winnie" (`m.copyReady`); under reduced motion it plays nothing.
const m = useWinniesMotion();
watch(() => state.value.step, async (step, before) => {
  if (step === before || formShown.value || signingIn.value)
    return;
  await nextTick();
  if (state.value.step !== "ready") {
    ownActions.value?.querySelector<HTMLElement>("[data-keep-watching]")?.focus();
    return;
  }
  const open = ownActions.value?.querySelector<HTMLElement>("[data-open-winnie]");
  open?.focus();
  m.copyReady(ownActions.value?.closest<HTMLElement>("[data-card]"), open);
});

defineExpose({
  open: () => modal.value?.open(),
  close: () => modal.value?.close(),
});
</script>

<template>
  <UiModal
    ref="modal"
    :title="title"
    :subtitle="subtitle"
    :icon="icon"
    :action-label="actionLabel"
    :busy-label="$t('shared.copyDialog.busy')"
    :pending="locked"
    wide
    hold
    :may-hold="prompt.check"
    @action="prompt.submit()"
  >
    <p
      role="status"
      aria-atomic="true"
      class="sr-only"
    >
      {{ announcement }}
    </p>

    <div
      v-if="state.step === 'ready'"
      data-play-ready
      class="flex min-w-0 flex-col gap-2 py-1.5"
    >
      <p class="m-0 [font-family:var(--font-display)] text-2xl leading-[1.35] [overflow-wrap:anywhere] text-text">
        {{ state.copy.name }}
      </p>
      <p class="m-0 text-[17px] leading-normal font-semibold text-text">
        {{ readyLine(t, state.copy.challengeCount) }}
      </p>
    </div>

    <!-- 04i: the prototype's Butter box with the clock disc, the server's sentence bold and the wait or the Challenges
         left under it. -->
    <div
      v-else-if="state.step === 'refused'"
      data-play-refused
      class="flex items-start gap-3.5 rounded-[30px] bg-complete-surface px-5.5 py-5 text-text shadow-[0_0_0_3px_var(--color-keyline),0_5px_0_0_var(--color-complete-lip)]"
    >
      <span
        aria-hidden="true"
        class="flex size-11 flex-none items-center justify-center rounded-full bg-complete text-on-accent"
      >
        <UiIcon name="schedule" fill />
      </span>
      <span class="flex min-w-0 flex-col gap-1.5">
        <span class="text-lg leading-[1.45] [font-weight:var(--font-weight-heavy)] [text-wrap:pretty]">{{ state.refusal.message }}</span>
        <span
          v-if="state.refusal.detail"
          class="text-base leading-normal font-semibold [text-wrap:pretty]"
        >{{ state.refusal.detail }}</span>
      </span>
    </div>

    <div
      v-else-if="signingIn"
      data-play-sign-in
      class="flex min-w-0 flex-col gap-4.5"
    >
      <p class="m-0 text-lg leading-[1.55] font-medium text-text">
        {{ $t("shared.copyDialog.signIn.body") }}
      </p>
      <!-- The prototype's three steps side by side; one under the other on a phone. -->
      <ol :aria-label="$t('shared.copyDialog.signIn.stepsLabel')" class="m-0 grid list-none grid-cols-3 gap-2.5 p-0 max-sm:grid-cols-1">
        <li
          v-for="(step, index) in steps"
          :key="step.label"
          class="flex min-h-[58px] items-center gap-2.5 rounded-3xl py-2 pr-3.5 pl-2 text-text"
          :class="step.active
            ? 'bg-surface-raised shadow-[0_0_0_3px_var(--color-keyline),0_4px_0_0_var(--color-keyline)]'
            : 'bg-surface-sunken shadow-[inset_0_0_0_2px_var(--color-border)]'"
        >
          <span
            aria-hidden="true"
            class="flex size-9 flex-none items-center justify-center rounded-full [font-family:var(--font-display)] text-[15px] leading-none text-on-accent"
            :class="step.disc"
          >{{ index + 1 }}</span>
          <span class="text-[15px] leading-[1.3] font-extrabold">{{ step.label }}</span>
        </li>
      </ol>
    </div>

    <!-- Enter in the name field sends nothing: the confirm is held (#509), so it moves the focus there. -->
    <form
      v-if="formShown"
      class="flex flex-col gap-4.5"
      novalidate
      @submit.prevent="modal?.focusAction()"
    >
      <!-- 04e: the prototype's chip, Won with the Viewer's initial on a Ready disc. A long name wraps on a phone. -->
      <p
        v-if="state.step === 'form' && state.back && viewerName"
        data-play-back
        role="status"
        class="m-0 flex min-h-10 max-w-full items-center gap-2 self-start rounded-[20px] bg-won py-1.5 pr-4 pl-1.5 text-[15px] leading-[1.3] font-extrabold [overflow-wrap:anywhere] text-on-accent shadow-[0_0_0_3px_var(--color-keyline),0_5px_0_1px_var(--color-keyline)]"
      >
        <span aria-hidden="true" class="flex size-[30px] flex-none items-center justify-center rounded-full bg-ready [font-family:var(--font-display)] text-[13px] leading-none font-normal uppercase">{{ [...viewerName.trim()][0] }}</span>
        {{ backLine(t, viewerName) }}
      </p>
      <div class="flex flex-col">
        <WinnieNameField
          :model-value="name"
          :label="$t('shared.copyDialog.nameLabel')"
          placeholder=""
          always-count
          autofocus
          :error="error"
          :refusals="refusals"
          :readonly="locked"
          @update:model-value="prompt.input"
        />
      </div>

      <!-- The prototype's two boxes: Won surface for what comes along, the sunken well for what starts fresh. One column
           on a phone. -->
      <div class="grid grid-cols-2 gap-3.5 max-sm:grid-cols-1">
        <section
          :aria-labelledby="keepsId"
          class="flex flex-col gap-2.5 rounded-[30px] bg-won-surface px-4 pt-4 pb-4.5 text-text shadow-[0_0_0_3px_var(--color-keyline),0_5px_0_0_var(--color-won-surface-lip)]"
        >
          <h3 :id="keepsId" class="m-0 flex items-center gap-[7px] [font-family:var(--font-display)] text-lg leading-[1.4] font-normal text-won-text">
            <UiIcon
              name="content_copy"
              size="md"
              fill
            />{{ $t("shared.copyDialog.keeps.heading") }}
          </h3>
          <ul class="m-0 flex list-none flex-col gap-2.5 p-0">
            <li
              v-for="line in contents.keeps"
              :key="line.icon"
              class="flex items-start gap-2.5"
            >
              <span aria-hidden="true" class="flex size-7 flex-none items-center justify-center rounded-full bg-won text-on-accent">
                <UiIcon
                  :name="line.icon"
                  size="sm"
                  fill
                />
              </span>
              <span class="flex min-w-0 flex-col gap-px">
                <span class="text-base leading-[1.35] font-extrabold">{{ line.label }}</span>
                <span class="text-[13px] leading-[1.35] font-semibold text-text-muted">{{ line.sub }}</span>
              </span>
            </li>
          </ul>
        </section>
        <section
          :aria-labelledby="freshId"
          class="flex flex-col gap-2.5 rounded-[30px] bg-surface-sunken px-4 pt-4 pb-4.5 text-text shadow-[var(--shadow-well),inset_0_0_0_3px_var(--color-border)]"
        >
          <h3 :id="freshId" class="m-0 flex items-center gap-[7px] [font-family:var(--font-display)] text-lg leading-[1.4] font-normal">
            <UiIcon name="restart_alt" size="md" />{{ $t("shared.copyDialog.fresh.heading") }}
          </h3>
          <ul class="m-0 flex list-none flex-col gap-2.5 p-0">
            <li
              v-for="line in contents.fresh"
              :key="line.icon"
              class="flex items-start gap-2.5"
            >
              <span aria-hidden="true" class="flex size-7 flex-none items-center justify-center rounded-full bg-surface text-text shadow-[inset_0_0_0_2px_var(--color-border)]">
                <UiIcon :name="line.icon" size="sm" />
              </span>
              <span class="flex min-w-0 flex-col gap-px">
                <span class="text-base leading-[1.35] font-extrabold">{{ line.label }}</span>
                <span class="text-[13px] leading-[1.35] font-semibold text-text-muted">{{ line.sub }}</span>
              </span>
            </li>
          </ul>
        </section>
      </div>
    </form>

    <!-- The error box of the kit's modals (Delete Winnie's): after a failed request under the form, whose action is then
         Try again; for a Gone or emptied Winnie in its place. The live region says it, so it is no alert of its own. -->
    <div
      v-if="state.step === 'failed'"
      data-play-failed
      class="flex items-start gap-2.5 rounded-lg bg-danger-surface px-4 py-3.5 text-danger-text shadow-[0_0_0_2px_var(--color-danger)]"
    >
      <UiIcon name="error" fill />
      <span class="min-w-0 text-[15px] leading-[1.45] [font-weight:var(--font-weight-strong)] [text-wrap:pretty]">
        {{ state.failure.message }}
      </span>
    </div>

    <template v-if="!formShown && !signingIn" #actions>
      <div ref="ownActions" class="contents">
        <template v-if="state.step === 'ready'">
          <UiButton variant="ghost" @click="modal?.close()">
            {{ $t("shared.copyDialog.play.dismiss") }}
          </UiButton>
          <!-- The Viewer's Workspace in a new tab, with the Copy selected (#490). -->
          <UiButton
            data-open-winnie
            variant="primary"
            icon="arrow_forward"
            :href="openWinnieHref(state.copy.id)"
            target="_blank"
            rel="noopener"
            @click="emit('openWinnie')"
          >
            {{ $t("shared.copyDialog.openWinnie") }}
          </UiButton>
        </template>
        <template v-else>
          <!-- 04i: the Workspace in a new tab, where a Winnie made today can be deleted to free a spot. The Duplicate
               dialog is in the Workspace already: "Got it" only closes it, as Create Winnie's Quota does. -->
          <UiButton
            v-if="state.step === 'refused' && words.workspaceLink"
            variant="ghost"
            icon="open_in_new"
            href="/"
            target="_blank"
            rel="noopener"
          >
            {{ $t("shared.copyDialog.goToMyWinnies") }}
          </UiButton>
          <UiButton data-keep-watching @click="modal?.close()">
            {{ $t(words.dismiss) }}
          </UiButton>
        </template>
      </div>
    </template>
    <!-- 04c has no Cancel: the sign-in and the line under it stand where the actions do, at the card's left. -->
    <template v-else-if="signingIn" #actions>
      <div class="flex w-full min-w-0 flex-col items-start gap-4.5">
        <!-- The kit's medium buttons, where the prototype's is 60px: the large one's "Redirecting to Discord…" is wider than
             the card on a phone. Side by side, and one under the other on a phone. -->
        <SignInPair
          :signing-in-with
          @sign-in="prompt.signIn($event)"
        />
        <!-- A sign-in that could not start: said here and not in a toast, which the open prompt keeps out of reach. -->
        <UiFieldMessage v-if="signInError" variant="error">
          {{ signInError }}
        </UiFieldMessage>
        <p class="m-0 flex items-center gap-2 text-[15px] leading-[1.45] font-bold text-text-muted">
          <UiIcon
            name="visibility"
            size="md"
            class="flex-none"
          />
          {{ $t("shared.copyDialog.signIn.justWatching") }}
        </p>
      </div>
    </template>
  </UiModal>
</template>
