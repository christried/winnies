import type { Mock } from "vitest";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import OverlaySettingsSize from "../../../app/components/overlay-settings/overlay-settings-size.vue";
import { mount } from "../support/mount";
import { overlaySettingsColumn } from "../support/overlay-settings-column";
import { expectPhoneWidth } from "../support/phone";
import { realPointer } from "../support/real-pointer";
import { t } from "../support/words";

// Size of the Overlay settings (#690; spec #807 stories 8 to 12, #827): one group with the Width, its tiles Narrow,
// Normal and Wide and a slider from 540 to 800 px under them, and the Size, its tiles S to XL and a slider from 80 to
// 140 %. A tile is marked exactly when its slider stands on it, and none between. A press, an arrow key or a slider let
// go is reported as the page gets it, and the group shows it, as the page does once it is written. No Placement: the
// Overlay is always the corner card top left (spec #807, #826).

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
 * The names of a group's checked radios.
 * @param group the radiogroup
 * @returns their names, none between the tiles
 */
function checked(group: HTMLElement) {
  return within(group).getAllByRole("radio").filter(r => r.getAttribute("aria-checked") === "true").map(r => r.getAttribute("aria-label") ?? r.textContent!.trim());
}

/**
 * The value a slider shows beside it.
 * @param slider the range input
 * @returns its text
 */
function shown(slider: HTMLElement) {
  return slider.closest("[data-slider]")!.querySelector("[data-slider-value]")!.textContent!.trim();
}

/**
 * Drags a slider as a pointer does: the browser reports each value under the drag as `input`, and the one it is let go
 * at as `change`.
 * @param slider the range input
 * @param values the values under the drag, the last the one it is let go at
 */
async function drag(slider: HTMLInputElement, values: number[]) {
  for (const value of values) {
    slider.value = String(value);
    slider.dispatchEvent(new Event("input", { bubbles: true }));
  }
  slider.dispatchEvent(new Event("change", { bubbles: true }));
}

/**
 * The checks of both widths.
 * @param canvasElement the part's container
 * @param args the test's spies
 */
