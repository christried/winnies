import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { OVERLAY_PALETTES } from "../../../shared/schemas/overlay-settings";
import { contrastRatio, overlayPlayerFill } from "../../utils/overlay-look/accent";

// The Overlay's palettes in the token file (#692, spec #477 stories 45 and 47; `02-tokens.md` "Overlay palettes"): every
// palette in both columns, the light card's and the dark card's, and every text on the card at 7:1 or more against what
// it sits on. The glyph on the running badge and the Total Timer's disc is no text: 3:1. The Player fills on the
// Overlay are the app's colours deepened until their white initials reach 7:1.

const css = readFileSync(new URL("./winnies-tokens.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/**
 * The custom properties of the rules whose selector is exactly one of `selectors`, later ones winning.
 * @param selectors the selectors, in the order the cascade applies them
 * @returns each property's value as written
 */
function declared(...selectors: string[]): Map<string, string> {
  const values = new Map<string, string>();
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!selector!.split(",").some(s => selectors.includes(s.trim())))
      continue;
    for (const [, name, value] of body!.matchAll(/(--[\w-]+):([^;]+);/g))
      values.set(name!, value!.trim());
  }
  return values;
}

const root = declared(":root");
const LIGHT = ":root, [data-theme=\"light\"]";

/**
 * A colour in the token file, its `var()`s followed through the palette's own names and then the root's.
 * @param own the palette's names
 * @param name the name
 * @returns `#RRGGBB`
 */
function colour(own: Map<string, string>, name: string): string {
  const value = own.get(name) ?? root.get(name);
  const ref = value?.match(/^var\((--[\w-]+)\)$/)?.[1];
  if (ref)
    return colour(own, ref);
  expect(value, name).toMatch(/^#[0-9A-F]{6}$/i);
  return value!;
}

/**
 * The names the card's frame holds for a palette in a theme, as the cascade gives them.
 * @param palette the palette
 * @param theme the Background's theme
 * @returns the names
 */
function frame(palette: string, theme: "light" | "dark"): Map<string, string> {
  const app = theme === "light"
    ? declared(...LIGHT.split(", "))
    : declared("[data-theme=\"dark\"]");
  const own = declared(
    "[data-ov-palette]",
    `[data-ov-palette][data-theme="${theme}"]`,
    `[data-ov-palette="${palette}"]`,
    `[data-ov-palette="${palette}"][data-theme="${theme}"]`,
  );
  return new Map([
    ...app,
    ...own,
  ]);
}

describe.each(OVERLAY_PALETTES.flatMap(p => (["light", "dark"] as const).map(theme => [p, theme] as const)))("the %s palette's %s card", (palette, theme) => {
  const own = frame(palette, theme);
  const ratio = (ink: string, on: string) => contrastRatio(colour(own, ink), colour(own, on));

  it("has every colour of the hand-off's table", () => {
    for (const name of [
      "--ov-card",
      "--ov-row",
      "--ov-well",
      "--ov-lip",
      "--ov-border",
      "--ov-ink",
      "--ov-soft",
      "--ov-ring",
      "--ov-run",
      "--ov-prog",
      "--ov-prog-ink",
      "--ov-dot",
      "--ov-keyline",
    ])
      expect(own.has(name), name).toBe(true);
    expect(own.has("--ov-outer")).toBe(theme === "dark");
  });

  it.each([
    "--ov-card",
    "--ov-row",
    "--ov-well",
    "--ov-run",
  ])("reads its ink and soft ink at 7:1 on %s", (on) => {
    expect(ratio("--ov-ink", on)).toBeGreaterThanOrEqual(7);
    expect(ratio("--ov-soft", on)).toBeGreaterThanOrEqual(7);
  });

  it("reads a running Challenge's timer at 7:1 on the running row", () => {
    expect(ratio("--ov-run-ink", "--ov-run")).toBeGreaterThanOrEqual(7);
  });

  it("reads the progress at 7:1 on its pill", () => {
    expect(ratio("--ov-prog-ink", "--ov-prog")).toBeGreaterThanOrEqual(7);
  });

  it("reads the Losses' number at 7:1 on their pill", () => {
    expect(ratio("--ov-loss-ink", "--color-danger-surface")).toBeGreaterThanOrEqual(7);
  });

  it("reads its ink at 7:1 on a Won row", () => {
    expect(ratio("--ov-ink", "--color-won-surface")).toBeGreaterThanOrEqual(7);
  });

  it("draws the glyph on the ring at 3:1", () => {
    expect(ratio("--ov-accent-ink", "--ov-accent")).toBeGreaterThanOrEqual(3);
  });
});

describe("the Winnies palette's light card", () => {
  // Today's card (spec #477 story 29): the hand-off's column, with today's accent, rows' lip and running timer.
  const own = frame("winnies", "light");

  it("keeps today's colours where the hand-off's column differs", () => {
    expect(colour(own, "--ov-accent")).toBe(colour(root, "--p-pink-500"));
    expect(colour(own, "--ov-row-lip")).toBe(colour(root, "--p-pink-300"));
    expect(colour(own, "--ov-run-ink")).toBe(colour(root, "--p-pink-900"));
    expect(colour(own, "--ov-ring")).toBe(colour(root, "--p-pink-600"));
  });
});

describe("a Player's fill on the Overlay", () => {
  it.each(Array.from({ length: 12 }, (_, i) => i + 1))("is Player %i's colour deepened until white reads at 7:1", (n) => {
    const fill = colour(root, `--ov-player-${n}`);

    expect(fill).toBe(overlayPlayerFill(colour(root, `--p-player-${n}`)));
    expect(contrastRatio(fill, "#FFFFFF")).toBeGreaterThanOrEqual(7);
  });
});

/**
 * The custom properties of the rules whose selector text contains `part`, later ones winning: for Minimal's rules, whose
 * selectors carry a `:not(:where(…, …))` the plain split by commas cannot read.
 * @param part a piece of the selector
 * @returns each property's value as written
 */
function declaredIn(part: string): Map<string, string> {
  const values = new Map<string, string>();
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!selector!.includes(part))
      continue;
    for (const [, name, value] of body!.matchAll(/(--[\w-]+):([^;]+);/g))
      values.set(name!, value!.trim());
  }
  return values;
}

