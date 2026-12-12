import type { WinniebertFace } from "./winniebert";
import { describe, expect, it } from "vitest";
import { boop, winniebertLook } from "./winniebert";

// The worked examples are ClayFace.dc.html's `mochi` + `mascot` at its own scale (size 170, where its `kk` is 1) and
// the static compositions in `assets/mascot/` (05-assets.md § Mascot).
const RUNNING: WinniebertFace[] = [
  "fired-up",
  "locked-in",
  "sweating",
  "fumes",
  "grumpy",
  "fuming",
];
const NOT_RUNNING: WinniebertFace[] = [
  "ready",
  "snooze",
  "cheer",
  "party",
  "glum",
];

describe("the body", () => {
  it("is a mochi 0.86 times as tall as it is wide", () => {
    expect(winniebertLook("ready", { size: 180 }).height).toBe(155);
    expect(winniebertLook("ready", { size: 150 }).height).toBe(129);
    expect(winniebertLook("ready", { size: 170 }).height).toBe(146);
  });

  it("sits on a lip, with a drop shadow and a shade inside, scaled to its size", () => {
    expect(winniebertLook("ready", { size: 170 }).boxShadow).toBe(
      "0 10px 0 -3px var(--p-winniebert-lip), 0 22px 26px -12px rgba(160,60,110,.45), inset 0 -10px 16px rgba(230,120,160,.25)",
    );
    expect(winniebertLook("ready", { size: 340 }).boxShadow).toBe(
      "0 20px 0 -6px var(--p-winniebert-lip), 0 44px 52px -24px rgba(160,60,110,.45), inset 0 -20px 32px rgba(230,120,160,.25)",
    );
  });

  it("has the angry lip when Grumpy or Fuming, and the plain one otherwise", () => {
    for (const face of ["grumpy", "fuming"] as const)
      expect(winniebertLook(face, { size: 170 }).boxShadow).toContain("var(--p-winniebert-lip-angry)");
    for (const face of [
      "fired-up",
      "fumes",
      "cheer",
      "party",
      "snooze",
    ] as const)
      expect(winniebertLook(face, { size: 170 }).boxShadow).toContain("var(--p-winniebert-lip),");
  });

  it("is white with a pink shade, greyer at Fumes, redder at Grumpy and Fuming, buttery at Party", () => {
    const plain = "radial-gradient(circle at 40% 28%,var(--p-winniebert-hi),var(--p-winniebert-mid) 55%,var(--p-winniebert-low))";
    for (const face of [
      "ready",
      "snooze",
      "fired-up",
      "locked-in",
      "sweating",
      "cheer",
    ] as const)
      expect(winniebertLook(face, { size: 180 }).background).toBe(plain);
    expect(winniebertLook("fumes", { size: 180 }).background).toBe("radial-gradient(circle at 40% 28%,#FFFFFF,#F4EAF0 55%,#D9C3D0)");
    expect(winniebertLook("grumpy", { size: 180 }).background).toBe("radial-gradient(circle at 40% 28%,#FFFFFF,#FFE1E6 50%,#FFAEBB)");
    expect(winniebertLook("fuming", { size: 180 }).background).toBe("radial-gradient(circle at 40% 28%,#FFF4F5,#FFC9D0 45%,#FF8C9C)");
    expect(winniebertLook("party", { size: 180 }).background).toBe("radial-gradient(circle at 40% 28%,#FFFFFF,#FFF6D6 55%,#FFE08A)");
  });

  it("is Snooze's body cooled to a lilac grey when Glum, on its own lip and shadows (05-assets.md, winniebert-glum)", () => {
    const look = winniebertLook("glum", { size: 170 });
    expect(look.background).toBe("radial-gradient(circle at 40% 28%,#FFFFFF,#EFE8F5 55%,#CFC0DE)");
    expect(look.boxShadow).toBe(
      "0 10px 0 -3px #DCC3DA, 0 22px 26px -12px rgba(120,90,130,.4), inset 0 -10px 16px rgba(140,122,160,.25)",
    );
  });
});

describe("the headband", () => {
  it("is worn at every Fatigue stage, high and level, slipping at Fumes and tilted at Fuming", () => {
    expect(RUNNING.map(face => winniebertLook(face, { size: 180 }).band)).toEqual([
      { top: "18%", rotate: "0deg" },
      { top: "18%", rotate: "0deg" },
      { top: "18%", rotate: "0deg" },
      { top: "26%", rotate: "9deg" },
      { top: "18%", rotate: "0deg" },
      { top: "18%", rotate: "-4deg" },
    ]);
  });

  it("is not worn when Ready, in Snooze, in Cheer, at Party or Glum", () => {
    for (const face of NOT_RUNNING)
      expect(winniebertLook(face, { size: 180 }).band).toBeNull();
  });

  it("can be left off a Fatigue stage, as the 500 page's Sweating", () => {
    for (const face of RUNNING)
      expect(winniebertLook(face, { size: 170, headband: false }).band).toBeNull();
  });
});

describe("the crown", () => {
  it("is worn at Party only", () => {
    expect(winniebertLook("party", { size: 180 }).crown).toBe(true);
    for (const face of [...RUNNING, "ready", "snooze", "cheer"] as const)
      expect(winniebertLook(face, { size: 180 }).crown).toBe(false);
  });
});

describe("a Boop", () => {
  const MOODS: WinniebertFace[] = ["ready", "snooze", ...RUNNING, "party"];

  it("plays in every Mood: Cheer for a moment, then that Mood again", () => {
    for (const mood of MOODS)
      expect(boop(mood, { moment: false })).toEqual({ plays: true, face: "cheer", after: mood });
  });

  it("does nothing while a moment plays, a Won's Cheer or the Complete celebration, which it never cuts short", () => {
    for (const mood of MOODS)
      expect(boop(mood, { moment: true })).toEqual({ plays: false, face: mood, after: mood });
  });
});
