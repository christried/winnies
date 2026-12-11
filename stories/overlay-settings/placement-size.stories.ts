import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { OverlaySettings, OverlaySettingsPatch } from "../../shared/schemas/overlay-settings";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import OverlaySettingsPlacement from "../../app/components/overlay-settings/overlay-settings-placement.vue";
import OverlaySettingsSize from "../../app/components/overlay-settings/overlay-settings-size.vue";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../shared/schemas/overlay-settings";
import { withMotionSurface } from "../support/motion-surface";
import { expectPhoneWidth, PHONE } from "../support/phone";
import { realPointer } from "../support/real-pointer";
import { t } from "../support/words";

// Placement and Size of the Overlay settings (#690, spec #477 stories 30 to 32 and 37; frames 29a and 29a-phone): six
// picture tiles for where the Overlay sits, Width as a segmented choice under them, and Size as one over its row. Each
// is a radiogroup; a press or an arrow key chooses, the change is reported as the page gets it and the group shows it,
// as the page does once it is written.

const meta = {
  title: "Overlay settings/Placement and size",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
  args: {
    onUpdate: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The two groups in the page's column, holding the settings they are told of.
 * @param args the story's spies
 * @returns the render function
 */
function groups(args: Record<string, unknown>) {
  const Groups = defineComponent({
    name: "OverlaySettingsPlacementAndSize",
    setup() {
      const settings = ref<OverlaySettings>({ ...OVERLAY_SETTINGS_DEFAULTS });
      const update = (patch: OverlaySettingsPatch) => {
        settings.value = {
          ...settings.value,
          ...patch,
        };
        (args.onUpdate as (patch: OverlaySettingsPatch) => void)(patch);
      };
      return () => h("main", { class: "box-border w-full max-w-[632px] p-4" }, [
        h("h1", { class: "sr-only" }, t("overlaySettings.title")),
        h(OverlaySettingsPlacement, { settings: settings.value, onUpdate: update }),
        h(OverlaySettingsSize, { settings: settings.value, onUpdate: update }),
      ]);
    },
  });
  return () => h(Groups);
}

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
  expect(within(size).getAllByRole("radio").map(r => r.textContent!.trim())).toEqual(["S", "M", "L", "XL"]);
  expect(radio(size, "M")).toBeChecked();

  await userEvent.click(radio(placement, t("overlaySettings.placement.sidebarLeft")));
  expect(args.onUpdate).toHaveBeenLastCalledWith({ placement: "sidebar-left" });
  await waitFor(() => expect(radio(placement, t("overlaySettings.placement.sidebarLeft"))).toBeChecked());

  await userEvent.click(radio(width, t("overlaySettings.width.wide")));
  expect(args.onUpdate).toHaveBeenLastCalledWith({ width: "wide" });

  await userEvent.click(radio(size, "XL"));
  expect(args.onUpdate).toHaveBeenLastCalledWith({ size: "xl" });
  await waitFor(() => expect(radio(size, "XL")).toBeChecked());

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
  render: args => groups(args),
  async play({ canvasElement, args }) {
    await controls(canvasElement, args as unknown as Record<string, ReturnType<typeof fn>>);
  },
};

export const Phone: Story = {
  parameters: PHONE,
  render: args => groups(args),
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
