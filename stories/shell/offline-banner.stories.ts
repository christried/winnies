import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, within } from "storybook/test";
import { h } from "vue";
import OfflineBanner from "../../app/components/offline-banner.vue";
import { finish } from "../support/component-checks";

// The offline banner (#401, frame 11, 03-components.md `offline-banner`): the Mist pill under the nav, with and
// without "Last saved". The Workspace's container decides when it shows and passes the time; here it is a fixture.

const meta = {
  title: "Shell/Offline banner",
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const SENTENCE = "Offline. Changes won’t save until you’re back.";

/**
 * The banner in a column, as it sits under the nav, inside a landmark with the story's heading.
 *
 * @param lastSaved the "{m:ss}" since the last save, or null
 * @returns the story's view
 */
function column(lastSaved: string | null) {
  return h("div", {
    "role": "region",
    "aria-label": "Offline banner",
    "class": "flex flex-col",
    "style": "box-sizing:border-box;width:100%;padding:24px 32px",
  }, [
    h("h1", { class: "sr-only" }, "Offline banner"),
    h(OfflineBanner, { lastSaved }),
  ]);
}

/**
 * The banner of the story.
 *
 * @param canvasElement the story's canvas
 * @returns the banner
 */
function bannerOf(canvasElement: HTMLElement) {
  const banner = canvasElement.querySelector<HTMLElement>("[data-offline-banner]");
  expect(banner).not.toBeNull();
  return banner!;
}

export const NothingSaved: Story = {
  render: () => () => column(null),
  async play({ canvasElement }) {
    const banner = bannerOf(canvasElement);
    expect(within(banner).getByText(SENTENCE)).toBeVisible();
    // Nothing was saved in this tab, so the line is left out.
    expect(banner.textContent).not.toMatch(/Last saved/);
    // Not a live region: the Workspace's polite region says it once.
    expect(banner).not.toHaveAttribute("role");
    expect(banner).not.toHaveAttribute("aria-live");
    await finish(canvasElement);
  },
};

export const LastSaved: Story = {
  render: () => () => column("0:42"),
  async play({ canvasElement }) {
    const banner = bannerOf(canvasElement);
    expect(within(banner).getByText(SENTENCE)).toBeVisible();
    expect(within(banner).getByText("Last saved 0:42 ago")).toBeVisible();
    await finish(canvasElement);
  },
};

// The banner in German (#543, spec #483).
export const LastSavedGerman: Story = {
  name: "Last saved, auf Deutsch",
  globals: { locale: "de" },
  render: () => () => column("0:42"),
  async play({ canvasElement }) {
    const banner = bannerOf(canvasElement);
    expect(within(banner).getByText("Offline. Änderungen werden erst gespeichert, wenn du wieder da bist.")).toBeVisible();
    expect(within(banner).getByText("Zuletzt gespeichert vor 0:42")).toBeVisible();
    await finish(canvasElement);
  },
};
