import type { OverlayFont } from "../../../shared/schemas/overlay-settings";
import type { OverlayFixtureWinnie } from "../support/overlay-frame";
import { waitFor } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { OVERLAY_FONT_FACES } from "../../../app/utils/overlay-look/font";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { mount } from "../support/mount";
import { enteredCard, picture } from "../support/overlay-checks";
import { OVERLAY_MOUNT, overlayFrame, SINGLE_PAGE_WINNIE } from "../support/overlay-frame";
import { SAMPLE_CHALLENGES } from "../support/run-fixtures";

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001, reducedIsCalm: true };

// The Overlay's twelve fonts (#691, #828, spec #477 stories 34 to 36; frame 29d): a 1920 × 1080 browser source with the card in
// each font, over a long German Winnie name and game with an emoji. The font draws the display face (the name, the
// games, the pills and the timers); the Variants stay in M PLUS Rounded 1c; the umlauts come from the font, and
// the emoji from the device's emoji font (docs/design-deviations.md, #691). Light and Broadcast, as every Overlay test.

/** The long German game, with an emoji at its end. */
const GERMAN_GAME = "Die Siedler von Catan: Städte & Ritter – Großes Jubiläumsabenteuer für Bärenstarke 🏰";

/** Frame 18b's page under a long German name with an emoji, its first game the long German one. */
const GERMAN_WINNIE: OverlayFixtureWinnie = {
  ...SINGLE_PAGE_WINNIE,
  name: "Bärenstarke Überraschungsparty mit Größenwahn 🎉",
  challenges: [0, 1, 2, 5, 6].map(i => SAMPLE_CHALLENGES[i]!).map((c, i) => i === 0
    ? { ...c, game: GERMAN_GAME }
    : c),
};

/**
 * The families of an element's computed font stack.
 * @param el the element
 * @returns the families in order, unquoted
 */
