<script setup lang="ts">
import type { TimerStatus } from "#shared/utils/timer";
import { elapsedSeconds } from "#shared/utils/timer";
import { sharedCompleteLine } from "~/utils/shared-view";

// The Shared View's Complete card (#440, frame 17i; SharedView.dc.html's `data-completion` section): the Butter card
// under the summary while the Winnie is Complete, with the trophy disc that wobbles, "Every Challenge Won!" and the
// line, which names no Owner (#184). No "Complete" pill (#499): the section's name, "Winnie Complete", and its heading
// say it. It shows while the snapshot is Complete, also on load; the
// first Complete's unfurl (C05) is the Shared View's `celebrate()`, on this card's element. Presentational: props in. On a phone (17i-phone;
// #672) the trophy is a 56px disc beside the heading, and the line runs under both.
//
// In Minimal (spec #653, frames 26e and 26e-phone, the kit's `done`) it is one calm card: the trophy in a 52px Butter disc
// that stands still, beside the same title and line, with a 1px line in the Complete colour and no lip; 16px corners on a
// phone. No stamp, no banner and no confetti: the first Complete is the card's `doneRise`.
const props = defineProps<{
  /** The Won Challenges: all of the Winnie's */
  won: number;
  /** The Total Timer, which stands still once the Winnie is Complete */
  total: TimerStatus;
}>();

const { t } = useI18n();
const look = useLook();
const vLoop = useLoopDirective();
const { now } = useSurfaceClock();
const root = useTemplateRef<HTMLElement>("root");
const line = computed(() => sharedCompleteLine(t, props.won, elapsedSeconds(props.total, now.value)));

defineExpose({
  /**
   * The card's element, for the first Complete's unfurl (C05).
   * @returns the element, or null before the mount
   */
  el: () => root.value,
});
</script>

<template>
  <section
    v-if="look === 'minimal'"
    ref="root"
    data-completion
    :aria-label="$t('shared.complete.label')"
    class="relative z-2 flex items-center gap-4 rounded-[20px] bg-complete-surface px-6 py-[22px] text-text shadow-[inset_0_0_0_1px_var(--color-complete-lip)] max-sm:rounded-[16px] max-sm:p-[18px]"
  >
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
        {{ $t("shared.complete.title") }}
      </h2>
      <p class="m-0 font-body text-[15px] leading-normal font-normal text-pretty text-text-muted">
        {{ line }}
      </p>
    </div>
  </section>
  <section
    v-else
    ref="root"
    data-completion
    :aria-label="$t('shared.complete.label')"
    class="relative z-2 flex origin-top items-center gap-7 rounded-(--card-radius) bg-complete-surface px-[34px] py-[26px] [box-shadow:0_0_0_var(--border-keyline)_var(--color-keyline),0_12px_0_1px_var(--color-complete-lip)] max-sm:grid max-sm:grid-cols-[56px_minmax(0,1fr)] max-sm:items-center max-sm:gap-x-3.5 max-sm:gap-y-2.5 max-sm:px-[22px] max-sm:py-[18px]"
  >
    <span
      v-loop="'wobble'"
      aria-hidden="true"
      class="flex size-[100px] flex-none items-center justify-center rounded-round bg-complete text-on-accent [box-shadow:0_7px_0_-1px_var(--color-complete-lip)] max-sm:size-14 max-sm:[box-shadow:0_4px_0_-1px_var(--color-complete-lip)]"
    >
      <UiIcon
        name="emoji_events"
        fill
        class="text-[58px]! max-sm:text-[32px]!"
      />
    </span>
    <div class="flex min-w-0 flex-1 flex-col gap-2 max-sm:contents">
      <h2 class="m-0 font-display text-[40px]/[1.25] text-balance max-sm:text-[26px]/[1.2]">
        {{ $t("shared.complete.title") }}
      </h2>
      <p class="m-0 font-body text-[19px]/[1.5] font-medium text-pretty max-sm:col-span-2 max-sm:text-[15px] max-sm:font-semibold">
        {{ line }}
      </p>
    </div>
  </section>
</template>
