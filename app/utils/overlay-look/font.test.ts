import type { OverlayFont, OverlaySettings } from "../../../shared/schemas/overlay-settings";
import { describe, expect, it } from "vitest";
import { OVERLAY_FONTS, OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { fontLook, OVERLAY_FONT_FACES } from "./font";

// The Overlay's font by its Owner's settings (#691, spec #477 stories 34 to 36; frame 29d, `02-tokens.md` "Overlay
// fonts"): one of six for the display face, Mochiy Pop One by default, each at its one weight; the Win Conditions and
// other small text keep the body face.

function withFont(font: OverlayFont): OverlaySettings {
  return {
    ...OVERLAY_SETTINGS_DEFAULTS,
    font,
  };
}

describe("the Overlay's fonts", () => {
  it("are the hand-off's six, each at its one weight", () => {
    expect(OVERLAY_FONTS.map(font => OVERLAY_FONT_FACES[font])).toEqual([
      { family: "Mochiy Pop One", weight: 400 },
      { family: "Fredoka", weight: 600 },
      { family: "Baloo 2", weight: 700 },
      { family: "Nunito", weight: 800 },
      { family: "Lexend", weight: 600 },
      { family: "Atkinson Hyperlegible", weight: 700 },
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

  it.each(OVERLAY_FONTS.filter(font => font !== "mochiy"))("falls back from %s to M PLUS Rounded 1c, never to another of the six", (font) => {
    const stack = fontLook(withFont(font)).vars["--font-display"]!;
    expect(stack).toBe(`'${OVERLAY_FONT_FACES[font].family}', 'M PLUS Rounded 1c', ui-rounded, system-ui, sans-serif`);
  });

  it("leaves the body face alone, which the Win Conditions keep", () => {
    for (const font of OVERLAY_FONTS)
      expect(Object.keys(fontLook(withFont(font)).vars)).not.toContain("--font-body");
  });
});
