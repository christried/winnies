<script lang="ts" setup>
// The Landing (spec #456, frames 19a to 19c and 19e): what a visitor sees at `/`, in the Showcase layout. The container:
// it reads the Preference, the version and the brand, starts the sign-in, and lays the sections out in the spec's
// order, one component each. A section's own motion and state live in its component, so a ticket that builds one adds
// it at its place below and edits no other section.
const { theme: preference, systemTheme, reduceMotion, deviceReducesMotion, motionReduced, setTheme, setReduceMotion } = usePreference();
const { appVersion } = useRuntimeConfig().public;
const { brand } = useAppConfig();

// A static tab title and the default favicon (spec #456): the Landing has no Winnie to show.
useHead({ title: brand.name });
useFavicon({ state: "not-started", seconds: null });

// One sign-in for every Sign in with Discord on the page: once one is pressed, each reads "Redirecting to Discord…".
const signingIn = ref(false);

/** Leaves for Discord's sign-in, or gives the button back when the sign-in could not start. */
async function signIn() {
  signingIn.value = true;
  if (!await signInWithDiscord())
    signingIn.value = false;
}
</script>

<template>
  <div class="flex flex-col">
    <LandingNav
      :theme-preference="preference"
      :system-theme
      :reduce-motion
      :device-reduces-motion
      :signing-in
      @theme="setTheme"
      @motion="setReduceMotion"
      @sign-in="signIn()"
    />

    <main>
      <LandingHero :signing-in @sign-in="signIn()" />

      <!-- The hero clip (#472): `pnpm clip` makes the three files in `public/hero`. -->
      <LandingVideoFrame
        mp4-src="/hero/hero.mp4"
        webm-src="/hero/hero.webm"
        poster="/hero/hero-poster.jpg"
        :reduced="motionReduced"
      />

      <LandingHowItWorks />

      <LandingExampleRun />

      <LandingGoingLive />

      <LandingFinalCall :signing-in @sign-in="signIn()" />
    </main>

    <LandingFooter :version="appVersion" />
  </div>
</template>
