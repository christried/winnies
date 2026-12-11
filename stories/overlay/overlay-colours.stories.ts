import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { OverlaySettings } from "../../shared/schemas/overlay-settings";
import { expect, waitFor } from "storybook/test";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../shared/schemas/overlay-settings";
import { withMotionSurface } from "../support/motion-surface";
import { picture, restingCard } from "../support/overlay-checks";
import { LOSSES_OVERLAY_WINNIE, OVERLAY_GLOBALS, overlayFrame } from "../support/overlay-frame";

// The Overlay's background and colours by its Owner's settings (#692, spec #477 stories 41–47; frames 29b and 29d): a
// 1920 × 1080 browser source with the light card, the dark card with its outer ring over very dark footage,
// transparent with outlined text over very bright footage, the light and the dark card at 60 %, an own accent, and the
// light card on a page whose theme is dark. The card's colours come from its Background, never from the page's theme.
// Frame 18b's Winnie with Losses: Elden Ring running, two Won, a Counter, the Losses' pill.

const meta = {
  title: "Overlay/Background and colours",
  tags: ["frame:broadcast"],
  decorators: [withMotionSurface],
  globals: OVERLAY_GLOBALS,
  parameters: {
    motion: { rate: 0.000001, reducedIsCalm: true },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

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
 * The parts of the card a play reads.
 * @param canvasElement the story's canvas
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

export const LightCard: Story = {
  name: "Light card",
  render: overlayFrame(LOSSES_OVERLAY_WINNIE, "bright"),
  async play({ canvasElement }) {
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
  },
};

export const DarkCard: Story = {
  name: "Dark card, its ring over dark footage",
  render: overlayFrame(LOSSES_OVERLAY_WINNIE, "dark", undefined, {}, "en", settings({ background: "dark" })),
  async play({ canvasElement }) {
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
  },
};

export const Transparent: Story = {
  name: "Transparent, outlined text over bright footage",
  render: overlayFrame(LOSSES_OVERLAY_WINNIE, "bright", undefined, {}, "en", settings({ background: "transparent", opacity: 60 })),
  async play({ canvasElement }) {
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
  },
};

export const LightAt60: Story = {
  name: "Light card at 60 %",
  render: overlayFrame(LOSSES_OVERLAY_WINNIE, "busy", undefined, {}, "en", settings({ opacity: 60 })),
  async play({ canvasElement }) {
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
  },
};

export const DarkAt60: Story = {
  name: "Dark card at 60 %",
  render: overlayFrame(LOSSES_OVERLAY_WINNIE, "busy", undefined, {}, "en", settings({ background: "dark", opacity: 60 })),
  async play({ canvasElement }) {
    await restingCard(canvasElement);
    const { plate, name } = parts(canvasElement);
    const [r, g, b, a] = channels(getComputedStyle(plate).backgroundColor);
    expect([r, g, b]).toEqual([53, 34, 48]);
    expect(a).toBeCloseTo(0.6, 2);
    expect(getComputedStyle(name).webkitTextStrokeColor).toBe("rgb(53, 34, 48)");
    await picture(canvasElement);
  },
};

export const OwnAccent: Story = {
  name: "An own accent, violet, in the Sky palette",
  render: overlayFrame(LOSSES_OVERLAY_WINNIE, "busy", undefined, {}, "en", settings({ palette: "sky", accent: "#7C3AED" })),
  async play({ canvasElement }) {
    await restingCard(canvasElement);
    const { frame, plate, running, progress } = parts(canvasElement);
    expect(frame.dataset.ovPalette).toBe("sky");
    expect(channels(getComputedStyle(plate).backgroundColor)).toEqual([245, 250, 255, 1]);
    // The running ring as picked; the progress deepened until its white ink reads at 7:1.
    expect(getComputedStyle(running).boxShadow).toContain("rgb(124, 58, 237) 0px 0px 0px 3px");
    expect(channels(getComputedStyle(progress).backgroundColor)).toEqual([108, 50, 206, 1]);
    expect(getComputedStyle(progress).color).toBe("rgb(255, 255, 255)");
    // The Total Timer's disc and the running badge take the accent too.
    expect(channels(getComputedStyle(frame.querySelector("[data-disc]")!).backgroundColor)).toEqual([124, 58, 237, 1]);
    expect(channels(getComputedStyle(running.querySelector("[data-badge]")!).backgroundColor)).toEqual([124, 58, 237, 1]);
    await picture(canvasElement);
  },
};

export const PageInDark: Story = {
  name: "Light card on a page in dark",
  // The settings page follows its Owner's dark Preference; the Overlay in its preview does not (story 47).
  globals: { ...OVERLAY_GLOBALS, theme: "dark" },
  render: overlayFrame(LOSSES_OVERLAY_WINNIE, "busy"),
  async play({ canvasElement }) {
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
  },
};
