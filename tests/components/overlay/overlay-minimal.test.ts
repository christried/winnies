import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { MotionParameters } from "../support/motion-surface";
import type { OverlayFramePaging } from "../support/overlay-frame";
import { waitFor, within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { ref } from "vue";
import { overlayMotion } from "../../../app/utils/overlay-look/motion";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { expectMinimal, MINIMAL_GLOBALS, stateMarksOf } from "../support/minimal";
import { isLoop, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { gamesOnShow, picture, restingCard } from "../support/overlay-checks";
import {
  COMPLETE_OVERLAY_WINNIE,
  JUST_WON_ID,
  JUST_WON_SINGLE_PAGE_WINNIE,
  LOSSES_OVERLAY_WINNIE,
  OVERLAY_MOUNT,
  overlayFrame,
  overlayGoneFrame,
  PAGES_WINNIE,
  STAMP_WAITING,
  stampPhase,
} from "../support/overlay-frame";
import { ownPaletteRgb } from "../support/own-palette";
import { step } from "../support/step";
import { speaking } from "../support/words";

/** How every test here mounts: the Overlay's source, light, in Minimal whatever the variant's Look. */
const MINIMAL_MOUNT = {
  ...OVERLAY_MOUNT,
  globals: {
    ...OVERLAY_MOUNT.globals,
    ...MINIMAL_GLOBALS,
  },
};

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001, reducedIsCalm: true };

// The Overlay in its Minimal Look (spec #653 stories 39–52, #720; frame 26j): a 1920 × 1080 browser source at `source`
// size. The card's 2px keyline and no lip, the dark card's outer ring, transparent with no plate; the Winnies palette's
// own Minimal card, another palette and Own keeping their colours; Full's rising pages and Calm's fade; a Won's green ring with no
// stamp; Complete's pill and line with no banner; Gone's plain card. No Faces, no Winniebert and no confetti, though the
// Owner's switches for them are on.

/**
 * The Owner's settings in Minimal, with every part Minimal leaves out switched on.
 * @param changes what else the Owner chose
 * @returns the settings
 */
function minimal(changes: Partial<OverlaySettings> = {}): OverlaySettings {
  return {
    ...OVERLAY_SETTINGS_DEFAULTS,
    showFaces: true,
    showWinniebert: true,
    confetti: true,
    look: "minimal",
    ...changes,
  };
}

/**
 * The surface's parameters for some settings: the meta's, and their motion attributes on the surface's root.
 * @param settings the Owner's settings
 * @returns the surface's parameters
 */
function surface(settings: OverlaySettings): MotionParameters {
  return {
    rate: 0.000001,
    reducedIsCalm: true,
    rootAttrs: {
      ...overlayMotion({ ...settings, confetti: false }),
    },
  };
}

/**
 * A computed colour as `rgb()`, whichever notation the browser answers in (`color(srgb)` for a `color-mix()`).
 * @param css the computed colour
 * @returns the colour as `rgb(r, g, b)`, or with its alpha as `rgba()`
 */
function rgb(css: string): string {
  const srgb = css.match(/^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)$/);
  if (!srgb)
    return css;
  const [r, g, b] = [srgb[1], srgb[2], srgb[3]].map(c => Math.round(Number(c) * 255));
  return srgb[4]
    ? `rgba(${r}, ${g}, ${b}, ${srgb[4]})`
    : `rgb(${r}, ${g}, ${b})`;
}

/**
 * The card's parts a test reads.
 * @param canvasElement the part's container
 * @returns the frame, its plate and the name
 */
function parts(canvasElement: HTMLElement) {
  const frame = canvasElement.querySelector<HTMLElement>("[data-overlay-card]")!;
  return {
    frame,
    plate: frame.querySelector<HTMLElement>("[data-ov-plate]")!,
    name: frame.querySelector<HTMLElement>("h1")!,
  };
}

/**
 * Checks what Minimal never draws on the Overlay: no Face, no Winniebert, no stamp, no banner, no sparkle, no glow.
 * @param canvasElement the part's container
 */
