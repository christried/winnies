import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { OverlayLook } from "./look";
import { ownColour, ownPaletteStyle } from "./own-palette";

// The Overlay's background and colours (#692, spec #477 stories 41–47; `03-components.md` Part 9, `02-tokens.md`
// "Overlay palettes"):
//
// - The Background picks the card's theme: the light card is light, the dark card and transparent are dark. The frame
//   carries it as its own `data-theme`, so the Owner's Preference never reaches the card, on the Overlay or in the
//   preview of a page in dark (story 47).
// - The palette's `--ov-*` colours, one column a theme, are the token file's `[data-ov-palette]` blocks
//   (`winnies-tokens.css`, layer 3). What the background does to the plate, the rows and the text is
//   `overlay-look.css`'s.
// - Own (#829, spec #807) is derived from the Streamer's colour (`own-palette.ts`): the frame carries the column of the
//   card's theme as `--ov-own-*`, which the token file's Own block sets as its `--ov-*` colours. Another palette leaves
//   the colour aside, kept for Own.
// - The opacity is the plate's only (`--ov-opacity`); transparent has none. Below 100 % the frame says so
//   (`data-ov-see-through`), and the name gets a halo in the plate's colour, which keeps it at 7:1.

/**
 * The Overlay's background and colours: the light card, the dark card with its outer ring or transparent, the card's
 * opacity, and the palette, Own's derived from the Streamer's colour.
 * @param settings the Overlay settings
 * @returns the frame's theme, background and palette, and its opacity and Own's colours
 */
export function coloursLook(settings: OverlaySettings): OverlayLook {
  const { background, opacity, palette } = settings;
  const seeThrough = background !== "transparent" && opacity < 100;
  const theme = background === "light"
    ? "light"
    : "dark";
  return {
    attrs: {
      "data-theme": theme,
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
      ...(palette === "own"
        ? ownPaletteStyle(ownColour(settings), theme)
        : {}),
    },
  };
}
