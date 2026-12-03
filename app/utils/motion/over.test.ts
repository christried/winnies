import { describe, expect, it } from "vitest";
import { EASE, motionHarness, REDUCED, WORKSPACE } from "../../../tests/support/fake-motion";

// The drag-over move of a dragged row's neighbours and of the dashed slot (R20, #421): `translateY(from) → translateY(to)`
// over `--dur-base` with `--spring-snappy`. The handoff's prototype does it with a stylesheet transition of that timing;
// here it is a recipe like every other animation (ADR-0003), so Reduce motion and the Responsive tier switch it off.

describe("over", () => {
  it("moves a neighbour from where it is to where it makes room, over --dur-base with --spring-snappy", () => {
    const h = motionHarness();
    const row = h.el();

    const animation = h.m.over(row, 0, -90);

    expect(h.log).toHaveLength(1);
    expect(h.log[0]).toMatchObject({
      target: row,
      keyframes: [
        { transform: "translateY(0px)" },
        { transform: "translateY(-90px)" },
      ],
      options: { duration: 240, easing: EASE.snappy },
    });
    expect(h.log[0]!.animation).toBe(animation);
  });

  it("holds nothing once it has ended: the caller's own style is the resting place", () => {
    const h = motionHarness();

    h.m.over(h.el(), 0, 90);

    expect(h.log[0]!.options.fill).toBeUndefined();
  });

  it("moves it back from a place halfway", () => {
    const h = motionHarness();

    h.m.over(h.el(), -42.5, 0);

    expect(h.log[0]!.keyframes).toEqual([
      { transform: "translateY(-42.5px)" },
      { transform: "translateY(0px)" },
    ]);
  });

  it("takes its duration from the tokens", () => {
    const h = motionHarness({
      tokens: { ...WORKSPACE, "--dur-base": "300ms" },
    });

    h.m.over(h.el(), 0, 90);

    expect(h.log[0]!.options.duration).toBe(300);
  });

  it("creates nothing where there is no way to go", () => {
    const h = motionHarness();

    expect(h.m.over(h.el(), 90, 90)).toBeNull();
    expect(h.log).toHaveLength(0);
  });

  it("creates nothing and returns null under reduced motion", () => {
    const h = motionHarness({
      tokens: REDUCED,
      cfg: { reduced: true },
    });

    expect(h.m.over(h.el(), 0, 90)).toBeNull();
    expect(h.log).toHaveLength(0);
  });

  it("creates nothing when the Responsive tier is switched off", () => {
    const h = motionHarness({
      cfg: { resp: false },
    });

    expect(h.m.over(h.el(), 0, 90)).toBeNull();
    expect(h.log).toHaveLength(0);
  });

  it("does nothing for an element that is not mounted yet", () => {
    const h = motionHarness();

    expect(h.m.over(null, 0, 90)).toBeNull();
    expect(h.log).toHaveLength(0);
  });
});
