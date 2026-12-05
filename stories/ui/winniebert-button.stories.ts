import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { h, provide } from "vue";
import UiWinniebertButton from "../../app/components/ui/winniebert-button.vue";
import { cheerClockKey } from "../../app/utils/winniebert";
import { expectQuietAfter, finish, parkPointer, settled } from "../support/component-checks";
import { createFakeClock } from "../support/fake-clock";
import { frames, isLoop, particleCount, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { expectTooltip } from "../support/tooltip";
import { labelled, page, row } from "../support/ui-kit";

// Boop Winniebert (#468, spec #456 S02): Winniebert's interactive form on the Landing (320px, Locked in) and the
// Changelog (230px, Ready). A press hops him, bursts confetti from the surface's particle layer and shows Cheer for
// `--dur-cheer`; under reduced motion only the face changes, for the handoff's 1800ms. The Cheer face is held on a clock
// the story moves by hand, so each step checks the exact moment it ends.

const meta = {
  title: "UI/Winniebert button",
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** The handoff's `--dur-cheer`, which reduced motion zeroes: how long the reduced boop holds the Cheer face. */
const CHEER_MS = 1800;

/** The clock of the story on screen: the render makes it, the play moves it. */
let clock = createFakeClock();

export const Boop: Story = {
  render: () => {
    clock = createFakeClock();
    provide(cheerClockKey, clock);
    return () => page(
      "Boop Winniebert",
      row(
        labelled("Landing, 320px", h(UiWinniebertButton, { mood: "locked-in", size: 320 })),
        labelled("Changelog, 230px", h(UiWinniebertButton, { mood: "ready", size: 230 })),
      ),
    );
  },
  async play({ canvasElement, step }) {
    const buttons = await waitFor(() => {
      const all = within(canvasElement).getAllByRole("button", { name: "Boop Winniebert" });
      expect(all).toHaveLength(2);
      return all;
    });
    const [landing, changelog] = buttons as [HTMLElement, HTMLElement];
    const face = (button: HTMLElement) => button.querySelector<HTMLElement>("[data-winniebert]")!;
    const shows = (button: HTMLElement, mood: string) =>
      waitFor(() => expect(face(button)).toHaveAttribute("data-mood", mood));
    /** Cheer holds to the last millisecond of its time and ends with it. */
    const cheersFor = async (button: HTMLElement, ms: number, rest: string) => {
      clock.advance(ms - 1);
      await frames(2);
      expect(face(button)).toHaveAttribute("data-mood", "cheer");
      clock.advance(1);
      await shows(button, rest);
    };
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
      await userEvent.keyboard("{Enter}");
      await shows(landing, "cheer");
      await frames(3);
      expect(particleCount()).toBe(0);
      await cheersFor(landing, CHEER_MS, "locked-in");
    }));

    await step("reduced: Space on the Changelog's form shows Cheer and then Ready again", () => expectQuietAfter(async () => {
      changelog.focus();
      await userEvent.keyboard(" ");
      await shows(changelog, "cheer");
      await cheersFor(changelog, CHEER_MS, "ready");
    }));

    await step("full: a press hops him, bursts 18 confetti and shows Cheer for the token's duration", () => withMotion("full", async () => {
      await settled();
      await userEvent.click(landing);
      await shows(landing, "cheer");
      expect(hops(landing)).toHaveLength(1);
      await waitFor(() => expect(particleCount()).toBe(18));
      await cheersFor(landing, CHEER_MS, "locked-in");
      await settled();
    }));

    await step("full: a boop during a boop starts it again", () => withMotion("full", async () => {
      await userEvent.click(landing);
      await shows(landing, "cheer");
      clock.advance(CHEER_MS / 2);
      await userEvent.click(landing);
      // The whole time again from the second press, not the half that was left.
      await cheersFor(landing, CHEER_MS, "locked-in");
      await settled();
    }));

    await step("full: the Changelog's form bursts the smaller 14", () => withMotion("full", async () => {
      await settled();
      await userEvent.click(changelog);
      await shows(changelog, "cheer");
      await waitFor(() => expect(particleCount()).toBe(14));
      await cheersFor(changelog, CHEER_MS, "ready");
      await settled();
    }));
  },
};

// While its owner says a moment is playing (#536: a Won's Cheer, the Complete celebration), a press does nothing.
export const DuringAMoment: Story = {
  render: () => () => page("Boop Winniebert during a moment", labelled("Workspace, 180px", h(UiWinniebertButton, { mood: "snooze", size: 180, moment: true }))),
  async play({ canvasElement }) {
    const button = await within(canvasElement).findByRole("button", { name: "Boop Winniebert" });
    const face = button.querySelector<HTMLElement>("[data-winniebert]")!;
    await userEvent.click(button);
    button.focus();
    await userEvent.keyboard("{Enter}");
    await frames(3);
    expect(face).toHaveAttribute("data-mood", "snooze");
    await parkPointer();
    await finish(canvasElement);
  },
};

// The app's own tooltip (#510), not the browser's `title`. It repeats the name, so it describes nothing.
export const Tooltip: Story = {
  render: () => () => page("Boop Winniebert tooltip", labelled("Changelog, 230px", h(UiWinniebertButton, { mood: "ready", size: 230 }))),
  async play({ canvasElement }) {
    const button = await within(canvasElement).findByRole("button", { name: "Boop Winniebert" });
    expect(button).not.toHaveAttribute("title");
    await expectTooltip(button, "Boop Winniebert", false);
    await parkPointer();
    await finish(canvasElement);
  },
};
