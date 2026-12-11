import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { PreviewWinnie } from "../../app/utils/overlay-settings/preview";
import type { OverlaySettings, OverlaySettingsPatch } from "../../shared/schemas/overlay-settings";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import OverlaySettingsMotion from "../../app/components/overlay-settings/overlay-settings-motion.vue";
import OverlaySettingsPreview from "../../app/components/overlay-settings/overlay-settings-preview.vue";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../shared/schemas/overlay-settings";
import { withMotionSurface } from "../support/motion-surface";
import { SINGLE_PAGE_WINNIE } from "../support/overlay-frame";
import { t } from "../support/words";

// Motion of the Overlay settings (#693, spec #477 stories 48 to 51; frame 29a): Full or Calm as a segmented choice over
// the group's width, the confetti's switch with its line, and the line on what Calm does. A press reports the change as
// the page gets it, and the group shows it, as the page does once it is written. The preview beside it takes the
// settings on the part that holds its Overlay, as the Overlay page takes them on its <body>: Calm and the confetti off
// leave it no particle.

const meta = {
  title: "Overlay settings/Motion",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
  args: {
    onUpdate: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const FullOrCalm: Story = {
  name: "Full or Calm, and the confetti",
  render: (args: Record<string, unknown>) => () => h(defineComponent({
    name: "OverlaySettingsMotionColumn",
    setup() {
      const settings = ref<OverlaySettings>({ ...OVERLAY_SETTINGS_DEFAULTS });
      const update = (patch: OverlaySettingsPatch) => {
        settings.value = {
          ...settings.value,
          ...patch,
        };
        (args.onUpdate as (patch: OverlaySettingsPatch) => void)(patch);
      };
      return () => h("main", { class: "box-border flex w-full max-w-[1100px] items-start gap-6 p-4" }, [
        h("div", { class: "w-[600px] flex-none" }, [
          h(OverlaySettingsMotion, { settings: settings.value, onUpdate: update }),
        ]),
        h("div", { class: "min-w-0 flex-1" }, [
          h(OverlaySettingsPreview, {
            settings: settings.value,
            winnies: [],
            chosen: null,
            winnie: SINGLE_PAGE_WINNIE as PreviewWinnie,
          }),
        ]),
      ]);
    },
  })),
  async play({ canvasElement, args }) {
    const onUpdate = (args as Record<string, ReturnType<typeof fn>>).onUpdate;
    const canvas = within(canvasElement);
    const group = canvas.getByRole("region", {
      name: t("overlaySettings.motion.title"),
    });
    const motion = within(group).getByRole("radiogroup", {
      name: t("overlaySettings.motion.title"),
    });
    const full = within(motion).getByRole("radio", {
      name: t("overlaySettings.motion.full"),
    });
    const calm = within(motion).getByRole("radio", {
      name: t("overlaySettings.motion.calm"),
    });
    const confetti = within(group).getByRole("switch", {
      name: t("overlaySettings.motion.confetti"),
    });
    // The part that holds the preview's Overlay, and how many particles a burst there makes.
    const part = canvasElement.querySelector<HTMLElement>("[data-overlay-preview] [data-dialect=\"broadcast\"]")!;
    const particles = () => getComputedStyle(part).getPropertyValue("--particle-count").trim();

    // Full and the confetti on by default, the lines under them; the preview moves as the Overlay does.
    expect(full).toBeChecked();
    expect(calm).not.toBeChecked();
    expect(confetti).toHaveAttribute("aria-checked", "true");
    expect(within(group).getByText(t("overlaySettings.motion.confettiNote"))).toBeVisible();
    expect(within(group).getByText(t("overlaySettings.motion.calmNote"))).toBeVisible();
    // Full stretches over the group's width (29a's `seg--block`).
    expect(motion.getBoundingClientRect().width).toBe(group.getBoundingClientRect().width);
    expect(part).not.toHaveAttribute("data-motion-preset");
    expect(part).not.toHaveAttribute("data-confetti");
    expect(particles()).toBe("28");

    // Calm: one press, shown at once in the preview.
    await userEvent.click(calm);
    expect(onUpdate).toHaveBeenLastCalledWith({ motion: "calm" });
    await waitFor(() => expect(calm).toBeChecked());
    await waitFor(() => expect(part).toHaveAttribute("data-motion-preset", "calm"));
    expect(particles()).toBe("0");

    // Back to Full, then the confetti off: Full's motion, and still no particle.
    await userEvent.click(full);
    expect(onUpdate).toHaveBeenLastCalledWith({ motion: "full" });
    await waitFor(() => expect(part).not.toHaveAttribute("data-motion-preset"));
    expect(particles()).toBe("28");
    await userEvent.click(confetti);
    expect(onUpdate).toHaveBeenLastCalledWith({ confetti: false });
    await waitFor(() => expect(confetti).toHaveAttribute("aria-checked", "false"));
    await waitFor(() => expect(part).toHaveAttribute("data-confetti", "off"));
    expect(part).not.toHaveAttribute("data-motion-preset");
    expect(particles()).toBe("0");
  },
};
