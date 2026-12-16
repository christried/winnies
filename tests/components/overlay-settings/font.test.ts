import type { Mock } from "vitest";
import type { OverlayFont } from "../../../shared/schemas/overlay-settings";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import OverlaySettingsFont from "../../../app/components/overlay-settings/overlay-settings-font.vue";
import { OVERLAY_FONT_FACES } from "../../../app/utils/overlay-look/font";
import { OVERLAY_FONTS } from "../../../shared/schemas/overlay-settings";
import { mount } from "../support/mount";
import { overlaySettingsColumn } from "../support/overlay-settings-column";
import { expectPhoneWidth } from "../support/phone";
import { realPointer } from "../support/real-pointer";
import { t } from "../support/words";

// Font of the Overlay settings (#691, spec #477 stories 34 and 35; frames 29a and 29a-phone): twelve tiles, each "Bär 1:24"
// in its font over the font's name and a line on its character, Mochiy Pop One chosen by default. A radiogroup; a press
// or an arrow key chooses, the change is reported as the page gets it and the group shows it, as the page does once it
// is written. Each tile's sample is drawn in its own font, which the browser downloads as the tile is shown.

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
 * @param canvasElement the part's container
 * @param args the test's spies
 */
async function controls(canvasElement: HTMLElement, args: Record<string, Mock>) {
  const canvas = within(canvasElement);
  const fonts = canvas.getByRole("radiogroup", {
    name: t("overlaySettings.font.title"),
  });

  // Twelve fonts, the hand-off's six and then the six of #828 (Inter, Poppins, Montserrat, Rubik, Outfit, Space Grotesk), each with its line and its sample in its own face; Mochiy Pop One chosen.
  const tiles = within(fonts).getAllByRole("radio");
  expect(tiles).toHaveLength(12);
  // A sample takes its face once its tile is in view, as all twelve are here.
  for (const [i, font] of OVERLAY_FONTS.entries()) {
    const { family, weight } = OVERLAY_FONT_FACES[font];
    expect(tiles[i]).toHaveTextContent(family);
    expect(tiles[i]).toHaveTextContent(t(`overlaySettings.font.note.${font}`));
    const sample = tiles[i]!.querySelector<HTMLElement>("[data-font-sample]")!;
    expect(sample).toHaveTextContent(t("overlaySettings.font.sample"));
    await waitFor(() => expect(getComputedStyle(sample).fontFamily.split(",")[0]!.replace(/["']/g, "")).toBe(family));
    expect(getComputedStyle(sample).fontWeight).toBe(String(weight));
  }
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

describe("Overlay settings/Font", {
  tags: ["frame:workspace", "look:minimal"],
}, () => {
  it("desktop", async () => {
    const args = {
      onUpdate: vi.fn(),
    };
    const canvasElement = await mount(overlaySettingsColumn("OverlaySettingsFontGroup", [OverlaySettingsFont], args), { motion: {} });
    await controls(canvasElement, args);
  });

  it("phone", async () => {
    const args = {
      onUpdate: vi.fn(),
    };
    const canvasElement = await mount(overlaySettingsColumn("OverlaySettingsFontGroup", [OverlaySettingsFont], args), { viewport: "phone", motion: {} });
    expectPhoneWidth();
    await controls(canvasElement, args);
    // Three tiles a row, inside the phone's width.
    const fonts = within(canvasElement).getByRole("radiogroup", {
      name: t("overlaySettings.font.title"),
    });
    expect(tile(fonts, "mochiy").getBoundingClientRect().top).toBe(tile(fonts, "baloo").getBoundingClientRect().top);
    expectPhoneWidth();
  });
});
