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

// Size of the Overlay settings (#690, spec #477 stories 32 and 37; frames 29a and 29a-phone): Size as a segmented
// choice over its row, and Width as one under it. No Placement: the Overlay is always the corner card top left (spec
// #807, #826). Each is a radiogroup; a press or an arrow key chooses, the change is reported as the page gets it and the
// group shows it, as the page does once it is written.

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
 * @param canvasElement the part's container
 * @param args the test's spies
 */
async function controls(canvasElement: HTMLElement, args: Record<string, Mock>) {
  const canvas = within(canvasElement);
  const width = canvas.getByRole("radiogroup", {
    name: t("overlaySettings.width.label"),
  });
  const size = canvas.getByRole("radiogroup", {
    name: t("overlaySettings.size.title"),
  });

  // No Placement group; Normal width; M.
  expect(canvas.queryByRole("region", { name: /placement|position/i })).toBeNull();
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

  await userEvent.click(radio(width, t("overlaySettings.width.wide")));
  expect(args.onUpdate).toHaveBeenLastCalledWith({ width: "wide" });
  await waitFor(() => expect(radio(width, t("overlaySettings.width.wide"))).toBeChecked());

  await userEvent.click(radio(size, t("overlaySettings.size.xl")));
  expect(args.onUpdate).toHaveBeenLastCalledWith({ size: "xl" });
  await waitFor(() => expect(radio(size, t("overlaySettings.size.xl"))).toBeChecked());

  // The arrows move along the choices and choose.
  const keys = await realPointer();
  if (keys) {
    radio(width, t("overlaySettings.width.wide")).focus();
    await keys.keyboard("{ArrowLeft}");
    await waitFor(() => expect(args.onUpdate).toHaveBeenLastCalledWith({ width: "normal" }));
    expect(radio(width, t("overlaySettings.width.normal"))).toHaveFocus();
  }
}

describe("Overlay settings/Size", {
  tags: ["frame:workspace", "look:minimal"],
}, () => {
  it("desktop", async () => {
    const args = {
      onUpdate: vi.fn(),
    };
    const canvasElement = await mount(overlaySettingsColumn("OverlaySettingsSize", [OverlaySettingsSize], args), { motion: {} });
    await controls(canvasElement, args);
  });

  it("phone", async () => {
    const args = {
      onUpdate: vi.fn(),
    };
    const canvasElement = await mount(overlaySettingsColumn("OverlaySettingsSize", [OverlaySettingsSize], args), { viewport: "phone", motion: {} });
    expectPhoneWidth();
    await controls(canvasElement, args);
    expectPhoneWidth();
  });
});
