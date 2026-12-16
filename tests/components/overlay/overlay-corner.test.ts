import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import { describe, expect, it } from "vitest";
import { mount } from "../support/mount";
import { enteredCard, picture } from "../support/overlay-checks";
import { COMPLETE_OVERLAY_WINNIE, FRAME_SETTINGS, JUST_WON_ID, JUST_WON_WINNIE, OVERLAY_MOUNT, overlayFrame, PAGES_WINNIE, SINGLE_PAGE_WINNIE } from "../support/overlay-frame";

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001, reducedIsCalm: true };

// Where the Overlay sits and how big it is (spec #807 stories 6, 7, #826; #690, frame 29c): a 1920 × 1080 browser
// source over the busy stand-in, light and Broadcast whatever the variant says, with the Owner's width and size. The
// Overlay is always the corner card top left: it keeps the 48 px safe margin to the left and top edges and grows
// downward. A size scales the whole card, and the margin stays 48 px.

/** The source's edges less the 48 px safe margin. */
const SAFE = {
  left: 48,
  top: 48,
  right: 1920 - 48,
  bottom: 1080 - 48,
};

/**
 * The Overlay's settings with a width and size of their own.
 * @param settings what differs from the frames' look
 * @returns the settings
 */
function sized(settings: Partial<OverlaySettings>): OverlaySettings {
  return {
    ...FRAME_SETTINGS,
    ...settings,
  };
}

/**
 * The card's box in the source, once it has entered.
 * @param canvasElement the part's container
 * @returns its box
 */
async function cardBox(canvasElement: HTMLElement): Promise<DOMRect> {
  await enteredCard(canvasElement);
  return canvasElement.querySelector<HTMLElement>("[data-overlay-card]")!.getBoundingClientRect();
}

/**
 * A test of the corner card at a width.
 * @param name the test's name
 * @param width the setting
 * @param px the card's width in px
 */
function wide(name: string, width: OverlaySettings["width"], px: number) {
  it(name, async () => {
    const canvasElement = await mount(overlayFrame(SINGLE_PAGE_WINNIE, "busy", undefined, {}, "en", sized({ width })), { ...OVERLAY_MOUNT, motion: MOTION });
    const box = await cardBox(canvasElement);
    expect(box.width).toBe(px);
    expect(box.left).toBe(SAFE.left);
    expect(box.top).toBe(SAFE.top);
    await picture(canvasElement);
  });
}

/**
 * A test of the corner card at a size: every length times its factor, the safe margin still 48 px.
 * @param name the test's name
 * @param size the size
 * @param scale its factor
 */
function scaled(name: string, size: OverlaySettings["size"], scale: number) {
  it(name, async () => {
    const canvasElement = await mount(overlayFrame(PAGES_WINNIE, "busy", undefined, {}, "en", sized({ size })), { ...OVERLAY_MOUNT, motion: MOTION });
    const box = await cardBox(canvasElement);
    expect(box.width).toBeCloseTo(660 * scale, 0);
    expect(box.left).toBeCloseTo(SAFE.left, 0);
    expect(box.top).toBeCloseTo(SAFE.top, 0);
    // Proportions hold: the Total Timer's well and a row grow by the same factor (at M 96 and 66 px).
    const well = canvasElement.querySelector<HTMLElement>("[data-pose=\"card-enter\"] > :nth-child(2)")!;
    expect(well.getBoundingClientRect().height).toBeCloseTo(96 * scale, 0);
    const row = canvasElement.querySelector<HTMLElement>("[data-row]")!;
    expect(row.getBoundingClientRect().height).toBeCloseTo(66 * scale, 0);
    expect(box.bottom).toBeLessThanOrEqual(SAFE.bottom);
    await picture(canvasElement);
  });
}

/**
 * Checks that a part of the Overlay lies inside the 1920 × 1080 source.
 * @param el the part
 */
function insideSource(el: HTMLElement) {
  const box = el.getBoundingClientRect();
  expect(box.left).toBeGreaterThanOrEqual(0);
  expect(box.top).toBeGreaterThanOrEqual(0);
  expect(box.right).toBeLessThanOrEqual(1920);
  expect(box.bottom).toBeLessThanOrEqual(1080);
}

describe("Overlay/Corner and size", {
  tags: ["frame:broadcast"],
}, () => {
  it("the corner card, top left", async () => {
    const canvasElement = await mount(overlayFrame(SINGLE_PAGE_WINNIE, "busy", undefined, {}, "en", FRAME_SETTINGS), { ...OVERLAY_MOUNT, motion: MOTION });
    const box = await cardBox(canvasElement);
    expect(box.width).toBe(660);
    expect(box.left).toBe(SAFE.left);
    expect(box.top).toBe(SAFE.top);
    expect(canvasElement.querySelector("[data-overlay-card]")).not.toHaveAttribute("data-ov-placement");
    await picture(canvasElement);
  });

  wide("narrow", 540, 540);

  wide("wide", 800, 800);

  // Any width and size between the tiles (#827).
  wide("720 px, between the tiles", 720, 720);

  scaled("size S", 80, 0.8);

  scaled("size XL", 140, 1.4);

  scaled("115 %, between the tiles", 115, 1.15);

  it("complete", async () => {
    // The source has no room above the card: the Complete banner hangs below it.
    const canvasElement = await mount(overlayFrame(COMPLETE_OVERLAY_WINNIE, "busy", undefined, {}, "en", FRAME_SETTINGS), { ...OVERLAY_MOUNT, motion: MOTION });
    const box = await cardBox(canvasElement);
    expect(box.top).toBe(SAFE.top);
    const banner = canvasElement.querySelector<HTMLElement>("[data-complete-banner]")!;
    await Promise.all(banner.getAnimations().map(a => a.finished));
    expect(banner.getBoundingClientRect().top).toBeGreaterThan(box.bottom);
    insideSource(banner);
    await picture(canvasElement);
  });

  it("narrow, a Challenge just Won", async () => {
    // The WON! stamp over a 540 px card stays on the screen.
    const canvasElement = await mount(overlayFrame(JUST_WON_WINNIE, "busy", () => ({
      page: 0,
      turn: 0,
      fill: { from: 0.4, ms: 0 },
      stamp: { id: JUST_WON_ID, phase: "show", until: 0 },
    }), {}, "en", sized({ width: 540 })), { ...OVERLAY_MOUNT, motion: MOTION });
    const box = await cardBox(canvasElement);
    expect(box.width).toBe(540);
    const stamp = canvasElement.querySelector<HTMLElement>("[data-won-stamp]")!;
    await Promise.all(stamp.getAnimations().map(a => a.finished));
    expect(stamp.offsetWidth).toBeLessThanOrEqual(540);
    insideSource(stamp);
    await picture(canvasElement);
  });
});
