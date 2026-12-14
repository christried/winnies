import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import OverlaySettingsPlacement from "../../app/components/overlay-settings/overlay-settings-placement.vue";
import OverlaySettingsSize from "../../app/components/overlay-settings/overlay-settings-size.vue";
import { withMotionSurface } from "../support/motion-surface";
import { overlaySettingsColumn } from "../support/overlay-settings-column";
import { expectPhoneWidth, PHONE } from "../support/phone";
import { realPointer } from "../support/real-pointer";
import { t } from "../support/words";

// Placement and Size of the Overlay settings (#690, spec #477 stories 30 to 32 and 37; frames 29a and 29a-phone): six
// picture tiles for where the Overlay sits, Width as a segmented choice under them, and Size as one over its row. Each
// is a radiogroup; a press or an arrow key chooses, the change is reported as the page gets it and the group shows it,
// as the page does once it is written.

const meta = {
  title: "Overlay settings/Placement and size",
  tags: ["frame:workspace", "look:minimal"],
  decorators: [withMotionSurface],
  args: {
    onUpdate: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The radio of a group with a name.
 * @param group the radiogroup
 * @param name the radio's name
 * @returns the radio
 */
function radio(group: HTMLElement, name: string) {
  return within(group).getByRole("radio", { name });
}

/**
 * The checks of both widths.
 * @param canvasElement the story's canvas
 * @param args the story's spies
 */
async function controls(canvasElement: HTMLElement, args: Record<string, ReturnType<typeof fn>>) {
  const canvas = within(canvasElement);
  const placement = canvas.getByRole("radiogroup", {
    name: t("overlaySettings.placement.title"),
  });
  const width = canvas.getByRole("radiogroup", {
    name: t("overlaySettings.width.label"),
  });
  const size = canvas.getByRole("radiogroup", {
    name: t("overlaySettings.size.title"),
  });

  // Six places, bottom right by default; Normal width; M.
  expect(within(placement).getAllByRole("radio").map(r => r.textContent!.trim())).toEqual([
    t("overlaySettings.placement.bottomRight"),
    t("overlaySettings.placement.bottomLeft"),
    t("overlaySettings.placement.topRight"),
    t("overlaySettings.placement.topLeft"),
    t("overlaySettings.placement.sidebarLeft"),
    t("overlaySettings.placement.sidebarRight"),
  ]);
  expect(radio(placement, t("overlaySettings.placement.bottomRight"))).toBeChecked();
  expect(radio(width, t("overlaySettings.width.normal"))).toBeChecked();
  // The letters, each named in full for a screen reader (story 58).
  expect(within(size).getAllByRole("radio").map(r => r.textContent!.trim())).toEqual(["S", "M", "L", "XL"]);
  expect(within(size).getAllByRole("radio").map(r => r.getAttribute("aria-label"))).toEqual([
    t("overlaySettings.size.s"),
    t("overlaySettings.size.m"),
    t("overlaySettings.size.l"),
    t("overlaySettings.size.xl"),
  ]);
  expect(radio(size, t("overlaySettings.size.m"))).toBeChecked();

  await userEvent.click(radio(placement, t("overlaySettings.placement.sidebarLeft")));
  expect(args.onUpdate).toHaveBeenLastCalledWith({ placement: "sidebar-left" });
  await waitFor(() => expect(radio(placement, t("overlaySettings.placement.sidebarLeft"))).toBeChecked());

  await userEvent.click(radio(width, t("overlaySettings.width.wide")));
  expect(args.onUpdate).toHaveBeenLastCalledWith({ width: "wide" });

  await userEvent.click(radio(size, t("overlaySettings.size.xl")));
  expect(args.onUpdate).toHaveBeenLastCalledWith({ size: "xl" });
  await waitFor(() => expect(radio(size, t("overlaySettings.size.xl"))).toBeChecked());

  // The arrows move along the tiles and choose.
  const keys = await realPointer();
  if (keys) {
    radio(placement, t("overlaySettings.placement.sidebarLeft")).focus();
    await keys.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onUpdate).toHaveBeenLastCalledWith({ placement: "sidebar-right" }));
    expect(radio(placement, t("overlaySettings.placement.sidebarRight"))).toHaveFocus();
  }
}

export const Desktop: Story = {
  render: args => overlaySettingsColumn("OverlaySettingsPlacementAndSize", [OverlaySettingsPlacement, OverlaySettingsSize], args),
  async play({ canvasElement, args }) {
    await controls(canvasElement, args as unknown as Record<string, ReturnType<typeof fn>>);
  },
};

export const Phone: Story = {
  parameters: PHONE,
  render: args => overlaySettingsColumn("OverlaySettingsPlacementAndSize", [OverlaySettingsPlacement, OverlaySettingsSize], args),
  async play({ canvasElement, args }) {
    expectPhoneWidth();
    await controls(canvasElement, args as unknown as Record<string, ReturnType<typeof fn>>);
    // Three tiles a row, inside the phone's width.
    const tiles = within(canvasElement).getAllByRole("radio", {
      name: t("overlaySettings.placement.bottomRight"),
    })[0]!;
    expect(tiles.getBoundingClientRect().top).toBe(within(canvasElement).getByRole("radio", {
      name: t("overlaySettings.placement.topRight"),
    }).getBoundingClientRect().top);
    expectPhoneWidth();
  },
};
