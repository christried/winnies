import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { Component } from "vue";
import type { PreviewWinnie } from "../../app/utils/overlay-settings/preview";
import { expect, fn, within } from "storybook/test";
import { h } from "vue";
import OverlaySettingsBackground from "../../app/components/overlay-settings/overlay-settings-background.vue";
import OverlaySettingsColours from "../../app/components/overlay-settings/overlay-settings-colours.vue";
import OverlaySettingsFont from "../../app/components/overlay-settings/overlay-settings-font.vue";
import OverlaySettingsMotion from "../../app/components/overlay-settings/overlay-settings-motion.vue";
import OverlaySettingsPaging from "../../app/components/overlay-settings/overlay-settings-paging.vue";
import OverlaySettingsPlacement from "../../app/components/overlay-settings/overlay-settings-placement.vue";
import OverlaySettingsPreview from "../../app/components/overlay-settings/overlay-settings-preview.vue";
import OverlaySettingsShows from "../../app/components/overlay-settings/overlay-settings-shows.vue";
import OverlaySettingsSize from "../../app/components/overlay-settings/overlay-settings-size.vue";
import { finish, parkPointer } from "../support/component-checks";
import { expectMinimal, MINIMAL_GLOBALS } from "../support/minimal";
import { browserPrefersReduced } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { SINGLE_PAGE_WINNIE } from "../support/overlay-frame";
import { withOverlaySettings } from "../support/overlay-settings-column";
import { expectPhoneWidth, PHONE } from "../support/phone";
import { t } from "../support/words";

// The Overlay settings page in Minimal (spec #653, #719; frames 26i and 26i-phone, page chrome only): the page takes the
// Owner's Look, Minimal here, and its preview keeps showing the Overlay's own Look, Kawaii until the Overlay has one
// (#720). The preview's part says so with `data-look="kawaii"`: Minimal's tokens and its `minimal:` looks stop there, so
// the Overlay in it has Kawaii's font, Broadcast's lip and its confetti. The page's own pieces are Minimal's: the preview's
// box at 16px, the groups under a 1px line, the switches' card at 14px with 1px lines between its rows.

const meta = {
  title: "Overlay settings/Page in Minimal",
  tags: ["frame:workspace", "look:minimal"],
  decorators: [withMotionSurface],
  globals: MINIMAL_GLOBALS,
  args: {
    onUpdate: fn(),
    onPreview: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** The groups, in the page's order. */
const GROUPS: Component[] = [
  OverlaySettingsShows,
  OverlaySettingsPlacement,
  OverlaySettingsFont,
  OverlaySettingsSize,
  OverlaySettingsPaging,
  OverlaySettingsBackground,
  OverlaySettingsColours,
  OverlaySettingsMotion,
];

/**
 * The page as `app/pages/overlay.vue` lays it out: its heading, the preview, and the groups in their column.
 * @param args the story's spies
 * @returns the render function
 */
function page(args: Record<string, unknown>) {
  return withOverlaySettings("OverlaySettingsPageMinimal", args, handlers => h("main", { class: "box-border flex w-full max-w-[1240px] flex-col gap-6 p-4" }, [
    h("h1", { class: "m-0 [font-family:var(--font-display)] text-[40px] [font-weight:var(--font-weight-display)]" }, t("overlaySettings.title")),
    h("div", { class: "grid items-start gap-8 max-sm:gap-4 lg:grid-cols-[600px_minmax(0,1fr)]" }, [
      h(OverlaySettingsPreview, {
        class: "lg:order-last",
        settings: handlers.settings,
        winnies: [],
        chosen: null,
        winnie: SINGLE_PAGE_WINNIE as PreviewWinnie,
      }),
      h("div", { "class": "flex min-w-0 flex-col", "data-settings-column": "" }, GROUPS.map(group => h(group, handlers))),
    ]),
  ]));
}

/**
 * The checks of both widths: the page in Minimal, the preview's Overlay in Kawaii.
 * @param canvasElement the story's canvas
 */
function checkPage(canvasElement: HTMLElement) {
  const column = canvasElement.querySelector<HTMLElement>("[data-settings-column]")!;
  expectMinimal(column);
  expect(getComputedStyle(column).fontFamily, "the page's font").toMatch(/^Lexend,/);

  // The preview: its box is Minimal's, the Overlay in it Kawaii's.
  const preview = canvasElement.querySelector<HTMLElement>("[data-overlay-preview]")!;
  expect(getComputedStyle(preview).borderTopLeftRadius).toBe("16px");
  const part = preview.querySelector<HTMLElement>("[data-dialect=\"broadcast\"]")!;
  expect(part).toHaveAttribute("data-look", "kawaii");
  const style = getComputedStyle(part);
  expect(style.fontFamily, "the Overlay's font").not.toMatch(/Lexend/);
  expect(style.getPropertyValue("--lip-lg").trim(), "Broadcast's lip").toBe("7px");
  expect(style.getPropertyValue("--particle-count").trim(), "the Overlay's confetti").toBe(browserPrefersReduced()
    ? "0"
    : "28");
  expect(style.getPropertyValue("--color-on-accent").trim(), "Kawaii's ink on an accent").not.toBe("#1F1C1B");

  // The groups: each but the first under a 1px line. The switches' card at 14px, its rows 1px apart.
  const groups = [
    ...column.querySelectorAll<HTMLElement>("[data-overlay-settings-group]"),
  ];
  expect(groups).toHaveLength(GROUPS.length);
  expect(getComputedStyle(groups[1]!).boxShadow).toMatch(/0px -1px 0px/);
  const shows = within(column).getByRole("region", {
    name: t("overlaySettings.shows.title"),
  });
  const list = shows.querySelector<HTMLElement>("[data-setting-list]")!;
  expect(getComputedStyle(list).borderTopLeftRadius).toBe("14px");
  expect(getComputedStyle(list.children[0]!).borderBottomWidth).toBe("1px");
}

export const Desktop: Story = {
  name: "Desktop, Minimal",
  render: args => page(args),
  async play({ canvasElement }) {
    checkPage(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Phone: Story = {
  name: "Phone, Minimal",
  parameters: PHONE,
  render: args => page(args),
  async play({ canvasElement }) {
    expectPhoneWidth();
    checkPage(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};
