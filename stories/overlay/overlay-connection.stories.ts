import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, waitFor, within } from "storybook/test";
import { h, ref } from "vue";
import OverlayOfflineChip from "../../app/components/overlay/overlay-offline-chip.vue";
import { finish, parkPointer } from "../support/component-checks";
import { frames, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { restingCard } from "../support/overlay-checks";
import { OVERLAY_GLOBALS, overlayFrame, overlayGoneFrame, SINGLE_PAGE_WINNIE } from "../support/overlay-frame";
import { holdStill } from "../support/winniebert-picture";

// The Overlay's lost connection and its Gone (#451): the offline chip in the card's header while Reconnecting (B02, the
// Overlay's only sign of it, never a banner), and frame 18h (`18h-gone-corner-light-card.jpg`), the Gone card in the
// corner (B08). Each a 1920 × 1080 browser source over the busy gameplay stand-in, light and Broadcast whatever the
// toolbar says: shot in broadcast-light only (`.storybook/visual-variants.ts`).

const meta = {
  title: "Overlay/Connection",
  decorators: [withMotionSurface],
  globals: OVERLAY_GLOBALS,
  parameters: {
    motion: { rate: 0.000001, reducedIsCalm: true },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Leaves the frame as its picture should find it.
 * @param canvasElement the story's canvas
 */
async function picture(canvasElement: HTMLElement) {
  await parkPointer();
  holdStill(canvasElement);
  await finish(canvasElement);
}

/** Whether the page is Reconnecting, which the chip story's play switches. */
const reconnecting = ref(true);

export const OfflineChip: Story = {
  name: "Offline chip",
  render: () => {
    reconnecting.value = true;
    return overlayFrame(SINGLE_PAGE_WINNIE, "busy", undefined, {
      chip: () => reconnecting.value
        ? [
            h(OverlayOfflineChip),
          ]
        : [],
    })();
  },
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);
    const chip = () => canvasElement.querySelector<HTMLElement>("[data-offline-chip]");

    // In the header, between the Winnie's name and the won-count pill: the cloud_off pill with its word.
    await waitFor(() => expect(chip()).not.toBeNull());
    expect(chip()).toHaveTextContent("Offline");
    expect(chip()!.querySelector("[data-state=\"offline\"]")).not.toBeNull();
    const header = canvas.getByRole("heading", { name: "Kitty vs. the world" }).parentElement!;
    expect([...header.children].map(c => c.hasAttribute("data-offline-chip")
      ? "chip"
      : c.hasAttribute("data-won-pill")
        ? "pill"
        : c.tagName)).toEqual(["H1", "chip", "pill"]);
    // Nothing else: no banner, and the rows and timers stay as they are.
    expect(canvas.queryByRole("status")).toBeNull();
    expect(canvas.getAllByRole("listitem")).toHaveLength(5);

    await step("on Back live the chip simply leaves", async () => {
      reconnecting.value = false;
      await waitFor(() => expect(chip()).toBeNull());
    });

    await step("under reduced motion the chip appears without its pop", () => withMotion("reduce", async () => {
      reconnecting.value = true;
      await waitFor(() => expect(chip()).not.toBeNull());
      await frames(3);
      expect(chip()!.getAnimations({ subtree: true })).toHaveLength(0);
      reconnecting.value = false;
      await waitFor(() => expect(chip()).toBeNull());
    }));

    await step("the chip pops in", () => withMotion("full", async () => {
      reconnecting.value = true;
      await waitFor(() => expect(chip()).not.toBeNull());
      const [pop] = chip()!.getAnimations();
      expect(pop).toBeDefined();
      await pop!.finished;
    }));

    await picture(canvasElement);
  },
};

export const OfflineChipOnLoading: Story = {
  name: "Offline chip on Loading",
  // A first load that failed, with the poll Reconnecting for the first snapshot (spec #432 "The poll"; no frame).
  render: overlayFrame(null, "busy", undefined, {
    chip: () => [
      h(OverlayOfflineChip),
    ],
  }),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    const chip = () => canvasElement.querySelector<HTMLElement>("[data-offline-chip]");

    // On the skeleton's header, where the loaded card has it; the well still says Loading…, and nothing is announced.
    await restingCard(canvasElement);
    await waitFor(() => expect(chip()).not.toBeNull());
    expect(chip()).toHaveTextContent("Offline");
    expect(chip()!.closest("[aria-hidden]")).toBeNull();
    expect(canvas.getByText("Loading…")).toBeVisible();
    expect(canvas.queryByRole("heading")).toBeNull();
    expect(canvas.queryByRole("status")).toBeNull();
    await Promise.all(chip()!.getAnimations().map(a => a.finished));

    await picture(canvasElement);
  },
};

