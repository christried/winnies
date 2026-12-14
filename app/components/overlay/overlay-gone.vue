<script setup lang="ts">
// The Overlay's Gone (#451, frame 18h, 03-components.md `gone-state`, OverlayFrame.dc.html's `gone` corner): what an
// Overlay link shows once its Winnie is deleted, or when no Winnie ever had that link, in place of the corner card and
// never as the 404 or the 500 page. The corner card's place and size, in Mist with the keyline kept so it still reads
// over gameplay, and no lip; inside, a panel with a dashed outline, the `link_off` disc and #187's two lines (A7).
//
// B08: the card enters as the corner card does (B07, from the on-load pose of #169, the calm fade under reduced
// motion), the disc jellies and "(anymore)." waves, at the prototype's 700 and 1100 ms, then the wave comes back every
// 5 s on the surface's clock. Under reduced motion the engine plays neither, so the disc and the letters stand still.
// No live region: the Overlay announces nothing (spec #432).
//
// Minimal (spec #653, #720; frame 26j): the kit's `ov-done` card in Gone's colours, `link_off` and the two lines, with
// the keyline; no disc, no jelly and no wave. It enters as the card does.

/** The prototype's `anymore`: the letters that wave one after the other. */
const ANYMORE = [..."(anymore)."];
/** How often "(anymore)." waves again, the prototype's 5 s. */
const WAVE_EVERY_MS = 5_000;

const m = useWinniesMotion();
const look = useLook();
const clock = useSurfaceClock();
const card = useTemplateRef<HTMLElement>("card");
const disc = useTemplateRef<HTMLElement>("disc");
const anymore = useTemplateRef<HTMLElement>("anymore");
const entrance: ReturnType<typeof setTimeout>[] = [];
let stopWaves: (() => void) | undefined;

/** "(anymore)." waves, a letter at a time: the prototype's `waveAnymore`. */
function wave() {
  if (anymore.value)
    m.wave(anymore.value.children as HTMLCollectionOf<HTMLElement>, 1.8);
}

onMounted(() => {
  m.cardEnter(card.value);
  if (look.value === "minimal")
    return;
  entrance.push(
    setTimeout(() => m.jelly("resp", disc.value, 1.2), 700),
    setTimeout(() => {
      wave();
      let next = clock.now.value + WAVE_EVERY_MS;
      stopWaves = clock.onBeat((_, now) => {
        if (now < next)
          return;
        next = now + WAVE_EVERY_MS;
        // A hidden tab's catch-up tick replays nothing (#429).
        if (!clock.hidden.value)
          wave();
      });
    }, 1100),
  );
});
onBeforeUnmount(() => {
  entrance.forEach(clearTimeout);
  stopWaves?.();
});
</script>

<template>
  <div
    data-overlay-gone
    class="absolute right-(--overlay-safe) bottom-(--overlay-safe) w-(--overlay-card-w)"
  >
    <div
      v-if="look === 'minimal'"
      ref="card"
      data-pose="card-enter"
      class="relative box-border rounded-[20px] bg-gone-surface text-text [box-shadow:0_0_0_2px_var(--color-keyline),0_16px_32px_rgba(31,28,27,.3)]"
    >
      <section
        aria-labelledby="overlay-gone-title"
        data-gone
        class="flex flex-col items-start gap-1.5 rounded-[20px] px-6 py-[22px] [box-shadow:inset_0_0_0_2px_var(--color-gone-border)]"
      >
        <h1
          id="overlay-gone-title"
          class="m-0 flex items-center gap-2.5 font-display text-[26px]/[1.35] [font-weight:var(--font-weight-display)]"
        >
          <UiIcon
            name="link_off"
            fill
            :style="{ fontSize: '30px' }"
          />This Winnie doesn’t exist (anymore).
        </h1>
        <p class="m-0 font-body text-[20px]/[1.4] [text-wrap:pretty] text-text">
          Streamer: paste a fresh Overlay link into OBS.
        </p>
      </section>
    </div>
    <div
      v-else
      ref="card"
      data-pose="card-enter"
      class="relative box-border rounded-(--overlay-radius) bg-gone-surface p-(--overlay-pad) text-text [box-shadow:0_0_0_var(--border-keyline)_var(--color-keyline),0_26px_44px_rgba(0,0,0,.45)]"
    >
      <section
        aria-labelledby="overlay-gone-title"
        data-gone
        class="flex items-center gap-6 rounded-[32px] py-[18px] pr-[18px] pl-3.5 outline-4 outline-gone-border outline-dashed"
      >
        <span
          ref="disc"
          data-gone-disc
          aria-hidden="true"
          class="flex size-[100px] flex-none items-center justify-center rounded-full bg-surface text-text outline-3 -outline-offset-3 outline-gone-border outline-dashed"
        >
          <UiIcon name="link_off" :style="{ fontSize: '56px' }" />
        </span>
        <div class="flex min-w-0 flex-col gap-2.5">
          <h1
            id="overlay-gone-title"
            aria-label="This Winnie doesn’t exist (anymore)."
            class="m-0 flex flex-col font-display text-[32px]/[1.35] [font-weight:var(--font-weight-display)]"
          >
            <span>This Winnie doesn’t exist</span>
            <span
              ref="anymore"
              data-anymore
              class="flex"
            >
              <span
                v-for="(letter, i) in ANYMORE"
                :key="i"
                class="inline-block whitespace-pre"
              >{{ letter }}</span>
            </span>
          </h1>
          <p class="m-0 font-body text-[19px]/[1.4] [font-weight:var(--font-weight-strong)] [text-wrap:pretty]">
            Streamer: paste a fresh Overlay link into OBS.
          </p>
        </div>
      </section>
    </div>
  </div>
</template>
