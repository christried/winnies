// The Own palette of a colour (#829, spec #807) as the browser computes its colours, for the tests that read it off the
// Overlay's card and off the settings' palette tile.

import type { OwnPalette, OwnPaletteTheme } from "../../../app/utils/overlay-look/own-palette";
import { ownPalette } from "../../../app/utils/overlay-look/own-palette";

/**
 * The Own palette of a colour, each colour as `getComputedStyle` answers it.
 * @param colour the Streamer's colour, `#RRGGBB`
 * @param theme the card's: light, or dark for the dark card and transparent
 * @returns every colour of the palette as `rgb(r, g, b)`
 */
export function ownPaletteRgb(colour: string, theme: OwnPaletteTheme): OwnPalette {
  const palette = ownPalette(colour, theme);
  return Object.fromEntries(Object.entries(palette).map(([name, hex]) => {
    const value = Number.parseInt(hex.slice(1), 16);
    return [name, `rgb(${value >> 16 & 255}, ${value >> 8 & 255}, ${value & 255})`];
  })) as unknown as OwnPalette;
}