// The Winnies palette in Minimal (spec #653, #720; `02-tokens.md` "The Overlay's Winnies palette in Minimal", `07` "Overlay,
// Winnies palette in Minimal"): Minimal's own neutral card and rose ring, every text at 7:1 or more. The other five
// palettes keep their colours, so their tests above hold in Minimal too.
describe.each(["light", "dark"] as const)("the Winnies palette's %s card in Minimal", (theme) => {
  const own = new Map([
    ...frame("winnies", theme),
    ...declared("[data-look=\"minimal\"]"),
    ...declaredIn(`[data-look="minimal"] [data-theme="${theme}"]`),
    ...declaredIn(`[data-look="minimal"] :is([data-ov-palette="winnies"], .pal-winnies)[data-theme="${theme}"]`),
  ]);
  const ratio = (ink: string, on: string) => contrastRatio(colour(own, ink), colour(own, on));

  it("is the hand-off's neutral card and rose ring", () => {
    expect(colour(own, "--ov-card")).toBe(theme === "light"
      ? "#FFFFFF"
      : "#1E1D1C");
    expect(colour(own, "--ov-ring")).toBe(theme === "light"
      ? "#B34A74"
      : "#E8A3BC");
    expect(colour(own, "--ov-ink")).toBe(theme === "light"
      ? "#1F1C1B"
      : "#F4F2F0");
  });

  it.each([
    "--ov-card",
    "--ov-row",
    "--ov-run",
  ])("reads its ink and soft ink at 7:1 on %s", (on) => {
    expect(ratio("--ov-ink", on)).toBeGreaterThanOrEqual(7);
    expect(ratio("--ov-soft", on)).toBeGreaterThanOrEqual(7);
  });

  it("reads a running Challenge's timer, the progress and a Won row at 7:1", () => {
    expect(ratio("--ov-run-ink", "--ov-run")).toBeGreaterThanOrEqual(7);
    expect(ratio("--ov-prog-ink", "--ov-prog")).toBeGreaterThanOrEqual(7);
    expect(ratio("--ov-ink", "--color-won-surface")).toBeGreaterThanOrEqual(7);
  });

  it("draws the glyph on the ring at 3:1", () => {
    expect(ratio("--ov-accent-ink", "--ov-accent")).toBeGreaterThanOrEqual(3);
  });
});
