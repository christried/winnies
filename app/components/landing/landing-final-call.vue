<script lang="ts" setup>
import type { FaceMood } from "#shared/utils/mood";

// The final call (frame 19a, the prototype's last section; spec #456, #461): the line of nine Faces from Ready to
// Complete, the headline, a line, and Sign in with Discord with its redirecting state. It only draws and reports: the
// Landing's container starts the sign-in. Dropped from the prototype (#187, #189, spec #456): Sign in with Twitch "Soon"
// and the "Free during beta. Up to 10 new Winnies a day…" line, which no copy of the Landing says any more.
defineProps<{
  /** A sign-in is under way. */
  signingIn: boolean;
}>();

defineEmits<{
  /** Sign in with Discord was pressed. */
  signIn: [];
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
    aria-labelledby="landing-final-heading"
    class="px-6 pt-24 pb-10"
  >
    <div class="relative flex flex-col items-center gap-[22px] rounded-(--card-radius) bg-surface px-16 pt-[60px] pb-16 text-center shadow-raised-lg">
      <div
        aria-hidden="true"
        class="relative mb-1.5 flex items-end gap-3.5"
      >
        <span
          v-for="([mood, size], k) in lineup"
          :key="mood"
          v-loop="{ name: 'bob', delay: k * 140 }"
          class="flex"
        >
          <UiFace
            :mood
            :size
          />
        </span>
      </div>
      <h2
        id="landing-final-heading"
        class="relative m-0 font-display text-[64px]/[1.25] [font-weight:var(--font-weight-display)] text-balance"
      >
        Your first Winnie is 30 seconds away
      </h2>
      <p class="relative m-0 max-w-[640px] text-[21px]/[1.6] font-medium text-pretty text-text-muted">
        Sign in, name it, add a game, press start. Every face from Fired up to Fuming is included. The confetti comes
        pre-installed.
      </p>
      <div class="relative mt-2 flex flex-wrap items-center justify-center gap-3.5">
        <SignInButton
          size="lg"
          :busy="signingIn"
          @sign-in="$emit('signIn')"
        />
      </div>
    </div>
  </section>
</template>
