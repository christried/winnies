import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import OverlaySettingsShows from "../../../app/components/overlay-settings/overlay-settings-shows.vue";
import { mount } from "../support/mount";
import { overlaySettingsColumn } from "../support/overlay-settings-column";
import { t } from "../support/words";

// Winniebert's switch on What shows (#694, spec #477 stories 26 and 27; frame 29a): the last switch of the group, off by
// default, with its line under it. A press reports the change as the page gets it.

describe("Overlay settings/What shows, Winniebert", {
  tags: ["frame:workspace", "look:minimal"],
}, () => {
  it("switch", async () => {
    const args = {
      onUpdate: vi.fn(),
    };
    const canvasElement = await mount(overlaySettingsColumn("OverlaySettingsWinniebertColumn", [OverlaySettingsShows], args), { motion: {} });
    const onUpdate = args.onUpdate;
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
  });
});
