import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import { describe, expect, it } from "vitest";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { coloursLook } from "./colours";

// The Overlay's background and colours by its Owner's settings (#692, spec #477 stories 41–47; `03-components.md` Part 9
// "Background" and "Opacity", `02-tokens.md` "Overlay palettes" and "Own accent"). The Background picks the card's
// theme, never the Owner's Preference; the palette's colours are the token file's; an own accent replaces the ring as
// picked and the progress pill made safe.

function settings(changes: Partial<OverlaySettings> = {}): OverlaySettings {
  return {
    ...OVERLAY_SETTINGS_DEFAULTS,
    ...changes,
  };
}

describe("the background", () => {
  it("is today's light card in the Winnies palette by default, at full opacity", () => {
    expect(coloursLook(settings())).toEqual({
      attrs: {
        "data-theme": "light",
        "data-ov-background": "light",
        "data-ov-palette": "winnies",
      },
      vars: { "--ov-opacity": "100%" },
    });
  });

  it("makes the dark card dark, whatever the Preference", () => {
    expect(coloursLook(settings({ background: "dark" })).attrs).toMatchObject({
      "data-theme": "dark",
      "data-ov-background": "dark",
    });
  });

  it("draws transparent from the dark column, with no opacity", () => {
    const look = coloursLook(settings({ background: "transparent", opacity: 60 }));

    expect(look.attrs).toMatchObject({
      "data-theme": "dark",
      "data-ov-background": "transparent",
    });
    expect(look.vars).not.toHaveProperty("--ov-opacity");
    expect(look.attrs).not.toHaveProperty("data-ov-see-through");
  });

  it("lets the card's plate through at the chosen opacity, and says so for the name's halo", () => {
    expect(coloursLook(settings({ opacity: 60 }))).toMatchObject({
      attrs: { "data-ov-see-through": "" },
      vars: { "--ov-opacity": "60%" },
    });
    expect(coloursLook(settings({ background: "dark", opacity: 50 })).vars["--ov-opacity"]).toBe("50%");
  });
});

describe("the palette", () => {
  it("names the chosen one for the token file's colours", () => {
    expect(coloursLook(settings({ palette: "graphite" })).attrs["data-ov-palette"]).toBe("graphite");
  });
});

describe("an own accent", () => {
  it("is the ring as picked, and the progress pill deepened until its ink reads at 7:1", () => {
    expect(coloursLook(settings({ accent: "#7C3AED" })).vars).toEqual({
      "--ov-opacity": "100%",
      "--ov-ring": "#7C3AED",
      "--ov-run-lip": "#7C3AED",
      "--ov-accent": "#7C3AED",
      "--ov-accent-lip": "color-mix(in srgb, #7C3AED 60%, #000)",
      "--ov-accent-ink": "#FFFFFF",
      "--ov-prog": "#6C32CE",
      "--ov-prog-ink": "#FFFFFF",
      "--ov-prog-lip": "color-mix(in srgb, #6C32CE 62%, #000)",
    });
  });

  it("keeps a light accent's progress pill as it is, with the cocoa ink", () => {
    expect(coloursLook(settings({ accent: "#00D1E0" })).vars).toMatchObject({
      "--ov-ring": "#00D1E0",
      "--ov-accent-ink": "#1A0F17",
      "--ov-prog": "#00D1E0",
      "--ov-prog-ink": "#1A0F17",
    });
  });

  it("leaves the palette's colours alone when there is none", () => {
    expect(Object.keys(coloursLook(settings({ palette: "sky" })).vars)).toEqual(["--ov-opacity"]);
  });
});
