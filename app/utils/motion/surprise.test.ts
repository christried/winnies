import { describe, expect, it } from "vitest";
import { EASE, motionHarness, REDUCED } from "../../../tests/support/fake-motion";

// Surprise me in Create Winnie (04-motion-and-sound.md Part 11, #714): the drawn list rises in, a rerolling row's die
// turns, the answer pops in place, a removed row slides out and the rows below close up, and the notices fade in.
// Under reduced motion none of it plays: the list and its rows simply change.

describe("surpriseEnter", () => {
  it("raises and fades in the first ten rows, 40 ms apart, over --dur-base with --ease-out; the rest appear at once", () => {
    const h = motionHarness();
    const rows = Array.from({ length: 12 }, () => h.el());

    h.m.surpriseEnter(rows);

    expect(h.log).toHaveLength(10);
    expect(h.log[0]).toMatchObject({
      target: rows[0],
      keyframes: [
        { opacity: 0, transform: "translateY(10px) scale(.98)" },
        { opacity: 1, transform: "none" },
      ],
      options: {
        duration: 240,
        easing: EASE.out,
        delay: 0,
        fill: "backwards",
      },
    });
    expect(h.log[9]).toMatchObject({
      target: rows[9],
      options: { delay: 360 },
    });
  });
});

describe("surpriseRoll", () => {
  it("turns the die over --dur-tick with --ease-in-out, for as long as the reroll waits", () => {
    const h = motionHarness();
    const die = h.el();

    h.m.surpriseRoll(die);

    expect(h.log[0]).toMatchObject({
      target: die,
      keyframes: [
        { transform: "rotate(0deg)" },
        { transform: "rotate(200deg)", offset: 0.6 },
        { transform: "rotate(360deg)" },
      ],
      options: { duration: 480, easing: EASE["in-out"], iterations: Infinity },
    });
  });
});

describe("surpriseSwap", () => {
  it("pops the new Challenge in from .97 over --dur-base with --ease-spring", () => {
    const h = motionHarness();
    const row = h.el();

    h.m.surpriseSwap(row);

    expect(h.log[0]).toMatchObject({
      target: row,
      keyframes: [
        { transform: "scale(.97)" },
        { transform: "none" },
      ],
      options: { duration: 240, easing: EASE.spring },
    });
  });
});

describe("surpriseLeave and surpriseCloseGap", () => {
  it("slides a removed row 16 px right, smaller and fading, over --dur-fast with --ease-in", () => {
    const h = motionHarness();
    const row = h.el();

    void h.m.surpriseLeave(row);

    expect(h.log[0]).toMatchObject({
      target: row,
      keyframes: [
        { opacity: 1, transform: "none" },
        { opacity: 0, transform: "translateX(16px) scale(.98)" },
      ],
      options: { duration: 160, easing: EASE.in, fill: "forwards" },
    });
  });

  it("closes the gap from where a row stood over --dur-base with --ease-out", () => {
    const h = motionHarness();
    const row = h.el();

    h.m.surpriseCloseGap(row, 74);

    expect(h.log[0]).toMatchObject({
      target: row,
      keyframes: [
        { transform: "translateY(74px)" },
        { transform: "none" },
      ],
      options: { duration: 240, easing: EASE.out },
    });
  });
});

describe("surpriseNotice", () => {
  it("fades a notice in over --dur-fast", () => {
    const h = motionHarness();
    const note = h.el();

    h.m.surpriseNotice(note);

    expect(h.log[0]).toMatchObject({
      target: note,
      keyframes: [
        { opacity: 0 },
        { opacity: 1 },
      ],
      options: { duration: 160, easing: EASE.out },
    });
  });
});

describe("under reduced motion", () => {
  it("plays none of them: the list and its rows simply change", async () => {
    const h = motionHarness({
      tokens: REDUCED,
      cfg: { reduced: true },
    });
    const el = h.el();

    h.m.surpriseEnter([el]);
    expect(h.m.surpriseRoll(el)).toBeNull();
    expect(h.m.surpriseSwap(el)).toBeNull();
    await h.m.surpriseLeave(el);
    expect(h.m.surpriseCloseGap(el, 74)).toBeNull();
    expect(h.m.surpriseNotice(el)).toBeNull();
    expect(h.log).toEqual([]);
  });
});
