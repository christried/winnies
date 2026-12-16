import { waitFor, within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { h, ref } from "vue";
import OverlayOfflineChip from "../../../app/components/overlay/overlay-offline-chip.vue";
import { frames, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { picture, restingCard } from "../support/overlay-checks";
import { OVERLAY_MOUNT, overlayFrame, overlayGoneFrame, SINGLE_PAGE_WINNIE } from "../support/overlay-frame";
import { step } from "../support/step";

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001, reducedIsCalm: true };

// The Overlay's lost connection and its Gone (#451): the offline chip in the card's header while Reconnecting (B02, the
// Overlay's only sign of it, never a banner), and frame 18h (`18h-gone-corner-light-card.jpg`), the Gone card in the
// corner (B08). Each a 1920 × 1080 browser source over the busy gameplay stand-in, light and Broadcast whatever the
// variant says.

/** Whether the page is Reconnecting, which the chip test switches. */
const reconnecting = ref(true);

const HEADING = "This Winnie doesn’t exist (anymore).";

// Raised to show the card afresh, so its entrance plays again under the motion a step sets.
const showing = ref(0);

/** Long enough for the entrance (the wave starts at 1100 ms) to have started and ended. */
const entranceDone = () => new Promise(resolve => setTimeout(resolve, 2200));

/**
 * The disc and the letters of "(anymore).", which move on show.
 * @param canvasElement the part's container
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

describe("Overlay/Connection", {
  tags: ["frame:broadcast"],
}, () => {
  it("offline chip", async () => {
    reconnecting.value = true;
    const canvasElement = await mount(overlayFrame(SINGLE_PAGE_WINNIE, "busy", undefined, {
      chip: () => reconnecting.value
        ? [
            h(OverlayOfflineChip, { language: "en" }),
          ]
        : [],
    }), { ...OVERLAY_MOUNT, motion: MOTION });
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
  });

  it("offline chip on Loading", async () => {
    // A first load that failed, with the poll Reconnecting for the first snapshot (spec #432 "The poll"; no frame).
    const canvasElement = await mount(overlayFrame(null, "busy", undefined, {
      chip: () => [
        h(OverlayOfflineChip, { language: "en" }),
      ],
    }), { ...OVERLAY_MOUNT, motion: MOTION });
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
  });

  it("18h Gone", async () => {
    showing.value = 0;
    const canvasElement = await mount(overlayGoneFrame("busy", () => showing.value), { ...OVERLAY_MOUNT, motion: MOTION });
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
  });
});
