import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, waitFor, within } from "storybook/test";
import { h, ref } from "vue";
import SharedGone from "../../app/components/shared/shared-gone.vue";
import SharedHeader from "../../app/components/shared/shared-header.vue";
import { expectQuietAfter, parkPointer, settled } from "../support/component-checks";
import { withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { sharedPage } from "../support/shared-frame";
import { SHARE_URL } from "../support/shell-fixtures";
import { stillForThePicture } from "../support/winniebert-picture";

// The Shared View's Gone (#443), frame 17j: a Share Link whose Winnie is deleted, or that no Winnie ever had. The page
// as `app/pages/shared/[slug]/index.vue` and the shared layout lay it out: the Shared View's header without "View only",
// the Gone card and the footer. On show the disc jellies and "Does it?" and "Did it?" hop in turn; under reduced motion
// they stand still.

const meta = {
  title: "Shared/Gone",
  tags: ["frame:broadcast"],
  globals: { dialect: "broadcast" },
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const HEADING = "This Winnie doesn’t exist. Does it? Did it?";

// Raised to show the card afresh, so its entrance plays again under the motion a step sets.
const showing = ref(0);

/** The page of frame 17j. */
function gonePage() {
  return sharedPage(() => [
    h(SharedHeader, {
      themePreference: "system",
      systemTheme: "light",
      reduceMotion: false,
      deviceReducesMotion: false,
      viewOnly: false,
    }),
    h(SharedGone, { key: showing.value, url: SHARE_URL }),
  ]);
}

/** Long enough for the entrance (the last hop starts at 1180 ms) to have started and ended. */
const entranceDone = () => new Promise(resolve => setTimeout(resolve, 2000));

/**
 * The two lines that hop.
 * @param card the Gone card
 * @returns "Does it?" and "Did it?"
 */
function hopsOf(card: HTMLElement) {
  const [doesIt, didIt] = card.querySelectorAll<HTMLElement>("[data-gone-hop]");
  expect(doesIt).toHaveTextContent("Does it?");
  expect(didIt).toHaveTextContent("Did it?");
  return [doesIt!, didIt!] as const;
}

export const Frame17jGone: Story = {
  name: "17j Gone",
  render: () => () => gonePage(),
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);
    const card = canvas.getByRole("region", { name: HEADING });
    expect(within(card).getByRole("heading", { level: 1 })).toHaveAccessibleName(HEADING);
    expect(within(card).getByText("The link may have been deleted by its Owner.")).toBeVisible();
    // The link that led here, without its scheme.
    expect(within(card).getByText(SHARE_URL.replace(/^https?:\/\//, ""))).toBeVisible();
    expect(within(card).getByRole("link", { name: "Make your own Winnie" })).toHaveAttribute("href", "/");
    // The header has the wordmark and the theme control, and no "View only": there is no Winnie to view.
    expect(canvas.getByRole("banner")).toBeVisible();
    expect(canvas.getByRole("button", { name: "Theme: Match system" })).toBeVisible();
    expect(canvas.queryByText("View only")).toBeNull();
    await entranceDone();
    await settled();

    await step("under reduced motion the two lines stand still", async () => {
      await expectQuietAfter(async () => {
        showing.value++;
        await entranceDone();
      });
    });

    await step("\"Does it?\" hops, then \"Did it?\"", async () => {
      await withMotion("full", async () => {
        showing.value++;
        await waitFor(() => {
          const [doesIt, didIt] = hopsOf(canvas.getByRole("region", { name: HEADING }));
          expect(doesIt.getAnimations()).not.toHaveLength(0);
          expect(didIt.getAnimations()).toHaveLength(0);
        }, { timeout: 1500, interval: 20 });
        await waitFor(() => {
          const [, didIt] = hopsOf(canvas.getByRole("region", { name: HEADING }));
          expect(didIt.getAnimations()).not.toHaveLength(0);
        }, { timeout: 1500, interval: 20 });
        await entranceDone();
      });
    });

    await parkPointer();
    await stillForThePicture(canvasElement);
  },
};
