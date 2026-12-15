import type { OverlayPlacement, OverlaySettings } from "../../../shared/schemas/overlay-settings";
import { within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { mount } from "../support/mount";
import { dots, enteredCard, gamesOnShow, picture } from "../support/overlay-checks";
import { COMPLETE_OVERLAY_WINNIE, JUST_WON_ID, JUST_WON_WINNIE, LOSSES_OVERLAY_WINNIE, OVERLAY_MOUNT, overlayFrame, PAGES_WINNIE, SINGLE_PAGE_WINNIE } from "../support/overlay-frame";
import { speaking } from "../support/words";

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001, reducedIsCalm: true };

// Where the Overlay sits and how big it is (#690, spec #477 stories 30 to 33, 37 and 38; frame 29c): a 1920 × 1080
// browser source over the busy stand-in, light and Broadcast whatever the variant says, with the Owner's placement, width
// and size. A corner card keeps the 48 px safe margin to its two edges and grows from its corner; the sidebar runs from
// 48 px below the top to 48 px above the bottom. A size scales the whole card, and the margin stays 48 px.

/** The source's edges less the 48 px safe margin. */
const SAFE = {
  left: 48,
  top: 48,
  right: 1920 - 48,
  bottom: 1080 - 48,
};

/**
 * The Overlay's settings with a placement, width and size of their own.
 * @param settings what differs from the defaults
 * @returns the settings
 */
function placed(settings: Partial<OverlaySettings>): OverlaySettings {
  return {
    ...OVERLAY_SETTINGS_DEFAULTS,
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
 * A test of a corner card at the default width and size.
 * @param name the test's name
 * @param placement the corner
 * @param edges the two edges it keeps the safe margin to
 */
function corner(name: string, placement: OverlayPlacement, edges: ("left" | "top" | "right" | "bottom")[]) {
  it(name, async () => {
    const canvasElement = await mount(overlayFrame(SINGLE_PAGE_WINNIE, "busy", undefined, {}, "en", placed({ placement })), { ...OVERLAY_MOUNT, motion: MOTION });
    const box = await cardBox(canvasElement);
    expect(box.width).toBe(660);
    for (const edge of edges)
      expect(box[edge]).toBe(SAFE[edge]);
    await picture(canvasElement);
  });
}

/**
 * Checks that every row on show takes two lines, as the sidebar's do: the game, then its pills and its timer under it.
 * @param canvasElement the part's container
 */
function rowsOnTwoLines(canvasElement: HTMLElement) {
  const rows = [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-row]"),
  ];
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    const game = row.querySelector<HTMLElement>("[data-row-game]")!.getBoundingClientRect();
    const end = row.querySelector<HTMLElement>("[data-row-end]")!.getBoundingClientRect();
    const time = row.querySelector<HTMLElement>("[data-row-time]")?.getBoundingClientRect();
    expect(end.top).toBeGreaterThanOrEqual(game.bottom);
    // The pills start the line under the game, the timer, if shown, ends it.
    expect(end.left).toBeCloseTo(game.left, 0);
    if (time) {
      expect(time.top).toBeGreaterThanOrEqual(game.bottom);
      expect(time.right).toBeGreaterThan(game.right - 1);
    }
  }
}

/**
 * Checks the sidebar's header holds the Winnie's name and its progress, and nothing that names its Owner (story 33).
 * @param canvasElement the part's container
 * @param name the Winnie's name
 * @param progress the progress pill's words
 */
function headerWithoutOwner(canvasElement: HTMLElement, name: string, progress: string) {
  const heading = within(canvasElement).getByRole("heading", { level: 1 });
  expect(heading).toHaveTextContent(name);
  const words = (text: string) => text.replace(/\s+/g, "");
  expect(words(heading.parentElement!.textContent!)).toBe(words(`${name}${progress}`));
}

/**
 * A test of the card at a width, in a corner or the sidebar.
 * @param name the test's name
 * @param settings the placement and the width
 * @param width the card's width in px
 */
