import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, onBeforeUnmount, onMounted, ref } from "vue";
import LandingVideoFrame from "../../app/components/landing/landing-video-frame.vue";
import { browserEnv } from "../../app/utils/motion/env";
import { finish } from "../support/component-checks";
import { browserPrefersReduced, frames, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";

// The Landing's video frame (#460, frame 19c, spec #456): the clay bezel, a 16:9 well, the poster, a muted looping video
// and its one Play and Pause control. The clip is #472's; these stories play a 2-second, 31 KB WebM that
// `../support/media/clip.webm` holds (the runner's Chromium has no H.264, so only the WebM source is given). The frame takes
// whether motion is reduced as a prop, as the Landing's container hands it from the Preference; the stage below plays
// the container, reading the same two things the app does: `<html data-motion>` (the switch) and the media query (the
// browser's own setting), and following them as they change.

const CLIP = new URL("../support/media/clip.webm", import.meta.url).href;
const POSTER = new URL("../support/media/poster.svg", import.meta.url).href;

/** The Landing's container, for a story: the frame, told whether motion is reduced as the Preference would. */
const Stage = defineComponent({
  name: "VideoFrameStory",
  props: {
    webmSrc: { type: String, default: undefined },
    poster: { type: String, default: undefined },
  },
  setup(props) {
    const env = browserEnv();
    const read = () => env.mediaReduced() || env.htmlMotion() === "reduce";
    const reduced = ref(read());
    const stops: (() => void)[] = [];
    onMounted(() => {
      stops.push(env.onMediaChange(() => reduced.value = read()), env.onAttrChange(() => reduced.value = read()));
    });
    onBeforeUnmount(() => stops.forEach(stop => stop()));
    return () => h("div", { class: "mx-auto max-w-[1100px] p-6" }, [
      h(LandingVideoFrame, { webmSrc: props.webmSrc, poster: props.poster, reduced: reduced.value }),
    ]);
  },
});

const meta = {
  title: "Landing/Video frame",
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The frame's video, once its source is attached (after the first paint).
 * @param canvasElement the story's canvas
 * @returns the `<video>`
 */
async function theVideo(canvasElement: HTMLElement) {
  return await waitFor(() => {
    const video = canvasElement.querySelector("video");
    expect(video).not.toBeNull();
    expect(video!.querySelector("source")).not.toBeNull();
    return video!;
  });
}

/**
 * Waits until the clip has started or stayed still, as the frame's control says.
 * @param video the frame's video
 * @param playing whether it should be playing
 */
async function expectPlaying(video: HTMLVideoElement, playing: boolean) {
  await waitFor(() => expect(video.paused).toBe(!playing));
  if (playing)
    // `paused` flips at once on `play()`; the clock only moves once the frames arrive.
    await waitFor(() => expect(video.currentTime).toBeGreaterThan(0));
}

export const WithVideo: Story = {
  render: () => () => h(Stage, { webmSrc: CLIP, poster: POSTER }),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    const video = await theVideo(canvasElement);

    expect(video.muted).toBe(true);
    expect(video.loop).toBe(true);
    expect(video).toHaveAttribute("playsinline");
    expect(video).toHaveAttribute("poster", POSTER);
    // No mute control, no scrubber, no native controls, no status chip: one button, and the clip is silent.
    expect(video.controls).toBe(false);
    expect(canvas.getAllByRole("button")).toHaveLength(1);
    expect(canvas.queryByRole("slider")).toBeNull();

    // Where the browser itself asks for reduced motion, nothing starts by itself: the next story's case.
    if (browserPrefersReduced()) {
      await frames(3);
      expect(video.paused).toBe(true);
      expect(canvas.getByRole("button", { name: "Play video" })).toBeVisible();
      return;
    }

    await expectPlaying(video, true);
    const pause = canvas.getByRole("button", { name: "Pause video" });

    // By pointer.
    await userEvent.click(pause);
    await expectPlaying(video, false);
    const play = canvas.getByRole("button", { name: "Play video" });
    await userEvent.click(play);
    await expectPlaying(video, true);

    // By keyboard: Tab to the control, Enter pauses, Space plays.
    (document.activeElement as HTMLElement | null)?.blur();
    await userEvent.tab();
    const control = canvas.getByRole("button", { name: "Pause video" });
    expect(control).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expectPlaying(video, false);
    expect(canvas.getByRole("button", { name: "Play video" })).toHaveFocus();
    await userEvent.keyboard(" ");
    await expectPlaying(video, true);

    // Motion turned down while it plays stops it, and a person asking for it plays it again.
    await withMotion("reduce", async () => {
      await expectPlaying(video, false);
      expect(canvas.getByRole("button", { name: "Play video" })).toBeVisible();
    });

    await userEvent.click(canvas.getByRole("button", { name: "Play video" }));
    await finish(canvasElement);
  },
};

export const ReducedBySwitch: Story = {
  // Reduce motion in the Preference, whatever the variant: the toolbar's value, pinned for this story.
  globals: { motion: "reduce" },
  render: () => () => h(Stage, { webmSrc: CLIP, poster: POSTER }),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    const video = await theVideo(canvasElement);

    // Time for a start that should not come.
    await frames(10);
    expect(video.paused).toBe(true);
    expect(video.currentTime).toBe(0);
    expect(video).toHaveAttribute("poster", POSTER);

    // Pressing Play still plays: it was asked for.
    await userEvent.click(canvas.getByRole("button", { name: "Play video" }));
    await expectPlaying(video, true);
    expect(canvas.getByRole("button", { name: "Pause video" })).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "Pause video" }));
    await expectPlaying(video, false);
    await finish(canvasElement);
  },
};

export const WithoutVideo: Story = {
  render: () => () => h(Stage, { poster: POSTER }),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);

    // The poster slot and nothing to press: no control, no video, nothing to tab to.
    await frames(5);
    expect(canvas.queryByRole("button")).toBeNull();
    expect(canvasElement.querySelector("video")).toBeNull();
    expect(canvasElement.querySelector("[data-video-well]")).not.toBeNull();
    expect(canvasElement.querySelector("img")).toHaveAttribute("src", POSTER);

    await userEvent.tab();
    expect(canvasElement.contains(document.activeElement)).toBe(false);
    await finish(canvasElement);
  },
};

export const EmptyWell: Story = {
  render: () => () => h(Stage),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);

    // Neither clip nor poster yet: the well stands in the sunken colour, with no control.
    await frames(5);
    expect(canvas.queryByRole("button")).toBeNull();
    expect(canvasElement.querySelector("video")).toBeNull();
    const well = canvasElement.querySelector<HTMLElement>("[data-video-well]")!;
    expect(well).not.toBeNull();
    expect(well.getBoundingClientRect().width / well.getBoundingClientRect().height).toBeCloseTo(16 / 9, 1);
    await finish(canvasElement);
  },
};
