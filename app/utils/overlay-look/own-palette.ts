import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import { contrastRatio, OVERLAY_INK, OVERLAY_TEXT_CONTRAST } from "./contrast";

// "Own" (#829, spec #807 stories 16–20, 25): the seventh palette of the Overlay, derived from the Streamer's colour.
// Each of the palette's colours takes the colour's OKLCH hue and the lightness of its step, the steps being the
// hand-off's palettes' own (`02-tokens.md` "Overlay palettes": the average of Winnies, Lilac, Sky and Peach, the four
// with a hue of their own). The ring is the colour as strong as it is; the other steps are as strong as in those
// palettes for a colour as strong as their rings, and paler for a paler colour, so a grey gives a palette of greys as
// Graphite is. Where sRGB cannot show a step, its chroma gives way, never its lightness.
//
// Contrast meets the palettes' rules (`overlay-palettes.test.ts`): the ink and the soft ink at 7:1 on the card, the rows,
// the well and the running row, the progress's ink at 7:1 on its pill, and the ring at 3:1 on the card and under its
// glyph. Where a step falls short, it moves away from what it sits on until it reaches its contrast.
//
// The card's frame carries the palette as `--ov-own-*` (`ownPaletteStyle`), which the token file's
// `[data-ov-palette="own"]` block sets as its `--ov-*` colours, so the Background's rules still win over it as over
// every palette (transparent's white text). Minimal draws it as Kawaii does: only Winnies has a Minimal card of its own.

/** The colours of a palette for one card, the light card's column or the dark card's, each `#RRGGBB` in capitals. */
export interface OwnPalette {
  /** The card's plate */
  card: string;
  /** An Open row */
  row: string;
  /** The Total Timer's well, the Counter pill */
  well: string;
  /** The card's and rows' lip */
  lip: string;
  /** An Open row's inner ring */
  border: string;
  /** All Overlay text */
  ink: string;
  /** The Win Conditions, the timers' colons */
  soft: string;
  /** The running ring, its glow and badge, the Total Timer's disc, and the accent */
  ring: string;
  /** The running row */
  run: string;
  /** The progress pill */
  prog: string;
  /** The progress pill's text */
  progInk: string;
  /** The page dots at rest */
  dot: string;
  /** The card's outline */
  keyline: string;
  /** The glyph on the ring */
  accentInk: string;
  /** The dark card's outer ring for dark footage; the light card has none */
  outer?: string;
}

/** Which card a palette is for: the Background's theme (light card light, dark card and transparent dark). */
export type OwnPaletteTheme = "light" | "dark";

/**
 * The eight quick picks of the Own palette (`02-tokens.md` "Own accent"); choosing Own with no colour yet takes the
 * first. Each has a name in `overlaySettings.colours.swatch`, in this order (`OVERLAY_OWN_SWATCH_NAMES`).
 */
