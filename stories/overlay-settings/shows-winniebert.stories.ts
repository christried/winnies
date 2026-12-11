import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { OverlaySettings, OverlaySettingsPatch } from "../../shared/schemas/overlay-settings";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import OverlaySettingsShows from "../../app/components/overlay-settings/overlay-settings-shows.vue";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../shared/schemas/overlay-settings";
import { withMotionSurface } from "../support/motion-surface";
import { t } from "../support/words";

// Winniebert's switch on What shows (#694, spec #477 stories 26 and 27; frame 29a): the last switch of the group, off by
// default, with its line under it. A press reports the change as the page gets it.

const meta = {
  title: "Overlay settings/What shows, Winniebert",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
  args: {
    onUpdate: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Switch: Story = {
  render: (args: Record<string, unknown>) => () => h(defineComponent({
    name: "OverlaySettingsWinniebertColumn",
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
        h(OverlaySettingsShows, { settings: settings.value, onUpdate: update }),
      ]);
    },
  })),
  async play({ canvasElement, args }) {
    const onUpdate = (args as Record<string, ReturnType<typeof fn>>).onUpdate;
    const canvas = within(canvasElement);
    const bert = canvas.getByRole("switch", {
      name: t("overlaySettings.shows.winniebert"),
    });
    expect(canvas.getAllByRole("switch").at(-1)).toBe(bert);
    expect(bert).toHaveAttribute("aria-checked", "false");
    expect(canvas.getByText(t("overlaySettings.shows.winniebertNote"))).toBeVisible();

    await userEvent.click(bert);
    expect(onUpdate).toHaveBeenLastCalledWith({ showWinniebert: true });
    await waitFor(() => expect(bert).toHaveAttribute("aria-checked", "true"));
  },
};
