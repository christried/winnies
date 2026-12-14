import { describe, expect, it } from "vitest";
import { OVERLAY_SETTINGS_DEFAULTS, OVERLAY_SIZES } from "../../../shared/schemas/overlay-settings";
import { translatorFor } from "../../../tests/support/translator";
import { previewDescription, SIZE_NAMES } from "./describe";

// What a screen reader hears of the Overlay settings' pictures (spec #477 story 58).

describe("the preview's description", () => {
  it("tells today's look", () => {
    expect(previewDescription(OVERLAY_SETTINGS_DEFAULTS, translatorFor("en"))).toBe(
      "Your Overlay in the preview: Look Kawaii. Bottom right, width Normal. Size Medium. Font Mochiy Pop One. Background Light card, 100 percent. Motion Full.",
    );
  });

  it("follows the settings, in German too, with no opacity for a transparent card", () => {
    const settings = {
      ...OVERLAY_SETTINGS_DEFAULTS,
      placement: "sidebar-left",
      width: "wide",
      size: "xl",
      font: "atkinson",
      background: "transparent",
      motion: "calm",
      look: "minimal",
    } as const;
    expect(previewDescription(settings, translatorFor("en"))).toBe(
      "Your Overlay in the preview: Look Minimal. Sidebar left, width Wide. Size Extra large. Font Atkinson Hyperlegible. Background Transparent. Motion Calm.",
    );
    expect(previewDescription(settings, translatorFor("de"))).toBe(
      "Dein Overlay in der Vorschau: Look Minimal. Seitenleiste links, Breite Breit. Größe Sehr groß. Schrift Atkinson Hyperlegible. Hintergrund Transparent. Bewegung Ruhig.",
    );
  });

  it("names the card's opacity", () => {
    expect(previewDescription({ ...OVERLAY_SETTINGS_DEFAULTS, background: "dark", opacity: 70 }, translatorFor("de"))).toContain("Hintergrund Dunkle Karte, 70 Prozent.");
  });
});

describe("the sizes' names", () => {
  it("are whole words behind the letters, in both languages", () => {
    expect(OVERLAY_SIZES.map(size => translatorFor("en")(SIZE_NAMES[size]))).toEqual([
      "Small",
      "Medium",
      "Large",
      "Extra large",
    ]);
    expect(OVERLAY_SIZES.map(size => translatorFor("de")(SIZE_NAMES[size]))).toEqual(["Klein", "Mittel", "Groß", "Sehr groß"]);
  });
});
