import { describe, expect, it } from "vitest";
import { wordmarkLetters } from "./wordmark";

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
});
