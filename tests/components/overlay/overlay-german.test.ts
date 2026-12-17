import { waitFor, within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { h } from "vue";
import OverlayOfflineChip from "../../../app/components/overlay/overlay-offline-chip.vue";
import { mount } from "../support/mount";
import { picture, restingCard } from "../support/overlay-checks";
import { COMPLETE_OVERLAY_WINNIE, EMPTY_OVERLAY_WINNIE, JUST_WON_ID, JUST_WON_WINNIE, LOSSES_OVERLAY_WINNIE, OVERLAY_MOUNT, overlayFrame, OVERSHOOT_OVERLAY_WINNIE, SINGLE_PAGE_WINNIE } from "../support/overlay-frame";

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001, reducedIsCalm: true };

// The Overlay in German (#545): the card speaks its Owner's language, which the page hands it, whatever the variant's
// language says. Its words, and that the German ones fit: the pill, the WON! stamp and the Complete banner at their
// handoff sizes, in the 1920 × 1080 browser source. Light and Broadcast, as every Overlay test.

/** The first page, its dot still. */
function FIRST_PAGE() {
  return {
    page: 0,
    turn: 0,
    fill: { from: 0, ms: 0 },
  };
}

/**
 * Whether an element shows all of its content: nothing cut and nothing spilling out of it.
 * @param el the element
 */
function fits(el: HTMLElement) {
  expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth);
}

/**
 * Whether a box lies inside the 1920 × 1080 source, clear of its 48px safe margin.
 * @param box the box on screen
 */
function insideSafeArea(box: DOMRect) {
  expect(box.left).toBeGreaterThanOrEqual(48);
  expect(box.right).toBeLessThanOrEqual(1920 - 48);
  expect(box.top).toBeGreaterThanOrEqual(48);
}

// A Counter past its Target (#621): the sticker is a number, and a screen reader hears the glossary's "über dem Ziel".

// Losses (#620): a screen reader hears the glossary's "Niederlagen"; the stream reads the icon and the number.

