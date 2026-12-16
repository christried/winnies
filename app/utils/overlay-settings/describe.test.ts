import { describe, expect, it } from "vitest";
import { OVERLAY_SETTINGS_DEFAULTS, OVERLAY_SIZE_PRESETS } from "../../../shared/schemas/overlay-settings";
import { translatorFor } from "../../../tests/support/translator";
import { previewDescription, SIZE_NAMES } from "./describe";

// What a screen reader hears of the Overlay settings' pictures (spec #477 story 58).

describe("the preview's description", () => {
  it("tells the default look", () => {
    expect(previewDescription(OVERLAY_SETTINGS_DEFAULTS, translatorFor("en"))).toBe(
      "Your Overlay in the preview: Look Kawaii. Width 660 pixels. Size 100 percent. Font Mochiy Pop One. Background Light card, 100 percent. Motion Full.",
    );
  });

  it("follows the settings, in German too, with no opacity for a transparent card", () => {
    const settings = {
      ...OVERLAY_SETTINGS_DEFAULTS,
      width: 720,
      size: 115,
      font: "atkinson",
      background: "transparent",
      motion: "calm",
      look: "minimal",
    } as const;
    expect(previewDescription(settings, translatorFor("en"))).toBe(
      "Your Overlay in the preview: Look Minimal. Width 720 pixels. Size 115 percent. Font Atkinson Hyperlegible. Background Transparent. Motion Calm.",
    );
    expect(previewDescription(settings, translatorFor("de"))).toBe(
      "Dein Overlay in der Vorschau: Look Minimal. Breite 720 Pixel. Größe 115 Prozent. Schrift Atkinson Hyperlegible. Hintergrund Transparent. Bewegung Ruhig.",
    );
  });

  it("names the card's opacity", () => {
    expect(previewDescription({ ...OVERLAY_SETTINGS_DEFAULTS, background: "dark", opacity: 70 }, translatorFor("de"))).toContain("Hintergrund Dunkle Karte, 70 Prozent.");
  });
});

describe("the sizes' names", () => {
  it("are whole words behind the letters, in both languages", () => {
    const sizes = Object.keys(OVERLAY_SIZE_PRESETS) as (keyof typeof OVERLAY_SIZE_PRESETS)[];
    expect(sizes.map(size => translatorFor("en")(SIZE_NAMES[size]))).toEqual([
      "Small",
      "Medium",
      "Large",
      "Extra large",
    ]);
    expect(sizes.map(size => translatorFor("de")(SIZE_NAMES[size]))).toEqual(["Klein", "Mittel", "Groß", "Sehr groß"]);
  });
});