function expectNoKawaii(canvasElement: HTMLElement) {
  expectMinimal(canvasElement);
  for (const part of [
    "[data-won-stamp]",
    "[data-complete-banner]",
    "[data-sparkle]",
    "[data-complete-glow]",
    "[data-ring]",
  ])
    expect(canvasElement.querySelectorAll(part), part).toHaveLength(0);
}

/** The paging tests' pages, which they turn. */
const pages = ref<OverlayFramePaging>({ page: 0, turn: 0, fill: null });

/**
 * Turns to the second page and waits for its first row.
 * @param canvasElement the part's container
 * @returns the rows that left and the rows that came
 */
async function turnPage(canvasElement: HTMLElement) {
  const first = gamesOnShow(canvasElement);
  const leaving = canvasElement.querySelector<HTMLElement>("[data-row]")!;
  pages.value = {
    page: 1,
    turn: 1,
    fill: { from: 0, ms: 0 },
  };
  await waitFor(() => expect(leaving.getAnimations().filter(a => !isLoop(a))).toHaveLength(1));
  const out = leaving.getAnimations()[0]!;
  await waitFor(() => expect(gamesOnShow(canvasElement)).not.toEqual(first));
  const arriving = [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-row]"),
  ];
  return { out, arriving };
}

/**
 * The properties an animation's keyframes set.
 * @param a the animation
 * @returns their names
 */
function animated(a: Animation): string[] {
  return [
    ...new Set((a.effect as KeyframeEffect).getKeyframes().flatMap(k => Object.keys(k).filter(key => ![
      "offset",
      "computedOffset",
      "easing",
      "composite",
    ].includes(key)))),
  ];
}

/**
 * A paging test's frame.
 * @param settings the Owner's settings
 * @returns the render function
 */
function pagingFrame(settings: OverlaySettings) {
  return () => {
    pages.value = {
      page: 0,
      turn: 0,
      fill: { from: 0, ms: 0 },
    };
    return overlayFrame(PAGES_WINNIE, "busy", () => pages.value, {}, "en", settings)();
  };
}

/** The Won test's pages and stamp. */
const stampPaging = ref<OverlayFramePaging>(STAMP_WAITING);

