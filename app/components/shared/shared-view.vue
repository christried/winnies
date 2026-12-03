<script setup lang="ts">
import type { ThemePreference } from "~~/shared/constants";
import type { SharedWinnie } from "~/utils/shared-view";
import type { ResolvedTheme } from "~/utils/theme-switch";
import { sortChallenges } from "#shared/utils/sort-challenge";
import { sharedSummary } from "~/utils/shared-view";

// The Shared View of a Winnie (#435, frame 17b; SharedView.dc.html), in the Broadcast Dialect: the header with the
// wordmark, "View only" and R3a's theme popover (#171, #397); the summary; the list's heading with its count; and a
// read-only row per Challenge in the Workspace's order (`sortChallenges`). No Owner name (#184), no Winniebert, no
// control on any row. Presentational: the snapshot and the Preference in, the theme popover's picks out, so the
// full-screen story renders it without the Nuxt app. The page (`pages/shared/[slug]/index.vue`) is its container.
//
// What later tickets of spec #432 add has its place here: the Reconnecting banner over the header (`banner`, #441),
// Complete's card under the summary (`complete`, #440), the empty state under the heading (`empty`, #436), the change
// highlight on a row (`highlight`, #438, #439) and the freshness line with Copy link (`footer`, #437, #442).
const props = defineProps<{
  /** The snapshot's Winnie */
  winnie: SharedWinnie;
  /** The theme preference in force */
  themePreference: ThemePreference;
  /** What the system prefers, the theme "Match system" resolves to */
  systemTheme: ResolvedTheme;
  /** The Preference's Reduce motion, without the device's */
  reduceMotion: boolean;
  /** The device asks for reduced motion: the switch then shows on and locked */
  deviceReducesMotion: boolean;
}>();

const emit = defineEmits<{
  /** A theme was chosen, at the end of the wipe */
  theme: [preference: ThemePreference];
  /** Reduce motion was flipped */
  motion: [reduceMotion: boolean];
}>();

defineSlots<{
  /** The Reconnecting and Back live banner, over the header */
  banner?: () => unknown;
  /** Complete's card, under the summary */
  complete?: () => unknown;
  /** What shows in place of the rows when the Winnie has no Challenges */
  empty?: () => unknown;
  /** A row's change highlight, laid over the row of that Challenge; by default the ring and chip of B01 (#438) */
  highlight?: (props: {
    /** The Challenge's id */
    id: string;
  }) => unknown;
  /** The freshness line and Copy link, under the list */
  footer?: () => unknown;
}>();

const summary = computed(() => sharedSummary(props.winnie));
const challenges = computed(() => sortChallenges(props.winnie.challenges));
// The change highlight and the rows' travel when a new snapshot comes in (B01, #438).
const root = useTemplateRef<HTMLElement>("root");
const { highlights, faded } = useSharedChanges({
  winnie: () => props.winnie,
  root: () => root.value,
});

const total = computed(() => ({
  accumulatedSeconds: props.winnie.totalAccumulatedSeconds,
  runningSince: props.winnie.totalRunningSince,
}));
</script>

<template>
  <div ref="root" class="relative flex flex-col gap-6">
    <slot name="banner" />

    <header class="relative z-20 box-border flex h-[76px] items-center gap-3.5 rounded-[38px] bg-surface pr-3 pl-[26px] shadow-raised">
      <AppWordmark />
      <span
        data-view-only
        class="flex h-[38px] flex-none items-center gap-2 rounded-[19px] bg-ready pr-4 pl-3 font-body text-[15px] leading-none font-[800] whitespace-nowrap text-on-accent shadow-[0_4px_0_-1px_var(--color-ready-lip)]"
      >
        <UiIcon
          name="visibility"
          size="md"
          fill
        />View only
      </span>
      <span class="min-w-2 flex-1" />
      <ThemeController
        :preference="themePreference"
        :system-theme="systemTheme"
        :reduce-motion="reduceMotion"
        :device-reduces-motion="deviceReducesMotion"
        @change="emit('theme', $event)"
        @motion="emit('motion', $event)"
      />
    </header>

    <main class="relative flex flex-col gap-6 pb-3">
      <SharedSummary
        :name="winnie.name"
        :created-at="winnie.createdAt"
        :state="summary.state"
        :total="total"
        :won="summary.won"
        :challenge-count="summary.count"
        :running-count="summary.running"
      />

      <slot name="complete" />

      <div class="relative flex items-baseline justify-between px-4 pt-1">
        <h2 class="m-0 font-display text-[23px]/[1.45]">
          Challenges
        </h2>
        <span data-count-label class="font-body text-base font-bold text-text-muted">{{ summary.countLabel }}</span>
      </div>

      <slot v-if="!challenges.length" name="empty" />

      <ul
        v-else
        aria-label="Challenges"
        class="relative z-1 m-0 flex list-none flex-col gap-[26px] p-0"
      >
        <li
          v-for="challenge in challenges"
          :key="challenge.id"
          :data-row="challenge.id"
        >
          <SharedChallengeRow
            :challenge="challenge"
            :winnie-state="summary.state"
          >
            <template #highlight>
              <slot :id="challenge.id" name="highlight">
                <SharedHighlight
                  v-if="highlights[challenge.id]"
                  :key="highlights[challenge.id]!.key"
                  :chip="highlights[challenge.id]!.chip"
                  @done="faded(challenge.id, highlights[challenge.id]!.key)"
                />
              </slot>
            </template>
          </SharedChallengeRow>
        </li>
      </ul>
    </main>

    <slot name="footer" />
  </div>
</template>
