import type { PropType } from "vue";
import type { HeroVideo } from "../../../app/utils/hero-clip";
import { waitFor, within } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { defineComponent, h, onBeforeUnmount, onMounted, ref } from "vue";
import LandingVideoFrame from "../../../app/components/landing/landing-video-frame.vue";
import { browserEnv } from "../../../app/utils/motion/env";
import { finish } from "../support/component-checks";
import { browserPrefersReduced, frames, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";

// The Landing's video frame (#460, frame 19c, spec #456): the clay bezel, a 16:9 well, the poster, a muted looping video
// and its one Play and Pause control. The clip is #472's; these tests play a 2-second, 31 KB WebM that
// `../support/media/clip.webm` holds (the runner's Chromium has no H.264, so only the WebM source is given). The frame takes
// whether motion is reduced as a prop, as the Landing's container hands it from the Preference; the stage below plays
// the container, reading the same two things the app does: `<html data-motion>` (the switch) and the media query (the
// browser's own setting), and following them as they change.

/** The test's one video, as the Landing lists its own (`app/utils/hero-clip.ts`). */
const VIDEOS: HeroVideo[] = [
  {
    src: new URL("../support/media/clip.webm", import.meta.url).href,
    type: "video/webm",
    width: 320,
    height: 180,
    maxBytes: 40_000,
  },
];
const POSTER = new URL("../support/media/poster.svg", import.meta.url).href;

/** The Landing's container, for a test: the frame, told whether motion is reduced as the Preference would. */
const Stage = defineComponent({
  name: "VideoFrameStage",
  props: {
    videos: { type: Array as PropType<HeroVideo[]>, default: undefined },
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
      h(LandingVideoFrame, { videos: props.videos, poster: props.poster, reduced: reduced.value }),
    ]);
  },
});

/**
 * The frame's video, once its source is attached (after the first paint).
 * @param canvasElement the part's container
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

/**
 * Where the browser itself asks for reduced motion: nothing starts by itself.
 * @param canvasElement the part's container
 * @param video the frame's video
 */
async function staysStill(canvasElement: HTMLElement, video: HTMLVideoElement) {
  await frames(3);
  expect(video.paused).toBe(true);
  expect(within(canvasElement).getByRole("button", { name: "Play video" })).toBeVisible();
}

/**
 * Everywhere else: the clip plays by itself, and its control pauses and plays it by pointer and by keyboard.
 * @param canvasElement the part's container
 * @param video the frame's video
 */
async function playsAndPauses(canvasElement: HTMLElement, video: HTMLVideoElement) {
  const canvas = within(canvasElement);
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
}

/**
 * The clip plays by itself, or stays still where the browser itself asks for reduced motion.
 * @param canvasElement the part's container
 * @param video the frame's video
 */
async function playsOrStaysStill(canvasElement: HTMLElement, video: HTMLVideoElement) {
  await (browserPrefersReduced()
    ? staysStill(canvasElement, video)
    : playsAndPauses(canvasElement, video));
}

/**
 * The German control plays and pauses the clip, where the browser itself does not ask for reduced motion.
 * @param canvasElement the part's container
 * @param play the control, showing Play
 * @param video the frame's video
 */
async function playsAndPausesInGerman(canvasElement: HTMLElement, play: HTMLElement, video: HTMLVideoElement) {
  if (browserPrefersReduced())
    return;
  await userEvent.click(play);
  await expectPlaying(video, true);
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Video pausieren" }));
  await expectPlaying(video, false);
}

describe("Landing/Video frame", () => {
  it("with video", async () => {
    const canvasElement = await mount(() => h(Stage, { videos: VIDEOS, poster: POSTER }), {
      motion: { rate: 0.000001 },
    });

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

    // Where the browser itself asks for reduced motion, nothing starts by itself: the next test's case.
    await playsOrStaysStill(canvasElement, video);
  });

  it("reduced by switch", async () => {
    const canvasElement = await mount(() => h(Stage, { videos: VIDEOS, poster: POSTER }), {
      // Reduce motion in the Preference, whatever the variant: the variant's value, pinned for this test.
      globals: { motion: "reduce" },
      motion: { rate: 0.000001 },
    });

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
  });

  // The Landing's phone floor (#464): at 390px the frame fits the page with a thinner bezel and a smaller well radius, and
  // the clip's one control sits whole inside the well and plays and pauses. On the Landing the control comes with the
  // clip (#472); until then this test is where it is seen at 390px. The page is the Landing's on a phone: 12px each side.
  it("phone", async () => {
    const canvasElement = await mount(() => h("div", { class: "px-3" }, [
      h(LandingVideoFrame, { videos: VIDEOS, poster: POSTER, reduced: true }),
    ]), {
      viewport: "phone",
      motion: { rate: 0.000001 },
    });

    const canvas = within(canvasElement);
    const video = await theVideo(canvasElement);
    const root = document.documentElement;
    expect(root.clientWidth).toBe(390);
    expect(window.innerHeight).toBe(844);
    expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);

    // The control lies whole inside the well, and the well inside the page.
    const well = canvasElement.querySelector<HTMLElement>("[data-video-well]")!.getBoundingClientRect();
    expect(well.left).toBeGreaterThanOrEqual(0);
    expect(well.right).toBeLessThanOrEqual(390);
    const play = canvas.getByRole("button", { name: "Play video" });
    const disc = play.getBoundingClientRect();
    expect(disc.left).toBeGreaterThanOrEqual(well.left);
    expect(disc.right).toBeLessThanOrEqual(well.right);
    expect(disc.top).toBeGreaterThanOrEqual(well.top);
    expect(disc.bottom).toBeLessThanOrEqual(well.bottom);

    // It plays and pauses by a press.
    await userEvent.click(play);
    await expectPlaying(video, true);
    await userEvent.click(canvas.getByRole("button", { name: "Pause video" }));
    await expectPlaying(video, false);
    expect(canvas.getByRole("button", { name: "Play video" })).toBeVisible();
    await finish(canvasElement);
  });

  it("without video", async () => {
    const canvasElement = await mount(() => h(Stage, { poster: POSTER }), {
      motion: { rate: 0.000001 },
    });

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
  });

  it("empty well", async () => {
    const canvasElement = await mount(() => h(Stage), {
      motion: { rate: 0.000001 },
    });

    const canvas = within(canvasElement);

    // Neither clip nor poster yet: the well stands in the sunken colour, with no control.
    await frames(5);
    expect(canvas.queryByRole("button")).toBeNull();
    expect(canvasElement.querySelector("video")).toBeNull();
    const well = canvasElement.querySelector<HTMLElement>("[data-video-well]")!;
    expect(well).not.toBeNull();
    expect(well.getBoundingClientRect().width / well.getBoundingClientRect().height).toBeCloseTo(16 / 9, 1);
    await finish(canvasElement);
  });

  // Deutsch (spec #483, #546): the frame's name and its one control speak the reader's language.
  it("with video Deutsch", async () => {
    const canvasElement = await mount(() => h(Stage, { videos: VIDEOS, poster: POSTER }), {
      globals: { locale: "de" },
      motion: { rate: 0.000001 },
    });

    const canvas = within(canvasElement);
    const video = await theVideo(canvasElement);

    expect(canvas.getByRole("region", { name: "Winnies in Aktion, Video" })).toBeVisible();
    video.pause();
    await expectPlaying(video, false);
    const play = canvas.getByRole("button", { name: "Video abspielen" });
    await playsAndPausesInGerman(canvasElement, play, video);
  });
});
