import type { FakeElement } from "../../../tests/support/fake-motion";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EASE, motionHarness, SHOWCASE } from "../../../tests/support/fake-motion";

// The Landing hero's three moments (#459, spec #456, frame 19e): S03 the wordmark drop, S04 the parallax chips, S05 the
// sign-in nudge. Values from LandingPage.dc.html's `intro()`, `heroMove()` and `nudge()`. And the Landing's entrance (#650):
// how a part comes in, and the hero's order.

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockReturnValue(0.5);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("wordmarkDrop (S03)", () => {
  const box = {
    left: 100,
    top: 50,
    width: 700,
    height: 160,
  };

  it("drops each letter from 200px up, 80ms after the one before, from its on-load pose", () => {
    const h = motionHarness({ tokens: SHOWCASE });
    const letters = Array.from({ length: 7 }, () => h.el());
    h.m.wordmarkDrop(letters, h.el({ rect: box }));
    expect(h.log).toHaveLength(7);
    expect(h.log[0]).toMatchObject({
      target: letters[0],
      keyframes: [
        { transform: "translateY(-200px) scale(.8,1.25)", opacity: 0 },
        { transform: "translateY(0) scale(1.25,.75)", opacity: 1, offset: 0.55 },
        { transform: "translateY(-20px) scale(.95,1.06)", offset: 0.76 },
        { transform: "none", opacity: 1 },
      ],
      options: {
        duration: 900,
        delay: 410,
        easing: EASE.out,
        fill: "backwards",
      },
    });
    expect(h.log[6]?.options.delay).toBe(410 + 6 * 80);
  });

  it("bursts 26 sparkles from the wordmark as the last letter lands, and cues hero.drop", () => {
    const h = motionHarness({ tokens: SHOWCASE, cue: true });
    const letters = Array.from({ length: 7 }, () => h.el());
    h.m.wordmarkDrop(letters, h.el({ rect: box }));
    const at = 410 + 6 * 80 + 900 * 0.55;
    vi.advanceTimersByTime(at - 1);
    expect(h.layer.children).toHaveLength(0);
    vi.advanceTimersByTime(1);
    const sparkles = h.layer.children as unknown as FakeElement[];
    expect(sparkles).toHaveLength(26);
    expect(sparkles[0]?.style).toMatchObject({ left: "450px", top: "130px" });
    expect(h.cues).toEqual([
      ["hero.drop", "S03"],
    ]);
  });

  it("drops a nav's letters from a height scaled to its size, with no sparkles and no cue (#511)", () => {
    const h = motionHarness({ tokens: SHOWCASE, cue: true });
    const letters = Array.from({ length: 7 }, () => h.el());
    void h.m.wordmarkDrop(letters, h.el({ rect: box }), { scale: 0.25, sparkles: false });
    expect(h.log).toHaveLength(7);
    expect(h.log[0]?.keyframes).toEqual([
      { transform: "translateY(-50px) scale(.8,1.25)", opacity: 0 },
      { transform: "translateY(0) scale(1.25,.75)", opacity: 1, offset: 0.55 },
      { transform: "translateY(-5px) scale(.95,1.06)", offset: 0.76 },
      { transform: "none", opacity: 1 },
    ]);
    expect(h.log[6]?.options.delay).toBe(410 + 6 * 80);
    vi.runAllTimers();
    expect(h.layer.children).toHaveLength(0);
    expect(h.cues).toEqual([]);
  });

  it("settles once the last letter has landed", async () => {
    const h = motionHarness({ tokens: SHOWCASE });
    const letters = Array.from({ length: 2 }, () => h.el());
    let settled = false;
    void h.m.wordmarkDrop(letters, h.el({ rect: box })).then(() => {
      settled = true;
    });
    h.log[0]?.animation.finish();
    await Promise.resolve();
    await Promise.resolve();
    expect(settled).toBe(false);
    h.log[1]?.animation.finish();
    await vi.waitFor(() => expect(settled).toBe(true));
  });

  it("settles at once under reduced motion", async () => {
    const h = motionHarness({ tokens: SHOWCASE });
    h.env.changeMedia(true);
    await expect(h.m.wordmarkDrop([
      h.el(),
    ], h.el({ rect: box }))).resolves.toBeUndefined();
  });

  it("plays nothing and bursts nothing under reduced motion", () => {
    const h = motionHarness({ tokens: SHOWCASE });
    h.env.changeMedia(true);
    h.m.wordmarkDrop([
      h.el(),
      h.el(),
    ], h.el({ rect: box }));
    vi.runAllTimers();
    expect(h.log).toHaveLength(0);
    expect(h.layer.children).toHaveLength(0);
  });

  it("bursts nothing when reduced motion comes on before the letters land", () => {
    const h = motionHarness({ tokens: SHOWCASE });
    h.m.wordmarkDrop([
      h.el(),
    ], h.el({ rect: box }));
    h.env.setAttr("data-motion", "reduce");
    vi.runAllTimers();
    expect(h.layer.children).toHaveLength(0);
  });
});

