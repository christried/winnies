import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { OverlayFont } from "../../shared/schemas/overlay-settings";
import type { OverlayFixtureWinnie } from "../support/overlay-frame";
import { expect, waitFor } from "storybook/test";
import { OVERLAY_FONT_FACES } from "../../app/utils/overlay-look/font";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../shared/schemas/overlay-settings";
import { withMotionSurface } from "../support/motion-surface";
import { enteredCard, picture } from "../support/overlay-checks";
import { OVERLAY_GLOBALS, overlayFrame, SINGLE_PAGE_WINNIE } from "../support/overlay-frame";
import { SAMPLE_CHALLENGES } from "../support/run-fixtures";

// The Overlay's six fonts (#691, spec #477 stories 34 to 36; frame 29d): a 1920 × 1080 browser source with the card in
// each font, over a long German Winnie name and game with an emoji. The font draws the display face (the name, the
// games, the pills and the timers); the Win Conditions stay in M PLUS Rounded 1c; the umlauts come from the font, and
// the emoji from the device's emoji font (docs/design-deviations.md, #691). Light and Broadcast, as every Overlay story.

const meta = {
  title: "Overlay/Fonts",
  tags: ["frame:broadcast"],
  decorators: [withMotionSurface],
  globals: OVERLAY_GLOBALS,
  parameters: {
    motion: { rate: 0.000001, reducedIsCalm: true },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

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
 * A story of the card in a font.
 * @param font the font
 * @returns the story
 */
function inFont(font: OverlayFont): Story {
  const { family, weight } = OVERLAY_FONT_FACES[font];
  return {
    name: family,
    render: overlayFrame(GERMAN_WINNIE, "busy", undefined, {}, "de", {
      ...OVERLAY_SETTINGS_DEFAULTS,
      font,
      showConditions: true,
    }),
    async play({ canvasElement }) {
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

      // The Win Conditions keep the body face.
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
    },
  };
}

/** A Winnie whose name and game are short enough to show their emoji, in a font. */
function emojiShown(font: OverlayFont): Story {
  const winnie: OverlayFixtureWinnie = {
    ...SINGLE_PAGE_WINNIE,
    name: "Bärenjagd 🎉",
    challenges: [0, 1, 2, 5, 6].map(i => SAMPLE_CHALLENGES[i]!).map((c, i) => i === 0
      ? { ...c, game: "Größenwahn 🏰" }
      : c),
  };
  return {
    name: `${OVERLAY_FONT_FACES[font].family}, emoji`,
    render: overlayFrame(winnie, "busy", undefined, {}, "de", { ...OVERLAY_SETTINGS_DEFAULTS, font }),
    async play({ canvasElement }) {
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
    },
  };
}

export const Mochiy: Story = inFont("mochiy");
export const Fredoka: Story = inFont("fredoka");
export const Baloo: Story = inFont("baloo");
export const Nunito: Story = inFont("nunito");
export const Lexend: Story = inFont("lexend");
export const Atkinson: Story = inFont("atkinson");

export const MochiyEmoji: Story = emojiShown("mochiy");
export const FredokaEmoji: Story = emojiShown("fredoka");
export const BalooEmoji: Story = emojiShown("baloo");
export const NunitoEmoji: Story = emojiShown("nunito");
export const LexendEmoji: Story = emojiShown("lexend");
export const AtkinsonEmoji: Story = emojiShown("atkinson");
