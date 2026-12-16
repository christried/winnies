import type { FakeElement } from "../../../tests/support/fake-motion";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BROADCAST, EASE, jellyKf, motionHarness, NONE, REDUCED, SHOWCASE } from "../../../tests/support/fake-motion";

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockReturnValue(0.5);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("won", () => {
  it("jellies the middle, pops the face, and bursts 24 pieces from the face", () => {
    const h = motionHarness();
    const mid = h.el({
      rect: {
        left: 0,
        top: 0,
        width: 100,
        height: 100,
      },
    });
    const face = h.el({
      rect: {
        left: 200,
        top: 300,
        width: 40,
        height: 40,
      },
    });
    h.m.won(mid, face);
    expect(h.log[0]).toMatchObject({
      target: mid,
      keyframes: jellyKf(1),
      options: { duration: 700, easing: EASE.out },
    });
    expect(h.log[1]).toMatchObject({
      target: face,
      keyframes: [
        { transform: "scale(1)" },
        { transform: "scale(1.3)", offset: 0.3 },
        { transform: "scale(1)" },
      ],
      options: { duration: 700, easing: EASE.spring },
    });
    const ps = h.layer.children as unknown as FakeElement[];
    expect(ps).toHaveLength(24);
    expect(ps[0]?.style).toMatchObject({ left: "220px", top: "320px", fontSize: `${24 * (0.6 + 0.5 * 0.8)}px` });
  });

  it("bursts from the middle when there is no face", () => {
    const h = motionHarness();
    const mid = h.el({
      rect: {
        left: 0,
        top: 0,
        width: 100,
        height: 100,
      },
    });
    h.m.won(mid, null);
    expect(h.log[0]?.target).toBe(mid);
    expect(h.log.filter(c => c.target === mid)).toHaveLength(1);
    expect((h.layer.children as unknown as FakeElement[])[0]?.style).toMatchObject({ left: "50px", top: "50px" });
  });

  it("an Overlay jelly is 0.8 of the amplitude", () => {
    const h = motionHarness();
    h.m.won(h.el(), h.el(), true);
    expect(h.log[0]?.keyframes).toEqual(jellyKf(0.8 * 1));
    expect(h.layer.children).toHaveLength(24);
  });

  // Calm's particle count is 0 (#693): its fountain makes none, on the Overlay or anywhere, where a page under Calm once
  // still burst.
  it("under calm the jelly takes Calm's gain and there is no fountain, on the Overlay or a page", () => {
    const overlay = motionHarness({ calm: true });
    overlay.m.won(overlay.el(), overlay.el(), true);
    expect(overlay.log[0]?.keyframes).toEqual(jellyKf(0.8 * 0.6));
    expect(overlay.layer.children).toHaveLength(0);
    const page = motionHarness({ calm: true });
    page.m.won(page.el(), page.el());
    expect(page.layer.children).toHaveLength(0);
  });

  it("follows the Showcase knobs: gain 1.6 in the jelly, 48 pieces", () => {
    const h = motionHarness({ tokens: SHOWCASE });
    h.m.won(h.el(), h.el());
    expect(h.log[0]?.keyframes).toEqual(jellyKf(1 * 1.6));
    expect(h.layer.children).toHaveLength(48);
  });

  it("cues won.yay (C01) after 18% of the jelly time", () => {
    const h = motionHarness({ cue: true });
    h.m.won(h.el(), h.el());
    vi.advanceTimersByTime(700 * 0.18 - 1);
    expect(h.cues).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(h.cues).toEqual([
      ["won.yay", "C01"],
    ]);
  });

  it("works without a face element at all", () => {
    const h = motionHarness();
    h.m.won(h.el(), undefined);
    expect(h.log.some(c => c.keyframes[1]?.transform === "scale(1.3)")).toBe(false);
  });
});

