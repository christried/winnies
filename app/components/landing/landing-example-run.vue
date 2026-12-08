<script setup lang="ts">
import type LandingExampleOverlay from "~/components/landing/landing-example-overlay.vue";
import type LandingExampleShared from "~/components/landing/landing-example-shared.vue";
import type LandingExampleWorkspace from "~/components/landing/landing-example-workspace.vue";
import type { ExampleDisclosure, ExamplePart } from "~/utils/example-run";
import { exampleDisclosureAfter, exampleShareAddress } from "~/utils/example-run";

// The Landing's example run (#462, spec #456; frame 19a's `#lp-demo` section and the Shared View frame of its
// `#lp-streamers` one): a script, not a Winnie. `useExampleRun` plays it on the surface clock into one state, and three
// parts show that state: the Workspace card, the Overlay over real game footage (#531, #577), and the Shared View.
// Each is drawn by the real components under its own Dialect (`<DialectPart>`). Nothing is fetched or stored.
//
// The Overlay and the Shared View are behind a disclosure under the Workspace card (#530, spec #518): since #608 a line
// that says what they are for and two toggle tiles, "For friends" (the Shared View) and "For chat" (the Stream Overlay,
// with the stream frame's Live dot), and one box under them that shows nothing, the one or the other
// (`exampleDisclosureAfter`). A part is mounted when it opens and reads the state as it stands, so a Won or a Complete
// that happened while it was closed is not replayed; while it is open it follows the state as before. The script plays
// on into the one state whatever the box shows.
//
// The Autoplay switch stops and starts the script (WCAG 2.2.2). Under reduced motion the script plays on and nothing
// moves: every recipe and loop of the three parts is off, so the data changes in place.
//
// The visitor takes the wheel (#463): a toggle in the Workspace card makes its change to the one state, so all three
// parts show it, and switches Autoplay off. No line beside the switch says so (#530): the switch itself does. Replay demo puts the sample back with S06 (the
// rows leave, the data resets, the rows come back; under reduced motion the data swaps) and Autoplay on. The script's
// own reset at the end of its loop plays S06 too, as the prototype's `reset` does.
//
// For assistive technology the example is its heading, its pitch, the Autoplay switch, Replay demo, the Workspace card
// with its toggles, the disclosure's line and two tiles, the OBS line and the address. The card's toggles are its only controls (`toggles-only`) and it has
// no live region, so it says nothing on its own. The Overlay and the Shared View parts are hidden and inert: they show
// the same Winnie a second and a third time, and the Landing has no live region for what they would say.
//
// As they scroll into view the heading, the lead, the switches, the Workspace card, the disclosure's line and its two
// tiles come in one after another (#650, `useLandingEntrance`); the box under the tiles has its own opening.
//
// Not here, where the prototype has them (`docs/design-deviations.md`): the Copy link button of the Shared View frame,
// the Overlay's link field and both demo toasts (#191), the Owner's name in the Live chip, and the stage's four notes.

const workspace = useTemplateRef<InstanceType<typeof LandingExampleWorkspace>>("workspace");
const overlay = useTemplateRef<InstanceType<typeof LandingExampleOverlay>>("overlay");
const shared = useTemplateRef<InstanceType<typeof LandingExampleShared>>("shared");

/**
 * S06 (the prototype's `reset`): the Workspace card's and the Shared View's rows leave, the sample comes in, the rows
 * come back and the Overlay's rows flip in. Each part plays it with its own engine; under reduced motion nothing plays
 * and the data swaps.
 * @param swap puts the sample in
 */
async function resetMoment(swap: () => void) {
  await Promise.all([
    workspace.value?.leave(),
    shared.value?.leave(),
  ]);
  swap();
  // Once the parts show the sample, and after their own reactions to the change have started, so S06's entrance wins.
  await nextTick();
  await nextTick();
  workspace.value?.enter();
  shared.value?.enter();
  overlay.value?.enter();
}

const { state, autoplay, setAutoplay, drive, replay } = useExampleRun({ reset: resetMoment });
const vLoop = useLoopDirective();

/** What the box under the Workspace card shows: nothing at first. */
const shown = ref<ExampleDisclosure>("closed");
const box = useTemplateRef<HTMLElement>("box");
const m = useWinniesMotion();

