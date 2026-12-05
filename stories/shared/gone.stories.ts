import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, waitFor, within } from "storybook/test";
import { h, ref } from "vue";
import { i18n } from "../../.storybook/i18n";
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
// the Gone card and the footer. On show the disc jellies; under reduced motion it stands still.

const meta = {
  title: "Shared/Gone",
  tags: ["frame:broadcast"],
  globals: { dialect: "broadcast" },
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const HEADING = "This Winnie doesn’t exist (anymore).";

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
      language: i18n.global.locale.value,
      viewOnly: false,
    }),
    h(SharedGone, { key: showing.value, url: SHARE_URL }),
  ]);
}

/** Long enough for the entrance (the disc jellies at 380 ms) to have started and ended. */
const entranceDone = () => new Promise(resolve => setTimeout(resolve, 2000));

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
    expect(canvas.getByRole("button", { name: "Settings" })).toBeVisible();
    expect(canvas.queryByText("View only")).toBeNull();
    await entranceDone();
    await settled();

    await step("under reduced motion the disc stands still", async () => {
      await expectQuietAfter(async () => {
        showing.value++;
        await entranceDone();
      });
    });

    await step("the disc jellies", async () => {
      await withMotion("full", async () => {
        showing.value++;
        await waitFor(() => {
          const disc = canvas.getByRole("region", { name: HEADING }).querySelector<HTMLElement>("[aria-hidden]");
          expect(disc!.getAnimations()).not.toHaveLength(0);
        }, { timeout: 1500, interval: 20 });
        await entranceDone();
      });
    });

    await parkPointer();
    await stillForThePicture(canvasElement);
  },
};

// Gone in its Viewer's language (#544).
export const Frame17jGoneGerman: Story = {
  name: "17j Gone, auf Deutsch",
  globals: { locale: "de" },
  render: () => () => gonePage(),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    const card = canvas.getByRole("region", { name: "Diesen Winnie gibt’s nicht (mehr)." });
    expect(within(card).getByText("Vielleicht hat ihn sein Owner gelöscht.")).toBeVisible();
    expect(within(card).getByRole("link", { name: "Mach deinen eigenen Winnie" })).toHaveAttribute("href", "/");
    expect(canvas.getByRole("button", { name: "Einstellungen" })).toBeVisible();
    await entranceDone();
    await parkPointer();
    await stillForThePicture(canvasElement);
  },
};
