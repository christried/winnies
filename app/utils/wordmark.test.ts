import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { WORDMARK_COLOURS, wordmarkLetters } from "./wordmark";

// 03-components.md `wordmark`: each letter its own fill, lip and tilt, a three-step lip of 5/10/15 % of the size and one
// soft shadow; the values are the prototype's `letters(size)` (LandingPage.dc.html).
describe("wordmarkLetters", () => {
  it("spells winnies, each letter with its own colour pair and tilt", () => {
    const letters = wordmarkLetters(40);

    expect(letters.map(l => l.ch).join("")).toBe("winnies");
    expect(letters.map(l => l.style.rotate)).toEqual([
      "-5deg",
      "3deg",
      "-2deg",
      "5deg",
      "-3deg",
      "2deg",
      "-4deg",
    ]);
    expect(letters[0]!.style.color).toBe("var(--p-wm-w)");
    expect(letters[3]!.style.color).toBe("var(--p-wm-n2)");
  });

  it("scales the lip and the soft shadow with the size: the hero's 136px", () => {
    const [first] = wordmarkLetters(136);

    expect(first!.style.textShadow).toBe("0 7px 0 var(--p-wm-w-lip), 0 14px 0 var(--p-wm-w-lip), 0 20px 0 var(--p-wm-w-lip), 0 31px 34px rgb(0 0 0 / .2)");
  });

  it("scales them down for the nav's 40px", () => {
    const [first] = wordmarkLetters(40);

    expect(first!.style.textShadow).toBe("0 2px 0 var(--p-wm-w-lip), 0 4px 0 var(--p-wm-w-lip), 0 6px 0 var(--p-wm-w-lip), 0 9px 10px rgb(0 0 0 / .2)");
  });

  // #555: Mochiy's own spacing of "e" and "s" left 0.107em of ink between them at 136px, where the other pairs have
  // 0.044 to 0.092em (0.063em on average, measured in a browser, tilts included). The "s" is pulled in by 0.04em.
  it("pulls the s toward the e by 4 % of the size, and no other letter", () => {
    const letters = wordmarkLetters(136);

    expect(letters[6]!.style.marginLeft).toBe("-5.44px");
    expect(letters.slice(0, 6).map(l => l.style.marginLeft)).toEqual(Array(6).fill(undefined));
  });

  it("scales the pull with the size: the nav's 30px and 40px, the footer's 32px", () => {
    expect(wordmarkLetters(40)[6]!.style.marginLeft).toBe("-1.6px");
    expect(wordmarkLetters(30)[6]!.style.marginLeft).toBe("-1.2px");
    expect(wordmarkLetters(32)[6]!.style.marginLeft).toBe("-1.28px");
  });

  it("pulls the s in the same way for a picture: the card wordmark's 128px and 52px", () => {
    expect(wordmarkLetters(128, "literal")[6]!.style.marginLeft).toBe("-5.12px");
    expect(wordmarkLetters(52, "literal")[6]!.style.marginLeft).toBe("-2.08px");
  });

  // A Preview Card's renderer reads no custom property (#470): the same letters with the tokens' values written out.
  it("writes the colours out for a picture: the 128px card wordmark", () => {
    const letters = wordmarkLetters(128, "literal");

    expect(letters.map(l => l.style.color)).toEqual([
      "#FF6FAE",
      "#FFB547",
      "#FFD84D",
      "#4FD18B",
      "#5CB8FF",
      "#A985FF",
      "#FF6FAE",
    ]);
    expect(letters[0]!.style.textShadow).toBe("0 6px 0 #B0175A, 0 13px 0 #B0175A, 0 19px 0 #B0175A, 0 29px 32px rgb(0 0 0 / .2)");
  });
});

// The written-out colours are the tokens' own: a change to winnies-tokens.css has to reach the cards too.
describe("the wordmark's written-out colours", () => {
  it("holds every --p-wm-* token with its value in winnies-tokens.css", () => {
    const css = readFileSync(resolve(__dirname, "../assets/css/winnies-tokens.css"), "utf8");
    const tokens = Object.fromEntries([
      ...css.matchAll(/(--p-wm-[\w-]+):\s*(#[0-9A-F]+)/gi),
    ].map(([, name, value]) => [name, value]));

    expect(WORDMARK_COLOURS).toEqual(tokens);
  });
});
