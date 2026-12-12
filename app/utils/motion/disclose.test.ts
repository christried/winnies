import { describe, expect, it } from "vitest";
import { EASE, motionHarness, REDUCED } from "../../../tests/support/fake-motion";

// The Briefing's open and fold (04-motion-and-sound.md Part 13, spec #763): the text's height eases open or shut with
// the disclosure's height ease, which the hand-off names but does not time: --dur-base with --ease-standard
// (`docs/design-deviations.md`, #766). The chevron turns 180° with it.

describe("disclose", () => {
  it("eases a part's height from one size to another over --dur-base with --ease-standard", () => {
    const h = motionHarness();
    const body = h.el();

    const animation = h.m.disclose(body, 120, 0);

    expect(h.log[0]).toMatchObject({
      target: body,
      keyframes: [
        { height: "120px" },
        { height: "0px" },
      ],
      options: { duration: 240, easing: EASE.standard },
    });
    expect(h.log[0]!.animation).toBe(animation);
  });

  it("creates nothing under reduced motion: the part takes its size at once", () => {
    const h = motionHarness({
      tokens: REDUCED,
      cfg: { reduced: true },
    });
    expect(h.m.disclose(h.el(), 0, 120)).toBeNull();
    expect(h.log).toEqual([]);
  });
});

describe("chevronTurn", () => {
  it("turns a chevron 180° into the place it now rests in, with the disclosure's timing", () => {
    const h = motionHarness();
    const chevron = h.el();

    h.m.chevronTurn(chevron, 180);

    expect(h.log[0]).toMatchObject({
      target: chevron,
      keyframes: [
        { transform: "rotate(180deg)" },
        { transform: "none" },
      ],
      options: { duration: 240, easing: EASE.standard },
    });
  });
});
