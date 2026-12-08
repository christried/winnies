import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, within } from "storybook/test";
import LandingCard from "../../app/components/OgImage/landing-card.takumi.vue";
import { PREVIEW_CARD_SIZE } from "../../shared/utils/preview-card";

// The Landing's Preview Card (#470, #189, frame 19d `19d-og-landing-light.jpg`): the template the build renders to the
// picture the Landing, the Changelog and Gone name, in English and, for a German Changelog, in German (#641), here in the browser for the maintainer to look at beside the frame.
// Takumi draws the picture from the same template; what it makes of it is the served PNG, not this story. Light only
// (#189): the card's colours are written out, so the toolbar's theme and Dialect change nothing in it.

const meta = {
  title: "Preview Card/Landing",
  component: LandingCard,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof LandingCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Landing: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const card = canvasElement.firstElementChild as HTMLElement;
    expect(card.getBoundingClientRect().width).toBe(PREVIEW_CARD_SIZE.width);
    expect(card.getBoundingClientRect().height).toBe(PREVIEW_CARD_SIZE.height);
    // The wordmark's seven letters, the line and the chip with the site's address; no second line.
    expect(card.textContent?.replace(/\s+/g, "")).toBe("winniesChallengeruns,butmakeitaparty.winnies.christried.me");
    expect(canvas.getByText("Challenge runs, but make it a party.")).toBeVisible();
    expect(canvas.getByText("winnies.christried.me")).toBeVisible();
  },
};

// The same card in German (#641), which a German Changelog names: the Landing hero's German headline, the wordmark and
// the address as they are.
export const LandingGerman: Story = {
  name: "Landing, Deutsch",
  args: { language: "de" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const card = canvasElement.firstElementChild as HTMLElement;
    expect(card.textContent?.replace(/\s+/g, "")).toBe("winniesChallenge-Runs,aberalsParty.winnies.christried.me");
    expect(canvas.getByText("Challenge-Runs, aber als Party.")).toBeVisible();
    expect(canvas.queryByText("Challenge runs, but make it a party.")).toBeNull();
  },
};
