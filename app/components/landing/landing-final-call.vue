<script lang="ts" setup>
import type { FaceMood } from "#shared/utils/mood";
import type { SignInProvider } from "#shared/utils/sign-in-provider";

// The final call (frame 19a, the prototype's last section; spec #456, #461): the line of nine Faces from Ready to
// Complete, the headline, a line in a sunken well (#528), and the two sign-ins, Discord and Twitch, with their redirecting state (#574). It only draws and reports: the
// Landing's container starts the sign-in. Dropped from the prototype (#187, #189, spec #456): the "Free during beta.
// Up to 10 new Winnies a day…" line, which no copy of the Landing says any more.
// For a signed-in Owner (#533) "My Winnies", a link to the Workspace, stands where the sign-ins were.
// As it scrolls into view the card rises in, and its Faces drop in one after another as the hero wordmark's letters do
// (#650, `useLandingEntrance`).
withDefaults(defineProps<{
  /** The provider the browser is leaving for, while a sign-in is under way. */
  signingInWith?: SignInProvider;
  /** An Owner is signed in: "My Winnies" in place of the sign-ins. */
  owner?: boolean;
}>(), {
  signingInWith: undefined,
  owner: false,
});

defineEmits<{
  /** Sign in with Discord or Sign in with Twitch was pressed. */
  signIn: [provider: SignInProvider];
}>();

const vLoop = useLoopDirective();

/** The line of Faces: every Mood of a Challenge's life, Ready to Complete, with its size as the prototype draws it. */
const lineup = [
  ["ready", 72],
  ["fired-up", 64],
  ["locked-in", 72],
  ["sweating", 64],
  ["fumes", 84],
  ["grumpy", 64],
  ["fuming", 72],
  ["too-easy", 64],
  ["party", 72],
] as const satisfies readonly (readonly [FaceMood, number])[];
</script>

<template>
  <section
    id="get-started"
    tabindex="-1"
    aria-labelledby="landing-final-heading"
    class="scroll-mt-(--landing-nav-clearance) px-6 pt-24 pb-10 outline-none max-sm:px-0 max-sm:pt-16"
  >
    <div
      data-entrance="rise"
      class="relative flex flex-col items-center gap-[22px] rounded-(--card-radius) bg-surface px-16 pt-[60px] pb-16 text-center shadow-raised-lg max-sm:px-5 max-sm:pt-10 max-sm:pb-10"
    >
      <div
        aria-hidden="true"
        class="relative mb-1.5 flex items-end gap-3.5 max-sm:[zoom:0.42]"
      >
        <span
          v-for="([mood, size], k) in lineup"
          :key="mood"
          v-loop="{ name: 'bob', delay: k * 140 }"
          class="flex"
        >
          <!-- Its own box for the drop: the bob moves the one around it. -->
          <span
            data-entrance="drop"
            class="flex origin-bottom"
          >
            <UiFace
              :mood
              :size
            />
          </span>
        </span>
      </div>
      <h2
        id="landing-final-heading"
        class="relative m-0 font-display text-[64px]/[1.25] [font-weight:var(--font-weight-display)] text-balance max-sm:text-[40px]/[1.25]"
      >
        {{ $t("landing.finalCall.title") }}
      </h2>
      <p class="relative m-0 max-w-[640px] rounded-[28px] bg-surface-sunken px-7 py-4 text-[21px]/[1.6] font-bold text-pretty text-text shadow-well max-sm:rounded-[24px] max-sm:px-5 max-sm:py-3.5 max-sm:text-lg/[1.55]">
        {{ $t("landing.finalCall.lead") }}
      </p>
      <div class="relative mt-2 flex flex-wrap items-center justify-center gap-3.5">
        <MyWinniesButton v-if="owner" size="lg" />
        <SignInPair
          v-else
          size="lg"
          class="justify-center"
          :signing-in-with
          @sign-in="$emit('signIn', $event)"
        />
      </div>
    </div>
  </section>
</template>
