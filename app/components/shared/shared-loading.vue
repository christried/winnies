<script setup lang="ts">
import type { Language, Look, ThemePreference } from "~~/shared/constants";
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
//
// On a phone (17a-phone; #672) the summary's blocks are the phone summary's (Winniebert's disc beside two lines, the
// progress, the Total Timer's well), the freshness card with "Loading…" stands between the summary and the rows in place
// of the line, and each row's blocks take two lines, the Face and its words over a chip and the timer.
//
// In Minimal (spec #653) the blocks follow Minimal's page: no disc for Winniebert on a phone, and each row's first block
// is the state mark's 24px slot, not the Face's disc; the corners come with Minimal's tokens.
defineProps<{
  /** The poll is Reconnecting for the first snapshot */
  reconnecting?: boolean;
  /** The Share Link that Copy link in the header copies */
  shareUrl: string;
  /** The theme preference in force */
  themePreference: ThemePreference;
  /** What the system prefers, the theme System resolves to */
  systemTheme: ResolvedTheme;
  /** The Preference's Reduce motion, without the device's */
  reduceMotion: boolean;
  /** The device asks for reduced motion: the switch then shows on and locked */
  deviceReducesMotion: boolean;
  /** The language the page speaks */
  language: Language;
  /** The Look chosen in the Preference */
  look?: Look;
}>();

const emit = defineEmits<{
  /** A theme was chosen, inside the theme reveal */
  theme: [preference: ThemePreference];
  /** Reduce motion was flipped */
  motion: [reduceMotion: boolean];
  /** A language was chosen */
  language: [language: Language];
  /** A Look was chosen */
  look: [look: Look];
  /** Copy link: the clipboard refused */
  copyRefused: [];
}>();

defineSlots<{
  /** The Reconnecting banner, over the header */
  banner?: () => unknown;
}>();

const { t } = useI18n();
// The Look in force; `look` is the Preference's, which the cog shows.
const lookInForce = useLook();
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
      :look="look"
      @theme="emit('theme', $event)"
      @motion="emit('motion', $event)"
      @language="emit('language', $event)"
      @look="emit('look', $event)"
      @copy-refused="emit('copyRefused')"
    />

    <!-- The freshness line is the last part of the main area, under the rows; on a phone it moves up between the
         summary and the rows (`order`), where "Loading…" stood. -->
    <main data-loading class="relative flex flex-col gap-6">
      <section
        aria-busy="true"
        :aria-label="$t('shared.loading.label')"
        class="relative z-3 flex flex-wrap items-center gap-x-8 gap-y-[22px] rounded-(--card-radius) bg-surface py-[30px] pr-[30px] pl-[34px] shadow-raised max-sm:flex-col max-sm:items-stretch max-sm:gap-4 max-sm:rounded-[30px] max-sm:px-[18px] max-sm:pt-[18px] max-sm:pb-[22px] max-sm:minimal:rounded-[16px]"
      >
        <div class="flex min-w-0 flex-[1_1_320px] flex-col gap-[18px] max-sm:flex-none">
          <div class="flex min-w-0 items-center gap-3">
            <!-- Minimal draws no Winniebert (spec #653), so no disc stands in for him: not rendered, not hidden. -->
            <WinnieSkeletonBlock
              v-if="lookInForce === 'kawaii'"
              data-skeleton="winniebert"
              class="size-20 flex-none rounded-full sm:hidden"
            />
            <div class="flex min-w-0 flex-1 flex-col gap-[18px] max-sm:gap-2.5">
              <WinnieSkeletonBlock class="h-6 w-[260px] max-w-full rounded-xl" />
              <WinnieSkeletonBlock class="h-[46px] w-[52%] min-w-40 rounded-[23px] max-sm:h-6 max-sm:min-w-0" />
            </div>
          </div>
          <WinnieSkeletonBlock class="h-7 w-[420px] max-w-full rounded-[14px] max-sm:h-[22px] max-sm:w-full" />
        </div>
        <WinnieSkeletonBlock class="ml-auto h-[100px] w-[340px] max-w-full flex-none rounded-[50px] max-sm:ml-0 max-sm:h-[84px] max-sm:w-full" />
      </section>

      <div class="flex items-center gap-2 px-4 font-body text-base font-bold text-text-muted max-sm:hidden">
        <UiIcon
          v-loop="'spin'"
          name="progress_activity"
          size="md"
        />
        {{ $t("shared.loading.text") }}
      </div>

      <div class="relative z-1 flex flex-col gap-[26px] max-sm:order-2 max-sm:gap-4">
        <div
          v-for="width in ROW_WIDTHS"
          :key="width"
          aria-hidden="true"
          class="flex h-(--row-h) items-center gap-[18px] rounded-(--row-radius) bg-surface pr-6 pl-3.5 shadow-raised max-sm:h-auto max-sm:flex-wrap max-sm:gap-x-3 max-sm:gap-y-3 max-sm:rounded-[30px] max-sm:py-4 max-sm:pr-3.5 max-sm:pl-3 max-sm:minimal:rounded-[14px]"
        >
          <WinnieSkeletonBlock data-skeleton="face" class="size-11 flex-none rounded-full minimal:size-6" />
          <span class="flex min-w-0 flex-col gap-[7px] max-sm:w-[60%]!" :style="{ width }">
            <WinnieSkeletonBlock class="h-[17px] rounded-[9px]" />
            <WinnieSkeletonBlock class="h-[11px] w-[60%] rounded-[6px]" />
          </span>
          <span class="flex-1" />
          <WinnieSkeletonBlock class="h-8 w-[110px] min-w-0 shrink rounded-2xl max-sm:hidden" />
          <WinnieSkeletonBlock class="h-[22px] w-[120px] min-w-0 shrink rounded-[11px] max-sm:hidden" />
          <span class="flex basis-full items-center justify-between sm:hidden">
            <WinnieSkeletonBlock class="h-8 w-[90px] rounded-2xl" />
            <WinnieSkeletonBlock class="h-[22px] w-[90px] rounded-[11px]" />
          </span>
        </div>
      </div>

      <SharedFreshnessLine class="mt-3 max-sm:order-1 max-sm:mt-0" :look="freshnessLoading(t, reconnecting ? 'reconnecting' : 'live')" />
    </main>
  </div>
</template>
