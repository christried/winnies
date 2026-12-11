import type { MotionHarness } from "../../../tests/support/fake-motion";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeLoopEnv } from "../../../tests/support/fake-loop-env";
import { BROADCAST, CALM, EASE, motionHarness, REDUCED, SHOWCASE, withTokens } from "../../../tests/support/fake-motion";
import { createLoopHost } from "./loop-sync";

// The Calm preset and the particle count (#693, spec #477 stories 48 to 51): the Owner's Overlay settings choose Full or
// Calm, and the confetti on or off. Calm is one thing, `[data-motion-preset="calm"]` at or above the surface's root,
// which the token file turns into Calm's knobs and the engine reads for its calm variants; a burst's count follows
// `--particle-count`, which Calm and the confetti off set to 0. Reduced motion still wins.

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockReturnValue(0.5);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/**
 * Whether the recipes a harness ran change only the opacity: a calm fade.
 * @param h the harness, whose log holds every animation they played
 * @returns true when something played and all of it was a fade
 */
const fadesOnly = (h: MotionHarness) => h.log.length > 0 && h.log.every(c => c.keyframes.every(k => Object.keys(k).every(key => key === "opacity" || key === "offset")));

describe("one source of truth: the Calm preset at the surface's root", () => {
  it("a surface whose root sits in the preset is Calm, and one outside it is not", () => {
    expect(motionHarness({ calm: true }).m.calm()).toBe(true);
    expect(motionHarness().m.calm()).toBe(false);
  });

  it("plays the calm variants from the preset alone: the pages fade, the stamp fades in, the card does not hop", () => {
    const calm = motionHarness({ calm: true });
    calm.m.pageFlipIn([
      calm.el(),
      calm.el(),
    ]);
    calm.m.stampIn(calm.el());
    calm.m.cardHop(calm.el());
    expect(fadesOnly(calm)).toBe(true);
    expect(calm.log).toHaveLength(3);

    const full = motionHarness();
    full.m.pageFlipIn([
      full.el(),
      full.el(),
    ]);
    full.m.stampIn(full.el());
    full.m.cardHop(full.el());
    expect(full.log.every(c => c.keyframes.some(k => "transform" in k))).toBe(true);
    expect(full.log).toHaveLength(4);
  });

  it("follows the preset as the root moves in and out of it: the variants, Calm's knobs and the particles", () => {
    const h = motionHarness({ tokens: BROADCAST });
    h.m.watch();
    const card = h.el();
    h.setCalm(true);
    expect(h.m.calm()).toBe(true);
    expect(h.m.T().C).toMatchObject({
      gain: 0.6,
      hop: -4,
      rate: 0.5,
      particles: 0,
    });
    h.m.cardHop(card);
    h.m.burst("cel", card);
    expect(card.calls).toHaveLength(0);
    expect(h.layer.children).toHaveLength(0);

    h.setCalm(false);
    expect(h.m.calm()).toBe(false);
    expect(h.m.T().C).toMatchObject({ gain: 1.25, particles: 28 });
    h.m.cardHop(card);
    h.m.burst("cel", card);
    expect(card.calls).toHaveLength(1);
    expect(h.layer.children).toHaveLength(28);
  });

  it("v-loop drops a running loop that Calm turns off when the preset comes, and brings it back when it goes", () => {
    const h = motionHarness({ tokens: BROADCAST });
    h.m.watch();
    const host = createLoopHost(h.m, fakeLoopEnv());
    const glow = h.el();
    const ring = h.el();
    host.set(glow, "glow");
    host.set(ring, "ring");
    const [fullGlow] = glow.animations;

    h.setCalm(true);
    expect(fullGlow?.cancelled).toBe(true);
    expect(glow.animations.filter(a => !a.cancelled)).toHaveLength(0);
    // A loop Calm keeps runs on, at Calm's rate.
    expect(ring.animations.filter(a => !a.cancelled).map(a => a.playbackRate)).toEqual([0.5]);

    h.setCalm(false);
    expect(glow.animations.filter(a => !a.cancelled)).toHaveLength(1);
  });

  // Winniebert on the Overlay (#694, `04-motion-and-sound.md` Part 9): he stands still in his Mood under Calm, his face
  // still changing. Neither of his loops starts, and his Cheer's hop and Party's jump play nothing.
  it("winniebert stands still under Calm: no breathe, no snooze, no hop, no jump", () => {
    const h = motionHarness({ calm: true });
    const winniebert = h.el();
    expect(h.m.loop(winniebert, "breathe")).toBeNull();
    expect(h.m.loop(winniebert, "snooze")).toBeNull();
    expect(h.m.winniebertHop(winniebert)).toBeNull();
    expect(h.m.winniebertJump(winniebert)).toBeNull();
    expect(winniebert.calls).toHaveLength(0);

    const full = motionHarness();
    expect(full.m.loop(full.el(), "breathe")).not.toBeNull();
    expect(full.m.winniebertHop(full.el())).not.toBeNull();
  });
});

