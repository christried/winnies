<script lang="ts" setup>
import type { HeroVideo } from "~/utils/hero-clip";

// The Landing's video frame (frame 19c, spec #456, #193): a clay bezel around a 16:9 well that holds a muted, looping
// clip and its one Play and Pause control. It only draws and plays; the Landing's container says whether motion is
// reduced (`motionReduced` of the Preference: the switch or the browser's own setting).
//
// The Landing hands in the hero clip (#472, made by `pnpm clip`): its `videos`, each a `<source>` in their order with
// its type and media query (a large screen's and a phone's since #578, `app/utils/hero-clip.ts`), and the `poster`. With
// no video the frame shows the poster slot alone (the poster, or the sunken colour until there is one) and no control.
//
// Differences from 19c, logged in `docs/design-deviations.md` (#460): the clip is silent, so there is no Mute, no
// scrubber and no status chip, and the Play and Pause disc is the kit's 52px icon button inside a keyline ring. The bezel has the clay's grain but not the gloss sweep.
//
// Playing: the well is in the page without a source and the sources join it after the first paint, so the hero's text
// never waits for the clip. Where motion is reduced nothing starts by itself, the poster stays, and a press on Play still
// plays: it was asked for. Reduced motion turning on later stops a playing clip; turning off does not start it.
const props = defineProps<{
  /** The clip's videos, in the order the browser looks at them. */
  videos?: readonly HeroVideo[];
  /** The poster: the clip's first frame, so the start does not jump. */
  poster?: string;
  /** Motion is reduced, by the switch or by the browser. */
  reduced: boolean;
}>();

const hasVideo = computed(() => !!props.videos?.length);

const video = useTemplateRef<HTMLVideoElement>("video");
/** The sources are in the page: false on the server and in the first paint. */
const attached = ref(false);
/** What the video itself says, read from its events: a refused `play()` leaves the control saying Play. */
const playing = ref(false);

onMounted(() => {
  // After the first paint: one frame for the paint, one to be after it.
  requestAnimationFrame(() => requestAnimationFrame(() => attached.value = true));
});

watch(attached, async (now) => {
  if (!now)
    return;
  await nextTick();
  const el = video.value;
  if (!el)
    return;
  // The sources came in with this render: the video has to look again.
  el.load();
  if (!props.reduced)
    start(el);
});

watch(() => props.reduced, (now) => {
  if (now)
    video.value?.pause();
});

/**
 * Starts the clip. The browser may refuse (no gesture, saving data): then the control keeps saying Play.
 * @param el the video
 */
function start(el: HTMLVideoElement) {
  el.play().catch(() => {});
}

/** Pauses a playing clip and plays a paused one. */
function toggle() {
  const el = video.value;
  if (!el)
    return;
  if (el.paused)
    start(el);
  else
    el.pause();
}
</script>

<template>
  <section
    :aria-label="$t('landing.video.label')"
    class="flex justify-center pt-2 pr-6 pb-6 pl-6 max-sm:px-0"
  >
    <!-- The bezel: the card's clay, 20px of it around the well, with the clay's grain over it. It comes in after the
         hero's Winniebert, rising from where its top peeks in (#650, `useLandingEntrance`). -->
    <div
      data-entrance="rise"
      class="relative box-border w-[1240px] max-w-full rounded-(--card-radius) bg-surface p-5 shadow-raised-lg max-sm:p-2.5"
    >
      <span
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 rounded-[inherit] [background:var(--grain)]"
      />
      <div
        data-video-well
        class="relative aspect-video overflow-hidden rounded-[46px] bg-surface-sunken shadow-well max-sm:rounded-[26px]"
      >
        <video
          v-if="hasVideo"
          ref="video"
          muted
          loop
          playsinline
          preload="metadata"
          :poster="poster"
          class="block size-full object-cover"
          @play="playing = true"
          @pause="playing = false"
        >
          <template v-if="attached">
            <source
              v-for="source in videos"
              :key="source.src"
              :src="source.src"
              :type="source.type"
              :media="source.media"
            >
          </template>
        </video>
        <img
          v-else-if="poster"
          :src="poster"
          alt=""
          class="block size-full object-cover"
        >

        <!-- Over any frame the clip draws, so the disc keeps a ring of the keyline colour. The ring encloses the disc's
             lip too (#525): the lip reaches `--btn-lip` less its 1px of negative spread below the disc, so the ring's
             bottom is 4px past that, closed all the way round. -->
        <span
          v-if="hasVideo"
          class="absolute bottom-[26px] left-7 rounded-full bg-keyline p-1 pb-[calc(var(--btn-lip)+3px)] max-sm:bottom-3 max-sm:left-3"
        >
          <UiIconButton
            variant="primary"
            :icon="playing ? 'pause' : 'play_arrow'"
            :label="playing ? $t('landing.video.pause') : $t('landing.video.play')"
            @click="toggle"
          />
        </span>
      </div>
    </div>
  </section>
</template>
