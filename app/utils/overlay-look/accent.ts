// Colours the Overlay works out for itself (#692, spec #477; `02-tokens.md` "Own accent" and "Player fills on the
// Overlay"). Every text on the Overlay reads at 7:1 or more, so a colour picked elsewhere is deepened here until its ink
// does: an own accent on the progress pill, and a Player's colour under the chip's white initials. The accent itself is
// drawn as picked on the running ring, which carries no text.

/** The contrast every text on the Overlay reaches. */
export const OVERLAY_TEXT_CONTRAST = 7;

/** The two inks of a fill the Overlay deepens: cocoa (`--p-night-950`) and white. */
export const OVERLAY_INK = { cocoa: "#1A0F17", white: "#FFFFFF" } as const;

/** A fill and the ink on it. */
export interface InkedFill {
  /** The fill, `#RRGGBB` in capitals */
  fill: string;
  /** The ink, one of `OVERLAY_INK` */
  ink: string;
}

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
 * A fill mixed with black or white in 1 % steps until the ink on it reaches 7:1.
 * @param hex the fill
 * @param ink the ink on it
 * @returns the first step that reaches 7:1, the fill itself if it already does
 */
function deepened(hex: string, ink: string): string {
  const toward = ink === OVERLAY_INK.white
    ? 0
    : 255;
  const rgb = channels(hex);
  for (let step = 0; step <= 100; step++) {
    const k = step / 100;
    const mixed = hexOf(rgb.map(c => Math.round(c + (toward - c) * k)) as [number, number, number]);
    if (contrastRatio(mixed, ink) >= OVERLAY_TEXT_CONTRAST)
      return mixed;
  }
  return hexOf([toward, toward, toward]);
}

/**
 * The progress pill on an own accent: its ink is cocoa or white, whichever reads better on the accent, and the fill is
 * the accent mixed with black (white ink) or white (cocoa ink) until that ink reaches 7:1.
 * @param accent the own accent, `#RRGGBB`
 * @returns the pill's fill and ink
 */
export function accentFill(accent: string): InkedFill {
  const ink = accentGlyphInk(accent);
  return {
    fill: deepened(accent, ink),
    ink,
  };
}

/**
 * The ink of a glyph on the accent as picked (the running badge, the Total Timer's disc): cocoa or white, whichever
 * reads better.
 * @param accent the own accent, `#RRGGBB`
 * @returns one of `OVERLAY_INK`
 */
export function accentGlyphInk(accent: string): string {
  return contrastRatio(accent, OVERLAY_INK.cocoa) >= contrastRatio(accent, OVERLAY_INK.white)
    ? OVERLAY_INK.cocoa
    : OVERLAY_INK.white;
}

/**
 * A Player's colour under the chip's white initials on the Overlay: mixed with black until the white reaches 7:1.
 * @param colour the Player's colour, `#RRGGBB`
 * @returns the fill its chip has on the Overlay, `#RRGGBB`
 */
export function overlayPlayerFill(colour: string): string {
  return deepened(colour, OVERLAY_INK.white);
}

/**
 * The eight colours of the Own accent's swatches (`02-tokens.md` "Own accent"); switching it on picks the first. Each
 * has a name in `overlaySettings.colours.swatch`, in this order (`OVERLAY_ACCENT_SWATCH_NAMES`).
 */
export const OVERLAY_ACCENT_SWATCHES = [
  "#FF6FAE",
  "#7C3AED",
  "#2F86C6",
  "#00D1E0",
  "#22C55E",
  "#FFC23D",
  "#FF7A1A",
  "#E0245E",
] as const;

/** The swatches' names, in their order, the keys under `overlaySettings.colours.swatch` (spec #477 story 58). */
export const OVERLAY_ACCENT_SWATCH_NAMES = [
  "pink",
  "purple",
  "blue",
  "turquoise",
  "green",
  "yellow",
  "orange",
  "raspberry",
] as const;
