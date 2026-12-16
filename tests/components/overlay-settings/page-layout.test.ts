import type { Component } from "vue";
import type { PreviewWinnie } from "../../../app/utils/overlay-settings/preview";
import { waitFor } from "@testing-library/dom";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { h } from "vue";
import OverlaySettingsBackground from "../../../app/components/overlay-settings/overlay-settings-background.vue";
import OverlaySettingsColours from "../../../app/components/overlay-settings/overlay-settings-colours.vue";
import OverlaySettingsColumns from "../../../app/components/overlay-settings/overlay-settings-columns.vue";
import OverlaySettingsFont from "../../../app/components/overlay-settings/overlay-settings-font.vue";
import OverlaySettingsLook from "../../../app/components/overlay-settings/overlay-settings-look.vue";
import OverlaySettingsMotion from "../../../app/components/overlay-settings/overlay-settings-motion.vue";
import OverlaySettingsPaging from "../../../app/components/overlay-settings/overlay-settings-paging.vue";
import OverlaySettingsPreview from "../../../app/components/overlay-settings/overlay-settings-preview.vue";
import OverlaySettingsShows from "../../../app/components/overlay-settings/overlay-settings-shows.vue";
import OverlaySettingsSize from "../../../app/components/overlay-settings/overlay-settings-size.vue";
import { finish, parkPointer } from "../support/component-checks";
import { frames } from "../support/motion-play";
import { mount } from "../support/mount";
import { SINGLE_PAGE_WINNIE } from "../support/overlay-frame";
import { withOverlaySettings } from "../support/overlay-settings-column";
import { expectPhoneWidth } from "../support/phone";
import { t } from "../support/words";

// The Overlay settings page's two columns (#825, spec #807 stories 1–4): at the window's full width, the settings in a
// column of about 440px and the preview taking the rest, vertically centred in the viewport and in view while the
// settings scroll. On a phone the preview comes first and stays at the top. The "1920 × 1080 over gameplay" note stays.

/** The groups the page has, so the settings are long enough to scroll. */
const GROUPS: Component[] = [
  OverlaySettingsLook,
  OverlaySettingsShows,
  OverlaySettingsFont,
  OverlaySettingsSize,
  OverlaySettingsPaging,
  OverlaySettingsBackground,
  OverlaySettingsColours,
  OverlaySettingsMotion,
];

/** The preview's width before #825, inside the Profile's 1080px column. */
const OLD_PREVIEW_WIDTH = 380;

/**
 * The page as `app/pages/overlay.vue` lays it out in the Profile's layout at the full width: its heading, then the columns.
 * @param args the test's spies
 * @returns the render function
 */
function page(args: Record<string, unknown>) {
  return withOverlaySettings("OverlaySettingsPageLayout", args, handlers => h("main", { class: "box-border flex w-full flex-col gap-6 p-4" }, [
    h("h1", { class: "m-0 text-[40px]" }, t("overlaySettings.title")),
    h(OverlaySettingsColumns, null, {
      preview: () => h(OverlaySettingsPreview, {
        settings: handlers.settings,
        winnies: [],
        chosen: null,
        winnie: SINGLE_PAGE_WINNIE as PreviewWinnie,
      }),
      default: () => GROUPS.map(group => h(group, handlers)),
    }),
  ]));
}

/**
 * Scrolls the window, and back to the top when the test ends.
 * @param y how far down
 */
async function scrollTo(y: number) {
  onTestFinished(() => window.scrollTo(0, 0));
  window.scrollTo(0, y);
  await frames(2);
  expect(window.scrollY, "the page scrolled").toBeGreaterThan(0);
}

/**
 * The page's parts.
 * @param canvasElement the part's container
 * @returns the preview's box and the settings' column
 */
function parts(canvasElement: HTMLElement) {
  return {
    preview: canvasElement.querySelector<HTMLElement>("[data-overlay-preview]")!,
    stage: canvasElement.querySelector<HTMLElement>("[data-preview-stage]")!,
    column: canvasElement.querySelector<HTMLElement>("[data-settings-column]")!,
  };
}

describe("Overlay settings/Page layout", {
  tags: ["frame:workspace"],
}, () => {
  it("desktop: the settings at 440px, the preview the rest, centred and in view", async () => {
    const args = {
      onUpdate: vi.fn(),
      onPreview: vi.fn(),
    };
    const canvasElement = await mount(page(args), { motion: {} });
    const { preview, stage, column } = parts(canvasElement);

    expect(column.getBoundingClientRect().width, "the settings' column").toBe(440);
    expect(preview.getBoundingClientRect().left, "the preview right of the settings").toBeGreaterThan(column.getBoundingClientRect().right);
    expect(preview.getBoundingClientRect().width, "several times today's preview").toBeGreaterThan(2.4 * OLD_PREVIEW_WIDTH);
    // The Overlay's scale follows the stage's width: its 1920px source fills it.
    const source = stage.querySelector<HTMLElement>("[data-dialect=\"broadcast\"]")!;
    await waitFor(() => expect(Math.abs(source.getBoundingClientRect().width - stage.clientWidth)).toBeLessThanOrEqual(1));
    expect(preview).toHaveTextContent(t("overlaySettings.preview.note"));

    // The settings scroll; the preview stays in view, vertically centred.
    expect(column.getBoundingClientRect().height, "settings taller than the window").toBeGreaterThan(window.innerHeight);
    for (const y of [400, 1200]) {
      await scrollTo(y);
      const box = preview.getBoundingClientRect();
      expect(box.top, `in view at ${y}`).toBeGreaterThanOrEqual(0);
      expect(box.bottom, `in view at ${y}`).toBeLessThanOrEqual(window.innerHeight);
      expect(Math.abs(box.top - (window.innerHeight - box.bottom)), `centred at ${y}`).toBeLessThanOrEqual(1);
    }
    window.scrollTo(0, 0);
    await parkPointer();
    await finish(canvasElement);
  });

  it("phone: the preview on top, staying at the top", async () => {
    const args = {
      onUpdate: vi.fn(),
      onPreview: vi.fn(),
    };
    const canvasElement = await mount(page(args), { viewport: "phone", motion: {} });
    expectPhoneWidth();
    const { preview, column } = parts(canvasElement);

    expect(preview.getBoundingClientRect().bottom, "the preview above the settings").toBeLessThanOrEqual(column.getBoundingClientRect().top);
    expect(preview).toHaveTextContent(t("overlaySettings.preview.note"));

    await scrollTo(1200);
    expect(preview.getBoundingClientRect().top, "the preview at the top").toBe(0);
    expect(preview.getBoundingClientRect().bottom, "over the settings").toBeLessThan(window.innerHeight / 2);
    window.scrollTo(0, 0);
    await parkPointer();
    await finish(canvasElement);
  });
});
