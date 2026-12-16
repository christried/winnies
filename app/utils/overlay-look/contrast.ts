// Contrast on the Overlay (#692, spec #477; `02-tokens.md` "Player fills on the Overlay"). Every text on the Overlay
// reads at 7:1 or more: the palettes keep it (`overlay-palettes.test.ts`), the Own palette is derived to keep it
// (`own-palette.ts`, #829), and a Player's colour is deepened here until the chip's white initials do.

/** The contrast every text on the Overlay reaches. */
export const OVERLAY_TEXT_CONTRAST = 7;

/** The two inks of a fill the Overlay deepens: cocoa (`--p-night-950`) and white. */
export const OVERLAY_INK = { cocoa: "#1A0F17", white: "#FFFFFF" } as const;

/**
 * A colour's three channels.
 * @param hex `#RRGGBB`, either case
 * @returns red, green and blue, 0–255
 */
function channels(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [value >> 16 & 255, value >> 8 & 255, value & 255];
}

/**
 * A colour of three channels.
 * @param rgb red, green and blue, 0–255
 * @returns `#RRGGBB` in capitals
 */
function hexOf(rgb: [number, number, number]): string {
  return `#${rgb.map(c => c.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/**
 * A colour's relative luminance (WCAG 2).
 * @param hex `#RRGGBB`
 * @returns 0 for black to 1 for white
 */
function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928
      ? s / 12.92
      : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * The contrast of two colours (WCAG 2), whichever is lighter.
 * @param a `#RRGGBB`
 * @param b `#RRGGBB`
 * @returns 1 to 21
 */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [
    luminance(a),
    luminance(b),
  ].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

/**
 * A Player's colour under the chip's white initials on the Overlay: mixed with black in 1 % steps until the white
 * reaches 7:1.
 * @param colour the Player's colour, `#RRGGBB`
 * @returns the fill its chip has on the Overlay, `#RRGGBB`, the colour itself if it already reads
 */
export function overlayPlayerFill(colour: string): string {
  const rgb = channels(colour);
  for (let step = 0; step <= 100; step++) {
    const k = step / 100;
    const mixed = hexOf(rgb.map(c => Math.round(c - c * k)) as [number, number, number]);
    if (contrastRatio(mixed, OVERLAY_INK.white) >= OVERLAY_TEXT_CONTRAST)
      return mixed;
  }
  return "#000000";
}
