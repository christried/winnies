import type { OwnPalette } from "./own-palette";
import { describe, expect, it } from "vitest";
import { contrastRatio, OVERLAY_INK } from "./contrast";
import { OVERLAY_OWN_SWATCHES, ownPalette } from "./own-palette";

// "Own" (#829, spec #807 stories 16–20): a whole palette of the Overlay derived from the Streamer's colour, its light
// card's column and its dark card's, with the lightness steps of the hand-off's palettes (`02-tokens.md` "Overlay
// palettes") and their contrast rules: every text at 7:1 on what it sits on, the progress's ink included, the glyph on
// the ring and the ring on the card at 3:1. The Won row's and the token file's part are `overlay-palettes.test.ts`'s.

/** Colours across the wheel: the swatches, pure and deep hues, pale ones, and greys from black to white. */
const ACROSS_THE_WHEEL = [
  ...OVERLAY_OWN_SWATCHES,
  "#FF0000",
  "#FF8000",
  "#FFFF00",
  "#80FF00",
  "#00FF00",
  "#00FF80",
  "#00FFFF",
  "#0080FF",
  "#0000FF",
  "#8000FF",
  "#FF00FF",
  "#FF0080",
  "#400010",
  "#003040",
  "#1F3A00",
  "#FFE0F0",
  "#E0FFF8",
  "#F0F0C0",
  "#000000",
  "#808080",
  "#FFFFFF",
];

const THEMES = ["light", "dark"] as const;

/**
 * A colour's three channels.
 * @param hex `#RRGGBB`
 * @returns red, green and blue, 0–255
 */
function channels(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [value >> 16 & 255, value >> 8 & 255, value & 255];
}

/**
 * How far two colours are apart, in the channel that differs most.
 * @param a `#RRGGBB`
 * @param b `#RRGGBB`
 * @returns 0–255
 */
function apart(a: string, b: string): number {
  const [x, y] = [
    channels(a),
    channels(b),
  ];
  return Math.max(...x.map((c, i) => Math.abs(c - y[i]!)));
}

describe.each(THEMES)("an own palette's %s card, for colours across the wheel", (theme) => {
  const palettes = ACROSS_THE_WHEEL.map(colour => [
    colour,
    ownPalette(colour, theme),
  ] as const);

  it("reads its ink and soft ink at 7:1 on the card, the rows, the well and the running row", () => {
    for (const [colour, palette] of palettes) {
      for (const on of [
        palette.card,
        palette.row,
        palette.well,
        palette.run,
      ]) {
        expect(contrastRatio(palette.ink, on), `${colour} ink on ${on}`).toBeGreaterThanOrEqual(7);
        expect(contrastRatio(palette.soft, on), `${colour} soft on ${on}`).toBeGreaterThanOrEqual(7);
      }
    }
  });

  it("reads the progress at 7:1 on its pill", () => {
    for (const [colour, palette] of palettes)
      expect(contrastRatio(palette.progInk, palette.prog), colour).toBeGreaterThanOrEqual(7);
  });

  it("draws the glyph on the ring, and the ring on the card, at 3:1", () => {
    for (const [colour, palette] of palettes) {
      expect(contrastRatio(palette.accentInk, palette.ring), colour).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(palette.ring, palette.card), colour).toBeGreaterThanOrEqual(3);
    }
  });

  it("answers every colour as #RRGGBB in capitals", () => {
    for (const [, palette] of palettes) {
      for (const value of Object.values(palette))
        expect(value).toMatch(/^#[0-9A-F]{6}$/);
    }
  });
});

describe("an own palette", () => {
  it("is the same for a colour in either case of its digits", () => {
    expect(ownPalette("#7c3aed", "light")).toEqual(ownPalette("#7C3AED", "light"));
  });

  it("draws the glyph on the ring white on the light card and cocoa on the dark one, as the other palettes", () => {
    expect(ownPalette("#7C3AED", "light").accentInk).toBe(OVERLAY_INK.white);
    expect(ownPalette("#7C3AED", "dark").accentInk).toBe(OVERLAY_INK.cocoa);
  });

  it("has the outer ring for dark footage on the dark card only, the page dots' colour", () => {
    expect(ownPalette("#2F86C6", "light").outer).toBeUndefined();
    const dark = ownPalette("#2F86C6", "dark");
    expect(dark.outer).toBe(dark.dot);
  });

  it("keeps its card's outline in the ink on the light card and black on the dark one", () => {
    const light = ownPalette("#FF7A1A", "light");
    expect(light.keyline).toBe(light.ink);
    expect(ownPalette("#FF7A1A", "dark").keyline).toBe("#000000");
  });

  it("is all greys for a grey, black or white, but for the glyph's cocoa ink", () => {
    for (const colour of ["#808080", "#000000", "#FFFFFF"]) {
      for (const theme of THEMES) {
        const { accentInk: _glyph, ...derived } = ownPalette(colour, theme);
        for (const value of Object.values(derived)) {
          const [r, g, b] = channels(value);
          expect([g, b], `${colour} ${theme} ${value}`).toEqual([r, r]);
        }
      }
    }
  });
});

// The steps are the hand-off's: a palette's own ring gives back that palette, near enough (`02-tokens.md`, the tables
// of Sky and Peach, two hues apart).
describe.each([
  [
    "Sky",
    {
      light: {
        ring: "#2F86C6",
        card: "#F5FAFF",
        row: "#FFFFFF",
        well: "#E3F4FF",
        run: "#CDEBFF",
        ink: "#14324A",
        soft: "#2A4B66",
        prog: "#A8DEFF",
      },
      dark: {
        ring: "#74B8E0",
        card: "#1C2B3A",
        row: "#28394B",
        well: "#142130",
        run: "#1F3F5C",
        ink: "#EAF5FF",
        soft: "#CFE3F5",
        prog: "#A8DEFF",
      },
    },
  ],
  [
    "Peach",
    {
      light: {
        ring: "#C2601A",
        card: "#FFF8F2",
        row: "#FFFFFF",
        well: "#FFE8D6",
        run: "#FFDCC2",
        ink: "#4A2A16",
        soft: "#653A20",
        prog: "#FFC9A0",
      },
      dark: {
        ring: "#FF9F5A",
        card: "#36251B",
        row: "#4A3426",
        well: "#2A1C14",
        run: "#55301C",
        ink: "#FFF1E6",
        soft: "#F3D8C4",
        prog: "#FFC9A0",
      },
    },
  ],
] as const)("the own palette of %s's ring", (_name, table) => {
  it.each(THEMES)("is near %s's own column", (theme) => {
    const column: Record<string, string> = table[theme];
    const palette = ownPalette(column.ring!, theme);
    for (const name of Object.keys(column) as (keyof OwnPalette)[])
      expect(apart(palette[name]!, column[name]!), name).toBeLessThanOrEqual(20);
  });
});
