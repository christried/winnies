import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, waitFor } from "storybook/test";
import { h } from "vue";
import LandingExampleFootage from "../../app/components/landing/landing-example-footage.vue";
import { finish } from "../support/component-checks";
import { frames, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";

// The game footage behind the Landing's example run's Overlay (#577, spec #565): seven clips of real games, played one
// after the other, and the still of the first one where they do not play. The player fills the 16:9 box it is put in,
// as in the Overlay part's stage. Whether a clip plays depends on the browser's codecs, so what this story checks is the
// still, which is what reduced motion, paused ambient motion and a clip that cannot play all show.

const meta = {
  title: "Landing/Example footage",
  tags: ["frame:showcase"],
  decorators: [withMotionSurface],
  globals: { dialect: "showcase" },
  render: () => () => h("div", { class: "mx-auto max-w-[1044px] p-6" }, [
    h("div", { class: "relative aspect-[16/9] w-full overflow-hidden rounded-[36px] bg-surface-sunken" }, [
      h(LandingExampleFootage),
    ]),
  ]),
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const player = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>("[data-example-footage]")!;

/**
 * Checks that the player shows one still and no clip.
 * @param canvasElement the story's canvas
 */
async function showsTheStill(canvasElement: HTMLElement) {
  await waitFor(() => {
    expect(player(canvasElement).querySelectorAll("img[data-footage-still]")).toHaveLength(1);
    expect(player(canvasElement).querySelectorAll("video")).toHaveLength(0);
  }, { timeout: 3000 });
  const still = player(canvasElement).querySelector("img")!;
  expect(still.getAttribute("src")).toMatch(/\.webp/);
  expect(still).toHaveAttribute("alt", "");
}

export const WithItsStill: Story = {
  async play({ canvasElement }) {
    // Decorative: nothing of it reaches assistive technology.
    expect(player(canvasElement)).toHaveAttribute("aria-hidden", "true");

    // Under reduced motion the still of the first clip stays, and no clip is loaded.
    await withMotion("reduce", async () => {
      await frames(4);
      await showsTheStill(canvasElement);
    });

    // A clip that cannot play leaves the still, whether the browser refuses it by itself or its element says so.
    await withMotion("full", async () => {
      await frames(4);
      player(canvasElement).querySelector("video[data-shown]")?.dispatchEvent(new Event("error"));
      await showsTheStill(canvasElement);
    });

    await finish(canvasElement);
  },
};