function wide(name: string, settings: Pick<OverlaySettings, "placement" | "width">, width: number) {
  it(name, async () => {
    const canvasElement = await mount(overlayFrame(SINGLE_PAGE_WINNIE, "busy", undefined, {}, "en", placed(settings)), { ...OVERLAY_MOUNT, motion: MOTION });
    const box = await cardBox(canvasElement);
    expect(box.width).toBe(width);
    expect(box.right).toBe(SAFE.right);
    expect(box.bottom).toBe(SAFE.bottom);
    await picture(canvasElement);
  });
}

/**
 * A test of the default corner card at a size: every length times its factor, the safe margin still 48 px.
 * @param name the test's name
 * @param size the size
 * @param scale its factor
 */
function sized(name: string, size: OverlaySettings["size"], scale: number) {
  it(name, async () => {
    const canvasElement = await mount(overlayFrame(PAGES_WINNIE, "busy", undefined, {}, "en", placed({ size })), { ...OVERLAY_MOUNT, motion: MOTION });
    const box = await cardBox(canvasElement);
    expect(box.width).toBeCloseTo(660 * scale, 0);
    expect(box.right).toBeCloseTo(SAFE.right, 0);
    expect(box.bottom).toBeCloseTo(SAFE.bottom, 0);
    // Proportions hold: the Total Timer's well and a row grow by the same factor (at M 96 and 66 px).
    const well = canvasElement.querySelector<HTMLElement>("[data-pose=\"card-enter\"] > :nth-child(2)")!;
    expect(well.getBoundingClientRect().height).toBeCloseTo(96 * scale, 0);
    const row = canvasElement.querySelector<HTMLElement>("[data-row]")!;
    expect(row.getBoundingClientRect().height).toBeCloseTo(66 * scale, 0);
    expect(box.top).toBeGreaterThanOrEqual(SAFE.top);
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

describe("Overlay/Placement and size", {
  tags: ["frame:broadcast"],
}, () => {
  corner("bottom right (default)", "bottom-right", ["right", "bottom"]);

  corner("bottom left", "bottom-left", ["left", "bottom"]);

  corner("top right", "top-right", ["right", "top"]);

  corner("top left", "top-left", ["left", "top"]);

  it("sidebar left", async () => {
    // Frame 18b's page while the Winnie tracks Losses: every row has a pill on its second line.
    const canvasElement = await mount(overlayFrame(LOSSES_OVERLAY_WINNIE, "busy", undefined, {}, "en", placed({ placement: "sidebar-left" })), { ...OVERLAY_MOUNT, motion: MOTION });
    const box = await cardBox(canvasElement);
    expect(box.width).toBe(520);
    expect(box.left).toBe(SAFE.left);
    expect(box.top).toBe(SAFE.top);
    expect(box.bottom).toBe(SAFE.bottom);
    const card = canvasElement.querySelector<HTMLElement>("[data-pose=\"card-enter\"]")!.getBoundingClientRect();
    expect(card.height).toBe(box.height);
    rowsOnTwoLines(canvasElement);
    headerWithoutOwner(canvasElement, LOSSES_OVERLAY_WINNIE.name, speaking("en")("overlay.wonCount", { won: 3, total: 5 }));
    await picture(canvasElement);
  });

  it("sidebar right, two pages", async () => {
    // Frame 18c's Winnie, 8 Challenges on two pages: the dots sit at the sidebar's foot.
    const canvasElement = await mount(overlayFrame(PAGES_WINNIE, "busy", undefined, {}, "en", placed({ placement: "sidebar-right" })), { ...OVERLAY_MOUNT, motion: MOTION });
    const box = await cardBox(canvasElement);
    expect(box.width).toBe(520);
    expect(box.right).toBe(SAFE.right);
    expect(box.top).toBe(SAFE.top);
    expect(box.bottom).toBe(SAFE.bottom);
    expect(dots(canvasElement)).toEqual({ count: 2, active: 0 });
    const foot = canvasElement.querySelector<HTMLElement>("[data-page-dots]")!.getBoundingClientRect();
    // The card's 22 px padding under the dots.
    expect(foot.bottom).toBeCloseTo(SAFE.bottom - 22, 0);
    rowsOnTwoLines(canvasElement);
    expect(gamesOnShow(canvasElement)).toHaveLength(4);
    await picture(canvasElement);
  });

  wide("corner, narrow", { placement: "bottom-right", width: "narrow" }, 540);

  wide("corner, wide", { placement: "bottom-right", width: "wide" }, 800);

  wide("sidebar, narrow", { placement: "sidebar-right", width: "narrow" }, 440);

  wide("sidebar, wide", { placement: "sidebar-right", width: "wide" }, 620);

  sized("size S", "s", 0.8);

  sized("size XL", "xl", 1.4);

  it("top left, Complete", async () => {
    // The source has no room above a top corner's card: the Complete banner hangs below it.
    const canvasElement = await mount(overlayFrame(COMPLETE_OVERLAY_WINNIE, "busy", undefined, {}, "en", placed({ placement: "top-left" })), { ...OVERLAY_MOUNT, motion: MOTION });
    const box = await cardBox(canvasElement);
    expect(box.top).toBe(SAFE.top);
    const banner = canvasElement.querySelector<HTMLElement>("[data-complete-banner]")!;
    await Promise.all(banner.getAnimations().map(a => a.finished));
    expect(banner.getBoundingClientRect().top).toBeGreaterThan(box.bottom);
    insideSource(banner);
    await picture(canvasElement);
  });

  it("sidebar left, narrow, a Challenge just Won", async () => {
    // The WON! stamp over a 440 px sidebar stays on the screen.
    const canvasElement = await mount(overlayFrame(JUST_WON_WINNIE, "busy", () => ({
      page: 0,
      turn: 0,
      fill: { from: 0.4, ms: 0 },
      stamp: { id: JUST_WON_ID, phase: "show", until: 0 },
    }), {}, "en", placed({ placement: "sidebar-left", width: "narrow" })), { ...OVERLAY_MOUNT, motion: MOTION });
    const box = await cardBox(canvasElement);
    expect(box.width).toBe(440);
    const stamp = canvasElement.querySelector<HTMLElement>("[data-won-stamp]")!;
    await Promise.all(stamp.getAnimations().map(a => a.finished));
    expect(stamp.offsetWidth).toBeLessThanOrEqual(440);
    insideSource(stamp);
    await picture(canvasElement);
  });

  it("sidebar right, Complete", async () => {
    // The sidebar runs the source's height: the Complete banner hangs over its top.
    const canvasElement = await mount(overlayFrame(COMPLETE_OVERLAY_WINNIE, "busy", undefined, {}, "en", placed({ placement: "sidebar-right" })), { ...OVERLAY_MOUNT, motion: MOTION });
    await cardBox(canvasElement);
    const banner = canvasElement.querySelector<HTMLElement>("[data-complete-banner]")!;
    await Promise.all(banner.getAnimations().map(a => a.finished));
    insideSource(banner);
    await picture(canvasElement);
  });

  it("sidebar left, no Faces and no Challenge Timers", async () => {
    // The rows keep their two lines: the game on its own, then the pills, from the row's left edge.
    const canvasElement = await mount(overlayFrame(LOSSES_OVERLAY_WINNIE, "busy", undefined, {}, "en", placed({
      placement: "sidebar-left",
      showFaces: false,
      showTimers: false,
    })), { ...OVERLAY_MOUNT, motion: MOTION });
    await cardBox(canvasElement);
    expect(canvasElement.querySelector("[data-row-time]")).toBeNull();
    rowsOnTwoLines(canvasElement);
    await picture(canvasElement);
  });
});
