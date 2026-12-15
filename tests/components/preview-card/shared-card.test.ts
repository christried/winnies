import type { SharedCard as SharedCardProps } from "../../../shared/utils/preview-card";
import { within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import SharedCard from "../../../app/components/OgImage/shared-card.takumi.vue";
import { PREVIEW_CARD_SIZE } from "../../../shared/utils/preview-card";
import { mount } from "../support/mount";
import { speaking } from "../support/words";

// The Shared View's Preview Card (#471, #189, #611, frame 19d `19d-og-winnie-*.jpg`, light only): the template the server
// renders to a Shared View's picture, here in the browser in each edge state and in the Owner's two languages. Takumi
// draws the picture from the same template; what it makes of it is the served PNG, not this test. The card's colours are
// written out, so the variant's theme and Dialect change nothing in it. The picture's fallback fonts
// (Noto Sans JP, Twemoji) are the renderer's: here a CJK or emoji name falls back to the browser's own fonts.

/** A card's props: what the Shared View's card shows, with the list, the timer and the language left out when a test needs none. */
type CardArgs = Pick<SharedCardProps, "name" | "won" | "total"> & Partial<SharedCardProps>;

const GAMES = [
  "Elden Ring",
  "Super Mario 64",
  "Hades",
  "Celeste",
  "Hollow Knight",
];

/**
 * A test of the card showing `card`, which checks the card's size, the line every card carries and the footer.
 *
 * @param name the test's name
 * @param args what the card shows; the first Challenges' games default to sample games, the timer to 1:02:03, English
 * @param line the count, or "No Challenges yet"
 * @param more what the test checks besides
 */
function cardTest(name: string, args: CardArgs, line: string, more?: (root: HTMLElement) => void) {
  const card: SharedCardProps = {
    language: "en",
    challenges: GAMES.slice(0, Math.min(3, args.total)),
    totalSeconds: 3723,
    ...args,
  };
  it(name, async () => {
    const canvasElement = await mount(SharedCard, {
      props: { card },
    });
    const canvas = within(canvasElement);
    const root = canvasElement.firstElementChild as HTMLElement;
    expect(root.getBoundingClientRect().width).toBe(PREVIEW_CARD_SIZE.width);
    expect(root.getBoundingClientRect().height).toBe(PREVIEW_CARD_SIZE.height);
    expect(canvas.getByText(card.name)).toBeVisible();
    expect(canvas.getByText(line)).toBeVisible();
    for (const game of card.challenges)
      expect(canvas.getByText(game)).toBeVisible();
    expect(canvas.getByTestId("footer")).toBeVisible();
    // Never live (#189), and no public surface names an Owner (#184).
    expect(canvas.queryByText(/live|paused|watch along|’s Winnie/i)).toBeNull();
    more?.(canvasElement);
  });
}

describe("Preview Card/Shared View", () => {
  cardTest("a Running Winnie", {
    name: "Kitty vs. the world",
    won: 3,
    total: 8,
    totalSeconds: 14 * 3600 + 32 * 60 + 7,
  }, "3 / 8 won", (root) => {
    expect(within(root).getByText("14:32:07")).toBeVisible();
    expect(within(root).getByText("and more")).toBeVisible();
    expect(root.querySelector("[data-figure=locked-in]")).not.toBeNull();
  });

  cardTest("a Not started Winnie", {
    name: "Fresh start",
    won: 0,
    total: 3,
    totalSeconds: 0,
  }, "0 / 3 won", (root) => {
    expect(within(root).getByText("00:00")).toBeVisible();
    expect(within(root).queryByText("and more")).toBeNull();
  });

  cardTest("no Challenges", {
    name: "Empty for now",
    won: 0,
    total: 0,
    totalSeconds: 0,
  }, "No Challenges yet", (root) => {
    expect(root.querySelector("[data-testid=challenges]")).toBeNull();
  });

  cardTest("ten Challenges", { name: "Ten in a row", won: 4, total: 10 }, "4 / 10 won");

  cardTest("eleven Challenges", { name: "One too many", won: 4, total: 11 }, "4 / 11 won", (root) => {
    expect(root.querySelector("[data-testid=pips]")).toBeNull();
  });

  cardTest("a Complete Winnie", { name: "Done and dusted", won: 6, total: 6 }, "6 / 6 won", (root) => {
    expect(within(root).getByText("Complete!")).toBeVisible();
    expect(root.querySelector("[data-figure=party]")).not.toBeNull();
  });

  cardTest("long names", {
    name: "The longest Winnie name ever!!",
    won: 2,
    total: 7,
    challenges: [
      "Any% glitchless with every optional boss and no upgrades at all",
      "Super Mario 64",
      "A very long game name that goes on and on and on",
    ],
  }, "2 / 7 won");

  cardTest("a CJK and emoji name", {
    name: "ゆめ日記 🏆🎮 速通",
    won: 1,
    total: 3,
    challenges: ["ゼルダの伝説 ブレス オブ ザ ワイルド", "🐸 Frogger", "ドンキーコング"],
  }, "1 / 3 won");

  // The Owner's language, whatever the toolbar's: the card's words from the message files in German.
  const de = speaking("de");

  cardTest("in German", {
    name: "Kitty gegen den Rest",
    won: 2,
    total: 5,
    language: "de",
  }, de("previewCard.count", { won: 2, total: 5 }), (root) => {
    expect(within(root).getByText(de("previewCard.more"))).toBeVisible();
    expect(within(root).getByText(de("previewCard.footer"))).toBeVisible();
  });

  cardTest("a Complete Winnie in German", {
    name: "Alles geschafft",
    won: 2,
    total: 2,
    language: "de",
  }, de("previewCard.count", { won: 2, total: 2 }), (root) => {
    expect(within(root).getByText(de("previewCard.complete"))).toBeVisible();
  });

  // A Gauntlet's card (spec #698, #737; not drawn, docs/design-deviations.md): the Gauntlet and its Run in a chip under the
  // name, in the Gauntlet chip's Cherry pair; the name keeps one line for it.
  cardTest("a Gauntlet", {
    name: "Kitty vs. the world",
    won: 1,
    total: 4,
    run: 4,
  }, "1 / 4 won", (root) => {
    const chip = within(root).getByTestId("gauntlet");
    expect(chip).toBeVisible();
    expect(chip).toHaveTextContent("Gauntlet · Run 4");
    const name = within(root).getByTestId("name").getBoundingClientRect();
    expect(chip.getBoundingClientRect().top).toBeGreaterThanOrEqual(name.bottom);
  });
});
