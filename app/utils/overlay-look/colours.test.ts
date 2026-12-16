import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import { describe, expect, it } from "vitest";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { coloursLook } from "./colours";
import { ownPaletteStyle } from "./own-palette";

// The Overlay's background and colours by its Owner's settings (#692, spec #477 stories 41–47; `03-components.md` Part 9
// "Background" and "Opacity", `02-tokens.md` "Overlay palettes"). The Background picks the card's theme, never the
// Owner's Preference; the palette's colours are the token file's, and Own's are derived from the Streamer's colour
// (#829, spec #807).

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

describe("the Own palette", () => {
  it("names Own for the token file's block, and sets the light card's column of the colour's palette", () => {
    const look = coloursLook(settings({ palette: "own", colour: "#7C3AED" }));

    expect(look.attrs["data-ov-palette"]).toBe("own");
    expect(look.vars).toEqual({
      "--ov-opacity": "100%",
      ...ownPaletteStyle("#7C3AED", "light"),
    });
    expect(look.vars["--ov-own-ring"]).toMatch(/^#[0-9A-F]{6}$/);
  });

  it("sets the dark card's column on the dark card and on transparent", () => {
    for (const background of ["dark", "transparent"] as const) {
      expect(coloursLook(settings({ palette: "own", colour: "#00D1E0", background })).vars)
        .toMatchObject(ownPaletteStyle("#00D1E0", "dark"));
    }
  });

  it("takes the first swatch while no colour is picked", () => {
    expect(coloursLook(settings({ palette: "own", colour: null })).vars)
      .toMatchObject(ownPaletteStyle("#FF6FAE", "light"));
  });

  it("keeps a picked colour out of every other palette", () => {
    expect(Object.keys(coloursLook(settings({ palette: "sky", colour: "#7C3AED" })).vars)).toEqual(["--ov-opacity"]);
  });
});
