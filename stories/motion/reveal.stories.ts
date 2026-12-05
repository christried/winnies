import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, waitFor, within } from "storybook/test";
import { defineComponent, ref } from "vue";
import { resolved } from "../support/html";
import { expectQuietWhenReduced } from "../support/motion-checks";
import { page, readout, section, stage } from "../support/motion-kit";
import { animations, clickReplay, frames, particleCount, revealCentre, revealMark, withMotion } from "../support/motion-play";
import { useMotionStory, withMotionSurface } from "../support/motion-surface";

// The theme reveal (#506, in place of R28's wipe): the page swaps inside a View Transition, and its new picture spreads
// as a circle from the button that was pressed. Nothing is drawn over the page. The recipe never touches `data-theme`;
// the stage here stands in for the page, so the toolbar's theme stays what the toolbar says.

const SURFACE = "var(--color-surface-raised)";
const ACCENT = "var(--color-accent)";

const Reveal = defineComponent({
  name: "RevealStory",
  setup() {
    const { m } = useMotionStory();
    const swapped = ref(false);

    // The circle starts at the centre of the button that asked for it: the section's own, or the group's.
    function reveal(buttonId: string) {
      const button = document.querySelector<HTMLElement>(`button[data-replay="${buttonId}"]`);
      const r = button?.getBoundingClientRect();
      const next = !swapped.value;
      m.themeReveal(r
        ? r.left + r.width / 2
        : 0, r
        ? r.top + r.height / 2
        : 0, () => {
        swapped.value = next;
      });
    }

    return () => page("Reveal", {
      replay: () => reveal("all"),
    }, [
      section({
        id: "reveal",
        title: "Reveal",
        moment: "R28",
        replay: () => reveal("reveal"),
      }, [
        stage({
          w: 320,
          h: 160,
          style: `background:${swapped.value ? ACCENT : SURFACE};border:2px solid var(--color-border);border-radius:var(--radius-md)`,
          attrs: {
            "data-swapped": String(swapped.value),
          },
        }, []),
        readout("stage", () => swapped.value ? "accent" : "surface"),
        readout("dialect", () => document.body.dataset.dialect ?? "workspace"),
        readout("gain", () => resolved("--motion-gain")),
      ]),
    ]);
  },
});

const meta = {
  title: "Motion/Reveal",
  decorators: [withMotionSurface],
  parameters: { motion: {} },
  render: () => Reveal,
} satisfies Meta;

export default meta;

export const Default: StoryObj<typeof meta> = {
  async play({ canvasElement, step }) {
    // The story mounts one tick after the surface has read its tokens, so the first element has to be waited for.
    await within(canvasElement).findByRole("button", { name: "Replay" });
    const swapped = () => canvasElement.querySelector<HTMLElement>("[data-swapped]")?.dataset.swapped;

    await step("the reveal swaps the stage, grows the new picture from the button and draws nothing over the page", () => withMotion("full", async () => {
      const before = swapped();
      const theme = document.documentElement.dataset.theme;
      const button = canvasElement.querySelector<HTMLElement>("button[data-replay=\"reveal\"]")!.getBoundingClientRect();
      await clickReplay(canvasElement, "reveal");
      expect(revealMark()).toBe("spread");
      await waitFor(() => expect(swapped()).not.toBe(before));
      await waitFor(() => {
        const centre = revealCentre();
        expect(centre).not.toBeNull();
        expect(Math.abs(centre!.x - (button.left + button.width / 2))).toBeLessThan(1);
        expect(Math.abs(centre!.y - (button.top + button.height / 2))).toBeLessThan(1);
      });
      expect(particleCount()).toBe(0);
      await waitFor(() => expect(revealMark()).toBeUndefined(), { timeout: 4000 });
      expect(document.documentElement.dataset.theme).toBe(theme);
    }));

    await step("when reduced the swap happens at once and nothing plays", () => withMotion("reduce", async () => {
      const before = swapped();
      await clickReplay(canvasElement, "reveal");
      expect(swapped()).not.toBe(before);
      expect(revealMark()).toBeUndefined();
      await frames(3);
      expect(animations()).toHaveLength(0);
      expect(particleCount()).toBe(0);
    }));

    await step("a replay creates no animation when reduced", () => expectQuietWhenReduced(canvasElement));
  },
};
