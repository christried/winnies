<script lang="ts" setup>
import type { Language, ThemePreference } from "~~/shared/constants";
import type { SignInProvider } from "#shared/utils/sign-in-provider";
import type { ResolvedTheme } from "~/utils/theme-switch";
import { LANDING_SECTIONS, LANDING_TOP, sectionHref } from "~/utils/landing-sections";

// The Landing's nav (frame 19a, the prototype's sticky header; spec #456): the 40px wordmark as a link home (#644: a plain
// press of it goes to the very top like Home does, and drops the section from the address), the section
// links (#532: Home, How it works, Example run, Get started, in the prototype's look, the one in view marked), the settings
// cog (theme, Reduce motion, language), and Sign in, a menu with Discord and Twitch (#575). No Beta chip. It only draws
// and reports: the Landing's container holds the Preference, the sign-in, the section in view and the scroll a link's
// press asks for. On a phone (#464) the nav keeps one line: no section links and a smaller wordmark.
//
// For a signed-in Owner on `/home` (#533) it takes the Owner: "My Winnies", a link to the Workspace, stands where Sign
// in was, and the avatar with Sign out comes last. No Winnie picker, Create Winnie or Share: those are the Workspace's.
// On a phone the nav's "My Winnies" is left out so the row holds; the hero's is right under it.
withDefaults(defineProps<{
  /** The page's path, which Home links to: the Landing is at `/` and at `/home`. */
  path: string;
  /** The id of the place in view, whose link is marked. */
  current: string | null;
  /** The theme preference in force. */
  themePreference: ThemePreference;
  /** What the system prefers, the theme System resolves to. */
  systemTheme: ResolvedTheme;
  /** The Preference's Reduce motion, without the device's. */
  reduceMotion: boolean;
  /** The device asks for reduced motion. */
  deviceReducesMotion: boolean;
  /** The language the page speaks. */
  language: Language;
  /** The provider the browser is leaving for, while a sign-in is under way, from the nav or from the page. */
  signingInWith?: SignInProvider;
  /** The signed-in Owner, for whom the nav shows "My Winnies" and the avatar; `null` for a visitor. */
  user?: NavUser | null;
}>(), {
  user: null,
  signingInWith: undefined,
});

const emit = defineEmits<{
  /** The theme control chose a preference. */
  theme: [preference: ThemePreference];
  /** Reduce motion was flipped. */
  motion: [reduceMotion: boolean];
  /** The settings controller chose a language. */
  language: [language: Language];
  /** A provider was chosen in the Sign in menu. */
  signIn: [provider: SignInProvider];
  /** A section link was pressed, with the id of the place it leads to. */
  section: [anchor: string];
  /** Sign out was chosen in the Owner's account menu. */
  signOut: [];
}>();

/**
 * A press of a section link or of the wordmark: a plain press goes to the place in the page; a press that opens a new
 * tab or window keeps the browser's own.
 * @param event the click
 * @param anchor the id the link leads to
 */
function press(event: MouseEvent, anchor: string) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return;
  event.preventDefault();
  emit("section", anchor);
}
</script>

<template>
  <header class="sticky top-4 z-40">
    <nav
      :aria-label="$t('nav.main')"
      class="flex min-h-[84px] flex-wrap items-center gap-3.5 rounded-[42px] bg-surface py-2 pr-3.5 pl-[30px] shadow-raised max-sm:min-h-[68px] max-sm:gap-2 max-sm:pr-2.5 max-sm:pl-5"
    >
      <NuxtLink
        :to="path"
        :aria-label="$t('nav.wordmarkHome')"
        class="flex flex-none rounded-2xl pb-2 no-underline focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid"
        @click="press($event, LANDING_TOP)"
      >
        <WordmarkLetters
          :size="40"
          drop
          class="max-sm:[zoom:0.7]"
        />
      </NuxtLink>

      <div class="min-w-2 flex-1 max-sm:min-w-0" />

      <ul class="m-0 flex list-none items-center gap-0.5 p-0 max-sm:hidden">
        <li v-for="section in LANDING_SECTIONS" :key="section.anchor">
          <a
            :href="sectionHref(section.anchor, path)"
            :aria-current="section.anchor === current ? 'location' : undefined"
            class="flex h-12 items-center rounded-3xl px-[15px] text-base leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap text-text no-underline transition-colors duration-(--dur-fast) ease-out focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid aria-[current]:bg-surface-sunken aria-[current]:shadow-well max-lg:px-2.5 max-lg:text-[15px] hovering:bg-surface-sunken"
            @click="press($event, section.anchor)"
          >{{ $t(section.label) }}</a>
        </li>
      </ul>

      <SettingsController
        :preference="themePreference"
        :system-theme
        :reduce-motion
        :device-reduces-motion
        :language
        @change="preference => $emit('theme', preference)"
        @motion="value => $emit('motion', value)"
        @language="value => $emit('language', value)"
      />

      <template v-if="user">
        <MyWinniesButton class="max-sm:hidden" />
        <AccountControl :user @sign-out="$emit('signOut')" />
      </template>
      <SignInMenu
        v-else
        :signing-in-with
        @sign-in="provider => $emit('signIn', provider)"
      />
    </nav>
  </header>
</template>