describe("landingEnter (#650)", () => {
  // How a part of the Landing comes in: each kind as the deviation log writes it down.
  const KINDS = {
    drop: [
      { transform: "translateY(-120px) scale(.94,1.1)", opacity: 0 },
      { transform: "translateY(0) scale(1.06,.9)", opacity: 1, offset: 0.55 },
      { transform: "translateY(-12px) scale(.98,1.03)", offset: 0.76 },
      { transform: "none", opacity: 1 },
    ],
    rise: [
      { transform: "translateY(64px) scale(.94)", opacity: 0 },
      { transform: "none", opacity: 1 },
    ],
    left: [
      { transform: "translateX(-120px) rotate(-5deg)", opacity: 0 },
      { transform: "none", opacity: 1 },
    ],
    right: [
      { transform: "translateX(120px) rotate(5deg)", opacity: 0 },
      { transform: "none", opacity: 1 },
    ],
    arrive: [
      { transform: "translateX(70%) rotate(8deg)", opacity: 0 },
      { transform: "none", opacity: 1 },
    ],
  } as const;

  it.each(Object.keys(KINDS) as (keyof typeof KINDS)[])("brings a part in by %s, from out of sight to its rest, held out of sight through its delay", (kind) => {
    const h = motionHarness({ tokens: SHOWCASE });
    const part = h.el();
    const a = h.m.landingEnter(part, kind, 250);
    expect(a).toBe(h.log[0]?.animation);
    expect(h.log[0]).toMatchObject({
      target: part,
      keyframes: KINDS[kind],
      options: { delay: 250, fill: "backwards" },
    });
  });

  it("drops a part on S03's timing: it falls, squashes as it lands and bounces", () => {
    const h = motionHarness({ tokens: SHOWCASE });
    h.m.landingEnter(h.el(), "drop");
    expect(h.log[0]?.options).toMatchObject({
      duration: 900,
      delay: 0,
      easing: EASE.out,
    });
  });

  it.each(["rise", "left", "right", "arrive"] as const)("brings a part in by %s on the bouncy spring, which overshoots its rest and settles", (kind) => {
    const h = motionHarness({ tokens: SHOWCASE });
    h.m.landingEnter(h.el(), kind);
    expect(h.log[0]?.options).toMatchObject({
      duration: 900,
      easing: EASE.bouncy,
    });
  });

  it("plays nothing, so it hides nothing, under reduced motion", () => {
    const h = motionHarness({ tokens: SHOWCASE });
    h.env.changeMedia(true);
    expect(h.m.landingEnter(h.el(), "drop", 100)).toBeNull();
    expect(h.log).toHaveLength(0);
  });
});

