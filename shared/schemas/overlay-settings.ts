import type { FieldErrorCode } from "../utils/api-error";
import { z } from "zod";
import { DEFAULT_LOOK, LOOKS } from "../constants";

// An Owner's Overlay settings (GLOSSARY.md, spec #477): how their Overlay looks on stream, one look for every Winnie they
// put on it. Every field of the spec is here from #688 on, with its keys, its range and its default, so the table, the
// API, the settings page and the Overlay read one list; the tickets after #688 build each group's control and its look
// on the Overlay (#689 what shows, #690 width and size, #691 the font, #692 background and colours, #693 motion, #694
// Winniebert, #695 Players).
//
// The Overlay is always the corner card, top left in its 1920 × 1080 stage (spec #807, #826): the settings have no
// placement, and one stored before is dropped when settings are read and written. The defaults show the run and start
// lean (spec #807 stories 26–28): the parts on but Losses, Faces and Players. Faces off is the Overlay's only; the app's
// Faces follow the Look. Stored settings keep what they hold; Reset to default gives these.

/** Won Challenges: at the end of the pages, as today, or hidden (spec #477 story 25). */
export const OVERLAY_WON = ["end", "hidden"] as const;
/**
 * The twelve fonts: the hand-off's six (`02-tokens.md` "Overlay fonts"), Mochiy Pop One first and the default (story 34,
 * 35), then the six of #828 (spec #807, stories 13 to 15).
 */
export const OVERLAY_FONTS = [
  "mochiy",
  "fredoka",
  "baloo",
  "nunito",
  "lexend",
  "atkinson",
  "inter",
  "poppins",
  "montserrat",
  "rubik",
  "outfit",
  "spacegrotesk",
] as const;
/** The card's background (story 41). */
export const OVERLAY_BACKGROUNDS = ["light", "dark", "transparent"] as const;
/** The six palettes of the hand-off (`02-tokens.md` "Overlay palettes"), Winnies (today's) first (story 45). */
export const OVERLAY_TOKEN_PALETTES = [
  "winnies",
  "lilac",
  "sky",
  "peach",
  "cocoa",
  "graphite",
] as const;
/** The palettes: the hand-off's six, whose colours are the token file's, and Own, derived from a colour (#829). */
export const OVERLAY_PALETTES = [
  ...OVERLAY_TOKEN_PALETTES,
  "own",
] as const;
/** How much the Overlay moves (story 48). */
export const OVERLAY_MOTIONS = ["full", "calm"] as const;

/** Challenges a page (story 39). */
export const OVERLAY_PER_PAGE = { min: 3, max: 8 } as const;
/** Seconds a page (story 40). */
export const OVERLAY_PAGE_SECONDS = { min: 5, max: 30 } as const;
/** The card's opacity in percent (story 43). */
export const OVERLAY_OPACITY = { min: 50, max: 100 } as const;
/** The card's width at M in px, any step of 10 from 540 to 800 (spec #807 story 9, #827). */
export const OVERLAY_WIDTH = { min: 540, max: 800, step: 10 } as const;
/**
 * The Overlay's size in percent, one scale factor of every length of the card (`02-tokens.md` "Overlay sizes"): any step
 * of 5 from 80 to 140 (spec #807 story 10, #827). The 48 px safe margin to the edge of the source stays.
 */
export const OVERLAY_SIZE = { min: 80, max: 140, step: 5 } as const;
/** The width's tiles and their px (story 9): Normal is the width the Overlay had before. */
export const OVERLAY_WIDTH_PRESETS = { narrow: 540, normal: 660, wide: 800 } as const;
/** The size's tiles and their percent (story 10): M is the size the Overlay had before. */
export const OVERLAY_SIZE_PRESETS = { s: 80, m: 100, l: 120, xl: 140 } as const;

/** Where the Won Challenges go on the Overlay's pages: at the end, as today, or hidden (story 25). */
export type OverlayWon = typeof OVERLAY_WON[number];
/** A tile of the width (story 9). */
export type OverlayWidthPreset = keyof typeof OVERLAY_WIDTH_PRESETS;
/** The Overlay's display face (story 34). */
export type OverlayFont = typeof OVERLAY_FONTS[number];
/** A tile of the size (story 10). */
export type OverlaySizePreset = keyof typeof OVERLAY_SIZE_PRESETS;
/** The card's background: light, dark or none (story 41). */
export type OverlayBackground = typeof OVERLAY_BACKGROUNDS[number];
/** The colours of the card (story 45). */
export type OverlayPalette = typeof OVERLAY_PALETTES[number];
/** How much the Overlay moves (story 48). */
export type OverlayMotion = typeof OVERLAY_MOTIONS[number];

/** The Own palette's colour: a hex colour of six digits, kept in capitals. */
const COLOUR = /^#[0-9a-f]{6}$/i;

const NOTHING_TO_UPDATE: FieldErrorCode = "nothing-to-update";

