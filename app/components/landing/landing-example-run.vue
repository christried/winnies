<script setup lang="ts">
import { exampleShareAddress } from "~/utils/example-run";

// The Landing's example run (#462, spec #456; frame 19a's `#lp-demo` section and the Shared View frame of its
// `#lp-streamers` one): a script, not a Winnie. `useExampleRun` plays it on the surface clock into one state, and three
// parts show that state: the Workspace card, the Overlay over the handoff's gameplay stand-in, and the Shared View.
// Each is drawn by the real components under its own Dialect (`<DialectPart>`). Nothing is fetched or stored.
//
// The Autoplay switch stops and starts the script (WCAG 2.2.2). Under reduced motion the script plays on and nothing
// moves: every recipe and loop of the three parts is off, so the data changes in place.
//
// For assistive technology the example is its heading, its pitch, the Autoplay switch with its line, and the address.
// The Overlay and the Shared View parts are hidden and inert: they show the same Winnie a second and a third time, and
// the Landing has no live region for what they would say. The Workspace card is inert as well until its toggles do
// something: pressing them and Replay demo are #463's, which lifts it there.
//
// Not here, where the prototype has them (`docs/design-deviations.md`): the Copy link button of the Shared View frame,
// the Overlay's link field and both demo toasts (#191), the Owner's name in the Live chip, and the stage's four notes.

const { state, autoplay, setAutoplay } = useExampleRun();
const vLoop = useLoopDirective();

/** The Overlay's source is 1920 wide; the prototype draws it 1044 wide (`OVS`). */
const SOURCE_WIDTH = 1920;
const stage = useTemplateRef<HTMLElement>("stage");
// The server draws the stage at the frame's width; the browser measures it, so a narrower page scales the one picture.
const scale = ref(1044 / SOURCE_WIDTH);
let observer: ResizeObserver | undefined;
onMounted(() => {
  const el = stage.value;
  if (!el || typeof ResizeObserver === "undefined")
    return;
  observer = new ResizeObserver(() => {
    if (el.clientWidth > 0)
      scale.value = el.clientWidth / SOURCE_WIDTH;
  });
  observer.observe(el);
});
onBeforeUnmount(() => observer?.disconnect());

const address = exampleShareAddress();
</script>

<template>
  <section
    id="example-run"
    aria-labelledby="landing-example-heading"
    class="relative flex flex-col gap-[30px] px-6 pt-24 pb-8"
  >
    <div class="flex flex-col items-center gap-4 text-center">
      <span class="flex h-[38px] items-center gap-2 rounded-[19px] bg-surface pr-4 pl-3 text-[15px]/none font-extrabold [box-shadow:0_5px_0_-1px_var(--color-lip)]">
        <UiIcon
          name="play_circle"
          fill
          class="text-text-accent"
          style="font-size: 21px"
        />Example run
      </span>
      <h2
        id="landing-example-heading"
        class="m-0 font-display text-[64px]/[1.25] [font-weight:var(--font-weight-display)] text-balance"
      >
        Kitty vs. the world, live-ish
      </h2>
      <p class="m-0 max-w-[760px] text-[21px]/[1.6] font-medium text-pretty text-text-muted">
        A Winnie playing itself. Timers tick, Challenges get Won, the Overlay below reacts. Click any toggle to take
        the wheel.
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-4 px-3">
      <label class="flex h-[52px] cursor-pointer items-center gap-3 rounded-[26px] bg-surface pr-5 pl-3 text-base/none font-extrabold whitespace-nowrap [box-shadow:0_6px_0_-1px_var(--color-control-lip)]">
        <UiSwitch
          :model-value="autoplay"
          label="Autoplay"
          @update:model-value="setAutoplay"
        />
        <span aria-hidden="true">Autoplay</span>
      </label>
      <p
        data-autoplay-line
        class="m-0 min-w-[200px] flex-1 text-[17px]/[1.45] font-bold text-text-muted"
      >
        {{ autoplay ? "Kitty is playing. Click any toggle to take over." : "Autoplay is off. Flip it back on and Kitty plays on." }}
      </p>
    </div>

    <!-- The Workspace card, under the Workspace's Dialect. Inert until #463 gives its toggles something to do. -->
    <DialectPart
      dialect="workspace"
      data-example-part="workspace"
      aria-hidden="true"
      inert
      class="mx-auto w-full max-w-[1080px]"
    >
      <LandingExampleWorkspace :state="state" />
    </DialectPart>

    <!-- The Overlay over the gameplay stand-in: a 1920 × 1080 source, light and Broadcast, scaled as one picture. -->
    <div
      ref="stage"
      data-example-part="overlay"
      aria-hidden="true"
      inert
      class="relative mx-auto mt-7 aspect-[16/9] w-full max-w-[1044px] overflow-hidden rounded-[36px] [box-shadow:0_0_0_5px_var(--color-keyline),0_14px_0_0_var(--color-lip),0_34px_50px_-20px_var(--color-drop-strong)]"
    >
      <div
        class="absolute top-0 left-0 h-[1080px] w-[1920px] origin-top-left"
        :style="{ transform: `scale(${scale})` }"
      >
        <DialectPart
          dialect="broadcast"
          theme="light"
          class="size-full font-body text-text"
        >
          <LandingExampleOverlay :state="state" :scale="scale" />
        </DialectPart>
      </div>
      <span class="absolute top-[18px] left-5 flex h-10 items-center gap-2 rounded-[20px] bg-accent pr-4 pl-3 text-base/none font-extrabold text-on-accent [box-shadow:0_0_0_4px_var(--color-keyline)]">
        <span v-loop="'glow'" class="size-3 rounded-round bg-on-accent" />Live
      </span>
    </div>

    <!-- The Shared View in a browser's frame. The address is text: nothing copies it and it leads nowhere (#191). -->
    <div
      data-example-part="shared"
      class="mx-auto mt-7 w-full max-w-[1080px] overflow-hidden rounded-[36px] bg-page [box-shadow:0_0_0_3px_var(--color-border),0_10px_0_-2px_var(--color-lip)]"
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
        class="px-5 pt-6 pb-7"
      >
        <LandingExampleShared :state="state" />
      </DialectPart>
    </div>
  </section>
</template>