describe("heroEntrance (#650)", () => {
  /**
   * The hero as it mounts: the wordmark's letters start to drop (S03) and, in the same moment, its entrance.
   * @returns the letters' drops and the three parts
   */
  function mountHero() {
    const h = motionHarness({ tokens: SHOWCASE });
    const letters = Array.from({ length: 7 }, () => h.el());
    void h.m.wordmarkDrop(letters, h.el({
      rect: {
        left: 0,
        top: 0,
        width: 700,
        height: 160,
      },
    }));
    const [headline, buttons, winniebert] = [
      h.el(),
      h.el(),
      h.el(),
    ];
    h.m.heroEntrance(headline, buttons, winniebert);
    const drops = h.log.filter(c => letters.includes(c.target));
    const of = (el: typeof headline) => h.log.find(c => c.target === el)!;
    return {
      h,
      drops,
      headline: of(headline),
      buttons: of(buttons),
      winniebert: of(winniebert),
    };
  }

  it("drops the headline and then the buttons as the letters drop, while the wordmark still falls", () => {
    const { drops, headline, buttons } = mountHero();
    const firstStarts = drops[0]!.options.delay!;
    const lastLands = drops[6]!.options.delay! + 900 * 0.55;
    expect(headline.keyframes[0]).toEqual({ transform: "translateY(-120px) scale(.94,1.1)", opacity: 0 });
    expect(buttons.keyframes).toEqual(headline.keyframes);
    expect(headline.options.delay).toBeGreaterThan(firstStarts);
    expect(buttons.options.delay).toBeGreaterThan(headline.options.delay!);
    expect(buttons.options.delay).toBeLessThan(lastLands);
    // Usable within about a second: S03's fall lands within the first fifth of its 900ms.
    expect(buttons.options.delay! + 900 / 5).toBeLessThanOrEqual(1000);
  });

  it("then brings Winniebert and his chips in from the right, on the bouncy spring", () => {
    const { buttons, winniebert } = mountHero();
    expect(winniebert.keyframes[0]).toEqual({ transform: "translateX(70%) rotate(8deg)", opacity: 0 });
    expect(winniebert.options).toMatchObject({ easing: EASE.bouncy, fill: "backwards" });
    expect(winniebert.options.delay).toBeGreaterThan(buttons.options.delay!);
  });

  it("hides and plays nothing under reduced motion, so the headline, the buttons and Winniebert are there with the wordmark", () => {
    const h = motionHarness({ tokens: SHOWCASE });
    h.env.changeMedia(true);
    h.m.heroEntrance(h.el(), h.el(), h.el());
    expect(h.log).toHaveLength(0);
  });
});

describe("heroParallax (S04)", () => {
  it("glides a chip toward the pointer, 36px per unit of depth at the hero's edge, and holds it there", () => {
    const h = motionHarness({ tokens: SHOWCASE });
    const chip = h.el();
    // Pointer at the right edge, a quarter of the way up from the middle.
    h.m.heroParallax(chip, 0.5, -0.25, 2);
    expect(h.log[0]).toMatchObject({
      target: chip,
      keyframes: [
        { transform: "none" },
        { transform: "translate(36.0px,-18.0px)" },
      ],
      options: { duration: 600, easing: EASE.out, fill: "forwards" },
    });
  });

  it("starts each move where the chip is and drops the move before it", () => {
    const h = motionHarness({ tokens: SHOWCASE });
    const chip = h.el();
    h.m.heroParallax(chip, 0.5, 0, 1);
    h.env.styleOf({ ...SHOWCASE, transform: "matrix(1, 0, 0, 1, 9, 0)" });
    h.m.heroParallax(chip, -0.5, 0, 1);
    expect(h.log[0]?.animation.cancelled).toBe(true);
    expect(h.log[1]?.keyframes).toEqual([
      { transform: "matrix(1, 0, 0, 1, 9, 0)" },
      { transform: "translate(-18.0px,0.0px)" },
    ]);
  });

  it("puts the chip back at rest and moves nothing under reduced motion", () => {
    const h = motionHarness({ tokens: SHOWCASE });
    const chip = h.el();
    h.m.heroParallax(chip, 0.5, 0.5, 1);
    h.env.setAttr("data-motion", "reduce");
    expect(h.m.heroParallax(chip, 0.5, 0.5, 1)).toBeNull();
    expect(h.log).toHaveLength(1);
    expect(h.log[0]?.animation.cancelled).toBe(true);
  });
});

