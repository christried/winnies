<script setup lang="ts">
import { completeLine } from "~/utils/complete-area";

// The Complete area (#424, frame 10; `03-components.md` `completion-area`; WinniesWorkspace.dc.html's `data-completion`
// section): the Butter card under the summary while the Winnie is Complete, with "Every Challenge Won!", the count and
// the Total Timer's time, "Share the win" and "Run it again". No "Complete" pill (#499): the section's name, "Winnie
// Complete", and its heading say it. The prototype's block reserved for
// statistics is not built, and the card keeps no room for it (`docs/design-deviations.md`). It only draws: the container
// `WorkspaceCompleteArea` copies the Share Link and opens the Duplicate dialog. It comes in with the Workspace's entrance
// (#821), in both Looks.
//
// In Minimal (spec #653, frames 26b and 26b-phone, the kit's `done`) it is one calm card: the trophy in a 52px Butter disc
// beside the same title and line, the same actions at its end, with a 1px line in the Complete colour and no lip; on a
// phone stacked, each action at the card's width, one under the other, so the German words fit at 390px too. Its moment is the engine's `doneRise`, not the unfurl.

const props = defineProps<{
  /** The Won Challenges: all of the Winnie's */
  won: number;
  /** The Total Timer's seconds, which stand still once the Winnie is Complete */
  totalSeconds: number;
}>();

const emit = defineEmits<{
  /** "Share the win" was pressed */
  share: [];
  /** "Run it again" was pressed */
  runAgain: [];
}>();

const root = useTemplateRef<HTMLElement>("root");
const { t } = useI18n();
const look = useLook();
const line = computed(() => completeLine(t, props.won, props.totalSeconds));

defineExpose({
  /**
   * Puts the focus on "Share the win", for when the control that had it is gone (the hidden add row's place).
   * @returns nothing
   */
  focus: () => root.value?.querySelector<HTMLElement>("[data-share-win]")?.focus(),
  /**
   * The card's element, for the Complete moment's unfurl (#425).
   * @returns the element, or null before the mount
   */
  el: () => root.value,
});
</script>

<template>
  <section
    v-if="look === 'minimal'"
    ref="root"
    data-stag
    data-completion
    data-entrance="rise"
    :aria-label="t('workspace.complete.label')"
    class="relative z-2 flex items-center gap-5 rounded-[20px] bg-complete-surface px-6 py-[22px] text-text shadow-[inset_0_0_0_1px_var(--color-complete-lip)] max-sm:flex-col max-sm:items-stretch max-sm:gap-3.5 max-sm:rounded-[16px] max-sm:p-[18px]"
  >
    <div class="flex min-w-0 items-center gap-4">
      <span
        aria-hidden="true"
        class="flex size-[52px] flex-none items-center justify-center rounded-round bg-complete text-on-accent shadow-[inset_0_0_0_1px_var(--color-complete-lip)]"
      >
        <UiIcon
          name="emoji_events"
          fill
          style="font-size: 26px"
        />
      </span>
      <div class="flex min-w-0 flex-col gap-1">
        <h2 class="m-0 [font-family:var(--font-display)] text-[22px] leading-[1.25] font-semibold tracking-[-.01em] text-balance">
          {{ t("workspace.complete.title") }}
        </h2>
        <p class="m-0 font-body text-[15px] leading-normal font-normal text-pretty text-text-muted">
          {{ line }}
        </p>
      </div>
    </div>
    <div class="ml-auto flex flex-none gap-2.5 max-sm:ml-0 max-sm:flex-col max-sm:[--btn-h:var(--btn-h-lg)]">
      <UiButton
        data-share-win
        variant="primary"
        icon="share"
        @click="emit('share')"
      >
        {{ t("workspace.complete.share") }}
      </UiButton>
      <UiButton
        icon="control_point_duplicate"
        @click="emit('runAgain')"
      >
        {{ t("workspace.complete.runAgain") }}
      </UiButton>
    </div>
  </section>
  <section
    v-else
    ref="root"
    data-stag
    data-completion
    data-entrance="rise"
    :aria-label="t('workspace.complete.label')"
    class="relative z-2 flex origin-top flex-col items-start gap-3.5 rounded-(--card-radius) bg-complete-surface px-9 py-8 [box-shadow:0_8px_0_-2px_var(--color-complete-lip),0_18px_30px_-14px_var(--color-drop)]"
  >
    <h2 class="m-0 [font-family:var(--font-display)] text-[38px] leading-[1.25] [font-weight:var(--font-weight-display)] text-balance">
      {{ t("workspace.complete.title") }}
    </h2>
    <p class="m-0 text-[17px] leading-[1.55] font-medium text-pretty text-text-muted">
      {{ line }}
    </p>
    <div class="mt-1.5 flex flex-wrap gap-3">
      <UiButton
        data-share-win
        variant="primary"
        icon="share"
        @click="emit('share')"
      >
        {{ t("workspace.complete.share") }}
      </UiButton>
      <UiButton
        icon="control_point_duplicate"
        @click="emit('runAgain')"
      >
        {{ t("workspace.complete.runAgain") }}
      </UiButton>
    </div>
  </section>
</template>
