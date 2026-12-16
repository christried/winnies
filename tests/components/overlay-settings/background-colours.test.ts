import type { Mock } from "vitest";
import type { MessageKey } from "../../../app/utils/translate";
import { fireEvent, waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import OverlaySettingsBackground from "../../../app/components/overlay-settings/overlay-settings-background.vue";
import OverlaySettingsColours from "../../../app/components/overlay-settings/overlay-settings-colours.vue";
import { mount } from "../support/mount";
import { overlaySettingsColumn } from "../support/overlay-settings-column";
import { ownPaletteRgb } from "../support/own-palette";
import { expectPhoneWidth } from "../support/phone";
import { t } from "../support/words";

// Background and Colours of the Overlay settings (#692, spec #477 stories 41–46; frames 29a and 29a-phone): three
// picture tiles for the card and its Opacity slider, out of reach under Transparent; seven palette tiles, the seventh
// Own, derived from the Streamer's colour, which opens the browser's colour picker and the eight swatches (#829, spec
// #807 stories 16–20, 25). A change is reported as the page gets it, and the groups show it, as the page does once it is
// written.

/**
 * The checks of both widths.
 * @param canvasElement the part's container
 * @param args the test's spies
 */
async function controls(canvasElement: HTMLElement, args: Record<string, Mock>) {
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

  // Own (#829): the seventh tile, its swatch the palette of the first swatch's colour until one is picked. No own-accent
  // switch and no hex field: the browser's colour input and the swatches are the only way in.
  expect(within(palettes).getAllByRole("radio")).toHaveLength(7);
  const own = radio(palettes, t("overlaySettings.colours.palette.own"));
  expect(stripes(own)).toEqual(stripesOf("#FF6FAE"));
  expect(canvas.queryByRole("switch")).toBeNull();
  expect(canvas.queryByRole("textbox")).toBeNull();
  expect(canvas.queryByRole("radiogroup", {
    name: t("overlaySettings.colours.swatches"),
  })).toBeNull();

  // Choosing Own takes the first swatch's colour along and opens the browser's colour picker, with the eight swatches
  // under the tiles as quick picks.
  await userEvent.click(own);
  expect(args.onUpdate).toHaveBeenLastCalledWith({ palette: "own", colour: "#FF6FAE" });
  const swatches = await canvas.findByRole("radiogroup", {
    name: t("overlaySettings.colours.swatches"),
  });
  const picker = canvas.getByLabelText<HTMLInputElement>(t("overlaySettings.colours.picker"));
  expect(picker).toHaveAttribute("type", "color");
  expect(picker).toHaveValue("#ff6fae");
  await waitFor(() => expect(args.showPicker).toHaveBeenCalledTimes(1));
  expect(args.showPicker!.mock.contexts[0]).toBe(picker);
  // Each swatch named by its colour, not its hex (story 58).
  expect(within(swatches).getAllByRole("radio").map(r => r.getAttribute("aria-label"))).toEqual([
    "pink",
    "purple",
    "blue",
    "turquoise",
    "green",
    "yellow",
    "orange",
    "raspberry",
  ].map(name => t(`overlaySettings.colours.swatch.${name}` as MessageKey)));
  expect(radio(swatches, t("overlaySettings.colours.swatch.pink"))).toBeChecked();

  // A swatch is a quick pick: the palette and its tile follow it.
  await userEvent.click(radio(swatches, t("overlaySettings.colours.swatch.purple")));
  expect(args.onUpdate).toHaveBeenLastCalledWith({ colour: "#7C3AED" });
  await waitFor(() => expect(picker).toHaveValue("#7c3aed"));
  expect(stripes(own)).toEqual(stripesOf("#7C3AED"));

  // The picker shows a colour while it moves, and writes it where it is let go; no swatch is chosen then.
  const writes = args.onUpdate!.mock.calls.length;
  picker.value = "#12a4b6";
  fireEvent.input(picker);
  expect(args.onPreview).toHaveBeenLastCalledWith({ colour: "#12A4B6" });
  expect(args.onUpdate).toHaveBeenCalledTimes(writes);
  fireEvent.change(picker);
  expect(args.onUpdate).toHaveBeenLastCalledWith({ colour: "#12A4B6" });
  await waitFor(() => expect(within(swatches).queryByRole("radio", { checked: true })).toBeNull());

  // Another palette puts the swatches away and keeps the colour for Own, whose press opens the picker again.
  await userEvent.click(sky);
  expect(args.onUpdate).toHaveBeenLastCalledWith({ palette: "sky" });
  await waitFor(() => expect(canvas.queryByLabelText(t("overlaySettings.colours.picker"))).toBeNull());
  await userEvent.click(own);
  expect(args.onUpdate).toHaveBeenLastCalledWith({ palette: "own" });
  await waitFor(() => expect(args.showPicker).toHaveBeenCalledTimes(2));
  expect(canvas.getByLabelText(t("overlaySettings.colours.picker"))).toHaveValue("#12a4b6");

  // The arrows choose a palette without opening the picker.
  await userEvent.click(radio(palettes, t("overlaySettings.colours.palette.graphite")));
  await userEvent.keyboard("{ArrowRight}");
  expect(args.onUpdate).toHaveBeenLastCalledWith({ palette: "own" });
  await canvas.findByLabelText(t("overlaySettings.colours.picker"));
  expect(args.showPicker).toHaveBeenCalledTimes(2);
}

/**
 * A palette tile's stripes as the page draws them: the card, the running row, the ring, the progress and the ink.
 * @param tile the palette's tile
 * @returns each stripe's colour, `rgb()`
 */
function stripes(tile: HTMLElement): string[] {
  return [
    ...tile.querySelectorAll("[data-palette-swatch] > i"),
  ].map(stripe => getComputedStyle(stripe).backgroundColor);
}

/**
 * The stripes of the Own palette of a colour: its light card's.
 * @param colour the Streamer's colour
 * @returns each stripe's colour, `rgb()`
 */
function stripesOf(colour: string): string[] {
  const { card, run, ring, prog, ink } = ownPaletteRgb(colour, "light");
  return [card, run, ring, prog, ink];
}

/**
 * The test's spies, the browser's colour picker among them: a test cannot open it, so its opening is counted instead.
 * @returns the spies
 */
function spies(): Record<string, Mock> {
  return {
    onUpdate: vi.fn(),
    onPreview: vi.fn(),
    showPicker: vi.spyOn(HTMLInputElement.prototype, "showPicker").mockImplementation(() => {}) as Mock,
  };
}

describe("Overlay settings/Background and colours", {
  tags: ["frame:workspace", "look:minimal"],
}, () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("desktop", async () => {
    const args = spies();
    const canvasElement = await mount(overlaySettingsColumn("OverlaySettingsBackgroundAndColours", [OverlaySettingsBackground, OverlaySettingsColours], args), { motion: {} });
    await controls(canvasElement, args);
  });

  it("phone", async () => {
    const args = spies();
    const canvasElement = await mount(overlaySettingsColumn("OverlaySettingsBackgroundAndColours", [OverlaySettingsBackground, OverlaySettingsColours], args), { viewport: "phone", motion: {} });
    expectPhoneWidth();
    await controls(canvasElement, args);
    // Nothing runs past the screen's edge.
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
  });
});