describe("Overlay/German", {
  tags: ["frame:broadcast"],
}, () => {
  it("18a Loading, German", async () => {
    const canvasElement = await mount(overlayFrame(null, "busy", FIRST_PAGE, {}, "de"), { ...OVERLAY_MOUNT, motion: MOTION });
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    expect(canvas.getByText("Lädt…")).toBeVisible();
    expect(canvas.queryByText("Loading…")).toBeNull();
    await picture(canvasElement);
  });

  it("18b Single page, German", async () => {
    const canvasElement = await mount(overlayFrame(SINGLE_PAGE_WINNIE, "busy", FIRST_PAGE, {}, "de"), { ...OVERLAY_MOUNT, motion: MOTION });
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    // What the Owner typed stays as typed.
    expect(canvas.getByRole("heading", { name: "Kitty vs. the world" })).toBeVisible();
    const pill = canvasElement.querySelector<HTMLElement>("[data-won-pill]")!;
    expect(pill).toHaveTextContent("2 / 5 gewonnen");
    fits(pill);
    expect(canvas.getByRole("timer", { name: "Gesamt-Timer" })).toHaveAttribute("data-state", "running");
    expect(canvas.getByRole("timer", { name: "Challenge-Timer, Elden Ring" })).toBeVisible();
    expect(canvas.getByRole("list", { name: "Challenges" })).toBeVisible();
    // The state's word a screen reader hears after the game.
    const rows = canvas.getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("Elden Ring, läuft");
    expect(rows[3]).toHaveTextContent(", gewonnen");
    // The header keeps the name, the pill and the card's width.
    const card = canvasElement.querySelector<HTMLElement>("[data-overlay-card]")!.getBoundingClientRect();
    expect(pill.getBoundingClientRect().right).toBeLessThanOrEqual(card.right);
    await picture(canvasElement);
  });

  it("07a Counter past its Target, German", async () => {
    const canvasElement = await mount(overlayFrame(OVERSHOOT_OVERLAY_WINNIE, "busy", FIRST_PAGE, {}, "de"), { ...OVERLAY_MOUNT, motion: MOTION });
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    expect(canvas.getByText("4 / 5 gewonnen")).toBeVisible();
    const mario = canvas.getAllByRole("listitem").find(row => row.querySelector("[data-game]")?.textContent?.startsWith("Super Mario 64"))!;
    const well = mario.querySelector<HTMLElement>("[data-counter]")!;
    expect(well.querySelector("[data-over]")).toHaveTextContent("+12");
    expect(within(well).getByText("12 über dem Ziel")).toHaveClass("sr-only");
    expect(within(well).queryByText("12 over target")).toBeNull();
    await picture(canvasElement);
  });

  it("06a Losses, German", async () => {
    const canvasElement = await mount(overlayFrame(LOSSES_OVERLAY_WINNIE, "busy", FIRST_PAGE, {}, "de"), { ...OVERLAY_MOUNT, motion: MOTION });
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    const elden = canvas.getAllByRole("listitem").find(row => row.querySelector("[data-game]")?.textContent?.startsWith("Elden Ring"))!;
    const pill = elden.querySelector<HTMLElement>("[data-losses-pill]")!;
    expect(pill.querySelector("[data-losses]")).toHaveTextContent(/^31$/);
    expect(pill).toHaveTextContent(/^31 Niederlagen$/);
    expect(pill.querySelector("[data-losses-word]")).toHaveClass("sr-only");
    fits(pill);
    await picture(canvasElement);
  });

  it("no Challenges, German", async () => {
    const canvasElement = await mount(overlayFrame(EMPTY_OVERLAY_WINNIE, "busy", FIRST_PAGE, {}, "de"), { ...OVERLAY_MOUNT, motion: MOTION });
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    expect(canvas.getByText("Noch keine Challenges")).toBeVisible();
    expect(canvas.getByText("0 / 0 gewonnen")).toBeVisible();
    await picture(canvasElement);
  });

  it("18d A Challenge just Won, German", async () => {
    const canvasElement = await mount(overlayFrame(JUST_WON_WINNIE, "busy", () => ({
      page: 0,
      turn: 0,
      fill: { from: 0.4, ms: 0 },
      stamp: { id: JUST_WON_ID, phase: "show", until: 0 },
    }), {}, "de"), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    const stamp = canvasElement.querySelector<HTMLElement>("[data-won-stamp]")!;
    await Promise.all(stamp.getAnimations().map(a => a.finished));
    expect(within(stamp).getByText("GEWONNEN!")).toBeVisible();
    expect(within(stamp).getByText("GEWONNEN - Elden Ring")).toBeVisible();
    // The longer word fits the stamp at its 72px: no line is cut or spills out of it.
    fits(stamp);
    for (const line of stamp.children)
      expect((line as HTMLElement).getBoundingClientRect().width).toBeLessThanOrEqual(stamp.getBoundingClientRect().width);
    expect(within(canvasElement).getByText("4 / 8 gewonnen")).toBeVisible();
    await picture(canvasElement);
  });

  it("18f Complete, sustained, German", async () => {
    const canvasElement = await mount(overlayFrame(COMPLETE_OVERLAY_WINNIE, "busy", FIRST_PAGE, {}, "de"), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    const banner = canvasElement.querySelector<HTMLElement>("[data-complete-banner]")!;
    expect(within(banner).getByText("Fertig!")).toBeVisible();
    expect(within(banner).getByText("Jede Challenge gewonnen - 8 / 8")).toBeVisible();
    // The banner stays inside the source's safe area, centred on the card as in English.
    insideSafeArea(banner.getBoundingClientRect());
    expect(within(canvasElement).getByText("8 / 8 gewonnen")).toBeVisible();
    await picture(canvasElement);
  });

  it("offline chip, German", async () => {
    const canvasElement = await mount(overlayFrame(SINGLE_PAGE_WINNIE, "busy", FIRST_PAGE, {
      chip: () => [
        h(OverlayOfflineChip, { language: "de" }),
      ],
    }, "de"), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    const chip = () => canvasElement.querySelector<HTMLElement>("[data-offline-chip]");
    await waitFor(() => expect(chip()).not.toBeNull());
    expect(chip()).toHaveTextContent("Offline");
    // Chip and pill side by side in the header, neither cut.
    fits(canvasElement.querySelector<HTMLElement>("[data-won-pill]")!);
    await picture(canvasElement);
  });
});
