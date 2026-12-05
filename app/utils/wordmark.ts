// The wordmark's letters at any size (03-components.md `wordmark`, the prototype's `letters(size)` in
// LandingPage.dc.html): "winnies" in Mochiy, each letter its own fill, lip and tilt (`--p-wm-*`, fixed, never themed),
// a three-step lip of 5, 10 and 15 % of the size and one soft shadow under it. The Showcase's nav (40px), hero (136px)
// and footer (32px) draw it, and the Preview Cards (#470) with the colours written out.

/** One letter of the wordmark, with its inline style. */
export interface WordmarkLetter {
  /** The character. */
  ch: string;
  /** Its fill, tilt and lip, and for the "s" how far it is pulled toward the letter before it. */
  style: { color: string; rotate: string; textShadow: string; marginLeft?: string };
}

// The letters, the middle of their two tokens' names (`--p-wm-{key}` and `--p-wm-{key}-lip`) and their tilts.
const LETTERS = [
  ["w", "w", -5],
  ["i", "i", 3],
  ["n", "n1", -2],
  ["n", "n2", 5],
  ["i", "i2", -3],
  ["e", "e", 2],
  ["s", "s", -4],
] as const;

/**
 * How far the "s" is pulled toward the "e" before it, as a share of the font size (#555). Mochiy's own spacing leaves
 * 0.107em of ink between "e" and "s" at 136px where the other pairs have 0.044 to 0.092em, 0.063em on average (measured in
 * a browser, tilts included); 0.04em brings the pair to about 0.063em. At 40px: 0.100em before, 0.075em after.
 */
const S_PULL = 0.04;

/**
 * The `--p-wm-*` tokens' values (winnies-tokens.css), for a picture whose renderer reads no custom property: a
 * Preview Card. The unit test holds them to the stylesheet.
 */
export const WORDMARK_COLOURS: Readonly<Record<string, string>> = {
  "--p-wm-w": "#FF6FAE",
  "--p-wm-w-lip": "#B0175A",
  "--p-wm-i": "#FFB547",
  "--p-wm-i-lip": "#B86A12",
  "--p-wm-n1": "#FFD84D",
  "--p-wm-n1-lip": "#B88A00",
  "--p-wm-n2": "#4FD18B",
  "--p-wm-n2-lip": "#1F8A52",
  "--p-wm-i2": "#5CB8FF",
  "--p-wm-i2-lip": "#1F6FB8",
  "--p-wm-e": "#A985FF",
  "--p-wm-e-lip": "#6A44C9",
  "--p-wm-s": "#FF6FAE",
  "--p-wm-s-lip": "#B0175A",
};

/**
 * The wordmark's seven letters at a size.
 * @param size the font size in px
 * @param colours `tokens` for the page, which reads the `--p-wm-*` custom properties; `literal` for a Preview Card,
 * with their values written out
 * @returns each letter with its fill, its tilt and its lip and shadow scaled to the size, and the "s" with its pull
 */
export function wordmarkLetters(size: number, colours: "tokens" | "literal" = "tokens"): WordmarkLetter[] {
  const colour = (token: string) => colours === "literal"
    ? WORDMARK_COLOURS[token]!
    : `var(${token})`;
  const a = Math.round(size * 0.05);
  const b = Math.round(size * 0.1);
  const c = Math.round(size * 0.15);
  const drop = c + Math.round(size * 0.08);
  const blur = Math.round(size * 0.25);
  return LETTERS.map(([ch, key, tilt]) => {
    const lip = colour(`--p-wm-${key}-lip`);
    return {
      ch,
      style: {
        color: colour(`--p-wm-${key}`),
        rotate: `${tilt}deg`,
        textShadow: `0 ${a}px 0 ${lip}, 0 ${b}px 0 ${lip}, 0 ${c}px 0 ${lip}, 0 ${drop}px ${blur}px rgb(0 0 0 / .2)`,
        ...(ch === "s" && { marginLeft: `-${+(size * S_PULL).toFixed(2)}px` }),
      },
    };
  });
}