export const OVERLAY_OWN_SWATCHES = [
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
export const OVERLAY_OWN_SWATCH_NAMES = [
  "pink",
  "purple",
  "blue",
  "turquoise",
  "green",
  "yellow",
  "orange",
  "raspberry",
] as const;

/**
 * The colour the Own palette is derived from: the Streamer's, or the first swatch while they have picked none.
 * @param settings the Overlay settings
 * @returns `#RRGGBB`
 */
export function ownColour(settings: Pick<OverlaySettings, "colour">): string {
  return settings.colour ?? OVERLAY_OWN_SWATCHES[0];
}

/** A colour in OKLCH: lightness 0–1, chroma, hue in degrees. */
interface Oklch {
  l: number;
  c: number;
  h: number;
}

/** A step of the palette: its OKLCH lightness, and its chroma for a colour as strong as the palettes' rings. */
type Step = readonly [lightness: number, chroma: number];

/** The palettes' rings' chroma on the light card: a colour this strong or stronger takes the steps' chroma whole. */
const RING_CHROMA = 0.159;

/** The steps of a card's column that the colour's hue fills; the others follow from them. */
interface Column {
  card: Step;
  row: Step;
  well: Step;
  lip: Step;
  /** The light card's own; on the dark card an Open row's inner ring is the row's colour */
  border?: Step;
  ink: Step;
  soft: Step;
  ring: Step;
  run: Step;
  prog: Step;
  dot: Step;
}

/** Each card's steps: the hand-off's palettes' lightness, and their chroma at a colour as strong as their rings. */
const STEPS: Record<OwnPaletteTheme, Column> = {
  light: {
    card: [0.983, 0.010],
    row: [1, 0],
    well: [0.946, 0.031],
    lip: [0.846, 0.094],
    border: [0.884, 0.064],
    ink: [0.312, 0.058],
    soft: [0.392, 0.069],
    ring: [0.608, 0.159],
    run: [0.914, 0.051],
    prog: [0.858, 0.085],
    dot: [0.704, 0.110],
  },
  dark: {
    card: [0.281, 0.039],
    row: [0.347, 0.045],
    well: [0.239, 0.035],
    lip: [0.158, 0.021],
    ink: [0.963, 0.021],
    soft: [0.896, 0.040],
    ring: [0.743, 0.138],
    run: [0.341, 0.073],
    prog: [0.858, 0.085],
    dot: [0.650, 0.079],
  },
};

/** How far a step moves at a time, in lightness, while it falls short of its contrast. */
const NUDGE = 0.005;

/** The contrast of the ring with the card and with its glyph: no text, so 3:1 (WCAG 1.4.11). */
const RING_CONTRAST = 3;

/**
 * A channel of sRGB as linear light.
 * @param channel 0–255
 * @returns 0–1
 */
function linear(channel: number): number {
  const s = channel / 255;
  return s <= 0.04045
    ? s / 12.92
    : ((s + 0.055) / 1.055) ** 2.4;
}

/**
 * Linear light as a channel of sRGB.
 * @param value 0–1
 * @returns 0–1
 */
function gamma(value: number): number {
  const v = Math.min(1, Math.max(0, value));
  return v <= 0.0031308
    ? 12.92 * v
    : 1.055 * v ** (1 / 2.4) - 0.055;
}

/**
 * A colour in OKLCH (Björn Ottosson's OKLab, in polar form).
 * @param hex `#RRGGBB`, either case
 * @returns its lightness, chroma and hue
 */
function oklchOf(hex: string): Oklch {
  const value = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [value >> 16 & 255, value >> 8 & 255, value & 255].map(linear) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return {
    l: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    c: Math.hypot(a, bb),
    h: (Math.atan2(bb, a) * 180 / Math.PI + 360) % 360,
  };
}

/**
 * A colour in OKLCH as linear sRGB, which can fall outside 0–1 where sRGB cannot show it.
 * @param colour its lightness, chroma and hue
 * @returns red, green and blue as linear light
 */
function linearRgbOf(colour: Oklch): [number, number, number] {
  const { l: L, c, h } = colour;
  const a = c * Math.cos(h * Math.PI / 180);
  const b = c * Math.sin(h * Math.PI / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];
}

/**
 * Whether sRGB shows a colour.
 * @param colour the colour in OKLCH
 * @returns true when each channel is within 0–1
 */
function shown(colour: Oklch): boolean {
  return linearRgbOf(colour).every(v => v >= -1e-6 && v <= 1 + 1e-6);
}

/**
 * A colour in OKLCH as sRGB: where sRGB cannot show it, its chroma gives way until it can, its lightness and hue stay.
 * @param colour its lightness, chroma and hue
 * @returns `#RRGGBB` in capitals
 */
function hexOf(colour: Oklch): string {
  let c = colour.c;
  if (!shown(colour)) {
    let [low, high] = [0, colour.c];
    for (let i = 0; i < 24; i++) {
      const middle = (low + high) / 2;
      if (shown({ ...colour, c: middle }))
        low = middle;
      else
        high = middle;
    }
    c = low;
  }
  const rgb = linearRgbOf({ ...colour, c }).map(v => Math.round(gamma(v) * 255));
  return `#${rgb.map(v => v.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/**
 * A step in the colour's hue, moved lighter or darker until it reads as it must.
 * @param start the step's lightness and chroma
 * @param hue the colour's hue
 * @param away which way it moves while it falls short: -1 darker, 1 lighter
 * @param reads whether a candidate reads as it must
 * @returns the first candidate that does, black or white at the end
 */
function reaching(start: Step, hue: number, away: -1 | 1, reads: (hex: string) => boolean): string {
  const [lightness, chroma] = start;
  for (let l = lightness; l >= 0 && l <= 1; l += away * NUDGE) {
    const hex = hexOf({ l, c: chroma, h: hue });
    if (reads(hex))
      return hex;
  }
  return away < 0
    ? "#000000"
    : "#FFFFFF";
}

/**
 * The Own palette of a colour for one card.
 * @param colour the Streamer's colour, `#RRGGBB`, either case
 * @param theme the card's: light for the light card, dark for the dark card and transparent
 * @returns every colour of the palette
 */
export function ownPalette(colour: string, theme: OwnPaletteTheme): OwnPalette {
  const picked = oklchOf(colour);
  const strength = Math.min(1, picked.c / RING_CHROMA);
  const steps = STEPS[theme];
  const at = ([l, c]: Step) => hexOf({ l, c: c * strength, h: picked.h });
  const toned = ([l, c]: Step): Step => [l, c * strength];
  // The inks move away from the surfaces: darker on the light card, lighter on the dark one.
  const away = theme === "light"
    ? -1
    : 1;

  const card = at(steps.card);
  const row = at(steps.row);
  const well = at(steps.well);
  const run = at(steps.run);
  const prog = at(steps.prog);
  const dot = at(steps.dot);
  const accentInk = theme === "light"
    ? OVERLAY_INK.white
    : OVERLAY_INK.cocoa;
  const surfaces = [card, row, well, run];
  const readsOnSurfaces = (hex: string) => surfaces.every(on => contrastRatio(hex, on) >= OVERLAY_TEXT_CONTRAST);
  const ink = reaching(toned(steps.ink), picked.h, away, readsOnSurfaces);

  return {
    card,
    row,
    well,
    lip: at(steps.lip),
    border: steps.border
      ? at(steps.border)
      : row,
    ink,
    soft: reaching(toned(steps.soft), picked.h, away, readsOnSurfaces),
    // The ring is the colour as strong as it is, moved the inks' way until it stands out from the card and its glyph.
    ring: reaching([steps.ring[0], picked.c], picked.h, away, hex =>
      contrastRatio(hex, card) >= RING_CONTRAST && contrastRatio(hex, accentInk) >= RING_CONTRAST),
    run,
    prog,
    // The progress's ink is the light card's ink on both cards, as the pill is light on both.
    progInk: reaching(toned(STEPS.light.ink), picked.h, -1, hex => contrastRatio(hex, prog) >= OVERLAY_TEXT_CONTRAST),
    dot,
    keyline: theme === "light"
      ? ink
      : "#000000",
    accentInk,
    ...(theme === "dark"
      ? { outer: dot }
      : {}),
  };
}

/** Each colour's name on the card's frame: `--ov-own-<name>`, which the token file's Own block reads. */
const OWN_NAMES: Record<keyof OwnPalette, string> = {
  card: "card",
  row: "row",
  well: "well",
  lip: "lip",
  border: "border",
  ink: "ink",
  soft: "soft",
  ring: "ring",
  run: "run",
  prog: "prog",
  progInk: "prog-ink",
  dot: "dot",
  keyline: "keyline",
  accentInk: "accent-ink",
  outer: "outer",
};

/**
 * The Own palette of a colour as the custom properties the token file's `[data-ov-palette="own"]` block reads, for the
 * card's frame and the palette's tile.
 * @param colour the Streamer's colour, `#RRGGBB`
 * @param theme the card's: light for the light card, dark for the dark card and transparent
 * @returns `--ov-own-<name>` for every colour of the palette
 */
export function ownPaletteStyle(colour: string, theme: OwnPaletteTheme): Record<string, string> {
  const palette = ownPalette(colour, theme);
  return Object.fromEntries((Object.keys(palette) as (keyof OwnPalette)[])
    .map(name => [`--ov-own-${OWN_NAMES[name]}`, palette[name]!]));
}
