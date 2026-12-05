<script lang="ts" setup>
import type { ThemePreference } from "~~/shared/constants";
import type { ResolvedTheme } from "~/utils/theme-switch";

// The Changelog's header (#465, frame CL-a, #190): the Showcase's raised pill with the 40px wordmark, which leads to
// the Landing for the person on the page (#533), the theme popover with Reduce motion, and Sign in with Discord for a visitor or one "My Winnies" for an
// Owner, with no account menu. It shares the Landing's wordmark and sign-in button (#458). Only a drawing:
// `changelog-header.vue` reads the session and the Preference and acts on what it emits. The prototype's Changelog
// and GitHub links and its "Beta" badge are not here (`docs/design-deviations.md`).
withDefaults(defineProps<{
  /** An Owner is signed in. */
  signedIn: boolean;
  /** The theme preference in force. */
  themePreference: ThemePreference;
  /** What the system prefers, the theme "Match system" resolves to. */
  systemTheme?: ResolvedTheme;
  /** The Preference's Reduce motion, without the device's. */
  reduceMotion?: boolean;
  /** The device asks for reduced motion. */
  deviceReducesMotion?: boolean;
  /** A sign-in is under way. */
  signingIn?: boolean;
}>(), {
  systemTheme: "light",
  reduceMotion: false,
  deviceReducesMotion: false,
  signingIn: false,
});

defineEmits<{
  /** The theme control chose a preference. */
  theme: [preference: ThemePreference];
  /** Reduce motion was flipped. */
  motion: [reduceMotion: boolean];
  /** Sign in with Discord was pressed. */
  signIn: [];
}>();

const home = useLandingPath();
const themeController = useTemplateRef("themeController");

/** Closes the nav's popovers that stay open on their own: the container calls it on a page change. */
function closePopovers() {
  themeController.value?.close();
}

defineExpose({
  /** Closes the theme popover; the focus stays where it is. */
  closePopovers,
});
</script>

<template>
  <nav
    aria-label="Main"
    class="relative z-20 flex min-h-[84px] flex-wrap items-center gap-3.5 rounded-[42px] bg-surface py-2 pr-3.5 pl-[30px] shadow-raised"
  >
    <NuxtLink
      :to="home"
      aria-label="winnies, home"
      class="flex flex-none rounded-2xl pb-2 no-underline focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid"
    >
      <WordmarkLetters
        :size="40"
        drop
      />
    </NuxtLink>

    <div class="min-w-2 flex-1" />

    <ThemeController
      ref="themeController"
      :preference="themePreference"
      :system-theme="systemTheme"
      :reduce-motion="reduceMotion"
      :device-reduces-motion="deviceReducesMotion"
      @change="preference => $emit('theme', preference)"
      @motion="value => $emit('motion', value)"
    />

    <UiButton
      v-if="signedIn"
      variant="primary"
      :href="WORKSPACE_PATH"
    >
      My Winnies
    </UiButton>
    <SignInButton
      v-else
      :busy="signingIn"
      @sign-in="$emit('signIn')"
    />
  </nav>
</template>
