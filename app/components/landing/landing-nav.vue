<script lang="ts" setup>
import type { ThemePreference } from "~~/shared/constants";
import type { ResolvedTheme } from "~/utils/theme-switch";

// The Landing's nav (frame 19a, the prototype's sticky header; spec #456): the 40px wordmark as a link home, the theme
// popover with Reduce motion, and Sign in with Discord. None of the prototype's section links and no Beta chip: the
// spec's nav is those three. It only draws and reports: the Landing's container holds the Preference and the sign-in.
// On a phone (#464) the three keep one line: a smaller wordmark and Sign in without "with Discord" in sight.
defineProps<{
  /** The theme preference in force. */
  themePreference: ThemePreference;
  /** What the system prefers, the theme "Match system" resolves to. */
  systemTheme: ResolvedTheme;
  /** The Preference's Reduce motion, without the device's. */
  reduceMotion: boolean;
  /** The device asks for reduced motion. */
  deviceReducesMotion: boolean;
  /** A sign-in is under way. */
  signingIn: boolean;
}>();

defineEmits<{
  /** The theme control chose a preference. */
  theme: [preference: ThemePreference];
  /** Reduce motion was flipped. */
  motion: [reduceMotion: boolean];
  /** Sign in with Discord was pressed. */
  signIn: [];
}>();
</script>

<template>
  <header class="sticky top-4 z-40">
    <nav
      aria-label="Main"
      class="flex min-h-[84px] flex-wrap items-center gap-3.5 rounded-[42px] bg-surface py-2 pr-3.5 pl-[30px] shadow-raised max-sm:min-h-[68px] max-sm:gap-2 max-sm:pr-2.5 max-sm:pl-5"
    >
      <NuxtLink
        to="/"
        aria-label="winnies home"
        class="flex flex-none rounded-2xl pb-2 no-underline focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid"
      >
        <WordmarkLetters
          :size="40"
          drop
          class="max-sm:[zoom:0.7]"
        />
      </NuxtLink>

      <div class="min-w-2 flex-1 max-sm:min-w-0" />

      <ThemeController
        :preference="themePreference"
        :system-theme
        :reduce-motion
        :device-reduces-motion
        @change="preference => $emit('theme', preference)"
        @motion="value => $emit('motion', value)"
      />

      <SignInButton
        :busy="signingIn"
        compact
        @sign-in="$emit('signIn')"
      />
    </nav>
  </header>
</template>
