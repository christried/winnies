import type { OverlayFont, OverlaySettings } from "../../../shared/schemas/overlay-settings";
import { describe, expect, it } from "vitest";
import { OVERLAY_FONTS, OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { fontLook, OVERLAY_FONT_FACES, overlayFontStack } from "./font";

// The Overlay's font by its Owner's settings (#691, spec #477 stories 34 to 36; frame 29d, `02-tokens.md` "Overlay
// fonts"): one of twelve for the display face, Mochiy Pop One by default, each at its one weight; the Variants and
// other small text keep the body face.

function withFont(font: OverlayFont): OverlaySettings {
  return {
    ...OVERLAY_SETTINGS_DEFAULTS,
    font,
  };
}

describe("the Overlay's fonts", () => {
  it("are the hand-off's six and the six of #828, each at its one weight", () => {
    expect(OVERLAY_FONTS.map(font => OVERLAY_FONT_FACES[font])).toEqual([
      { family: "Mochiy Pop One", weight: 400 },
      { family: "Fredoka", weight: 600 },
      { family: "Baloo 2", weight: 700 },
      { family: "Nunito", weight: 800 },
      { family: "Lexend", weight: 600 },
      { family: "Atkinson Hyperlegible", weight: 700 },
      { family: "Inter", weight: 700 },
      { family: "Poppins", weight: 600 },
      { family: "Montserrat", weight: 700 },
      { family: "Rubik", weight: 600 },
      { family: "Outfit", weight: 600 },
      { family: "Space Grotesk", weight: 700 },
    ]);
  });
});

describe("fontLook", () => {
  it("leaves today's display face as it is for Mochiy Pop One, the default", () => {
    expect(OVERLAY_SETTINGS_DEFAULTS.font).toBe("mochiy");
    expect(fontLook(OVERLAY_SETTINGS_DEFAULTS)).toEqual({
      attrs: { "data-ov-font": "mochiy" },
      vars: {},
    });
  });

  it.each(OVERLAY_FONTS.filter(font => font !== "mochiy"))("sets %s as the display face, at its weight", (font) => {
    const { family, weight } = OVERLAY_FONT_FACES[font];
    const look = fontLook(withFont(font));
    expect(look.attrs).toEqual({ "data-ov-font": font });
    expect(look.vars["--font-weight-display"]).toBe(String(weight));
    expect(look.vars["--font-display"]!.startsWith(`'${family}', `)).toBe(true);
  });

  it.each(OVERLAY_FONTS.filter(font => font !== "mochiy"))("falls back from %s to M PLUS Rounded 1c, never to another of the twelve", (font) => {
    const stack = fontLook(withFont(font)).vars["--font-display"]!;
    expect(stack).toBe(`'${OVERLAY_FONT_FACES[font].family}', 'M PLUS Rounded 1c', ui-rounded, system-ui, sans-serif`);
  });

  it("leaves the body face alone, which the Variants keep", () => {
    for (const font of OVERLAY_FONTS)
      expect(Object.keys(fontLook(withFont(font)).vars)).not.toContain("--font-body");
  });
});

// The font stays the Streamer's in Minimal (spec #653 story 45; the product owner's answer to the hand-off's open
// question): Minimal's own Lexend on <html> never reaches the Overlay's display face.
describe("fontLook in Minimal", () => {
  const minimal = (font: OverlayFont): OverlaySettings => ({
    ...withFont(font),
    look: "minimal",
  });

  it("keeps Mochiy Pop One, the default, at its one weight, over Minimal's Lexend", () => {
    expect(fontLook(minimal("mochiy")).vars).toMatchObject({
      "--font-display": "var(--p-font-display)",
      "--font-weight-display": "400",
    });
  });

  it.each(OVERLAY_FONTS.filter(font => font !== "mochiy"))("keeps %s as the display face, at its weight", (font) => {
    expect(fontLook(minimal(font)).vars).toMatchObject({
      "--font-display": overlayFontStack(font),
      "--font-weight-display": String(OVERLAY_FONT_FACES[font].weight),
    });
  });

  it.each(OVERLAY_FONTS.filter(font => font !== "lexend"))("gives the timers of %s Kawaii's wider slots, as Minimal's are Lexend's", (font) => {
    expect(fontLook(minimal(font)).vars).toMatchObject({
      "--timer-digit-w": "0.7em",
      "--timer-colon-w": "0.36em",
    });
  });

  it("leaves Lexend on Minimal's own slots", () => {
    expect(Object.keys(fontLook(minimal("lexend")).vars)).not.toContain("--timer-digit-w");
  });
});
