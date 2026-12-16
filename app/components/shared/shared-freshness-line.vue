<script setup lang="ts">
import type { FreshnessLook, FreshnessTone } from "~/utils/freshness-line";
import type { MaterialIconName } from "~/utils/material-icons";

// The Shared View's freshness line (#437; frames 17b and 17d, SharedView.dc.html's freshness bar): a disc and two
// lines that say how old the page's data is. What it reads is `freshnessLine`'s (`~/utils/freshness-line`); this draws
// it, in the raised bar under the list. No live region: a
// screen reader never hears the seconds or the stale state; Reconnecting and Back live are announced by the banner
// (#173, #441). On a phone (17b-phone, D54; #672) it is a card under the list: a 40px disc, the state in the display face
// at 17px and its detail under it, both wrapping.
const props = defineProps<{
  /** What the line shows */
  look: FreshnessLook;
}>();

/** How a tone's disc draws. */
interface Disc {
  /** The icon in the disc */
  icon: MaterialIconName;
  /** Its colours and its lip */
  classes: string;
}

/**
 * The disc of each tone. The handoff draws no neutral disc, and a Reconnecting one with `cloud_off` where the spec
 * asks for a spinner (`docs/design-deviations.md`, #437).
 */
const DISCS: Record<FreshnessTone, Disc> = {
  fresh: { icon: "sensors", classes: "bg-won text-on-accent shadow-[0_4px_0_-1px_var(--color-won-lip)]" },
  ageing: { icon: "sensors", classes: "bg-surface-sunken text-text shadow-[inset_0_0_0_2px_var(--color-border)]" },
  stale: { icon: "schedule", classes: "bg-complete text-on-accent shadow-[0_4px_0_-1px_var(--color-complete-lip)]" },
  reconnecting: { icon: "progress_activity", classes: "bg-offline-surface text-offline-text shadow-[inset_0_0_0_2px_var(--color-gone-border)]" },
  // Loading (#445, frame 17a): the neutral disc of ageing, with the spinner.
  loading: { icon: "progress_activity", classes: "bg-surface-sunken text-text shadow-[inset_0_0_0_2px_var(--color-border)]" },
};

/** The tones whose disc spins. */
const SPINNING: readonly FreshnessTone[] = ["reconnecting", "loading"];

const disc = computed(() => DISCS[props.look.tone]);

const m = useWinniesMotion();
const vLoop = useLoopDirective();
const discEl = useTemplateRef<HTMLElement>("discEl");

// T10: when the data turns stale the clock pops.
watch(() => props.look.tone, (tone, before) => {
  if (tone === "stale" && before !== "stale")
    m.pop(discEl.value, 1.3);
}, { flush: "post" });
</script>

<template>
  <div class="flex flex-wrap items-center gap-[18px] rounded-[40px] bg-surface py-3 pr-3 pl-3.5 shadow-raised max-sm:rounded-[28px] max-sm:px-4 max-sm:py-3.5 max-sm:shadow-(--shadow-raised-shared)">
    <div
      data-freshness
      :data-tone="look.tone"
      class="flex min-w-0 items-center gap-[18px] max-sm:gap-3"
    >
      <span class="relative size-[50px] flex-none max-sm:size-10">
        <!-- The fresh disc's ring breathes (SharedView.dc.html `data-amb="ring"`). -->
        <span
          v-if="look.tone === 'fresh'"
          v-loop="'ring'"
          aria-hidden="true"
          class="pointer-events-none absolute -inset-[5px] rounded-full opacity-50 shadow-[0_0_0_3px_var(--color-won)]"
        />
        <span
          ref="discEl"
          data-fresh
          aria-hidden="true"
          class="absolute inset-0 flex items-center justify-center rounded-full"
          :class="disc.classes"
        >
          <UiIcon
            v-if="SPINNING.includes(look.tone)"
            v-loop="'spin'"
            name="progress_activity"
            size="lg"
            fill
          />
          <UiIcon
            v-else
            :name="disc.icon"
            size="lg"
            fill
          />
        </span>
      </span>
      <div class="flex min-w-0 flex-col gap-0.5 max-sm:gap-px">
        <span data-fresh-text class="font-display text-[19px]/[1.4] whitespace-nowrap max-sm:text-[17px]/[1.3] max-sm:whitespace-normal">{{ look.text }}</span>
        <UiClippedText
          :text="look.detail"
          in-broadcast
          class="font-body text-[15px]/[1.4] font-bold text-text-muted max-sm:text-[14px]/[1.5] max-sm:font-semibold max-sm:text-pretty max-sm:whitespace-normal"
        />
      </div>
    </div>
  </div>
</template>