/**
 * A whole number in a range. Every refusal is `invalid`, which the client words as the settings page's error toast.
 * @param range its smallest and its largest value
 * @param range.min the smallest
 * @param range.max the largest
 * @returns the schema
 */
function wholeIn(range: { min: number; max: number }) {
  return z.number().int().min(range.min).max(range.max);
}

/**
 * A whole number in a range, on its steps from the smallest. Every refusal is `invalid`, as `wholeIn`'s.
 * @param range its smallest and its largest value, and its step
 * @param range.min the smallest
 * @param range.max the largest
 * @param range.step how far apart its values are
 * @returns the schema
 */
function stepIn(range: { min: number; max: number; step: number }) {
  return wholeIn(range).refine(value => (value - range.min) % range.step === 0);
}

/**
 * Settings without the placement they may still carry (spec #807, #826): the Overlay has none any more, so a stored one,
 * or one an open page of before still writes, is dropped rather than refused.
 * @param value the settings, or a write of some of them
 * @returns the same, without a placement
 */
function withoutPlacement(value: unknown): unknown {
  if (typeof value !== "object" || value === null || !("placement" in value))
    return value;
  const { placement: _placement, ...rest } = value as Record<string, unknown>;
  return rest;
}

/** Every field of the Overlay settings, as the table stores them and the API answers them. */
const settingsFields = z.strictObject({
  // What shows (#689, #694, #695; the Won Challenges' place is #688's)
  showName: z.boolean(),
  showTotal: z.boolean(),
  showProgress: z.boolean(),
  showTimers: z.boolean(),
  showConditions: z.boolean(),
  showCounters: z.boolean(),
  showLosses: z.boolean(),
  showFaces: z.boolean(),
  showPinned: z.boolean(),
  showPlayers: z.boolean(),
  showWinniebert: z.boolean(),
  won: z.enum(OVERLAY_WON),
  // How big it is (#690): the width in px and the size in percent, any step between the tiles (#827)
  width: stepIn(OVERLAY_WIDTH),
  size: stepIn(OVERLAY_SIZE),
  // The font (#691)
  font: z.enum(OVERLAY_FONTS),
  // Paging (#688)
  perPage: wholeIn(OVERLAY_PER_PAGE),
  pageSeconds: wholeIn(OVERLAY_PAGE_SECONDS),
  // Background and colours (#692)
  background: z.enum(OVERLAY_BACKGROUNDS),
  opacity: wholeIn(OVERLAY_OPACITY),
  palette: z.enum(OVERLAY_PALETTES),
  // The colour the Own palette is derived from (#829), or null while none was picked; another palette keeps it for Own.
  colour: z.string().regex(COLOUR).transform(hex => hex.toUpperCase()).nullable(),
  // Motion (#693)
  motion: z.enum(OVERLAY_MOTIONS),
  confetti: z.boolean(),
  // The Overlay's own Look (spec #653, #720): the app's two, whatever its Owner's own Look in the app. Minimal shows no
  // Faces, no Winniebert and no confetti, but leaves their switches as they are, so Kawaii shows them again.
  look: z.enum(LOOKS),
});

/** Every field of the Overlay settings, as the table stores them and the API answers them; a placement is dropped. */
export const overlaySettingsSchema = z.preprocess(withoutPlacement, settingsFields);

/** An Owner's Overlay settings, every field. */
export type OverlaySettings = z.output<typeof settingsFields>;

/**
 * A write of the Overlay settings: any of the fields, at least one. A field the settings do not have refuses the whole
 * write (spec #477 "API"), as does a value out of its range or not one of its keys. A placement is dropped (#826): a
 * write of only one has nothing to save.
 */
export const overlaySettingsPatchSchema = z.preprocess(withoutPlacement, settingsFields.partial())
  .refine(patch => Object.values(patch).some(value => value !== undefined), NOTHING_TO_UPDATE);

/** A write of some of the Overlay settings. */
export type OverlaySettingsPatch = z.input<ReturnType<typeof settingsFields.partial>>;

/** The Overlay settings of an Owner who never chose, and after Reset to default (spec #807 stories 26–28). */
export const OVERLAY_SETTINGS_DEFAULTS: Readonly<OverlaySettings> = Object.freeze({
  showName: true,
  showTotal: true,
  showProgress: true,
  showTimers: true,
  showConditions: true,
  showCounters: true,
  showLosses: false,
  showFaces: false,
  showPinned: true,
  showPlayers: false,
  showWinniebert: true,
  won: "end",
  width: OVERLAY_WIDTH_PRESETS.normal,
  size: OVERLAY_SIZE_PRESETS.m,
  font: "mochiy",
  perPage: 5,
  pageSeconds: 10,
  background: "light",
  opacity: 100,
  palette: "winnies",
  colour: null,
  motion: "full",
  confetti: true,
  look: DEFAULT_LOOK,
});