describe("signInNudge (S05)", () => {
  it("wiggles the button once over 900ms", () => {
    const h = motionHarness({ tokens: SHOWCASE });
    const button = h.el();
    h.m.signInNudge(button);
    expect(h.log[0]).toMatchObject({
      target: button,
      keyframes: [
        { transform: "none" },
        { transform: "rotate(-4deg) scale(1.05)", offset: 0.15 },
        { transform: "rotate(4deg) scale(1.05)", offset: 0.3 },
        { transform: "rotate(-3deg) scale(1.03)", offset: 0.45 },
        { transform: "rotate(2deg)", offset: 0.6 },
        { transform: "none" },
      ],
      options: { duration: 900, easing: EASE["in-out"] },
    });
  });

  it("is an Ambient moment: nothing under reduced motion or while the ambient motion is paused", () => {
    const reduced = motionHarness({ tokens: SHOWCASE });
    reduced.env.changeMedia(true);
    expect(reduced.m.signInNudge(reduced.el())).toBeNull();
    const paused = motionHarness({
      tokens: { ...SHOWCASE, "--ambient-motion": "paused" },
    });
    expect(paused.m.signInNudge(paused.el())).toBeNull();
  });
});

describe("boop (S02)", () => {
  const box = {
    left: 100,
    top: 50,
    width: 320,
    height: 275,
  };

  it("hops Winniebert, bursts 18 confetti from him and cues winniebert.boop", () => {
    const h = motionHarness({ tokens: SHOWCASE, cue: true });
    const winniebert = h.el({ rect: box });
    const hop = h.m.boop(winniebert);
    expect(hop).toBe(h.log[0]?.animation);
    expect(h.log[0]).toMatchObject({
      target: winniebert,
      keyframes: [
        { transform: "none" },
        { transform: `translateY(${-24 * 1.6}px) scale(.95,1.06)`, offset: 0.4 },
        { transform: "scale(1.06,.94)", offset: 0.75 },
        { transform: "none" },
      ],
    });
    const confetti = h.layer.children as unknown as FakeElement[];
    expect(confetti).toHaveLength(18);
    expect(confetti.map(c => c.style.background)).toEqual(expect.arrayContaining([
      "var(--confetti-1)",
      "var(--confetti-2)",
      "var(--confetti-4)",
      "var(--confetti-5)",
    ]));
    vi.runAllTimers();
    expect(h.cues).toEqual([
      ["winniebert.boop", "S02"],
    ]);
  });

  it("bursts 14 confetti in the smaller form, the Changelog's", () => {
    const h = motionHarness({ tokens: SHOWCASE });
    h.m.boop(h.el({ rect: box }), "small");
    expect(h.layer.children).toHaveLength(14);
  });

  it("plays nothing and bursts nothing under reduced motion", () => {
    const h = motionHarness({ tokens: SHOWCASE });
    h.env.changeMedia(true);
    expect(h.m.boop(h.el({ rect: box }))).toBeNull();
    expect(h.log).toHaveLength(0);
    expect(h.layer.children).toHaveLength(0);
  });
});

describe("footageFade (#531, #577)", () => {
  it("fades the clip that comes next in over the one before, over --dur-land", () => {
    const h = motionHarness({ tokens: SHOWCASE });
    const picture = h.el();
    h.m.footageFade(picture);
    expect(h.log[0]).toMatchObject({
      target: picture,
      keyframes: [
        { opacity: 0 },
        { opacity: 1 },
      ],
      options: { duration: 600, easing: EASE["in-out"] },
    });
  });

  it("is an Ambient moment: nothing under reduced motion or while the ambient motion is paused", () => {
    const reduced = motionHarness({ tokens: SHOWCASE });
    reduced.env.changeMedia(true);
    expect(reduced.m.footageFade(reduced.el())).toBeNull();
    const paused = motionHarness({
      tokens: { ...SHOWCASE, "--ambient-motion": "paused" },
    });
    expect(paused.m.footageFade(paused.el())).toBeNull();
  });
});
