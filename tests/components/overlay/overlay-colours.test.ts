import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import { waitFor } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { mount } from "../support/mount";
import { picture, restingCard } from "../support/overlay-checks";
import { LOSSES_OVERLAY_WINNIE, OVERLAY_MOUNT, overlayFrame } from "../support/overlay-frame";
import { ownPaletteRgb } from "../support/own-palette";

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001, reducedIsCalm: true };

// The Overlay's background and colours by its Owner's settings (#692, spec #477 stories 41–47; frames 29b and 29d): a
// 1920 × 1080 browser source with the light card, the dark card with its outer ring over very dark footage,
// transparent with outlined text over very bright footage, the light and the dark card at 60 %, the Own palette from a
// colour (#829) on each, and the light card on a page whose theme is dark. The card's colours come from its Background, never from the page's theme.
// Frame 18b's Winnie with Losses: Elden Ring running, two Won, a Counter, the Losses' pill.

/**
 * The Owner's settings: today's, with some changed.
 * @param changes what the Owner chose
 * @returns the settings
 */
function settings(changes: Partial<OverlaySettings>): OverlaySettings {
  return {
    ...OVERLAY_SETTINGS_DEFAULTS,
    ...changes,
  };
}

/**
 * A computed colour as its four channels, whichever notation the browser answers in (`rgb()`, `rgba()`, or `color(srgb)`
 * for a `color-mix()`).
 * @param css the computed colour
 * @returns red, green and blue 0–255, and alpha 0–1
 */
function channels(css: string): [number, number, number, number] {
  const srgb = css.match(/^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)$/);
  if (srgb) {
    return [
      Math.round(Number(srgb[1]) * 255),
      Math.round(Number(srgb[2]) * 255),
      Math.round(Number(srgb[3]) * 255),
      Number(srgb[4] ?? 1),
    ];
  }
  const rgb = css.match(/^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/);
  expect(rgb, css).not.toBeNull();
  return [
    Number(rgb![1]),
    Number(rgb![2]),
    Number(rgb![3]),
    Number(rgb![4] ?? 1),
  ];
}

/**
 * The parts of the card a test reads.
 * @param canvasElement the part's container
 * @returns the frame, its plate, the name, the running row and the progress pill
 */
function parts(canvasElement: HTMLElement) {
  const frame = canvasElement.querySelector<HTMLElement>("[data-overlay-card]")!;
  return {
    frame,
    plate: frame.querySelector<HTMLElement>("[data-ov-plate]")!,
    name: frame.querySelector<HTMLElement>("h1")!,
    running: frame.querySelector<HTMLElement>("[data-row][data-state=\"running\"]")!,
    progress: frame.querySelector<HTMLElement>("[data-won-pill]")!,
    losses: frame.querySelector<HTMLElement>("[data-losses-pill]")!,
  };
}

/** The light card's plate and ink in the Winnies palette: today's. */
const LIGHT_PLATE = [255, 248, 251, 1];
const LIGHT_INK = "rgb(74, 43, 58)";

