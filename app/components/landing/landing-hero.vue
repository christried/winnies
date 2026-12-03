<script lang="ts" setup>
// The Landing's hero at rest (frame 19a, the prototype's `data-hero` section; spec #456): the 136px wordmark as the
// page's heading, the headline, the pitch and Sign in with Discord on the left, Winniebert at 320px on the right. It
// only draws and reports: the Landing's container starts the sign-in.
// Dropped from the prototype (#187, #189, spec #456): the "Now in beta" badge, the Twitch "Soon" button (amends #170)
// and the "Desktop only for now" line.
defineProps<{
  /** A sign-in is under way. */
  signingIn: boolean;
}>();

defineEmits<{
  /** Sign in with Discord was pressed. */
  signIn: [];
}>();
</script>

<template>
  <section
    aria-labelledby="landing-heading"
    class="relative grid grid-cols-[minmax(0,1fr)_540px] items-center gap-5 pt-16 pr-6 pb-12 pl-8"
  >
    <div class="relative z-2 flex min-w-0 flex-col gap-[22px]">
      <h1
        id="landing-heading"
        aria-label="winnies"
        class="m-0 flex pb-[18px] leading-[1.3]"
      >
        <WordmarkLetters :size="136" />
      </h1>
      <p class="m-0 -mt-2 max-w-[640px] [font-family:var(--font-display)] text-[44px] leading-[1.3] [font-weight:var(--font-weight-display)] text-balance">
        Challenge runs, but make it a party.
      </p>
      <p class="m-0 max-w-[600px] text-[21px] leading-[1.6] font-medium text-pretty text-text-muted">
        Line up the games, start the clock, and let chat watch you suffer in real time. One timer per Challenge, one
        Total Timer for the whole Winnie, and an Overlay that throws confetti when you finally pull it off.
      </p>
      <div class="mt-1.5 flex flex-wrap items-center gap-3.5">
        <SignInButton
          size="lg"
          :busy="signingIn"
          @sign-in="$emit('signIn')"
        />
      </div>
    </div>

    <!-- The art column; the hero's chips (S04, #459) join Winniebert here. -->
    <div class="relative h-[560px]">
      <LandingHeroWinniebert />
    </div>
  </section>
</template>