const HEADING = "This Winnie doesn’t exist (anymore).";

// Raised to show the card afresh, so its entrance plays again under the motion a step sets.
const showing = ref(0);

/** Long enough for the entrance (the wave starts at 1100 ms) to have started and ended. */
const entranceDone = () => new Promise(resolve => setTimeout(resolve, 2200));

/**
 * The disc and the letters of "(anymore).", which move on show.
 * @param canvasElement the story's canvas
 * @returns the disc and every letter
 */
function movingParts(canvasElement: HTMLElement) {
  const disc = canvasElement.querySelector<HTMLElement>("[data-gone-disc]")!;
  const letters = [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-anymore] > span"),
  ];
  expect(letters.map(l => l.textContent).join("")).toBe("(anymore).");
  return { disc, letters };
}

export const Frame18hGone: Story = {
  name: "18h Gone",
  render: () => {
    showing.value = 0;
    return overlayGoneFrame("busy", () => showing.value)();
  },
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);
    const card = canvas.getByRole("region", { name: HEADING });
    // The card at rest, once it has entered (or faded in, under reduced motion).
    const box = canvasElement.querySelector<HTMLElement>("[data-overlay-gone]")!;
    const moving = box.querySelector<HTMLElement>("[data-pose=\"card-enter\"]")!;
    await waitFor(() => expect(getComputedStyle(moving).animationName).toBe("none"));
    await Promise.all(moving.getAnimations().map(a => a.finished));

    expect(within(card).getByRole("heading", { level: 1 })).toHaveAccessibleName(HEADING);
    expect(within(card).getByText("Streamer: paste a fresh Overlay link into OBS.")).toBeVisible();
    // No Winnie, no rows, no timer, no live region: the Overlay announces nothing.
    expect(canvas.queryByRole("timer")).toBeNull();
    expect(canvas.queryByRole("status")).toBeNull();

    // The corner card's place: 660px wide, bottom-right with the 48px safe margin.
    const rect = box.getBoundingClientRect();
    expect(rect.width).toBe(660);
    expect(rect.right).toBe(1920 - 48);
    expect(rect.bottom).toBe(1080 - 48);
    // The Mist card keeps the keyline, and its inner panel has the dashed outline.
    expect(getComputedStyle(moving).boxShadow).toMatch(/0px 0px 0px 5px/);
    expect(getComputedStyle(card).outlineStyle).toBe("dashed");
    await entranceDone();

    await step("under reduced motion the card fades in, and the disc and \"(anymore).\" stand still", () => withMotion("reduce", async () => {
      showing.value++;
      await entranceDone();
      const { disc, letters } = movingParts(canvasElement);
      expect(disc.getAnimations()).toHaveLength(0);
      for (const letter of letters)
        expect(letter.getAnimations()).toHaveLength(0);
    }));

    await step("the card enters, the disc jellies and \"(anymore).\" waves", () => withMotion("full", async () => {
      showing.value++;
      await waitFor(() => {
        const { disc } = movingParts(canvasElement);
        expect(disc.getAnimations()).not.toHaveLength(0);
      }, { timeout: 1500, interval: 20 });
      await waitFor(() => {
        const { letters } = movingParts(canvasElement);
        expect(letters.every(l => l.getAnimations().length > 0)).toBe(true);
      }, { timeout: 1500, interval: 20 });
      await entranceDone();
    }));

    await picture(canvasElement);
  },
};
