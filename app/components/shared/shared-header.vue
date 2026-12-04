<script setup lang="ts">
import type { ThemePreference } from "~~/shared/constants";
import type { ResolvedTheme } from "~/utils/theme-switch";

// The Shared View's header (#435, frame 17b; SharedView.dc.html's header): the wordmark, "View only" and R3a's theme
// popover (#171, #397), and Copy link when the page gives the Share Link (#442). Gone (#443, frame 17j) draws it without "View only", since there is no Winnie to view.
// "Play this myself!" (#489, frame 04a) comes after "View only" and before Copy link; on a phone the header wraps and it
// starts the second line with Copy link and the theme control. Presentational: the Preference in, the theme popover's picks out.
withDefaults(defineProps<{
  /** The theme preference in force */
  themePreference: ThemePreference;
  /** What the system prefers, the theme "Match system" resolves to */
  systemTheme: ResolvedTheme;
  /** The Preference's Reduce motion, without the device's */
  reduceMotion: boolean;
  /** The device asks for reduced motion: the switch then shows on and locked */
  deviceReducesMotion: boolean;
  /** Shows "View only": off on Gone */
  viewOnly?: boolean;
  /** The Share Link Copy link copies; without it there is no Copy link, as on Gone */
  shareUrl?: string;
  /** Shows "Play this myself!" (#489): only on a Winnie with Challenges, never on Gone */
  playable?: boolean;
}>(), { viewOnly: true, shareUrl: undefined, playable: false });

const emit = defineEmits<{
  /** A theme was chosen, at the end of the wipe */
  theme: [preference: ThemePreference];
  /** Reduce motion was flipped */
  motion: [reduceMotion: boolean];
  /** Copy link: the clipboard refused */
  copyRefused: [];
  /** "Play this myself!" was pressed: the page opens its prompt */
  play: [];
}>();

const PLAY_SIZES = [
  { size: "md", class: "max-sm:hidden", icon: "stadia_controller" },
  { size: "sm", class: "sm:hidden", icon: undefined },
] as const;
</script>

<template>
  <header class="relative z-20 box-border flex h-[76px] items-center gap-3.5 rounded-[38px] bg-surface pr-3 pl-[26px] shadow-raised max-sm:h-auto max-sm:min-h-[76px] max-sm:flex-wrap max-sm:gap-2.5 max-sm:py-3 max-sm:pl-5">
    <AppWordmark />
    <span
      v-if="viewOnly"
      data-view-only
      class="flex h-[38px] flex-none items-center gap-2 rounded-[19px] bg-ready pr-4 pl-3 font-body text-[15px] leading-none font-[800] whitespace-nowrap text-on-accent shadow-[0_4px_0_-1px_var(--color-ready-lip)]"
    >
      <UiIcon
        name="visibility"
        size="md"
        fill
      />View only
    </span>
    <!-- On a phone the spacer takes the first line's rest, so the actions share the second line. -->
    <span class="min-w-2 flex-1" :class="playable && 'max-sm:basis-full'" />
    <!-- The kit's sizes are props, not breakpoints: the phone's line has room for the small one only, without its icon,
         so each width renders its own and the other is `display: none`, out of the tab order and the accessibility tree. -->
    <template v-if="playable">
      <UiButton
        v-for="size in PLAY_SIZES"
        :key="size.size"
        data-play-myself
        :class="size.class"
        variant="pinned"
        :size="size.size"
        :icon="size.icon"
        aria-haspopup="dialog"
        @click="emit('play')"
      >
        Play this myself!
      </UiButton>
    </template>
    <SharedCopyLink
      v-if="shareUrl"
      :url="shareUrl"
      @refused="emit('copyRefused')"
    />
    <ThemeController
      :preference="themePreference"
      :system-theme="systemTheme"
      :reduce-motion="reduceMotion"
      :device-reduces-motion="deviceReducesMotion"
      @change="emit('theme', $event)"
      @motion="emit('motion', $event)"
    />
  </header>
</template>
