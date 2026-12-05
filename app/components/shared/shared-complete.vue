<script setup lang="ts">
import type { TimerStatus } from "#shared/utils/timer";
import { elapsedSeconds } from "#shared/utils/timer";
import { sharedCompleteLine } from "~/utils/shared-view";

// The Shared View's Complete card (#440, frame 17i; SharedView.dc.html's `data-completion` section): the Butter card
// under the summary while the Winnie is Complete, with the trophy disc that wobbles, "Every Challenge Won!" and the
// line, which names no Owner (#184). No "Complete" pill (#499): the section's name, "Winnie Complete", and its heading
// say it. It shows while the snapshot is Complete, also on load; the
// first Complete's unfurl (C05) is the Shared View's `celebrate()`, on this card's element. Presentational: props in.
const props = defineProps<{
  /** The Won Challenges: all of the Winnie's */
  won: number;
  /** The Total Timer, which stands still once the Winnie is Complete */
  total: TimerStatus;
}>();

const { t } = useI18n();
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
    ref="root"
    data-completion
    :aria-label="$t('shared.complete.label')"
    class="relative z-2 flex origin-top items-center gap-7 rounded-(--card-radius) bg-complete-surface px-[34px] py-[26px] [box-shadow:0_0_0_var(--border-keyline)_var(--color-keyline),0_12px_0_1px_var(--color-complete-lip)] max-sm:flex-col max-sm:items-start max-sm:gap-4 max-sm:px-6"
  >
    <span
      v-loop="'wobble'"
      aria-hidden="true"
      class="flex size-[100px] flex-none items-center justify-center rounded-round bg-complete text-on-accent [box-shadow:0_7px_0_-1px_var(--color-complete-lip)]"
    >
      <UiIcon
        name="emoji_events"
        fill
        style="font-size: 58px"
      />
    </span>
    <div class="flex min-w-0 flex-1 flex-col gap-2">
      <h2 class="m-0 font-display text-[40px]/[1.25] text-balance max-sm:text-[32px]/[1.25]">
        {{ $t("shared.complete.title") }}
      </h2>
      <p class="m-0 font-body text-[19px]/[1.5] font-medium text-pretty">
        {{ line }}
      </p>
    </div>
  </section>
</template>
