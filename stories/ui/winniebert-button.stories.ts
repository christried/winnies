import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { h } from "vue";
import UiWinniebertButton from "../../app/components/ui/winniebert-button.vue";
import { expectQuietAfter, settled } from "../support/component-checks";
import { frames, isLoop, particleCount, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { labelled, page, row } from "../support/ui-kit";

// Boop Winniebert (#468, spec #456 S02): Winniebert's interactive form on the Landing (320px, Locked in) and the
// Changelog (230px, Ready). A press hops him, bursts confetti from the surface's particle layer and shows Cheer for
// `--dur-cheer`; under reduced motion only the face changes, for the handoff's 1800ms.

const meta = {
  title: "UI/Winniebert button",
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** The handoff's `--dur-cheer`, which reduced motion zeroes: how long the reduced boop holds the Cheer face. */
const CHEER_MS = 1800;

export const Boop: Story = {
  render: () => () => page(
    "Boop Winniebert",
    row(
      labelled("Landing, 320px", h(UiWinniebertButton, { mood: "locked-in", size: 320 })),
      labelled("Changelog, 230px", h(UiWinniebertButton, { mood: "ready", size: 230 })),
    ),
  ),
  async play({ canvasElement, step }) {
    const buttons = await waitFor(() => {
      const all = within(canvasElement).getAllByRole("button", { name: "Boop Winniebert" });
      expect(all).toHaveLength(2);
      return all;
    });
    const [landing, changelog] = buttons as [HTMLElement, HTMLElement];
    const face = (button: HTMLElement) => button.querySelector<HTMLElement>("[data-winniebert]")!;
    const shows = (button: HTMLElement, mood: string, timeout = 1000) =>
      waitFor(() => expect(face(button)).toHaveAttribute("data-mood", mood), { timeout });
    const hops = (button: HTMLElement) => face(button).getAnimations().filter(a => !isLoop(a));

    await step("a button with its name, and the focus ring a keyboard brings", async () => {
      expect(landing.tagName).toBe("BUTTON");
      expect(landing).toHaveAttribute("type", "button");
      await userEvent.tab();
      expect(landing).toHaveFocus();
      const outline = getComputedStyle(landing);
      expect(outline.outlineStyle).toBe("solid");
      expect(Number.parseFloat(outline.outlineWidth)).toBeGreaterThan(0);
      landing.blur();
    });

    await step("reduced: Enter shows Cheer with no hop and no confetti, then the resting Mood after 1800ms", () => expectQuietAfter(async () => {
      landing.focus();
      const pressed = performance.now();
      await userEvent.keyboard("{Enter}");
      await shows(landing, "cheer");
      await frames(3);
      expect(particleCount()).toBe(0);
      await shows(landing, "locked-in", CHEER_MS + 1500);
      expect(performance.now() - pressed).toBeGreaterThanOrEqual(CHEER_MS - 50);
    }));

    await step("reduced: Space on the Changelog's form shows Cheer and then Ready again", () => expectQuietAfter(async () => {
      changelog.focus();
      await userEvent.keyboard(" ");
      await shows(changelog, "cheer");
      await shows(changelog, "ready", CHEER_MS + 1500);
    }));

    await step("full: a press hops him, bursts 18 confetti and shows Cheer for the token's duration", () => withMotion("full", async () => {
      await settled();
      await userEvent.click(landing);
      await shows(landing, "cheer");
      expect(hops(landing)).toHaveLength(1);
      await waitFor(() => expect(particleCount()).toBe(18));
      await shows(landing, "locked-in", CHEER_MS + 1500);
      await settled();
    }));

    await step("full: a boop during a boop starts it again", () => withMotion("full", async () => {
      await userEvent.click(landing);
      await shows(landing, "cheer");
      await new Promise(resolve => setTimeout(resolve, CHEER_MS / 2));
      const again = performance.now();
      await userEvent.click(landing);
      await waitFor(() => expect(face(landing)).toHaveAttribute("data-mood", "locked-in"), { timeout: CHEER_MS + 1500 });
      expect(performance.now() - again).toBeGreaterThanOrEqual(CHEER_MS - 50);
      await settled();
    }));

    await step("full: the Changelog's form bursts the smaller 14", () => withMotion("full", async () => {
      await settled();
      await userEvent.click(changelog);
      await shows(changelog, "cheer");
      await waitFor(() => expect(particleCount()).toBe(14));
      await shows(changelog, "ready", CHEER_MS + 1500);
      await settled();
    }));
  },
};
