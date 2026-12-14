import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, waitFor, within } from "storybook/test";
import { h, ref } from "vue";
import { i18n } from "../../.storybook/i18n";
import SharedGone from "../../app/components/shared/shared-gone.vue";
import SharedHeader from "../../app/components/shared/shared-header.vue";
import { expectQuietAfter, parkPointer, settled } from "../support/component-checks";
import { expectMinimal, MINIMAL_GLOBALS } from "../support/minimal";
import { withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { PHONE } from "../support/phone";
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
  parameters: PHONE,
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

/**
 * Checks Gone in Minimal (spec #653, frames 26e and 26e-phone): no Winniebert and no Face; a dashed card with a 2px line
 * at Minimal's corners, the `link_off` icon in its sunken circle, standing still, the same words, link and way home.
 * @param canvasElement the story's canvas
 * @param radius the card's corners: 20px on a desktop, 16px on a phone
 */
async function checkMinimalGone(canvasElement: HTMLElement, radius: string) {
  expectMinimal(canvasElement);
  const card = within(canvasElement).getByRole("region", {
    name: heading(),
  });
  const style = getComputedStyle(card);
  expect(style.outlineStyle).toBe("dashed");
  expect(style.outlineWidth).toBe("2px");
  expect(style.borderRadius).toBe(radius);
  const icon = card.querySelector<HTMLElement>("[data-empty-icon]")!;
  expect(icon.getBoundingClientRect().width).toBe(56);
  expect(within(card).getByText(t("shared.gone.body"))).toBeVisible();
  expect(within(card).getByRole("link", {
    name: t("shared.gone.makeYourOwn"),
  })).toHaveAttribute("href", "/");
  await withMotion("full", async () => {
    showing.value++;
    await entranceDone();
  });
  expect(within(canvasElement).getByRole("region", {
    name: heading(),
  }).querySelector<HTMLElement>("[data-empty-icon]")!.getAnimations(), "the icon jellies").toHaveLength(0);
}

export const MinimalGone: Story = {
  tags: ["look:minimal"],
  globals: MINIMAL_GLOBALS,
  name: "26e Gone, Minimal",
  render: () => () => gonePage(),
  async play({ canvasElement }) {
    await checkMinimalGone(canvasElement, "20px");
    await parkPointer();
    await settled();
  },
};

export const MinimalGonePhone: Story = {
  tags: ["look:minimal"],
  globals: MINIMAL_GLOBALS,
  name: "26e-phone Gone, Minimal",
  parameters: PHONE,
  render: () => () => gonePage(),
  async play({ canvasElement }) {
    await checkMinimalGone(canvasElement, "16px");
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
    await parkPointer();
    await settled();
  },
};
