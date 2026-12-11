import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { OverlaySettings, OverlaySettingsPatch } from "../../shared/schemas/overlay-settings";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import OverlaySettingsBackground from "../../app/components/overlay-settings/overlay-settings-background.vue";
import OverlaySettingsColours from "../../app/components/overlay-settings/overlay-settings-colours.vue";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../shared/schemas/overlay-settings";
import { withMotionSurface } from "../support/motion-surface";
import { expectPhoneWidth, PHONE } from "../support/phone";
import { t } from "../support/words";

// Background and Colours of the Overlay settings (#692, spec #477 stories 41–46; frames 29a and 29a-phone): three
// picture tiles for the card and its Opacity slider, out of reach under Transparent; six palette tiles and the Own
// accent switch, which opens eight swatches and a hex field. A change is reported as the page gets it, and the groups
// show it, as the page does once it is written.

const meta = {
  title: "Overlay settings/Background and colours",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
  args: {
    onUpdate: fn(),
    onPreview: fn(),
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
    name: "OverlaySettingsBackgroundAndColours",
    setup() {
      const settings = ref<OverlaySettings>({ ...OVERLAY_SETTINGS_DEFAULTS });
      const update = (patch: OverlaySettingsPatch) => {
        settings.value = {
          ...settings.value,
          ...patch,
        } as OverlaySettings;
        (args.onUpdate as (patch: OverlaySettingsPatch) => void)(patch);
      };
      const preview = (patch: OverlaySettingsPatch) => (args.onPreview as (patch: OverlaySettingsPatch) => void)(patch);
      return () => h("main", { class: "box-border w-full max-w-[632px] p-4" }, [
        h("h1", { class: "sr-only" }, t("overlaySettings.title")),
        h(OverlaySettingsBackground, { settings: settings.value, onUpdate: update, onPreview: preview }),
        h(OverlaySettingsColours, { settings: settings.value, onUpdate: update, onPreview: preview }),
      ]);
    },
  });
  return () => h(Groups);
}

/**
 * The checks of both widths.
 * @param canvasElement the story's canvas
 * @param args the story's spies
 */
async function controls(canvasElement: HTMLElement, args: Record<string, ReturnType<typeof fn>>) {
  const canvas = within(canvasElement);
  // A tile's name is its name and the line under it, "Dark card with a ring for dark games".
  const radio = (group: HTMLElement, name: string) => within(group).getByRole("radio", {
    name: (accessible: string) => accessible === name || accessible.startsWith(`${name} `),
  });

  // Background: the light card by default, at 100 %.
  const background = canvas.getByRole("radiogroup", {
    name: t("overlaySettings.background.title"),
  });
  expect(radio(background, t("overlaySettings.background.light"))).toBeChecked();
  const opacity = canvas.getByRole("slider", {
    name: t("overlaySettings.background.opacity"),
  });
  expect(opacity).toHaveValue("100");
  expect(opacity).toHaveAttribute("min", "50");
  expect(opacity).toHaveAttribute("aria-valuetext", t("overlaySettings.background.opacitySpoken", { percent: 100 }));
  expect(opacity).toBeEnabled();

  // The dark card is one press, and Transparent takes the Opacity out of reach.
  await userEvent.click(radio(background, t("overlaySettings.background.dark")));
  expect(args.onUpdate).toHaveBeenLastCalledWith({ background: "dark" });
  await waitFor(() => expect(radio(background, t("overlaySettings.background.dark"))).toBeChecked());
  await userEvent.click(radio(background, t("overlaySettings.background.transparent")));
  expect(args.onUpdate).toHaveBeenLastCalledWith({ background: "transparent" });
  await waitFor(() => expect(opacity).toBeDisabled());
  await userEvent.click(radio(background, t("overlaySettings.background.light")));
  await waitFor(() => expect(opacity).toBeEnabled());

  // Colours: the Winnies palette by default, each tile with its palette's own swatch.
  const palettes = canvas.getByRole("radiogroup", {
    name: t("overlaySettings.colours.palettes"),
  });
  expect(radio(palettes, t("overlaySettings.colours.palette.winnies"))).toBeChecked();
  const sky = radio(palettes, t("overlaySettings.colours.palette.sky"));
  // Sky's card stripe is its light card's plate, whatever the page's theme.
  expect(getComputedStyle(sky.querySelector("[data-palette-swatch] > i")!).backgroundColor).toBe("rgb(245, 250, 255)");
  await userEvent.click(sky);
  expect(args.onUpdate).toHaveBeenLastCalledWith({ palette: "sky" });

  // The Own accent: off, no swatches; on, the first swatch.
  const accent = canvas.getByRole("switch", {
    name: t("overlaySettings.colours.accent"),
  });
  expect(accent).not.toBeChecked();
  expect(canvas.queryByRole("radiogroup", {
    name: t("overlaySettings.colours.swatches"),
  })).toBeNull();
  await userEvent.click(accent);
  expect(args.onUpdate).toHaveBeenLastCalledWith({ accent: "#FF6FAE" });
  const swatches = await canvas.findByRole("radiogroup", {
    name: t("overlaySettings.colours.swatches"),
  });
  expect(within(swatches).getAllByRole("radio")).toHaveLength(8);
  expect(radio(swatches, "#FF6FAE")).toBeChecked();
  await userEvent.click(radio(swatches, "#7C3AED"));
  expect(args.onUpdate).toHaveBeenLastCalledWith({ accent: "#7C3AED" });

  // The hex field takes any colour when let go; anything else says how to write one and writes nothing.
  const hex = canvas.getByRole("textbox", {
    name: t("overlaySettings.colours.hex"),
  });
  await waitFor(() => expect(hex).toHaveValue("#7C3AED"));
  const calls = args.onUpdate!.mock.calls.length;
  await userEvent.clear(hex);
  await userEvent.type(hex, "#12345{Enter}");
  expect(await canvas.findByText(t("overlaySettings.colours.hexInvalid"))).toBeVisible();
  expect(args.onUpdate).toHaveBeenCalledTimes(calls);
  await userEvent.clear(hex);
  await userEvent.type(hex, "00d1e0{Enter}");
  expect(args.onUpdate).toHaveBeenLastCalledWith({ accent: "#00D1E0" });
  await waitFor(() => expect(hex).toHaveValue("#00D1E0"));
  expect(canvas.queryByText(t("overlaySettings.colours.hexInvalid"))).toBeNull();

  // Off again: the palette's own ring and progress.
  await userEvent.click(accent);
  expect(args.onUpdate).toHaveBeenLastCalledWith({ accent: null });
  await waitFor(() => expect(canvas.queryByRole("radiogroup", {
    name: t("overlaySettings.colours.swatches"),
  })).toBeNull());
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
    // Nothing runs past the screen's edge.
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
  },
};