/** What `[data-confetti="off"]` makes of the Overlay's Broadcast tokens: Full's knobs, no particles. */
const CONFETTI_OFF = withTokens(BROADCAST, { "--particle-count": "0" });

// Every recipe that makes particles, as the Overlay and the other surfaces call them.
const PARTICLE_RECIPES: [name: string, run: (h: MotionHarness) => void][] = [
  [
    "a burst",
    h => h.m.burst("cel", h.el()),
  ],
  [
    "a burst with its own count",
    h => h.m.burst("cel", h.el(), { n: 50 }),
  ],
  [
    "a rain",
    h => h.m.rain("cel", { k: 1.5 }),
  ],
  [
    "a rain with its own count",
    h => h.m.rain("cel", { n: 24 }),
  ],
  [
    "the Overlay's Won (B05)",
    h => h.m.won(h.el(), h.el(), true),
  ],
  [
    "a Won on a page (C01)",
    h => h.m.won(h.el(), h.el()),
  ],
  [
    "the copy's fountain",
    h => h.m.copyReady(h.el(), h.el()),
  ],
  [
    "a Boop",
    h => void h.m.boop(h.el()),
  ],
  [
    "the Overlay's hour",
    h => h.m.tick([
      h.el({
        dataset: { pos: "0" },
      }),
    ], "ov-total", "hour", h.el()),
  ],
  [
    "a Showcase minute",
    (h) => {
      h.setCfg({ dialect: "showcase" });
      h.m.tick([
        h.el({
          dataset: { pos: "0" },
        }),
      ], "total", "min", h.el());
    },
  ],
  [
    "a stage change's puff",
    h => h.m.stageChange(h.el()),
  ],
  [
    "a Counter at its Target",
    h => h.m.full(h.el()),
  ],
  [
    "a Showcase row's plop",
    (h) => {
      h.setCfg({ dialect: "showcase" });
      h.m.enterRow(h.el());
    },
  ],
  [
    "a deleted row's poof",
    h => void h.m.exitRow(h.el()),
  ],
  [
    "the wordmark's sparkles",
    h => void h.m.wordmarkDrop([
      h.el(),
    ], h.el()),
  ],
];

describe("the WON! stamp under Calm (B05, frame 29e)", () => {
  // Upright and at .92, as the kit's `ov-stamp--calm` (`overlay-look.css` draws it so): the fades go to and from there.
  it("fades in to where it rests, and leaves by fading out from there", () => {
    const h = motionHarness({ calm: true });
    h.env.styleOf(withTokens(CALM, { opacity: "0.92" }));
    const stamp = h.el();
    h.m.stampIn(stamp);
    void h.m.stampOut(stamp);
    expect(stamp.calls.map(c => [c.keyframes, c.options])).toEqual([
      [
        [
          { opacity: 0 },
          { opacity: 0.92 },
        ],
        { duration: 240, fill: "backwards" },
      ],
      [
        [
          { opacity: 0.92 },
          { opacity: 0 },
        ],
        { duration: 240, easing: EASE.in, fill: "forwards" },
      ],
    ]);
  });

  it("leaves with nothing to see under reduced motion, as it does today", () => {
    const h = motionHarness({
      tokens: REDUCED,
      calm: true,
      cfg: { reduced: true, reducedIsCalm: true },
    });
    void h.m.stampOut(h.el());
    expect(h.log).toHaveLength(0);
  });
});

