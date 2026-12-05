<script setup lang="ts">
import type { Language, ThemePreference } from "~~/shared/constants";
import type { ResolvedTheme } from "~/utils/theme-switch";
import { freshnessLoading } from "~/utils/freshness-line";

// The Shared View's Loading (#445, frame 17a; SharedView.dc.html's `loading` state): what the page shows when it is in
// the browser without data and the wait has lasted 200 ms (the page's `useDelayed`). A load the server renders never
// shows it. The header with Copy link, which works already; the summary's blocks, "Loading…" and six rows of the
// prototype's widths, made of the Workspace's skeleton blocks (R30); and the freshness line with a spinner and
// "Fetching the latest.". Only the summary's section speaks, as busy and "Loading this Winnie"; the rows are hidden from
// assistive technology. Under Reduce motion nothing shimmers or spins. Presentational, as `SharedView` is.
//
// A first load that failed shows it too, while the poll fetches the first snapshot (spec #432 "The poll"): once the poll
// is Reconnecting the page hands it the banner, and the freshness line reads "Reconnecting…" with no last update.
defineProps<{
  /** The poll is Reconnecting for the first snapshot */
  reconnecting?: boolean;
  /** The Share Link that Copy link in the header copies */
  shareUrl: string;
  /** The theme preference in force */
  themePreference: ThemePreference;
  /** What the system prefers, the theme "Match system" resolves to */
  systemTheme: ResolvedTheme;
  /** The Preference's Reduce motion, without the device's */
  reduceMotion: boolean;
  /** The device asks for reduced motion: the switch then shows on and locked */
  deviceReducesMotion: boolean;
  /** The language the page speaks */
  language: Language;
}>();

const emit = defineEmits<{
  /** A theme was chosen, inside the theme reveal */
  theme: [preference: ThemePreference];
  /** Reduce motion was flipped */
  motion: [reduceMotion: boolean];
  /** A language was chosen */
  language: [language: Language];
  /** Copy link: the clipboard refused */
  copyRefused: [];
}>();

defineSlots<{
  /** The Reconnecting banner, over the header */
  banner?: () => unknown;
}>();

const { t } = useI18n();
const vLoop = useLoopDirective();

// The prototype's title widths of the six rows.
const ROW_WIDTHS = [
  "30%",
  "26%",
  "34%",
  "22%",
  "29%",
  "25%",
];
</script>

<template>
  <div class="relative flex flex-col gap-6">
    <slot name="banner" />

    <SharedHeader
      :share-url="shareUrl"
      :theme-preference="themePreference"
      :system-theme="systemTheme"
      :reduce-motion="reduceMotion"
      :device-reduces-motion="deviceReducesMotion"
      :language="language"
      @theme="emit('theme', $event)"
      @motion="emit('motion', $event)"
      @language="emit('language', $event)"
      @copy-refused="emit('copyRefused')"
    />

    <main data-loading class="relative flex flex-col gap-6 pb-3">
      <section
        aria-busy="true"
        :aria-label="$t('shared.loading.label')"
        class="relative z-3 flex flex-wrap items-center gap-x-8 gap-y-[22px] rounded-(--card-radius) bg-surface py-[30px] pr-[30px] pl-[34px] shadow-raised"
      >
        <div class="flex min-w-0 flex-[1_1_320px] flex-col gap-[18px]">
          <WinnieSkeletonBlock class="h-6 w-[260px] max-w-full rounded-xl" />
          <WinnieSkeletonBlock class="h-[46px] w-[52%] min-w-40 rounded-[23px]" />
          <WinnieSkeletonBlock class="h-7 w-[420px] max-w-full rounded-[14px]" />
        </div>
        <WinnieSkeletonBlock class="ml-auto h-[100px] w-[340px] max-w-full flex-none rounded-[50px]" />
      </section>

      <div class="flex items-center gap-2 px-4 font-body text-base font-bold text-text-muted">
        <UiIcon
          v-loop="'spin'"
          name="progress_activity"
          size="md"
        />
        {{ $t("shared.loading.text") }}
      </div>

      <div class="relative z-1 flex flex-col gap-[26px]">
        <div
          v-for="width in ROW_WIDTHS"
          :key="width"
          aria-hidden="true"
          class="flex h-(--row-h) items-center gap-[18px] rounded-(--row-radius) bg-surface pr-6 pl-3.5 shadow-raised"
        >
          <WinnieSkeletonBlock class="size-11 flex-none rounded-full" />
          <span class="flex min-w-0 flex-col gap-[7px]" :style="{ width }">
            <WinnieSkeletonBlock class="h-[17px] rounded-[9px]" />
            <WinnieSkeletonBlock class="h-[11px] w-[60%] rounded-[6px]" />
          </span>
          <span class="flex-1" />
          <WinnieSkeletonBlock class="h-8 w-[110px] min-w-0 shrink rounded-2xl max-sm:hidden" />
          <WinnieSkeletonBlock class="h-[22px] w-[120px] min-w-0 shrink rounded-[11px] max-sm:hidden" />
        </div>
      </div>
    </main>

    <SharedFreshnessLine :look="freshnessLoading(t, reconnecting ? 'reconnecting' : 'live')" />
  </div>
</template>