describe("copyReady", () => {
  it("jellies the prompt's card at half amplitude and bursts the Shared View's 28 pieces from the button", () => {
    const h = motionHarness({ tokens: BROADCAST });
    const card = h.el();
    const button = h.el({
      rect: {
        left: 200,
        top: 300,
        width: 40,
        height: 40,
      },
    });
    h.m.copyReady(card, button);
    // The button itself does not move: no pop, unlike C01's Face
    expect(h.log.filter(c => c.target === button)).toEqual([]);
    expect(h.log[0]).toMatchObject({
      target: card,
      keyframes: jellyKf(0.5 * 1.25),
      options: { duration: 700, easing: EASE.out },
    });
    const ps = h.layer.children as unknown as FakeElement[];
    expect(ps).toHaveLength(28);
    expect(ps[0]?.style).toMatchObject({ left: "220px", top: "320px", fontSize: `${24 * (0.6 + 0.5 * 0.8)}px` });
  });

  it("cues won.yay (C01) after 18% of the jelly time", () => {
    const h = motionHarness({ cue: true });
    h.m.copyReady(h.el(), h.el());
    vi.advanceTimersByTime(700 * 0.18 - 1);
    expect(h.cues).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(h.cues).toEqual([
      ["won.yay", "C01"],
    ]);
  });

  it("plays nothing under reduced motion", () => {
    const h = motionHarness({
      tokens: REDUCED,
      cfg: { reduced: true },
    });
    h.m.copyReady(h.el(), h.el());
    expect(h.log).toEqual([]);
    expect(h.layer.children).toHaveLength(0);
  });
});

describe("the other celebratory recipes", () => {
  it("winniebertJump hops twice by default", () => {
    const h = motionHarness();
    const el = h.el();
    h.m.winniebertJump(el);
    expect(h.log.map(c => [c.target, c.keyframes, c.options])).toEqual([
      [
        el,
        [
          { transform: "translateY(0) scale(1,1)" },
          { transform: "translateY(0) scale(1.2,.8)", offset: 0.15 },
          { transform: `translateY(${-90}px) scale(.9,1.15) rotate(-10deg)`, offset: 0.45 },
          { transform: "translateY(0) scale(1.15,.85)", offset: 0.75 },
          NONE,
        ],
        { duration: 1100, easing: EASE["in-out"], iterations: 2 },
      ],
    ]);
  });

  it("winniebertJump takes n and follows the gain", () => {
    const h = motionHarness({ tokens: SHOWCASE });
    h.m.winniebertJump(h.el(), 5);
    expect(h.log[0]?.options.iterations).toBe(5);
    expect(h.log[0]?.keyframes[2]).toEqual({ transform: `translateY(${-90 * 1.6}px) scale(.9,1.15) rotate(-10deg)`, offset: 0.45 });
  });

  it.each([
    ["Workspace", undefined, -24],
    ["Showcase", SHOWCASE, -24 * 1.6],
  ])("winniebertHop (%s)", (_name, tokens, hop) => {
    const h = motionHarness({ tokens });
    h.m.winniebertHop(h.el());
    expect(h.log[0]?.keyframes).toEqual([
      NONE,
      { transform: `translateY(${hop}px) scale(.95,1.06)`, offset: 0.4 },
      { transform: "scale(1.06,.94)", offset: 0.75 },
      NONE,
    ]);
    expect(h.log[0]?.options).toEqual({ duration: 700, easing: EASE.out });
  });

  it("unfurl", () => {
    const h = motionHarness();
    h.m.unfurl(h.el());
    expect(h.log[0]?.keyframes).toEqual([
      { transform: "scaleY(0)", opacity: 0 },
      { transform: "scaleY(1)", opacity: 1, offset: 0.35 },
      { transform: "scaleY(1)", opacity: 1 },
    ]);
    expect(h.log[0]?.options).toEqual({ duration: 600 * 1.2, easing: EASE.bouncy });
  });

  it("doneRise: Minimal's Complete card fades in and rises 8px over --dur-land, eased out (04-motion-and-sound.md Part 15)", () => {
    const h = motionHarness();
    h.m.doneRise(h.el());
    expect(h.log[0]?.keyframes).toEqual([
      { transform: "translateY(8px)", opacity: 0 },
      { transform: "none", opacity: 1 },
    ]);
    expect(h.log[0]?.options).toEqual({ duration: 600, easing: EASE.out });
  });

  it("flash", () => {
    const h = motionHarness();
    h.m.flash(h.el());
    expect(h.log[0]?.keyframes).toEqual([
      { filter: "brightness(1.35)" },
      { filter: "brightness(1)" },
    ]);
    expect(h.log[0]?.options).toEqual({ duration: 2400 * 0.5, easing: EASE.out });
  });

  it("bannerDrop", () => {
    const h = motionHarness();
    h.m.bannerDrop(h.el());
    expect(h.log[0]?.keyframes).toEqual([
      { transform: "translateY(-220px) rotate(-12deg)", opacity: 0 },
      { transform: "translateY(0) rotate(3deg)", opacity: 1, offset: 0.45 },
      { transform: "translateY(-14px) rotate(-1deg)", offset: 0.65 },
      NONE,
    ]);
    expect(h.log[0]?.options).toEqual({ duration: 600 * 1.5, easing: EASE.out });
  });

  it("bannerDrop under calm only fades", () => {
    const h = motionHarness({ calm: true });
    h.m.bannerDrop(h.el());
    expect(h.log[0]?.keyframes).toEqual([
      { opacity: 0 },
      { opacity: 1 },
    ]);
    expect(h.log[0]?.options).toEqual({ duration: 240 });
  });

  it("all of them are Celebratory: switching the tier off silences them", () => {
    const h = motionHarness({
      cfg: { cel: false },
    });
    h.m.won(h.el(), h.el());
    h.m.winniebertJump(h.el());
    h.m.winniebertHop(h.el());
    h.m.unfurl(h.el());
    h.m.doneRise(h.el());
    h.m.flash(h.el());
    h.m.bannerDrop(h.el());
    expect(h.log).toEqual([]);
    expect(h.layer.children).toHaveLength(0);
  });
});

