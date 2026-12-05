<script lang="ts" setup>
// The Landing's hero (frame 19a, the prototype's `data-hero` section; spec #456): the 136px wordmark as the page's
// heading, the headline, the pitch and Sign in with Discord on the left, Winniebert at 320px and the clay chips on the
// right. It only draws, moves and reports: the Landing's container starts the sign-in.
// Dropped from the prototype (#187, #189, spec #456): the "Now in beta" badge, the Twitch "Soon" button (amends #170)
// and the "Desktop only for now" line.
//
// Its motion (frame 19e, #459), all of it the engine's and none of it under reduced motion:
// - S03 the wordmark's letters drop in once per page load. The server renders them at rest; where motion is allowed
//   they wait in the on-load pose (`data-pose="wordmark-drop"`, main.css) until the drop takes over. Then the wave
//   that every nav's wordmark runs (#511).
// - S04 the chips glide toward the pointer (`LandingHeroChips`).
// - S05 Sign in wiggles every 8 s of the surface clock, unless it is hovered, focused or busy.
const props = defineProps<{
  /** A sign-in is under way. */
  signingIn: boolean;
}>();

defineEmits<{
  /** Sign in with Discord was pressed. */
  signIn: [];
}>();

/** S05's period. */
const NUDGE_EVERY_MS = 8000;

const m = useWinniesMotion();
const wordmark = useTemplateRef<HTMLElement>("wordmark");
const nudge = useTemplateRef<HTMLElement>("nudge");
const chips = useTemplateRef<{
  /** Glides the chips toward the pointer, given as -0.5 to 0.5 across and down the hero. */
  follow: (x: number, y: number) => void;
}>("chips");

// Once per page load: the state lives as long as the app, so coming back to `/` without a reload does not drop again.
// It is only set in the browser, where `onMounted` runs.
// Then the wordmark's wave (#511), also at once when there was no drop to wait for.
const dropped = useState("landing:wordmark-dropped", () => false);
const waving = ref(false);
onMounted(() => {
  if (dropped.value || !wordmark.value) {
    waving.value = true;
    return;
  }
  dropped.value = true;
  void m.wordmarkDrop([
    ...wordmark.value.querySelectorAll<HTMLElement>("[data-wordmark-letter]"),
  ], wordmark.value).then(() => {
    waving.value = true;
  });
});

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
  const el = nudge.value;
  if (el && !props.signingIn && !el.matches(":hover, :focus-within"))
    m.signInNudge(el);
});
</script>

<template>
  <section
    aria-labelledby="landing-heading"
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
      <p class="m-0 -mt-2 max-w-[640px] [font-family:var(--font-display)] text-[44px] leading-[1.3] [font-weight:var(--font-weight-display)] text-balance max-sm:text-[32px]">
        Challenge runs, but make it a party.
      </p>
      <p class="m-0 max-w-[600px] text-[21px] leading-[1.6] font-medium text-pretty text-text-muted max-sm:text-lg">
        Line up the games, start the clock, and let chat watch you suffer in real time. One timer per Challenge, one
        Total Timer for the whole Winnie, and an Overlay that throws confetti when you finally pull it off.
      </p>
      <div class="mt-1.5 flex flex-wrap items-center gap-3.5">
        <span
          ref="nudge"
          data-nudge
          class="inline-flex"
        >
          <SignInButton
            size="lg"
            :busy="signingIn"
            @sign-in="$emit('signIn')"
          />
        </span>
      </div>
    </div>

    <!-- The art column: Winniebert and the chips around it. Under the text where the page is narrow, and on a phone the
         whole picture scaled down as one (#464), so Winniebert and the chips keep their places around him. -->
    <div class="relative h-[560px] max-lg:mx-auto max-lg:w-[540px] max-sm:[zoom:0.6]">
      <LandingHeroWinniebert />
      <LandingHeroChips ref="chips" />
    </div>
  </section>
</template>
