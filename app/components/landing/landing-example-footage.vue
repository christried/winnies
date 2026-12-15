<script setup lang="ts">
import type { ExampleFootage } from "~/utils/example-run";
import record from "~/assets/footage/footage.json";
import { exampleFootageAt, exampleFootageOrder } from "~/utils/example-run";

// The game footage behind the example run's Overlay (#577, spec #565), where the handoff has its CSS gameplay stand-in;
// the Overlay's own component tests keep the stand-ins. Seven short clips of real games, 720p and silent, each with a still of
// its first frame, made by `pnpm footage` and belonging to their publishers (`app/assets/footage/`). They fill the box
// they are put in, behind the card, and are decorative: muted, inline, without controls, hidden from assistive
// technology.
//
// Each clip plays once through, for its recorded length on the surface clock, and then the next one fades in over it
// (`m.footageFade`), in a loop (`exampleFootageAt`). Only the playing clip and the next are in the page; while one fades
// in, the one it covers stays until the fade is done, and the next one is asked for after. Where the Ambient tier is
// off, under reduced motion, with the ambient motion paused, or once a clip could not play, the still of the first one
// stays, and no clip is loaded.
//
// The order they play in is shuffled once per page load (`exampleFootageOrder`), so the first one differs from visit to
// visit; the list below, the record's order, is only where each clip sits. Each file comes in as its URL, hashed by the
// build like any asset.
const FILES = import.meta.glob<string>("../../assets/footage/*.{mp4,webp}", { eager: true, import: "default" });

/**
 * A file of the footage by its name.
 * @param name the file's name in `app/assets/footage/`
 * @returns its URL
 */
function fileUrl(name: string) {
  const url = FILES[`../../assets/footage/${name}`];
  if (!url)
    throw new Error(`app/assets/footage/ has no ${name}, which footage.json records.`);
  return url;
}

const CLIPS = Object.entries(record.clips).map(([game, { seconds }]) => ({
  clip: fileUrl(`${game}.mp4`),
  still: fileUrl(`${game}.webp`),
  seconds,
}));

/**
 * The clips' places in the order they play, for this page load. The player mounts each time the Overlay part opens, so
 * the order is kept in the app's state, which lasts as long as the page: closing and opening the part again keeps it.
 * It is drawn at the first opening, in the browser, as the part is never in the served HTML.
 */
const order = useState<number[]>("example-footage-order", () => exampleFootageOrder(CLIPS.length, Math.random));
/**
 * A clip by its place in the play order.
 * @param i its place in the play order
 * @returns its clip, still and length
 */
const clipAt = (i: number) => CLIPS[order.value[i]!]!;
/** Each clip's length in milliseconds, in the play order. */
const durations = computed(() => order.value.map(i => CLIPS[i]!.seconds * 1000));

const m = useWinniesMotion();
const clock = useSurfaceClock();
const root = useTemplateRef<HTMLElement>("root");

/** When the footage started, on the surface clock: its mount. */
let start = 0;
/** True once a clip could not play: the first still stays for as long as the part is open. */
const failed = ref(false);
/** True while the footage holds its first still: until the mount, without Ambient motion, or after a failure. */
const held = ref(true);
/** The playing clip and the next one, by their place in the order. */
const at = ref<ExampleFootage>({ shown: 0, next: null });
/** The one a fade-in covers, while it plays. */
const covered = ref<number | null>(null);

/**
 * Reads the rule at the clock's reading.
 * @param now the clock's reading
 */
function read(now: number) {
  held.value = failed.value || !m.on("amb");
  at.value = exampleFootageAt(now - start, durations.value, held.value);
}

onMounted(() => {
  start = clock.now.value;
  read(start);
});
useBeat((_, now) => read(now));

/**
 * A clip that cannot play holds the footage on the first still. A play cut short by its clip leaving is no failure.
 * @param error why the play was refused, if it was
 */
function fail(error?: unknown) {
  if (error instanceof DOMException && error.name === "AbortError")
    return;
  failed.value = true;
  held.value = true;
  at.value = { shown: 0, next: null };
}

/**
 * Plays a clip from its start.
 * @param video the clip's element
 */
function play(video: HTMLVideoElement | null | undefined) {
  if (!video)
    return;
  video.currentTime = 0;
  video.play().catch(fail);
}

// Two sources, each compared on its own: `read` sets a new `at` on every beat, and a getter that returned both as one
// new array would run this on every beat too, starting the shown clip over each time (#577).
watch([
  () => at.value.shown,
  held,
], async ([shown, isHeld], before) => {
  if (isHeld) {
    covered.value = null;
    return;
  }
  const [beforeShown, wasHeld] = before ?? [null, true];
  covered.value = wasHeld || beforeShown === shown
    ? null
    : beforeShown;
  await nextTick();
  const video = root.value?.querySelector<HTMLVideoElement>(`[data-clip="${shown}"]`);
  play(video);
  if (covered.value === null)
    return;
  await m.done(m.footageFade(video));
  // A fade that a later change overtook leaves the cover to that one.
  if (at.value.shown === shown)
    covered.value = null;
});

/** The clips in the page, bottom first: the covered one, the playing one, and the next one once no fade plays. */
const clips = computed(() => {
  const { shown, next } = at.value;
  const list = covered.value === null
    ? [shown, next]
    : [covered.value, shown];
  return [
    ...new Set(list.filter(i => i !== null)),
  ].map(i => ({
    i,
    ...clipAt(i),
    waiting: i === next && covered.value === null,
  }));
});
</script>

<template>
  <div
    ref="root"
    aria-hidden="true"
    data-example-footage
    class="absolute inset-0"
  >
    <img
      v-if="held"
      :src="clipAt(0).still"
      data-footage-still
      alt=""
      decoding="async"
      draggable="false"
      class="absolute inset-0 size-full object-cover"
    >
    <template v-else>
      <video
        v-for="clip in clips"
        :key="clip.i"
        :src="clip.clip"
        :poster="clip.still"
        :data-clip="clip.i"
        :data-shown="clip.i === at.shown || undefined"
        muted
        playsinline
        preload="auto"
        disablepictureinpicture
        disableremoteplayback
        tabindex="-1"
        class="absolute inset-0 size-full object-cover"
        :class="{ 'opacity-0': clip.waiting }"
        @error="fail()"
      />
    </template>
  </div>
</template>