// The give-up moment (C06, C07; 04-motion-and-sound.md Part 14, spec #763): its parts, each Celebratory.
describe("the give-up moment", () => {
  it("winniebertSigh breathes in for 280 ms, sighs for 720 (deepest at 45 %) and settles for 500, at the Workspace's gain", () => {
    const h = motionHarness();
    const inner = h.el();
    h.m.winniebertSigh(inner);
    expect(h.log).toHaveLength(1);
    expect(h.log[0]).toMatchObject({
      target: inner,
      keyframes: [
        { transform: "translateY(0) scale(1,1)", easing: EASE.out },
        { transform: "translateY(-8px) scale(0.96,1.06)", offset: 280 / 1500, easing: EASE["in-out"] },
        { transform: "translateY(6px) scale(1.08,0.9)", offset: 604 / 1500, easing: EASE["in-out"] },
        { transform: "translateY(4px) scale(1.06,0.92)", offset: 1000 / 1500, easing: EASE.soft },
        { transform: "translateY(0) scale(1,1)" },
      ],
      options: { duration: 1500, easing: "linear" },
    });
  });

  it("winniebertSigh breathes deeper at the Broadcast gain, and its cue names C07 there", async () => {
    const h = motionHarness({
      tokens: BROADCAST,
      cfg: { dialect: "broadcast" },
      cue: true,
    });
    h.m.winniebertSigh(h.el());
    expect(h.log[0]?.keyframes[1]).toMatchObject({ transform: "translateY(-10px) scale(0.95,1.075)" });
    await vi.advanceTimersByTimeAsync(280);
    expect(h.cues).toEqual([
      ["giveup.sigh", "C07"],
    ]);
  });

  it("winniebertSigh's cue sounds as the sigh starts, 280 ms in, as C06 on the Workspace", async () => {
    const h = motionHarness({ cue: true });
    h.m.winniebertSigh(h.el());
    await vi.advanceTimersByTimeAsync(279);
    expect(h.cues).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(h.cues).toEqual([
      ["giveup.sigh", "C06"],
    ]);
  });

  it("sighPuffs sends three Mist puffs of 18, 13 and 9 px from the mouth, 90 ms apart after the delay", () => {
    const h = motionHarness();
    const winniebert = h.el({
      rect: {
        left: 100,
        top: 200,
        width: 180,
        height: 155,
      },
    });
    h.m.sighPuffs(winniebert, { delay: 40 });
    const puffs = h.layer.children as unknown as FakeElement[];
    expect(puffs).toHaveLength(3);
    expect(puffs.map(p => p.style.width)).toEqual(["18px", "13px", "9px"]);
    expect(puffs[0]?.style).toMatchObject({ left: "190px", top: `${200 + 155 * 0.78}px`, background: "var(--color-glum)" });
    const calls = h.log.filter(c => puffs.includes(c.target as unknown as FakeElement));
    expect(calls.map(c => c.options)).toEqual([0, 1, 2].map(i => ({
      duration: 900,
      delay: 40 + i * 90,
      easing: EASE.out,
      fill: "backwards",
    })));
    expect(calls[0]?.keyframes).toEqual([
      { transform: "translate(-50%,-50%) translate(0px,0px) scale(.4)", opacity: 0.9 },
      { transform: "translate(-50%,-50%) translate(28px,-22px) scale(1)", opacity: 0 },
    ]);
    expect(calls[2]?.keyframes[1]).toEqual({ transform: "translate(-50%,-50%) translate(44px,-36px) scale(1)", opacity: 0 });
  });

  // A give up the server refuses puts the moment back at rest (spec #763): what is cancelled leaves nothing behind.
  it("winniebertSigh cancelled before the sigh starts sounds no cue", async () => {
    const h = motionHarness({ cue: true });
    const sigh = h.m.winniebertSigh(h.el());
    await vi.advanceTimersByTimeAsync(100);
    sigh!.cancel();
    await vi.advanceTimersByTimeAsync(1000);
    expect(h.cues).toEqual([]);
  });

  it("sighPuffs hands back its puffs' animations, and a cancelled puff leaves the layer", () => {
    const h = motionHarness();
    const puffs = h.m.sighPuffs(h.el(), { delay: 40 });
    expect(puffs).toHaveLength(3);
    puffs.forEach(a => a.cancel());
    expect(h.layer.children).toHaveLength(0);
  });

  it("sighPuffs are .55 as big on a phone", () => {
    const h = motionHarness();
    h.m.sighPuffs(h.el(), { k: 0.55 });
    expect((h.layer.children as unknown as FakeElement[]).map(p => p.style.width)).toEqual([18, 13, 9].map(n => `${n * 0.55}px`));
  });

  it("tearIn wells the tear in over 540 ms, unseen until its delay is over", () => {
    const h = motionHarness();
    const tear = h.el();
    h.m.tearIn(tear, 460);
    expect(h.log[0]).toMatchObject({
      target: tear,
      keyframes: [
        { transform: "scale(0) translateY(0)", opacity: 0 },
        { transform: "scale(1.15) translateY(0)", opacity: 1, offset: 0.6 },
        { transform: "scale(1) translateY(2px)", opacity: 1 },
      ],
      options: {
        duration: 540,
        delay: 460,
        easing: EASE.out,
        fill: "backwards",
      },
    });
  });

  it("faceDroop droops a Face once, as T07's droop, 570 ms after its delay", () => {
    const h = motionHarness();
    const face = h.el();
    h.m.faceDroop(face, 440);
    expect(h.log[0]).toMatchObject({
      target: face,
      keyframes: [
        { transform: "translateY(0) scale(1,1)" },
        { transform: "translateY(3px) scale(1.07,.88)", offset: 0.45 },
        { transform: "translateY(0) scale(1,1)" },
      ],
      options: { duration: 570, delay: 440, easing: EASE["in-out"] },
    });
  });

  it("discIn fades the Glum disc in over --dur-base", () => {
    const h = motionHarness();
    h.m.discIn(h.el());
    expect(h.log[0]).toMatchObject({
      keyframes: [
        { opacity: 0 },
        { opacity: 1 },
      ],
      options: { duration: 240, easing: EASE.out },
    });
  });

  it("pillPop pops the Given up pill from .6 after its delay, held small until then", () => {
    const h = motionHarness();
    h.m.pillPop(h.el(), 160);
    expect(h.log[0]).toMatchObject({
      keyframes: [
        { transform: "scale(.6)" },
        { transform: "scale(1)" },
      ],
      options: {
        duration: 380,
        delay: 160,
        easing: EASE.bouncy,
        fill: "backwards",
      },
    });
  });
});
