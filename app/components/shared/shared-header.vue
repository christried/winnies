<script setup lang="ts">
import type { Language, Look, ThemePreference } from "~~/shared/constants";
import type { ResolvedTheme } from "~/utils/theme-switch";

// The Shared View's header (#435, frame 17b; SharedView.dc.html's header): the wordmark, "View only" and the settings
// cog (#171, #397, spec #483), and Copy link when the page gives the Share Link (#442). Gone (#443, frame 17j) draws it without "View only", since there is no Winnie to view.
// "Play this myself!" (#489, frame 04a) comes after "View only" and before Copy link. The header stays one row at every
// width (#498): below `sm` the wordmark is smaller, as the nav's is (#497). Below `lg` (#549: German's words, and
// English's from 640 px, did not fit beside the wordmark and the cog) "View only" and Copy link show their icons alone
// and keep their words for a screen reader, and Play this myself! is an icon button with its name as its tooltip, which
// shows here although the Broadcast Dialect has none. Presentational: the Preference in, the settings controller's picks out.
//
// Below 640px (17b-phone, D50; #672) the header is 70px tall: the wordmark at 20px, "View only" as the eye and its word on
// a sunken pill, then Copy link, the theme control and Play this myself!, each a 44px round button, in that order. The
// phone's Play this myself! is its own button after the theme control, as each width renders its own form. A Gone
// Winnie's header (D51) has no "View only" and no Play this myself!, as nothing is there to watch or to copy; on a phone
// it keeps Copy link (`copyOnPhone`) beside the theme control, as spec #165 story 34 asks of the header.
withDefaults(defineProps<{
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
  /** Shows "View only": off on Gone */
  viewOnly?: boolean;
  /** The Share Link Copy link copies; without it there is no Copy link, as on Gone */
  shareUrl?: string;
  /** Shows "Play this myself!" (#489): only on a Winnie with Challenges, never on Gone */
  playable?: boolean;
  /** Copy link shows below 640px only (Gone, D51): from 640px up the header is as it was */
  copyOnPhone?: boolean;
}>(), {
  look: "kawaii",
  viewOnly: true,
  shareUrl: undefined,
  playable: false,
  copyOnPhone: false,
});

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
  /** "Play this myself!" was pressed: the page opens its prompt */
  play: [];
}>();
</script>

<template>
  <header class="relative z-20 box-border flex h-[76px] items-center gap-3.5 rounded-[38px] bg-surface pr-3 pl-[26px] shadow-(--shadow-raised-shared) max-sm:h-[70px] max-sm:gap-1 max-sm:rounded-[35px] max-sm:pr-[11px] max-sm:pl-[13px]">
    <AppWordmark class="max-sm:mr-0.5 max-sm:[zoom:0.667]" />
    <span
      v-if="viewOnly"
      data-view-only
      class="flex h-[38px] flex-none items-center gap-2 rounded-[19px] bg-ready pr-4 pl-3 font-body text-[15px] leading-none font-[800] whitespace-nowrap text-on-accent shadow-[0_4px_0_-1px_var(--color-ready-lip)] max-lg:px-[7px] max-sm:h-8 max-sm:gap-1 max-sm:rounded-pill max-sm:bg-surface-sunken max-sm:pr-[9px] max-sm:pl-[7px] max-sm:text-[12px] max-sm:text-text max-sm:shadow-none"
    >
      <UiIcon
        name="visibility"
        size="md"
        fill
      /><span class="sm:max-lg:sr-only">{{ $t("shared.header.viewOnly") }}</span>
    </span>
    <span class="min-w-2 flex-1 max-sm:min-w-0" />
    <!-- The kit's forms are components, not breakpoints: each width renders its own and the other is `display: none`,
         out of the tab order and the accessibility tree. -->
    <template v-if="playable">
      <UiButton
        data-play-myself
        class="max-lg:hidden"
        variant="pinned"
        icon="stadia_controller"
        aria-haspopup="dialog"
        @click="emit('play')"
      >
        {{ $t("shared.copyDialog.play.title") }}
      </UiButton>
      <UiIconButton
        data-play-myself
        class="max-sm:hidden lg:hidden"
        variant="pinned"
        icon="stadia_controller"
        :label="$t('shared.copyDialog.play.title')"
        size="sm"
        tooltip-in-broadcast
        aria-haspopup="dialog"
        @click="emit('play')"
      />
    </template>
    <SharedCopyLink
      v-if="shareUrl"
      :class="copyOnPhone && 'sm:hidden'"
      :url="shareUrl"
      @refused="emit('copyRefused')"
    />
    <SettingsController
      :preference="themePreference"
      :system-theme="systemTheme"
      :reduce-motion="reduceMotion"
      :device-reduces-motion="deviceReducesMotion"
      :language="language"
      :look="look"
      phone-size
      @change="emit('theme', $event)"
      @motion="emit('motion', $event)"
      @language="emit('language', $event)"
      @look="emit('look', $event)"
    />
    <UiIconButton
      v-if="playable"
      data-play-myself
      class="max-sm:size-11 sm:hidden"
      variant="pinned"
      icon="stadia_controller"
      :label="$t('shared.copyDialog.play.title')"
      size="sm"
      tooltip-in-broadcast
      aria-haspopup="dialog"
      @click="emit('play')"
    />
  </header>
</template>
