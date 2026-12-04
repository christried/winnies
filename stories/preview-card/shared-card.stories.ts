import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { SharedCard as SharedCardProps } from "../../shared/utils/preview-card";
import { expect, within } from "storybook/test";
import SharedCard from "../../app/components/OgImage/shared-card.takumi.vue";
import { PREVIEW_CARD_SIZE } from "../../shared/utils/preview-card";

// The Shared View's Preview Card (#471, #189, frame 19d `19d-og-winnie-*.jpg`, light only): the template the server
// renders to a Shared View's picture, here in the browser in each edge state for the maintainer to look at beside the
// frame. Takumi draws the picture from the same template; what it makes of it is the served PNG, not this story. The
// card's colours are written out, so the toolbar's theme and Dialect change nothing in it. The picture's fallback fonts
// (Noto Sans JP, Twemoji) are the renderer's: here a CJK or emoji name falls back to the browser's own fonts.

const meta = {
  title: "Preview Card/Shared View",
  component: SharedCard,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof SharedCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * A story of the card showing `card`, which checks the card's size and the line every card carries.
 *
 * @param card what the card shows
 * @param line the count, or "No Challenges yet"
 * @param more what the story checks besides
 * @returns the story
 */
function cardStory(card: SharedCardProps, line: string, more?: (root: HTMLElement) => void): Story {
  return {
    args: { card },
    play: async ({ canvasElement }) => {
      const canvas = within(canvasElement);
      const root = canvasElement.firstElementChild as HTMLElement;
      expect(root.getBoundingClientRect().width).toBe(PREVIEW_CARD_SIZE.width);
      expect(root.getBoundingClientRect().height).toBe(PREVIEW_CARD_SIZE.height);
      expect(canvas.getByText(card.name)).toBeVisible();
      expect(canvas.getByText(line)).toBeVisible();
      // Cut by #189: no timer, no state chip, no Owner.
      expect(canvas.queryByText(/live|paused|watch along|’s Winnie/i)).toBeNull();
      more?.(canvasElement);
    },
  };
}

export const Running = cardStory({ name: "Kitty vs. the world", won: 3, total: 8 }, "3 / 8 won");

export const NotStarted = cardStory({ name: "Fresh start", won: 0, total: 5 }, "0 / 5 won");

export const NoChallenges = cardStory({ name: "Empty for now", won: 0, total: 0 }, "No Challenges yet");

export const TenChallenges = cardStory({ name: "Ten in a row", won: 4, total: 10 }, "4 / 10 won");

export const ElevenChallenges = cardStory({ name: "One too many", won: 4, total: 11 }, "4 / 11 won", (root) => {
  expect(root.querySelector("[data-testid=pips]")).toBeNull();
});

export const Complete = cardStory({ name: "Done and dusted", won: 6, total: 6 }, "6 / 6 won", (root) => {
  expect(within(root).getByText("Complete!")).toBeVisible();
});

export const LongName = cardStory({ name: "The longest Winnie name ever!!", won: 2, total: 7 }, "2 / 7 won");

export const CjkAndEmojiName = cardStory({ name: "ゆめ日記 🏆🎮 速通", won: 1, total: 3 }, "1 / 3 won");