async function controls(canvasElement: HTMLElement, args: Record<string, Mock>) {
  const canvas = within(canvasElement);
  const region = canvas.getByRole("region", {
    name: t("overlaySettings.size.title"),
  });
  const widthTiles = canvas.getByRole("radiogroup", {
    name: t("overlaySettings.width.label"),
  });
  const sizeTiles = canvas.getByRole("radiogroup", {
    name: t("overlaySettings.size.title"),
  });
  const width = canvas.getByRole<HTMLInputElement>("slider", {
    name: t("overlaySettings.width.label"),
  });
  const size = canvas.getByRole<HTMLInputElement>("slider", {
    name: t("overlaySettings.size.title"),
  });

  // One group holds both, and no Placement.
  expect(region).toContainElement(widthTiles);
  expect(region).toContainElement(size);
  expect(canvas.queryByRole("region", { name: /placement|position/i })).toBeNull();

  // Normal and M by default, their sliders on them.
  expect(within(widthTiles).getAllByRole("radio").map(r => r.textContent!.trim())).toEqual([
    t("overlaySettings.width.narrow"),
    t("overlaySettings.width.normal"),
    t("overlaySettings.width.wide"),
  ]);
  expect(checked(widthTiles)).toEqual([
    t("overlaySettings.width.normal"),
  ]);
  expect(width).toHaveValue("660");
  expect(width).toHaveAttribute("min", "540");
  expect(width).toHaveAttribute("max", "800");
  expect(width).toHaveAttribute("step", "10");
  expect(shown(width)).toBe(t("overlaySettings.width.value", { px: 660 }));
  expect(width).toHaveAttribute("aria-valuetext", t("overlaySettings.width.spoken", { px: 660 }));

  // The size's letters, each named in full for a screen reader (story 58).
  expect(within(sizeTiles).getAllByRole("radio").map(r => r.textContent!.trim())).toEqual(["S", "M", "L", "XL"]);
  expect(within(sizeTiles).getAllByRole("radio").map(r => r.getAttribute("aria-label"))).toEqual([
    t("overlaySettings.size.s"),
    t("overlaySettings.size.m"),
    t("overlaySettings.size.l"),
    t("overlaySettings.size.xl"),
  ]);
  expect(checked(sizeTiles)).toEqual([
    t("overlaySettings.size.m"),
  ]);
  expect(size).toHaveValue("100");
  expect(size).toHaveAttribute("min", "80");
  expect(size).toHaveAttribute("max", "140");
  expect(size).toHaveAttribute("step", "5");
  expect(shown(size)).toBe(t("overlaySettings.size.value", { percent: 100 }));

  // A tile moves its slider.
  await userEvent.click(radio(widthTiles, t("overlaySettings.width.wide")));
  expect(args.onUpdate).toHaveBeenLastCalledWith({ width: 800 });
  await waitFor(() => expect(width).toHaveValue("800"));
  expect(checked(widthTiles)).toEqual([
    t("overlaySettings.width.wide"),
  ]);

  await userEvent.click(radio(sizeTiles, t("overlaySettings.size.xl")));
  expect(args.onUpdate).toHaveBeenLastCalledWith({ size: 140 });
  await waitFor(() => expect(size).toHaveValue("140"));
  expect(checked(sizeTiles)).toEqual([
    t("overlaySettings.size.xl"),
  ]);

  // A drag shows each value as it goes and saves the one let go at; between the tiles, none is marked.
  await drag(width, [780, 750, 720]);
  expect(args.onPreview).toHaveBeenCalledWith({ width: 750 });
  expect(args.onUpdate).toHaveBeenLastCalledWith({ width: 720 });
  await waitFor(() => expect(shown(width)).toBe(t("overlaySettings.width.value", { px: 720 })));
  expect(checked(widthTiles)).toEqual([]);

  await drag(size, [130, 115]);
  expect(args.onUpdate).toHaveBeenLastCalledWith({ size: 115 });
  await waitFor(() => expect(shown(size)).toBe(t("overlaySettings.size.value", { percent: 115 })));
  expect(checked(sizeTiles)).toEqual([]);

  // A slider back on a tile marks it again.
  await drag(size, [120]);
  await waitFor(() => expect(checked(sizeTiles)).toEqual([
    t("overlaySettings.size.l"),
  ]));

  // The arrows step a slider and save each step; on a tile it is marked.
  const keys = await realPointer();
  if (keys) {
    width.focus();
    await keys.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}");
    await waitFor(() => expect(args.onUpdate).toHaveBeenLastCalledWith({ width: 800 }));
    expect(checked(widthTiles)).toEqual([
      t("overlaySettings.width.wide"),
    ]);
    radio(widthTiles, t("overlaySettings.width.wide")).focus();
    await keys.keyboard("{ArrowLeft}");
    await waitFor(() => expect(args.onUpdate).toHaveBeenLastCalledWith({ width: 660 }));
    expect(width).toHaveValue("660");
  }
}

describe("Overlay settings/Size", {
  tags: ["frame:workspace", "look:minimal"],
}, () => {
  it("desktop", async () => {
    const args = {
      onUpdate: vi.fn(),
      onPreview: vi.fn(),
    };
    const canvasElement = await mount(overlaySettingsColumn("OverlaySettingsSize", [OverlaySettingsSize], args), { motion: {} });
    await controls(canvasElement, args);
  });

  it("phone", async () => {
    const args = {
      onUpdate: vi.fn(),
      onPreview: vi.fn(),
    };
    const canvasElement = await mount(overlaySettingsColumn("OverlaySettingsSize", [OverlaySettingsSize], args), { viewport: "phone", motion: {} });
    expectPhoneWidth();
    await controls(canvasElement, args);
    expectPhoneWidth();
  });
});