describe("Overlay/Minimal", {
  tags: ["frame:broadcast", "look:minimal"],
}, () => {
  it("minimal, light card", async () => {
    const canvasElement = await mount(overlayFrame(LOSSES_OVERLAY_WINNIE, "bright", undefined, {}, "en", minimal()), { ...MINIMAL_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    expectNoKawaii(canvasElement);
    const { plate, name } = parts(canvasElement);
    // The Winnies palette's own Minimal card: white, Minimal's ink, a 2px keyline and no lip.
    expect(rgb(getComputedStyle(plate).backgroundColor)).toBe("rgb(255, 255, 255)");
    expect(getComputedStyle(name).color).toBe("rgb(31, 28, 27)");
    expect(getComputedStyle(plate).boxShadow).toBe("rgb(31, 28, 27) 0px 0px 0px 2px, rgba(31, 28, 27, 0.3) 0px 16px 32px 0px");
    // Rows of 12px with a 1px line; the running one its 3px ring, and its mark before the game in the Face's place.
    const running = canvasElement.querySelector<HTMLElement>("[data-row][data-state=\"running\"]")!;
    expect(getComputedStyle(running).borderRadius).toBe("12px");
    expect(getComputedStyle(running).boxShadow).toBe("rgb(179, 74, 116) 0px 0px 0px 3px");
    // Elden Ring running and three Won (Super Mario 64 past its Target): a mark before each, none before the open one.
    expect(stateMarksOf(canvasElement)).toEqual(["running", "won", "won", "won"]);
    // The font stays the Streamer's: Mochiy Pop One, the default, not Minimal's Lexend.
    expect(getComputedStyle(name).fontFamily).toContain("Mochiy Pop One");
    await picture(canvasElement);
  });

  it("minimal, dark card with its ring", async () => {
    const canvasElement = await mount(overlayFrame(LOSSES_OVERLAY_WINNIE, "dark", undefined, {}, "en", minimal({ background: "dark" })), { ...MINIMAL_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    expectNoKawaii(canvasElement);
    const { plate, name } = parts(canvasElement);
    expect(rgb(getComputedStyle(plate).backgroundColor)).toBe("rgb(30, 29, 28)");
    expect(getComputedStyle(name).color).toBe("rgb(244, 242, 240)");
    // The black keyline, and outside it the outer ring that holds on very dark footage.
    expect(getComputedStyle(plate).boxShadow).toContain("rgb(0, 0, 0) 0px 0px 0px 2px");
    expect(getComputedStyle(plate).boxShadow).toContain("rgb(140, 133, 128) 0px 0px 0px 5px");
    await picture(canvasElement);
  });

  it("minimal, transparent", async () => {
    const canvasElement = await mount(overlayFrame(LOSSES_OVERLAY_WINNIE, "bright", undefined, {}, "en", minimal({ background: "transparent" })), { ...MINIMAL_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    expectNoKawaii(canvasElement);
    const { plate, name } = parts(canvasElement);
    expect(getComputedStyle(plate).boxShadow).toBe("none");
    expect(getComputedStyle(name).color).toBe("rgb(255, 255, 255)");
    await picture(canvasElement);
  });

  it("minimal, light card at 60 %", async () => {
    const canvasElement = await mount(overlayFrame(LOSSES_OVERLAY_WINNIE, "busy", undefined, {}, "en", minimal({ opacity: 60 })), { ...MINIMAL_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    const { plate } = parts(canvasElement);
    expect(rgb(getComputedStyle(plate).backgroundColor)).toBe("rgba(255, 255, 255, 0.6)");
    await picture(canvasElement);
  });

  it("minimal, the Sky palette keeps its colours", async () => {
    const canvasElement = await mount(overlayFrame(LOSSES_OVERLAY_WINNIE, "bright", undefined, {}, "en", minimal({ palette: "sky", font: "lexend" })), { ...MINIMAL_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    expectNoKawaii(canvasElement);
    const { plate, name } = parts(canvasElement);
    // Sky's light card and ink; only the material is Minimal's.
    expect(rgb(getComputedStyle(plate).backgroundColor)).toBe("rgb(245, 250, 255)");
    expect(getComputedStyle(name).color).toBe("rgb(20, 50, 74)");
    expect(getComputedStyle(plate).boxShadow).toContain("rgb(20, 50, 74) 0px 0px 0px 2px");
    await picture(canvasElement);
  });

  it("minimal, the Own palette", async () => {
    // Own (#829, spec #807 story 20): Minimal draws the palette of the Streamer's colour as Kawaii does.
    const canvasElement = await mount(overlayFrame(LOSSES_OVERLAY_WINNIE, "bright", undefined, {}, "en", minimal({ palette: "own", colour: "#22C55E" })), { ...MINIMAL_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    expectNoKawaii(canvasElement);
    const { plate, name } = parts(canvasElement);
    const own = ownPaletteRgb("#22C55E", "light");
    expect(rgb(getComputedStyle(plate).backgroundColor)).toBe(own.card);
    expect(getComputedStyle(name).color).toBe(own.ink);
    expect(getComputedStyle(plate).boxShadow).toContain(`${own.ink} 0px 0px 0px 2px`);
    const running = canvasElement.querySelector<HTMLElement>("[data-row][data-state=\"running\"]")!;
    expect(getComputedStyle(running).boxShadow).toBe(`${own.ring} 0px 0px 0px 3px`);
    await picture(canvasElement);
  });

  it("minimal, Full: the next page rises", async () => {
    const canvasElement = await mount(pagingFrame(minimal()), {
      ...MINIMAL_MOUNT,
      motion: surface(minimal()),
    });
    await restingCard(canvasElement);
    await step("the rows on show fade out, the next ones rise 12px and fade in, 20 ms apart", () => withMotion("full", async () => {
      const { out, arriving } = await turnPage(canvasElement);
      expect(animated(out)).toEqual(["opacity"]);
      const rises = arriving.map(row => row.getAnimations().find(a => !isLoop(a))!);
      expect((rises[0]!.effect as KeyframeEffect).getKeyframes()[0]!.transform).toBe("translateY(12px)");
      expect(rises[0]!.effect!.getComputedTiming().duration).toBe(240);
      expect(rises[1]!.effect!.getTiming().delay).toBe(20);
      await Promise.all(rises.map(a => a.finished.catch(() => {})));
    }));
    await picture(canvasElement);
  });

  it("minimal, Calm: the next page fades", async () => {
    const canvasElement = await mount(pagingFrame(minimal({ motion: "calm" })), {
      ...MINIMAL_MOUNT,
      motion: surface(minimal({ motion: "calm" })),
    });
    await restingCard(canvasElement);
    await step("the rows fade out and in, and nothing moves", () => withMotion("full", async () => {
      const { out, arriving } = await turnPage(canvasElement);
      expect(animated(out)).toEqual(["opacity"]);
      for (const row of arriving) {
        const fade = row.getAnimations().find(a => !isLoop(a))!;
        expect(animated(fade)).toEqual(["opacity"]);
      }
      await Promise.all(arriving.flatMap(row => row.getAnimations()).map(a => a.finished.catch(() => {})));
    }));
    await picture(canvasElement);
  });

  it("minimal, Won: the row's green ring, no stamp", async () => {
    stampPaging.value = STAMP_WAITING;
    const canvasElement = await mount(overlayFrame(JUST_WON_SINGLE_PAGE_WINNIE, "busy", () => stampPaging.value, {}, "en", minimal()), { ...MINIMAL_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    const row = () => canvasElement.querySelector<HTMLElement>(`[data-row="${JUST_WON_ID}"]`)!;
    stampPhase(stampPaging, "show");
    await waitFor(() => expect(row()).toHaveAttribute("data-just-won"));
    expectNoKawaii(canvasElement);
    await waitFor(() => expect(getComputedStyle(row()).boxShadow).toBe("rgb(79, 138, 97) 0px 0px 0px 3px"));
    stampPhase(stampPaging, null);
    await waitFor(() => expect(row()).not.toHaveAttribute("data-just-won"));
    await picture(canvasElement);
  });

  it("minimal, Complete", async () => {
    const canvasElement = await mount(overlayFrame(COMPLETE_OVERLAY_WINNIE, "busy", undefined, {}, "en", minimal()), { ...MINIMAL_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    expectNoKawaii(canvasElement);
    const canvas = within(canvasElement);
    // The pill reads Complete!, and the banner's line sits under the header.
    expect(canvasElement.querySelector("[data-won-pill]")).toHaveTextContent(speaking("en")("overlay.complete.title"));
    const line = canvasElement.querySelector<HTMLElement>("[data-complete-line]")!;
    expect(line).toBeVisible();
    expect(line).toHaveTextContent("8 / 8");
    expect(canvas.getByRole("heading", { level: 1 })).toBeVisible();
    await picture(canvasElement);
  });

  it("minimal, Gone", async () => {
    const canvasElement = await mount(overlayGoneFrame("busy"), { ...MINIMAL_MOUNT, motion: MOTION });
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByRole("heading", { name: "This Winnie doesn’t exist (anymore)." })).toBeVisible());
    // The plain card: no disc that jellies, no letters that wave.
    expect(canvasElement.querySelector("[data-gone-disc]")).toBeNull();
    expect(canvasElement.querySelector("[data-anymore]")).toBeNull();
    expect(canvas.getByText("Streamer: paste a fresh Overlay link into OBS.")).toBeVisible();
    await picture(canvasElement);
  });
});