/**
 * A press on one of the disclosure's tiles: it opens its part, swaps the other for it, or closes the box. The box
 * opening plays the edit card's opening (`editIn`); swapping and closing change it in place, and under reduced motion
 * nothing moves.
 * @param part the part whose tile was pressed
 */
async function press(part: ExamplePart) {
  const wasClosed = shown.value === "closed";
  shown.value = exampleDisclosureAfter(shown.value, part);
  if (wasClosed) {
    await nextTick();
    m.editIn(box.value);
  }
}

/** The Overlay's source is 1920 wide; the prototype draws it 1044 wide (`OVS`). */
const SOURCE_WIDTH = 1920;
const stage = useTemplateRef<HTMLElement>("stage");
// The stage is there only while the Overlay is open: it is measured each time it shows, so a narrower page scales the
// one picture. Until the first measure it is drawn at the frame's width.
const scale = ref(1044 / SOURCE_WIDTH);
let observer: ResizeObserver | undefined;
watch(stage, (el) => {
  observer?.disconnect();
  observer = undefined;
  if (!el || typeof ResizeObserver === "undefined")
    return;
  if (el.clientWidth > 0)
    scale.value = el.clientWidth / SOURCE_WIDTH;
  observer = new ResizeObserver(() => {
    if (el.clientWidth > 0)
      scale.value = el.clientWidth / SOURCE_WIDTH;
  });
  observer.observe(el);
}, { flush: "post" });
onBeforeUnmount(() => observer?.disconnect());

const address = exampleShareAddress();
</script>

