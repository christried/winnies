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
import { t } from "../support/words";

// The Shared View's Gone (#443), frame 17j: a Share Link whose Winnie is deleted, or that no Winnie ever had. The page
// as `app/pages/s/[segment]/index.vue` and the shared layout lay it out: the Shared View's header without "View only",
// the Gone card and the footer. On show the disc jellies; under reduced motion it stands still.

const meta = {
  title: "Shared/Gone",
  tags: ["frame:broadcast"],
  globals: { dialect: "broadcast" },
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const heading = () => t("shared.gone.title");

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
      // The page's: Copy link on a phone only (D51, #672)
      shareUrl: SHARE_URL,
      copyOnPhone: true,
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
    const card = canvas.getByRole("region", {
      name: heading(),
    });
    expect(within(card).getByRole("heading", { level: 1 })).toHaveAccessibleName(heading());
    expect(within(card).getByText(t("shared.gone.body"))).toBeVisible();
    // The link that led here, without its scheme.
    expect(within(card).getByText(SHARE_URL.replace(/^https?:\/\//, ""))).toBeVisible();
    expect(within(card).getByRole("link", {
      name: t("shared.gone.makeYourOwn"),
    })).toHaveAttribute("href", "/");
    // The header has the wordmark and the theme control, and no "View only": there is no Winnie to view.
    expect(canvas.getByRole("banner")).toBeVisible();
    expect(canvas.getByRole("button", {
      name: t("settings.name"),
    })).toBeVisible();
    expect(canvas.queryByText(t("shared.header.viewOnly"))).toBeNull();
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
          const disc = canvas.getByRole("region", {
            name: heading(),
          }).querySelector<HTMLElement>("[aria-hidden]");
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
    const card = canvas.getByRole("region", { name: "Diese Winnie gibt’s nicht (mehr)." });
    expect(within(card).getByText("Vielleicht hat sie ihr Owner gelöscht.")).toBeVisible();
    expect(within(card).getByRole("link", { name: "Mach deine eigene Winnie" })).toHaveAttribute("href", "/");
    expect(canvas.getByRole("button", { name: "Einstellungen" })).toBeVisible();
    await entranceDone();
    await parkPointer();
    await stillForThePicture(canvasElement);
  },
};

// Frame 17j on a phone (17j-phone, #672): the header keeps Copy link and the theme control at 44px (D51), the card fits.
export const Frame17jGonePhone: Story = {
  name: "17j Gone, phone",
  parameters: {
    viewport: {
      options: {
        phone: {
          name: "Phone",
          styles: { width: "390px", height: "844px" },
        },
      },
      defaultViewport: "phone",
    },
  },
  render: () => () => gonePage(),
  async play({ canvasElement }) {
    const header = canvasElement.querySelector("header")!;
    const buttons = within(header).getAllByRole("button").filter(b => b.checkVisibility());
    expect(buttons.map(b => b.getAttribute("aria-label") ?? b.textContent.trim())).toEqual([
      t("shared.copyLink.copy"),
      t("settings.name"),
    ]);
    expect(within(header).queryByText(t("shared.header.viewOnly"))).toBeNull();
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
    const card = within(canvasElement).getByRole("region", {
      name: heading(),
    });
    expect(card.getBoundingClientRect().right).toBeLessThanOrEqual(390);
    await entranceDone();
    await parkPointer();
    await settled();
  },
};
