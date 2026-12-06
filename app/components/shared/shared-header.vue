<script setup lang="ts">
import type { Language, ThemePreference } from "~~/shared/constants";
import type { ResolvedTheme } from "~/utils/theme-switch";

// The Shared View's header (#435, frame 17b; SharedView.dc.html's header): the wordmark, "View only" and the settings
// cog (#171, #397, spec #483), and Copy link when the page gives the Share Link (#442). Gone (#443, frame 17j) draws it without "View only", since there is no Winnie to view.
// "Play this myself!" (#489, frame 04a) comes after "View only" and before Copy link. The header stays one row at every
// width (#498): below `sm` the wordmark is smaller, as the nav's is (#497). Below `lg` (#549: German's words, and
// English's from 640 px, did not fit beside the wordmark and the cog) "View only" and Copy link show their icons alone
// and keep their words for a screen reader, and Play this myself! is an icon button with its name as its tooltip, which
// shows here although the Broadcast Dialect has none. Presentational: the Preference in, the settings controller's picks out.
withDefaults(defineProps<{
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
  /** Shows "View only": off on Gone */
  viewOnly?: boolean;
  /** The Share Link Copy link copies; without it there is no Copy link, as on Gone */
  shareUrl?: string;
  /** Shows "Play this myself!" (#489): only on a Winnie with Challenges, never on Gone */
  playable?: boolean;
}>(), { viewOnly: true, shareUrl: undefined, playable: false });

const emit = defineEmits<{
  /** A theme was chosen, inside the theme reveal */
  theme: [preference: ThemePreference];
  /** Reduce motion was flipped */
  motion: [reduceMotion: boolean];
  /** A language was chosen */
  language: [language: Language];
  /** Copy link: the clipboard refused */
  copyRefused: [];
  /** "Play this myself!" was pressed: the page opens its prompt */
  play: [];
}>();
</script>

<template>
  <header class="relative z-20 box-border flex h-[76px] items-center gap-3.5 rounded-[38px] bg-surface pr-3 pl-[26px] shadow-(--shadow-raised-shared) max-sm:gap-1 max-sm:pr-2 max-sm:pl-4">
    <AppWordmark class="max-sm:[zoom:0.75]" />
    <span
      v-if="viewOnly"
      data-view-only
      class="flex h-[38px] flex-none items-center gap-2 rounded-[19px] bg-ready pr-4 pl-3 font-body text-[15px] leading-none font-[800] whitespace-nowrap text-on-accent shadow-[0_4px_0_-1px_var(--color-ready-lip)] max-lg:px-[7px]"
    >
      <UiIcon
        name="visibility"
        size="md"
        fill
      /><span class="max-lg:sr-only">{{ $t("shared.header.viewOnly") }}</span>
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
        class="lg:hidden"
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
      :url="shareUrl"
      @refused="emit('copyRefused')"
    />
    <SettingsController
      :preference="themePreference"
      :system-theme="systemTheme"
      :reduce-motion="reduceMotion"
      :device-reduces-motion="deviceReducesMotion"
      :language="language"
      @change="emit('theme', $event)"
      @motion="emit('motion', $event)"
      @language="emit('language', $event)"
    />
  </header>
</template>