function families(el: Element): string[] {
  return getComputedStyle(el).fontFamily.split(",").map(f => f.trim().replace(/["']/g, ""));
}

/**
 * The first two families a font's display stack starts with: Mochiy's is today's, after the ellipsis face (#525); any
 * other font falls back to M PLUS Rounded 1c.
 * @param font the font
 * @returns the two families
 */
function stackStart(font: OverlayFont): string[] {
  return font === "mochiy"
    ? ["Winnies Ellipsis Display", "Mochiy Pop One"]
    : [OVERLAY_FONT_FACES[font].family, "M PLUS Rounded 1c"];
}

/**
 * The width the emoji at the end of an element's text takes on screen.
 * @param el the element whose text ends in the emoji
 * @param emoji the emoji
 * @returns its width in px
 */
function emojiWidth(el: HTMLElement, emoji: string): number {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const at = node.textContent!.indexOf(emoji);
    if (at < 0)
      continue;
    const range = document.createRange();
    range.setStart(node, at);
    range.setEnd(node, at + emoji.length);
    return range.getBoundingClientRect().width;
  }
  return 0;
}

/**
 * A test of the card in a font.
 * @param font the font
 */
function inFont(font: OverlayFont) {
  const { family, weight } = OVERLAY_FONT_FACES[font];
  it(`in ${family}`, async () => {
    const canvasElement = await mount(overlayFrame(GERMAN_WINNIE, "busy", undefined, {}, "de", {
      ...OVERLAY_SETTINGS_DEFAULTS,
      font,
      showConditions: true,
    }), { ...OVERLAY_MOUNT, motion: MOTION });
    await enteredCard(canvasElement);
    const card = canvasElement.querySelector<HTMLElement>("[data-overlay-card]")!;
    expect(card.dataset.ovFont).toBe(font);

    // The display face: the name, the games, the progress pill and the timers, at the font's one weight.
    const name = card.querySelector<HTMLElement>("h1")!;
    const game = card.querySelector<HTMLElement>("[data-row] [data-game]")!;
    const display = [
      name,
      game,
      card.querySelector<HTMLElement>("[data-won-pill]")!,
      ...card.querySelectorAll<HTMLElement>("[data-digits]"),
    ];
    expect(display.length).toBeGreaterThan(3);
    for (const el of display) {
      expect(families(el).slice(0, 2)).toEqual(stackStart(font));
      expect(getComputedStyle(el).fontWeight).toBe(String(weight));
    }
    // The font is loaded, and has the umlauts and ß.
    await waitFor(() => expect(document.fonts.check(`${weight} 26px "${family}"`, "ÄÖÜäöüß")).toBe(true));
    await document.fonts.ready;
    const faces = [...document.fonts].filter(face => face.family.replace(/["']/g, "") === family && face.status === "loaded");
    expect(faces.length).toBeGreaterThan(0);

    // A running timer does not wobble (#828): every character sits in a slot of a fixed width, so a digit's own width in
    // the font changes nothing, and no digit of a font but Mochiy's, whose slots are as the hand-off draws them, is wider than its slot by more than a hair.
    const measure = document.createElement("canvas").getContext("2d")!;
    for (const digits of card.querySelectorAll<HTMLElement>("[data-digits]")) {
      const slots = [
        ...digits.querySelectorAll<HTMLElement>("[data-pos]"),
      ].filter(slot => /\d/.test(slot.textContent!));
      expect(slots.length).toBeGreaterThan(1);
      const size = Number.parseFloat(getComputedStyle(digits).fontSize);
      measure.font = `${weight} ${size}px "${family}"`;
      const widest = Math.max(..."0123456789".split("").map(digit => measure.measureText(digit).width));
      for (const slot of slots) {
        expect(slot.getBoundingClientRect().width).toBeCloseTo(slots[0]!.getBoundingClientRect().width, 1);
        expect(font === "mochiy"
          ? 0
          : widest).toBeLessThanOrEqual(slot.getBoundingClientRect().width + size * 0.05);
      }
    }

    // The Variants keep the body face.
    for (const condition of card.querySelectorAll<HTMLElement>("[data-condition]"))
      expect(families(condition).slice(0, 2)).toEqual(["Winnies Ellipsis", "M PLUS Rounded 1c"]);

    // The long German name and game take their two lines and stay in the card; the emoji is drawn in each.
    expect(name.textContent).toContain("Größenwahn");
    expect(game.textContent).toContain("Jubiläumsabenteuer");
    const box = card.getBoundingClientRect();
    for (const el of [name, game]) {
      const lines = Math.round(el.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(el).lineHeight));
      expect(lines).toBeLessThanOrEqual(2);
      expect(el.getBoundingClientRect().right).toBeLessThanOrEqual(box.right);
    }
    await picture(canvasElement);
  });
}

/** A Winnie whose name and game are short enough to show their emoji, in a font. */
function emojiShown(font: OverlayFont) {
  const winnie: OverlayFixtureWinnie = {
    ...SINGLE_PAGE_WINNIE,
    name: "Bärenjagd 🎉",
    challenges: [0, 1, 2, 5, 6].map(i => SAMPLE_CHALLENGES[i]!).map((c, i) => i === 0
      ? { ...c, game: "Größenwahn 🏰" }
      : c),
  };
  it(`emoji in ${OVERLAY_FONT_FACES[font].family}`, async () => {
    const canvasElement = await mount(overlayFrame(winnie, "busy", undefined, {}, "de", { ...OVERLAY_SETTINGS_DEFAULTS, font }), { ...OVERLAY_MOUNT, motion: MOTION });
    await enteredCard(canvasElement);
    await document.fonts.ready;
    const card = canvasElement.querySelector<HTMLElement>("[data-overlay-card]")!;
    // Each emoji takes room of its own, about one em wide: drawn, not left out.
    const name = card.querySelector<HTMLElement>("h1")!;
    const game = card.querySelector<HTMLElement>("[data-row] [data-game]")!;
    for (const [el, emoji] of [
      [name, "🎉"],
      [game, "🏰"],
    ] as const) {
      const size = Number.parseFloat(getComputedStyle(el).fontSize);
      expect(emojiWidth(el, emoji)).toBeGreaterThan(size * 0.5);
    }
    await picture(canvasElement);
  });
}

describe("Overlay/Fonts", {
  tags: ["frame:broadcast"],
}, () => {
  inFont("mochiy");
  inFont("fredoka");
  inFont("baloo");
  inFont("nunito");
  inFont("lexend");
  inFont("atkinson");
  inFont("inter");
  inFont("poppins");
  inFont("montserrat");
  inFont("rubik");
  inFont("outfit");
  inFont("spacegrotesk");
  emojiShown("mochiy");
  emojiShown("fredoka");
  emojiShown("baloo");
  emojiShown("nunito");
  emojiShown("lexend");
  emojiShown("atkinson");
  emojiShown("inter");
  emojiShown("poppins");
  emojiShown("montserrat");
  emojiShown("rubik");
  emojiShown("outfit");
  emojiShown("spacegrotesk");
});
