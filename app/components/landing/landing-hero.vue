<script lang="ts" setup>
import type { SignInProvider } from "#shared/utils/sign-in-provider";
import { SIGN_IN_PROVIDERS } from "#shared/utils/sign-in-provider";

// The Landing's hero (frame 19a, the prototype's `data-hero` section; spec #456): the 136px wordmark as the page's
// heading, the headline and the two sign-ins, Discord and Twitch (#574), on the left, Winniebert at 320px and the clay chips on the right. It
// only draws, moves and reports: the Landing's container starts the sign-in.
// Dropped from the prototype (#187, #189, spec #456): the "Now in beta" badge and the "Desktop only for now" line; and the pitch under the headline (#529, spec #518).
//
// Its motion (frame 19e, #459), all of it the engine's and none of it under reduced motion:
// - S03 the wordmark's letters drop in once per page load. The server renders them at rest; where motion is allowed
//   they wait in the on-load pose (`data-pose="wordmark-drop"`, main.css) until the drop takes over. Then the wave
//   that every nav's wordmark runs (#511).
// - The hero's entrance with it (`m.heroEntrance`, #650): the headline and then the sign-ins (or My Winnies) drop in as
//   the letters do, while they still fall, and then Winniebert with his chips arrives from the right, his own loops and
//   the chips' glide running as he comes. They wait in their on-load pose (`data-pose="hero-entrance"`, main.css) until
//   the recipe holds them. Without a drop on this mount (one was had already in this page load) they are there at once.
//   The hero clip and the sections below come after, as the Landing's container has them (`useLandingEntrance`).
// - S04 the chips glide toward the pointer (`LandingHeroChips`).
// - S05 the sign-ins wiggle every 8 s of the surface clock, one after the other, Discord first and Twitch when Discord's
//   wiggle has ended (#574), unless the pair is hovered, focused or busy; Twitch's turn asks again.
//
// For a signed-in Owner (#533) "My Winnies", a link to the Workspace, stands where the sign-ins were. It doesn't wiggle.
const props = withDefaults(defineProps<{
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

/** S05's period. */
const NUDGE_EVERY_MS = 8000;

const m = useWinniesMotion();
const wordmark = useTemplateRef<HTMLElement>("wordmark");
const headline = useTemplateRef<HTMLElement>("headline");
const actions = useTemplateRef<HTMLElement>("actions");
const art = useTemplateRef<HTMLElement>("art");
// Once per page load with the hero's entrance, then the wordmark's wave (#511), also at once when there was no drop to
// wait for.
const waving = useWordmarkDrop(() => wordmark.value, "landing:wordmark-dropped", () => ({
  onDrop: () => m.heroEntrance(headline.value, actions.value, art.value),
}));
const nudge = useTemplateRef<HTMLElement>("nudge");
const chips = useTemplateRef<{
  /** Glides the chips toward the pointer, given as -0.5 to 0.5 across and down the hero. */
  follow: (x: number, y: number) => void;
}>("chips");

// The reference's `heroMove()`: one glide per animation frame, from the pointer's place in the hero.
let frame = 0;
/**
 * Glides the chips toward the pointer in the next animation frame.
 *
 * @param e the pointer's move over the hero
 */
function onPointerMove(e: PointerEvent) {
  const hero = e.currentTarget as HTMLElement;
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    const r = hero.getBoundingClientRect();
    chips.value?.follow((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
  });
}
onBeforeUnmount(() => cancelAnimationFrame(frame));

let lastNudge: number | null = null;
useBeat((_, now) => {
  lastNudge ??= now;
  if (now - lastNudge < NUDGE_EVERY_MS)
    return;
  lastNudge = now;
  wiggle(SIGN_IN_PROVIDERS);
});

/**
 * Wiggles the sign-ins one after the other: the first of `providers`, then the rest when its wiggle has ended. Each turn
 * asks again whether the pair is hovered, focused or busy, so a pointer that arrives while Discord wiggles keeps Twitch
 * still. It stops where the hero is gone or motion is off.
 *
 * @param providers whose buttons are left to wiggle, in their order
 */
function wiggle(providers: readonly SignInProvider[]) {
  const box = nudge.value;
  const [provider, ...rest] = providers;
  if (!box || !provider || props.signingInWith || box.matches(":hover, :focus-within"))
    return;
  const wiggling = m.signInNudge(box.querySelector<HTMLElement>(`[data-provider="${provider}"]`));
  // A cancelled wiggle (the hero unmounts) rejects `finished` and ends the chain.
  wiggling?.finished.then(() => wiggle(rest), () => {});
}
</script>

<template>
  <section
    aria-labelledby="landing-heading"
    data-landing-hero
    class="relative grid grid-cols-[minmax(0,1fr)_540px] items-center gap-5 pt-16 pr-6 pb-12 pl-8 max-lg:grid-cols-1 max-sm:px-1 max-sm:pt-10 max-sm:pb-6"
    @pointermove="onPointerMove"
  >
    <div class="relative z-2 flex min-w-0 flex-col gap-[22px]">
      <h1
        id="landing-heading"
        ref="wordmark"
        aria-label="winnies"
        data-pose="wordmark-drop"
        class="m-0 flex pb-[18px] leading-[1.3] max-sm:[zoom:0.6]"
      >
        <WordmarkLetters
          :size="136"
          :wave="waving"
        />
      </h1>
      <p
        ref="headline"
        data-pose="hero-entrance"
        class="m-0 -mt-2 max-w-[640px] origin-bottom-left [font-family:var(--font-display)] text-[44px] leading-[1.3] [font-weight:var(--font-weight-display)] text-balance max-sm:text-[32px]"
      >
        {{ $t("landing.hero.headline") }}
      </p>
      <div
        ref="actions"
        data-pose="hero-entrance"
        class="mt-1.5 flex origin-bottom-left flex-wrap items-center gap-3.5"
      >
        <MyWinniesButton v-if="owner" size="lg" />
        <span
          v-else
          ref="nudge"
          data-nudge
          class="inline-flex max-w-full"
        >
          <SignInPair
            size="lg"
            :signing-in-with
            @sign-in="$emit('signIn', $event)"
          />
        </span>
      </div>
    </div>

    <!-- The art column: Winniebert and the chips around it. Under the text where the page is narrow, and on a phone the
         whole picture scaled down as one (#464), so Winniebert and the chips keep their places around him. It arrives
         as one, so the chips come with him. -->
    <div
      ref="art"
      data-pose="hero-entrance"
      class="relative h-[560px] max-lg:mx-auto max-lg:w-[540px] max-sm:[zoom:0.6]"
    >
      <LandingHeroWinniebert />
      <LandingHeroChips ref="chips" />
    </div>
  </section>
</template>
