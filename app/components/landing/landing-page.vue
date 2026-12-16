<script lang="ts" setup>
import { HERO_POSTER, HERO_VIDEOS } from "~/utils/hero-clip";
import { LANDING_SECTIONS, LANDING_TOP } from "~/utils/landing-sections";

// The Landing (spec #456, frames 19a to 19c and 19e): what a visitor sees at `/` and a signed-in Owner at `/home`
// (#533), in the Showcase layout. The container: it reads the session, the Preference, the version and the brand, starts
// the sign-in, and lays the sections out in the spec's order, one component each. For an Owner the nav, the hero and
// the final call show "My Winnies" where a visitor has the sign-ins, and the nav the avatar with Sign out. A section's own motion and state live in its component, so a ticket that builds one adds
// it at its place below and edits no other section.
const { theme: preference, systemTheme, reduceMotion, deviceReducesMotion, motionReduced, language, look, setTheme, setReduceMotion, setLanguage, setLook } = usePreference();
const { appVersion } = useRuntimeConfig().public;
const { brand } = useAppConfig();
const user = useCurrentUser();
/** An Owner is signed in: the hero and the final call show "My Winnies". */
const owner = computed(() => Boolean(user.value));

// A static tab title (spec #456): the Landing has no Winnie to show.
useHead({ title: brand.name });

// One sign-in for every sign-in button on the page (#574): once one is pressed, each of its provider reads
// "Redirecting to …" and each of the other is dimmed, and the nav's Sign in is busy (#575).
const { signingInWith, signIn } = useSignIn();

// The nav's section links (#532): the one in view is marked as the Changelog's rail marks its own, and a press goes
// there. Home's place is `main`, the top of the page. The page's own path, not `/`: the Landing is also at `/home`.
const route = useRoute();
const current = useCurrentSection(() => LANDING_SECTIONS.map(section => section.anchor));
const goToSection = useSectionLinks();

// The Landing arrives piece by piece (#650): the hero's own entrance comes with its wordmark's drop, and every part below
// it that names an entrance (`data-entrance`), the hero clip first, comes in as it scrolls into view.
const root = useTemplateRef<HTMLElement>("root");
useLandingEntrance(() => root.value);
</script>

<template>
  <!-- The clearance a section keeps above it when scrolled to: the sticky nav, 16px under the top, and 10px of air. -->
  <div
    ref="root"
    class="flex flex-col [--landing-nav-clearance:110px] max-sm:[--landing-nav-clearance:94px]"
  >
    <LandingNav
      :theme-preference="preference"
      :system-theme
      :reduce-motion
      :device-reduces-motion
      :language
      :look
      :signing-in-with
      :path="route.path"
      :current
      :user
      @theme="setTheme"
      @motion="setReduceMotion"
      @language="setLanguage"
      @look="setLook"
      @sign-in="signIn"
      @section="goToSection"
      @sign-out="signOutToLanding()"
    />

    <main
      :id="LANDING_TOP"
      tabindex="-1"
      class="outline-none"
    >
      <LandingHero
        :signing-in-with
        :owner
        @sign-in="signIn"
      />

      <!-- The hero clip (#472): `pnpm clip` makes its files in `public/hero`, a large screen's and a phone's (#578). -->
      <LandingVideoFrame
        :videos="HERO_VIDEOS"
        :poster="HERO_POSTER"
        :reduced="motionReduced"
      />

      <LandingHowItWorks />

      <LandingExampleRun />

      <LandingFinalCall
        :signing-in-with
        :owner
        @sign-in="signIn"
      />
    </main>

    <LandingFooter :version="appVersion" />
  </div>
</template>
