import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { OverlayFont, OverlaySettings, OverlaySettingsPatch } from "../../shared/schemas/overlay-settings";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import OverlaySettingsFont from "../../app/components/overlay-settings/overlay-settings-font.vue";
import { OVERLAY_FONT_FACES } from "../../app/utils/overlay-look/font";
import { OVERLAY_FONTS, OVERLAY_SETTINGS_DEFAULTS } from "../../shared/schemas/overlay-settings";
import { withMotionSurface } from "../support/motion-surface";
import { expectPhoneWidth, PHONE } from "../support/phone";
import { realPointer } from "../support/real-pointer";
import { t } from "../support/words";

// Font of the Overlay settings (#691, spec #477 stories 34 and 35; frames 29a and 29a-phone): six tiles, each "Bär 1:24"
// in its font over the font's name and a line on its character, Mochiy Pop One chosen by default. A radiogroup; a press
// or an arrow key chooses, the change is reported as the page gets it and the group shows it, as the page does once it
// is written. Each tile's sample is drawn in its own font, which the browser downloads as the tile is shown.

const meta = {
  title: "Overlay settings/Font",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
  args: {
    onUpdate: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The group in the page's column, holding the settings it is told of.
 * @param args the story's spies
 * @returns the render function
 */
function group(args: Record<string, unknown>) {
  const Group = defineComponent({
    name: "OverlaySettingsFontGroup",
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
        h(OverlaySettingsFont, { settings: settings.value, onUpdate: update }),
      ]);
    },
  });
  return () => h(Group);
}

/**
 * A font's tile, by the font's name.
 * @param fonts the radiogroup
 * @param font the font
 * @returns the radio
 */
function tile(fonts: HTMLElement, font: OverlayFont) {
  return within(fonts).getByRole("radio", {
    name: name => name.startsWith(`${OVERLAY_FONT_FACES[font].family} `),
  });
}

/**
 * The checks of both widths.
 * @param canvasElement the story's canvas
 * @param args the story's spies
 */
async function controls(canvasElement: HTMLElement, args: Record<string, ReturnType<typeof fn>>) {
  const canvas = within(canvasElement);
  const fonts = canvas.getByRole("radiogroup", {
    name: t("overlaySettings.font.title"),
  });

  // Six fonts in the hand-off's order, each with its line and its sample in its own face; Mochiy Pop One chosen.
  const tiles = within(fonts).getAllByRole("radio");
  expect(tiles).toHaveLength(6);
  OVERLAY_FONTS.forEach((font, i) => {
    const { family, weight } = OVERLAY_FONT_FACES[font];
    expect(tiles[i]).toHaveTextContent(family);
    expect(tiles[i]).toHaveTextContent(t(`overlaySettings.font.note.${font}`));
    const sample = tiles[i]!.querySelector<HTMLElement>("[data-font-sample]")!;
    expect(sample).toHaveTextContent(t("overlaySettings.font.sample"));
    expect(getComputedStyle(sample).fontFamily.split(",")[0]!.replace(/["']/g, "")).toBe(family);
    expect(getComputedStyle(sample).fontWeight).toBe(String(weight));
  });
  expect(tile(fonts, "mochiy")).toBeChecked();

  // Each tile, once shown, has its font loaded.
  await document.fonts.ready;
  for (const font of OVERLAY_FONTS) {
    const { family, weight } = OVERLAY_FONT_FACES[font];
    await waitFor(() => expect(document.fonts.check(`${weight} 24px "${family}"`, "Bär 1:24")).toBe(true));
  }

  await userEvent.click(tile(fonts, "lexend"));
  expect(args.onUpdate).toHaveBeenLastCalledWith({ font: "lexend" });
  await waitFor(() => expect(tile(fonts, "lexend")).toBeChecked());
  expect(tile(fonts, "mochiy")).not.toBeChecked();

  // The arrows move along the tiles and choose.
  const keys = await realPointer();
  if (keys) {
    tile(fonts, "lexend").focus();
    await keys.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onUpdate).toHaveBeenLastCalledWith({ font: "atkinson" }));
    expect(tile(fonts, "atkinson")).toHaveFocus();
  }
}

export const Desktop: Story = {
  render: args => group(args),
  async play({ canvasElement, args }) {
    await controls(canvasElement, args as unknown as Record<string, ReturnType<typeof fn>>);
  },
};

export const Phone: Story = {
  parameters: PHONE,
  render: args => group(args),
  async play({ canvasElement, args }) {
    expectPhoneWidth();
    await controls(canvasElement, args as unknown as Record<string, ReturnType<typeof fn>>);
    // Three tiles a row, inside the phone's width.
    const fonts = within(canvasElement).getByRole("radiogroup", {
      name: t("overlaySettings.font.title"),
    });
    expect(tile(fonts, "mochiy").getBoundingClientRect().top).toBe(tile(fonts, "baloo").getBoundingClientRect().top);
    expectPhoneWidth();
  },
};