describe("Overlay/Background and colours", {
  tags: ["frame:broadcast"],
}, () => {
  it("light card", async () => {
    const canvasElement = await mount(overlayFrame(LOSSES_OVERLAY_WINNIE, "bright"), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    const { frame, plate, name, losses } = parts(canvasElement);
    expect(frame.dataset.theme).toBe("light");
    expect(channels(getComputedStyle(plate).backgroundColor)).toEqual(LIGHT_PLATE);
    expect(getComputedStyle(name).color).toBe(LIGHT_INK);
    // Today's Cocoa keyline, 5px, and the Bubblegum lip.
    expect(getComputedStyle(plate).boxShadow).toContain("rgb(74, 43, 58) 0px 0px 0px 5px");
    // The Losses' number in the Overlay's own ink, which reads at 7:1 on its pill.
    expect(getComputedStyle(losses).color).toBe("rgb(128, 16, 63)");
    await picture(canvasElement);
  });

  it("dark card, its ring over dark footage", async () => {
    const canvasElement = await mount(overlayFrame(LOSSES_OVERLAY_WINNIE, "dark", undefined, {}, "en", settings({ background: "dark" })), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    const { frame, plate, name } = parts(canvasElement);
    expect(frame.dataset.theme).toBe("dark");
    expect(channels(getComputedStyle(plate).backgroundColor)).toEqual([53, 34, 48, 1]);
    expect(getComputedStyle(name).color).toBe("rgb(255, 238, 245)");
    // The black keyline, and outside it the 5px ring in the palette's outer colour (Q7).
    const shadow = getComputedStyle(plate).boxShadow;
    expect(shadow).toContain("rgb(0, 0, 0) 0px 0px 0px 4px");
    expect(shadow).toContain("rgb(160, 120, 144) 0px 0px 0px 9px");
    await picture(canvasElement);
  });

  it("transparent, outlined text over bright footage", async () => {
    const canvasElement = await mount(overlayFrame(LOSSES_OVERLAY_WINNIE, "bright", undefined, {}, "en", settings({ background: "transparent", opacity: 60 })), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    const { frame, plate, name, running, progress } = parts(canvasElement);
    expect(frame.dataset.theme).toBe("dark");
    // No plate on the card, the rows or the Total Timer's well, and no opacity to set.
    expect(channels(getComputedStyle(plate).backgroundColor)[3]).toBe(0);
    expect(getComputedStyle(plate).boxShadow).toBe("none");
    for (const row of frame.querySelectorAll<HTMLElement>("[data-row]"))
      expect(channels(getComputedStyle(row).backgroundColor)[3]).toBe(0);
    expect(channels(getComputedStyle(frame.querySelector("[data-variant=\"overlay\"]")!).backgroundColor)[3]).toBe(0);
    // White text with its 7px cocoa outline.
    expect(getComputedStyle(name).color).toBe("rgb(255, 255, 255)");
    expect(getComputedStyle(name).webkitTextStrokeWidth).toBe("7px");
    expect(getComputedStyle(name).webkitTextStrokeColor).toBe("rgb(26, 15, 23)");
    // The running ring (the dark column's) and the pills keep their fills, and the pills' words have no outline.
    expect(getComputedStyle(running).boxShadow).toContain("rgb(255, 111, 174) 0px 0px 0px 4px");
    expect(channels(getComputedStyle(progress).backgroundColor)).toEqual([155, 227, 180, 1]);
    expect(getComputedStyle(progress).webkitTextStrokeWidth).toBe("0px");
    await picture(canvasElement);
  });

  it("light card at 60 %", async () => {
    const canvasElement = await mount(overlayFrame(LOSSES_OVERLAY_WINNIE, "busy", undefined, {}, "en", settings({ opacity: 60 })), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    const { plate, name, running } = parts(canvasElement);
    // Only the plate lets the game through; its keyline and the rows stay solid.
    const [r, g, b, a] = channels(getComputedStyle(plate).backgroundColor);
    expect([r, g, b]).toEqual(LIGHT_PLATE.slice(0, 3));
    expect(a).toBeCloseTo(0.6, 2);
    expect(getComputedStyle(plate).boxShadow).toContain("rgb(74, 43, 58) 0px 0px 0px 5px");
    expect(channels(getComputedStyle(running).backgroundColor)[3]).toBe(1);
    // The name keeps 7:1 with a 6px halo in the plate's own colour.
    expect(getComputedStyle(name).webkitTextStrokeWidth).toBe("6px");
    expect(getComputedStyle(name).webkitTextStrokeColor).toBe("rgb(255, 248, 251)");
    await picture(canvasElement);
  });

  it("dark card at 60 %", async () => {
    const canvasElement = await mount(overlayFrame(LOSSES_OVERLAY_WINNIE, "busy", undefined, {}, "en", settings({ background: "dark", opacity: 60 })), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    const { plate, name } = parts(canvasElement);
    const [r, g, b, a] = channels(getComputedStyle(plate).backgroundColor);
    expect([r, g, b]).toEqual([53, 34, 48]);
    expect(a).toBeCloseTo(0.6, 2);
    expect(getComputedStyle(name).webkitTextStrokeColor).toBe("rgb(53, 34, 48)");
    await picture(canvasElement);
  });

  it("own, from violet", async () => {
    // Own (#829, spec #807): the whole card from the Streamer's colour, its light card's column.
    const canvasElement = await mount(overlayFrame(LOSSES_OVERLAY_WINNIE, "busy", undefined, {}, "en", settings({ palette: "own", colour: "#7C3AED" })), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    const { frame, plate, name, running, progress } = parts(canvasElement);
    const own = ownPaletteRgb("#7C3AED", "light");
    expect(frame.dataset.ovPalette).toBe("own");
    expect(channels(getComputedStyle(plate).backgroundColor)).toEqual(channels(own.card));
    expect(getComputedStyle(name).color).toBe(own.ink);
    expect(getComputedStyle(plate).boxShadow).toContain(`${own.ink} 0px 0px 0px 5px`);
    expect(getComputedStyle(plate).boxShadow).toContain(`${own.lip} 0px 13px 0px 1px`);
    // The running row, its ring, its badge and the Total Timer's disc; the progress pill with its ink.
    expect(getComputedStyle(running).backgroundColor).toBe(own.run);
    expect(getComputedStyle(running).boxShadow).toContain(`${own.ring} 0px 0px 0px 3px`);
    expect(getComputedStyle(running.querySelector("[data-badge]")!).backgroundColor).toBe(own.ring);
    expect(getComputedStyle(frame.querySelector("[data-disc]")!).backgroundColor).toBe(own.ring);
    expect(getComputedStyle(progress).backgroundColor).toBe(own.prog);
    expect(getComputedStyle(progress).color).toBe(own.progInk);
    await picture(canvasElement);
  });

  it("own, from turquoise, on the dark card", async () => {
    const canvasElement = await mount(overlayFrame(LOSSES_OVERLAY_WINNIE, "dark", undefined, {}, "en", settings({ palette: "own", colour: "#00D1E0", background: "dark" })), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    const { plate, name, running } = parts(canvasElement);
    const own = ownPaletteRgb("#00D1E0", "dark");
    expect(channels(getComputedStyle(plate).backgroundColor)).toEqual(channels(own.card));
    expect(getComputedStyle(name).color).toBe(own.ink);
    // Outside the black keyline, the outer ring in the palette's own colour (Q7).
    expect(getComputedStyle(plate).boxShadow).toContain(`${own.outer} 0px 0px 0px 9px`);
    expect(getComputedStyle(running).boxShadow).toContain(`${own.ring} 0px 0px 0px 3px`);
    await picture(canvasElement);
  });

  it("own, transparent: white text over the footage, the ring in the colour", async () => {
    const canvasElement = await mount(overlayFrame(LOSSES_OVERLAY_WINNIE, "bright", undefined, {}, "en", settings({ palette: "own", colour: "#FFC23D", background: "transparent" })), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    const { name, running, progress } = parts(canvasElement);
    const own = ownPaletteRgb("#FFC23D", "dark");
    expect(getComputedStyle(name).color).toBe("rgb(255, 255, 255)");
    expect(getComputedStyle(running).boxShadow).toContain(`${own.ring} 0px 0px 0px 4px`);
    expect(getComputedStyle(progress).backgroundColor).toBe(own.prog);
    await picture(canvasElement);
  });

  it("light card on a page in dark", async () => {
    // The settings page follows its Owner's dark Preference; the Overlay in its preview does not (story 47).
    const canvasElement = await mount(overlayFrame(LOSSES_OVERLAY_WINNIE, "busy"), {
      ...OVERLAY_MOUNT,
      globals: { theme: "dark" },
      motion: MOTION,
    });
    expect(document.documentElement.dataset.theme).toBe("dark");
    const { frame, plate, name, running } = parts(canvasElement);
    await waitFor(() => expect(getComputedStyle(plate).animationName).toBe("none"));
    expect(frame.dataset.theme).toBe("light");
    expect(channels(getComputedStyle(plate).backgroundColor)).toEqual(LIGHT_PLATE);
    expect(getComputedStyle(name).color).toBe(LIGHT_INK);
    expect(channels(getComputedStyle(running).backgroundColor)).toEqual([255, 210, 229, 1]);
    // A running Challenge's digits in today's running ink.
    expect(getComputedStyle(running.querySelector("[role=\"timer\"]")!).color).toBe("rgb(128, 16, 63)");
    await picture(canvasElement);
  });
});
