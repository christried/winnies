import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { OverlayLook } from "./look";
import { accentFill, accentGlyphInk } from "./accent";

// The Overlay's background and colours (#692, spec #477 stories 41–47; `03-components.md` Part 9, `02-tokens.md`
// "Overlay palettes" and "Own accent"):
//
// - The Background picks the card's theme: the light card is light, the dark card and transparent are dark. The frame
//   carries it as its own `data-theme`, so the Owner's Preference never reaches the card, on the Overlay or in the
//   preview of a page in dark (story 47).
// - The palette's `--ov-*` colours, one column a theme, are the token file's `[data-ov-palette]` blocks
//   (`winnies-tokens.css`, layer 3). What the background does to the plate, the rows and the text is
//   `overlay-look.css`'s.
// - The opacity is the plate's only (`--ov-opacity`); transparent has none. Below 100 % the frame says so
//   (`data-ov-see-through`), and the name gets a halo in the plate's colour, which keeps it at 7:1.
// - An own accent replaces the running ring as picked, and the progress pill with the accent deepened until its ink
//   reads at 7:1 (`accent.ts`).

/**
 * The colours of an own accent on the card.
 * @param accent the own accent, `#RRGGBB`
 * @returns the `--ov-*` names it replaces
 */
function accentVars(accent: string): Record<string, string> {
  const { fill, ink } = accentFill(accent);
  return {
    "--ov-ring": accent,
    "--ov-run-lip": accent,
    "--ov-accent": accent,
    "--ov-accent-lip": `color-mix(in srgb, ${accent} 60%, #000)`,
    "--ov-accent-ink": accentGlyphInk(accent),
    "--ov-prog": fill,
    "--ov-prog-ink": ink,
    "--ov-prog-lip": `color-mix(in srgb, ${fill} 62%, #000)`,
  };
}

/**
 * The Overlay's background and colours: the light card, the dark card with its outer ring or transparent, the card's
 * opacity, the palette and an own accent.
 * @param settings the Overlay settings
 * @returns the frame's theme, background and palette, and its opacity and accent colours
 */
export function coloursLook(settings: OverlaySettings): OverlayLook {
  const { background, opacity, palette, accent } = settings;
  const seeThrough = background !== "transparent" && opacity < 100;
  return {
    attrs: {
      "data-theme": background === "light"
        ? "light"
        : "dark",
      "data-ov-background": background,
      "data-ov-palette": palette,
      ...(seeThrough
        ? { "data-ov-see-through": "" }
        : {}),
    },
    vars: {
      ...(background === "transparent"
        ? {}
        : { "--ov-opacity": `${opacity}%` }),
      ...(accent
        ? accentVars(accent)
        : {}),
    },
  };
}
