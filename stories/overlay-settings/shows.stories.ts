import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { OverlaySettings, OverlaySettingsPatch } from "../../shared/schemas/overlay-settings";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import OverlaySettingsShows from "../../app/components/overlay-settings/overlay-settings-shows.vue";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../shared/schemas/overlay-settings";
import { withMotionSurface } from "../support/motion-surface";
import { t } from "../support/words";

// What shows on the Overlay settings page (#689, spec #477 stories 15 to 23; frame 29a): a switch for each part of the
// card, in the hand-off's order, every one on but the Win Conditions and the Pinned marker (Chris on the design, #744).
// A press reports the change as the page gets it, and the switch shows it, as the page does once it is written.

const meta = {
  title: "Overlay settings/What shows",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
  args: {
    onUpdate: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** The card's parts, by their switch's name, and whether each is on by default. */
const PARTS = [
  ["name", true],
  ["total", true],
  ["progress", true],
  ["timers", true],
  ["conditions", false],
  ["counters", true],
  ["losses", true],
  ["faces", true],
  ["pinned", false],
] as const;

export const Switches: Story = {
  render: (args: Record<string, unknown>) => () => h(defineComponent({
    name: "OverlaySettingsShowsColumn",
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
    const switches = PARTS.map(([part]) => canvas.getByRole("switch", {
      name: t(`overlaySettings.shows.${part}`),
    }));
    // In the hand-off's order, each on or off as by default.
    const all = canvas.getAllByRole("switch");
    expect(switches.map(s => all.indexOf(s))).toEqual(switches.map((_, i) => i));
    PARTS.forEach(([, on], i) => expect(switches[i]).toHaveAttribute("aria-checked", String(on)));
    // The lines under Progress, Challenge Timers and Losses.
    for (const note of ["progressNote", "timersNote", "lossesNote"] as const)
      expect(canvas.getByText(t(`overlaySettings.shows.${note}`))).toBeVisible();

    // Off: the Challenge Timers. On: the Win Conditions.
    await userEvent.click(switches[3]!);
    expect(onUpdate).toHaveBeenLastCalledWith({ showTimers: false });
    await userEvent.click(switches[4]!);
    expect(onUpdate).toHaveBeenLastCalledWith({ showConditions: true });
    await waitFor(() => {
      expect(switches[3]).toHaveAttribute("aria-checked", "false");
      expect(switches[4]).toHaveAttribute("aria-checked", "true");
    });
  },
};

export const PlayersSwitch: Story = {
  name: "Players switch",
  render: Switches.render,
  async play({ canvasElement, args }) {
    const onUpdate = (args as Record<string, ReturnType<typeof fn>>).onUpdate;
    const canvas = within(canvasElement);
    // The Players (#695) after the card's parts, on by default, with its line.
    const players = canvas.getByRole("switch", {
      name: t("overlaySettings.shows.players"),
    });
    const all = canvas.getAllByRole("switch");
    expect(all.indexOf(players)).toBe(all.indexOf(canvas.getByRole("switch", {
      name: t("overlaySettings.shows.pinned"),
    })) + 1);
    expect(players).toHaveAttribute("aria-checked", "true");
    expect(canvas.getByText(t("overlaySettings.shows.playersNote"))).toBeVisible();

    await userEvent.click(players);
    expect(onUpdate).toHaveBeenLastCalledWith({ showPlayers: false });
    await waitFor(() => expect(players).toHaveAttribute("aria-checked", "false"));
  },
};