<template>
  <!-- The Won's fountain flies out of the Workspace card's own particle layer: the section clips it sideways, so it never
       makes the page scroll sideways (#464). On a phone the section reaches the screen's edges, with the layout's 12px as
       its own padding, so the clip is the screen's edge. And there the Total Timers of the Workspace card and the Shared
       View are drawn smaller than the Workspace's own: the sample's runs for hours, and eight digits at 66px are wider
       than the phone. -->
  <section
    id="example-run"
    tabindex="-1"
    aria-labelledby="landing-example-heading"
    class="relative flex scroll-mt-(--landing-nav-clearance) flex-col gap-[30px] overflow-x-clip px-6 pt-24 pb-8 outline-none max-sm:-mx-3 max-sm:px-3 max-sm:pt-16 max-sm:[--timer-total-h:76px] max-sm:[--timer-total-pad-x:22px] max-sm:[--timer-total-size:46px]"
  >
    <LandingSectionHeading
      id="landing-example-heading"
      :title="$t('nav.sections.exampleRun')"
    >
      {{ $t("landing.exampleRun.lead") }}
    </LandingSectionHeading>

    <div
      data-entrance="rise"
      class="flex flex-wrap items-center justify-center gap-4 px-3 max-sm:px-0"
    >
      <label class="flex h-[52px] cursor-pointer items-center gap-3 rounded-[26px] bg-surface pr-5 pl-3 text-base/none font-extrabold whitespace-nowrap [box-shadow:0_6px_0_-1px_var(--color-control-lip)]">
        <UiSwitch
          :model-value="autoplay"
          :label="$t('landing.exampleRun.autoplay')"
          @update:model-value="setAutoplay"
        />
        <span aria-hidden="true">{{ $t("landing.exampleRun.autoplay") }}</span>
      </label>
      <UiButton
        icon="restart_alt"
        @click="replay()"
      >
        {{ $t("landing.exampleRun.replay") }}
      </UiButton>
    </div>

    <!-- The Workspace card, under the Workspace's Dialect. Its toggles are the visitor's. -->
    <DialectPart
      dialect="workspace"
      data-example-part="workspace"
      data-entrance="rise"
      class="mx-auto w-full max-w-[1080px]"
    >
      <LandingExampleWorkspace
        ref="workspace"
        :state="state"
        @drive="drive"
      />
    </DialectPart>

    <!-- The disclosure (#530, #608): the line that says what the two views are for, in the lead's sunken well, and two
         toggle tiles under it, the Shared View's first; the box under them. -->
    <div class="flex flex-col items-center gap-6">
      <p
        data-example-share-line
        data-entrance="rise"
        class="m-0 max-w-[760px] rounded-[28px] bg-surface-sunken px-7 py-4 text-center text-[21px]/[1.6] font-bold text-pretty text-text shadow-well max-sm:rounded-[24px] max-sm:px-5 max-sm:py-3.5 max-sm:text-lg/[1.55]"
      >
        {{ $t("landing.exampleRun.share") }}
      </p>
      <div class="flex flex-wrap items-center justify-center gap-5 max-sm:w-full max-sm:flex-col max-sm:items-stretch">
        <UiToggleTile
          data-entrance="rise"
          icon="view_carousel"
          :title="$t('landing.exampleRun.forFriends')"
          :view="$t('landing.exampleRun.shared')"
          :pressed="shown === 'shared'"
          @press="press('shared')"
        />
        <UiToggleTile
          data-entrance="rise"
          icon="videocam"
          :title="$t('landing.exampleRun.forChat')"
          :view="$t('landing.exampleRun.overlay')"
          :pressed="shown === 'overlay'"
          live
          @press="press('overlay')"
        />
      </div>
    </div>

    <div
      v-if="shown !== 'closed'"
      ref="box"
      data-example-box
      class="mx-auto flex w-full max-w-[1080px] flex-col items-center gap-6"
    >
      <!-- The Overlay over real game footage (#531, #577): a 1920 × 1080 source, light and Broadcast, scaled as one
           picture, with the line that says how a Streamer adds it. The stage's sunken surface is the plain backdrop
           until a still or a clip has loaded; the footage takes the page's motion, not the Overlay's. -->
      <template v-if="shown === 'overlay'">
        <div
          ref="stage"
          data-example-part="overlay"
          aria-hidden="true"
          inert
          class="relative aspect-[16/9] w-full max-w-[1044px] overflow-hidden rounded-[36px] bg-surface-sunken [box-shadow:0_0_0_5px_var(--color-keyline),0_14px_0_0_var(--color-lip),0_34px_50px_-20px_var(--color-drop-strong)]"
        >
          <LandingExampleFootage />
          <div
            class="absolute top-0 left-0 h-[1080px] w-[1920px] origin-top-left"
            :style="{ transform: `scale(${scale})` }"
          >
            <DialectPart
              dialect="broadcast"
              theme="light"
              class="size-full font-body text-text"
            >
              <LandingExampleOverlay
                ref="overlay"
                :state="state"
                :scale="scale"
              />
            </DialectPart>
          </div>
          <span class="absolute top-[18px] left-5 flex h-10 items-center gap-2 rounded-[20px] bg-accent pr-4 pl-3 text-base/none font-extrabold text-on-accent [box-shadow:0_0_0_4px_var(--color-keyline)]">
            <span v-loop="'glow'" class="size-3 rounded-round bg-on-accent" />{{ $t("landing.exampleRun.live") }}
          </span>
        </div>

        <p
          data-obs-line
          class="m-0 px-3 text-center text-[17px]/[1.45] font-bold text-text"
        >
          {{ $t("landing.exampleRun.obs") }}
        </p>
      </template>

      <!-- The Shared View in a browser's frame. The address is text: nothing copies it and it leads nowhere (#191). -->
      <div
        v-else
        data-example-part="shared"
        class="w-full max-w-[1080px] overflow-hidden rounded-[36px] bg-page [box-shadow:0_0_0_3px_var(--color-border),0_10px_0_-2px_var(--color-lip)]"
      >
        <div class="flex h-[52px] items-center gap-2.5 border-0 border-b-3 border-solid border-border bg-surface-raised pr-2.5 pl-[18px]">
          <span aria-hidden="true" class="flex gap-[7px]">
            <span class="size-[13px] rounded-round bg-accent" />
            <span class="size-[13px] rounded-round bg-complete-lip" />
            <span class="size-[13px] rounded-round bg-won-lip" />
          </span>
          <span class="flex h-[34px] min-w-0 flex-1 items-center gap-1.5 overflow-hidden rounded-[17px] bg-surface-sunken px-3.5 [font-family:ui-monospace,'SF_Mono',Menlo,monospace] text-[14px]/none font-bold whitespace-nowrap">
            <UiIcon
              name="lock"
              class="text-text-muted"
              style="font-size: 17px"
            /><span data-example-address>{{ address }}</span>
          </span>
        </div>
        <DialectPart
          dialect="broadcast"
          aria-hidden="true"
          inert
          class="px-5 pt-6 pb-7 max-sm:px-3"
        >
          <LandingExampleShared ref="shared" :state="state" />
        </DialectPart>
      </div>
    </div>
  </section>
</template>