describe("the Complete entrance under Calm (C03, Part 9)", () => {
  // The card leaves out C03's jelly, wave and morph under Calm (`overlay-card.vue`): what is left fades.
  it("the banner and the keyline fade in, and no confetti flies", () => {
    const h = motionHarness({ calm: true });
    const banner = h.el();
    const glow = h.el();
    h.m.bannerDrop(banner);
    h.m.ringIn(glow);
    h.m.burst("cel", h.el(), { size: 30 });
    h.m.rain("cel", { k: 1.5, size: 34 });
    expect([banner, glow].map(el => el.calls.map(c => [c.keyframes, c.options.duration]))).toEqual([
      [
        [
          [
            { opacity: 0 },
            { opacity: 1 },
          ],
          240,
        ],
      ],
      [
        [
          [
            { opacity: 0 },
            { opacity: 1 },
          ],
          240,
        ],
      ],
    ]);
    expect(h.layer.children).toHaveLength(0);
  });

  it("the keyline rings in under Full, and stands under reduced motion", () => {
    const full = motionHarness({ tokens: BROADCAST });
    const glow = full.el();
    full.m.ringIn(glow);
    expect(glow.calls[0]?.keyframes[0]).toEqual({ transform: "scale(.94)", opacity: 0 });

    const reduced = motionHarness({
      tokens: REDUCED,
      calm: true,
      cfg: { reduced: true, reducedIsCalm: true },
    });
    reduced.m.ringIn(reduced.el());
    expect(reduced.log).toHaveLength(0);
  });
});

describe("zero particles under Calm and with the confetti off", () => {
  it.each(PARTICLE_RECIPES)("%s makes one where the particle count allows it", (_name, run) => {
    const h = motionHarness({ tokens: SHOWCASE });
    run(h);
    vi.runAllTimers();
    expect(h.layer.children.length).toBeGreaterThan(0);
  });

  it.each(PARTICLE_RECIPES)("%s makes none under Calm", (_name, run) => {
    const h = motionHarness({ tokens: BROADCAST, calm: true });
    run(h);
    vi.runAllTimers();
    expect(h.layer.children).toHaveLength(0);
  });

  it.each(PARTICLE_RECIPES)("%s makes none with the confetti off", (_name, run) => {
    const h = motionHarness({ tokens: CONFETTI_OFF });
    run(h);
    vi.runAllTimers();
    expect(h.layer.children).toHaveLength(0);
  });

  it("the confetti off keeps Full's motion: the stamp tilts in, the card hops, the pages flip", () => {
    const h = motionHarness({ tokens: CONFETTI_OFF });
    const stamp = h.el();
    const card = h.el();
    const row = h.el();
    h.m.stampIn(stamp);
    h.m.cardHop(card);
    h.m.pageFlipIn([row]);
    expect(stamp.calls[0]?.keyframes[0]).toEqual({ transform: "translate(-50%,-50%) scale(2.4) rotate(-20deg)", opacity: 0 });
    expect(card.calls).toHaveLength(1);
    expect(row.calls[0]?.keyframes[0]).toEqual({ transform: "translateY(14px) rotateX(-70deg)", opacity: 0 });
    expect(h.m.calm()).toBe(false);
  });
});

describe("reduced motion still wins over Calm", () => {
  /**
   * A browser source that asks for reduced motion, under the Owner's Calm.
   * @param reducedIsCalm whether the surface plays the calm variants under reduced motion, as the Overlay's does
   * @returns the harness
   */
  const reducedCalm = (reducedIsCalm: boolean) => motionHarness({
    tokens: REDUCED,
    calm: true,
    cfg: { reduced: true, reducedIsCalm },
  });

  it("on the Overlay only the calm variants play, at the hand-off's durations, and nothing else moves", () => {
    const h = reducedCalm(true);
    const rows = [
      h.el(),
      h.el(),
    ];
    const stamp = h.el();
    h.m.pageFlipIn(rows);
    h.m.stampIn(stamp);
    h.m.cardHop(h.el());
    h.m.jelly("cel", h.el());
    h.m.tick([
      h.el({
        dataset: { pos: "0" },
      }),
    ], "ov-total", "sec");
    void h.m.stampOut(stamp);
    h.m.won(h.el(), h.el(), true);
    h.m.rain("cel");
    expect(h.m.loop(h.el(), "ring")).toBeNull();
    expect(h.log.map(c => [c.keyframes, c.options.duration])).toEqual([
      [
        [
          { opacity: 0 },
          { opacity: 1 },
        ],
        240,
      ],
      [
        [
          { opacity: 0 },
          { opacity: 1 },
        ],
        240,
      ],
      [
        [
          { opacity: 0 },
          { opacity: 1 },
        ],
        240,
      ],
    ]);
    expect(h.layer.children).toHaveLength(0);
  });

  it("on any other surface nothing plays at all", () => {
    const h = reducedCalm(false);
    h.m.pageFlipIn([
      h.el(),
    ]);
    h.m.stampIn(h.el());
    h.m.cardEnter(h.el());
    h.m.bannerDrop(h.el());
    expect(h.log).toHaveLength(0);
  });
});
