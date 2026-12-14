import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import SharedView from "../../app/components/shared/shared-view.vue";
import { expectMinimal, MINIMAL_GLOBALS } from "../support/minimal";
import { replayButton } from "../support/motion-kit";
import { clickReplay, frames, live, particleCount, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { SHARED_COMPLETE } from "../support/shared-fixtures";

// The first Complete on the Shared View (C05, #440), on the real Shared View of a Complete snapshot: the Complete card
// unfurls, the confetti rains from the surface's particle layer, the summary's gold ring shows and fades, the Total
// Timer's digits wave. The page plays it the same way, with the Shared View's `celebrate()`, when a poll's snapshot shows
// first completed at go from empty to set.

const SharedCompleteStory = defineComponent({
  name: "SharedCompleteStory",
  setup() {
    const view = ref<{ celebrate: () => void } | null>(null);
    const replay = () => view.value?.celebrate();

    // The Shared View brings its own `main`, which may sit in no other landmark: no motion-kit `page` or `section`
    // around it, only the Replay button above the page.
    return () => h("div", { style: "display:flex;flex-direction:column;gap:16px;padding:24px 32px" }, [
      replayButton({ id: "all", label: "C05", onClick: replay }),
      h(SharedView, {
        ref: view,
        winnie: SHARED_COMPLETE,
        themePreference: "system",
        systemTheme: "light",
        reduceMotion: false,
        deviceReducesMotion: false,
        language: "en",
      }),
    ]);
  },
});

const meta = {
  title: "Motion/Shared Complete",
  decorators: [withMotionSurface],
  parameters: { motion: {} },
  render: () => SharedCompleteStory,
} satisfies Meta;

export default meta;

/**
 * The parts C05 moves, and their own animations.
 * @param canvasElement the story's canvas
 * @returns the animations of the Complete card, the gold ring and the Total Timer's digits
 */
function moved(canvasElement: HTMLElement) {
  const own = (el: Element | null) => el?.getAnimations() ?? [];
  return {
    card: own(within(canvasElement).getByRole("region", { name: "Winnie Complete" })),
    ring: own(canvasElement.querySelector("[data-complete-ring]")),
    digits: [
      ...canvasElement.querySelectorAll("[data-hero] [data-digits] [data-pos]"),
    ].flatMap(own),
  };
}

export const Default: StoryObj<typeof meta> = {
  async play({ canvasElement, step }) {
    // The story mounts one tick after the surface has read its tokens, so the first element has to be waited for.
    await within(canvasElement).findByRole("region", { name: "Winnie Complete" });

    await step("at rest the gold ring is hidden: the resting Complete shows the card, the pill and 100%", () => {
      const ring = canvasElement.querySelector<HTMLElement>("[data-complete-ring]")!;
      expect(getComputedStyle(ring).opacity).toBe("0");
      expect(within(canvasElement).getByText("8 / 8 won · 100%")).toBeVisible();
    });

    await step("under reduced motion C05 creates nothing: the resting Complete is what shows", () => withMotion("reduce", async () => {
      await clickReplay(canvasElement);
      await frames(3);
      expect(moved(canvasElement)).toEqual({ card: [], ring: [], digits: [] });
      expect(particleCount()).toBe(0);
    }));

    await step("the card unfurls, the confetti rains, the ring shows and the digits wave", () => withMotion("full", async () => {
      await clickReplay(canvasElement);
      await frames(2);
      const parts = moved(canvasElement);
      expect(parts.card.length).toBeGreaterThan(0);
      expect(parts.ring.length).toBeGreaterThan(0);
      expect(parts.digits.length).toBeGreaterThan(0);
      await waitFor(() => expect(particleCount()).toBeGreaterThan(0));
    }));

    await step("reduce cancels the running celebration and empties the layer", () => withMotion("full", async () => {
      await clickReplay(canvasElement);
      await waitFor(() => expect(particleCount()).toBeGreaterThan(0));
      await withMotion("reduce", async () => {
        await waitFor(() => expect(live()).toHaveLength(0));
        expect(particleCount()).toBe(0);
      });
    }));
  },
};

// The first Complete in Minimal (04-motion-and-sound.md Part 15, spec #653): the `done` card fades in and rises 8px, and
// that is all; no confetti, no gold ring and no wave of the digits.
export const Minimal: StoryObj<typeof meta> = {
  tags: ["look:minimal"],
  globals: MINIMAL_GLOBALS,
  async play({ canvasElement, step }) {
    await within(canvasElement).findByRole("region", { name: "Winnie Complete" });
    expectMinimal(canvasElement);

    await step("under reduced motion it creates nothing", () => withMotion("reduce", async () => {
      await clickReplay(canvasElement);
      await frames(3);
      expect(moved(canvasElement)).toEqual({ card: [], ring: [], digits: [] });
    }));

    await step("the card rises, and nothing else moves or rains", () => withMotion("full", async () => {
      await clickReplay(canvasElement);
      await frames(2);
      const parts = moved(canvasElement);
      expect(parts.card.length).toBeGreaterThan(0);
      expect(parts.ring).toHaveLength(0);
      expect(parts.digits).toHaveLength(0);
      await frames(10);
      expect(particleCount()).toBe(0);
    }));
  },
};
