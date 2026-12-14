<script lang="ts" setup>
import type { Language, Look, ThemePreference } from "~~/shared/constants";
import type { SignInProvider } from "#shared/utils/sign-in-provider";
import type { ResolvedTheme } from "~/utils/theme-switch";

// The Changelog's header (#465, frame CL-a, #190): the Showcase's raised pill with the 40px wordmark, which leads to
// the Landing for the person on the page (#533), the settings cog (theme, Look, Reduce motion, language), and Sign in, a
// menu with Discord and Twitch (#575), for a visitor or one "My Winnies" for an Owner, with no account menu. It shares
// the Landing's wordmark and Sign in menu (#458, #575). Only a drawing: `changelog-header.vue` reads the session and
// the Preference and acts on what it emits. The prototype's Changelog and GitHub links and its "Beta" badge are not
// here (`docs/design-deviations.md`).
withDefaults(defineProps<{
  /** An Owner is signed in: "My Winnies" in place of Sign in. */
  owner: boolean;
  /** The theme preference in force. */
  themePreference: ThemePreference;
  /** What the system prefers, the theme System resolves to. */
  systemTheme?: ResolvedTheme;
  /** The Preference's Reduce motion, without the device's. */
  reduceMotion?: boolean;
  /** The device asks for reduced motion. */
  deviceReducesMotion?: boolean;
  /** The language the page speaks. */
  language?: Language;
  /** The Look chosen in the Preference. */
  look?: Look;
  /** The provider the browser is leaving for, while a sign-in is under way. */
  signingInWith?: SignInProvider;
}>(), {
  systemTheme: "light",
  reduceMotion: false,
  deviceReducesMotion: false,
  language: "en",
  look: "kawaii",
  signingInWith: undefined,
});

defineEmits<{
  /** The theme control chose a preference. */
  theme: [preference: ThemePreference];
  /** Reduce motion was flipped. */
  motion: [reduceMotion: boolean];
  /** The settings controller chose a language. */
  language: [language: Language];
  /** The settings controller chose a Look: saved, while the page stays Kawaii. */
  look: [look: Look];
  /** A provider was chosen in the Sign in menu. */
  signIn: [provider: SignInProvider];
}>();

const home = useLandingPath();
const settingsController = useTemplateRef("settingsController");

/** Closes the nav's popovers that stay open on their own: the container calls it on a page change. */
function closePopovers() {
  settingsController.value?.close();
}

defineExpose({
  /** Closes the settings popover; the focus stays where it is. */
  closePopovers,
});
</script>

<template>
  <nav
    :aria-label="$t('nav.main')"
    class="relative z-20 flex min-h-[84px] flex-wrap items-center gap-3.5 rounded-[42px] bg-surface py-2 pr-3.5 pl-[30px] shadow-raised"
  >
    <NuxtLink
      :to="home"
      :aria-label="$t('nav.wordmarkHome')"
      class="flex flex-none rounded-2xl pb-2 no-underline focus-halo-outline"
    >
      <WordmarkLetters
        :size="40"
        drop
      />
    </NuxtLink>

    <div class="min-w-2 flex-1" />

    <SettingsController
      ref="settingsController"
      :preference="themePreference"
      :system-theme="systemTheme"
      :reduce-motion="reduceMotion"
      :device-reduces-motion="deviceReducesMotion"
      :language="language"
      :look="look"
      showcase
      @change="preference => $emit('theme', preference)"
      @motion="value => $emit('motion', value)"
      @language="value => $emit('language', value)"
      @look="value => $emit('look', value)"
    />

    <MyWinniesButton v-if="owner" />
    <SignInMenu
      v-else
      :signing-in-with
      @sign-in="provider => $emit('signIn', provider)"
    />
  </nav>
</template>
