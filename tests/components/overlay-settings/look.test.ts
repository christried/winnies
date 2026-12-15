import type { PreviewWinnie } from "../../../app/utils/overlay-settings/preview";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import OverlaySettingsLook from "../../../app/components/overlay-settings/overlay-settings-look.vue";
import OverlaySettingsMotion from "../../../app/components/overlay-settings/overlay-settings-motion.vue";
import OverlaySettingsPreview from "../../../app/components/overlay-settings/overlay-settings-preview.vue";
import OverlaySettingsShows from "../../../app/components/overlay-settings/overlay-settings-shows.vue";
import { mount } from "../support/mount";
import { SINGLE_PAGE_WINNIE } from "../support/overlay-frame";
import { withOverlaySettings } from "../support/overlay-settings-column";
import { step } from "../support/step";
import { t } from "../support/words";

// The Overlay's Look among the Overlay settings (spec #653 stories 39–52, #720; frames 26i and 26i-phone): the first
// group, Kawaii and Minimal with the line on what Minimal leaves out. With Minimal the switches of the Faces, Winniebert
// and the confetti are hidden, not disabled, and come back with their values with Kawaii. The preview beside the groups
// shows the Look in hand at once, whatever the page's own Look.

describe("Overlay settings/Look", {
  tags: ["frame:workspace", "look:minimal"],
}, () => {
  it("kawaii or Minimal, the switches Minimal hides", async () => {
    const args = {
      onUpdate: vi.fn(),
    };
    const canvasElement = await mount(withOverlaySettings("OverlaySettingsLookColumn", args, ({ settings, onUpdate }) => h("main", { class: "box-border flex w-full max-w-[1100px] items-start gap-6 p-4" }, [
      h("div", { class: "flex w-[600px] flex-none flex-col" }, [
        h(OverlaySettingsLook, { settings, onUpdate }),
        h(OverlaySettingsShows, { settings, onUpdate }),
        h(OverlaySettingsMotion, { settings, onUpdate }),
      ]),
      h("div", { class: "min-w-0 flex-1" }, [
        h(OverlaySettingsPreview, {
          settings,
          winnies: [],
          chosen: null,
          winnie: SINGLE_PAGE_WINNIE as PreviewWinnie,
        }),
      ]),
    ])), { motion: {} });
    const onUpdate = args.onUpdate;
    const canvas = within(canvasElement);
    const group = canvas.getByRole("region", {
      name: t("overlaySettings.look.title"),
    });
    const looks = within(group).getByRole("radiogroup", {
      name: t("settings.look.label"),
    });
    const kawaii = within(looks).getByRole("radio", {
      name: t("settings.look.kawaii"),
    });
    const minimal = within(looks).getByRole("radio", {
      name: t("settings.look.minimal"),
    });
    const note = within(group).getByText(t("overlaySettings.look.keptNote"));
    /** The switches Minimal hides, by their names. */
    const hidden = () => [
      t("overlaySettings.shows.faces"),
      t("overlaySettings.shows.winniebert"),
      t("overlaySettings.motion.confetti"),
    ].map(name => canvas.queryByRole("switch", { name }));
    const part = canvasElement.querySelector<HTMLElement>("[data-overlay-preview] [data-dialect=\"broadcast\"]")!;
    const description = canvasElement.querySelector("[data-preview-description]")!;

    // The first group, with its line, which the radiogroup names as its description.
    expect(canvas.getAllByRole("region")[0]).toBe(group);
    expect(within(group).getByText(t("overlaySettings.look.lead"))).toBeVisible();
    expect(note).toBeVisible();
    expect(looks).toHaveAttribute("aria-describedby", note.id);
    // Each Look's picture (#822): Winniebert with his headband for Kawaii, the outlined circle for Minimal.
    expect(kawaii.querySelector("[data-look-picture] svg[data-figure=\"locked-in\"]")).not.toBeNull();
    expect(minimal.querySelector("[data-look-picture] svg:not([data-figure])")).not.toBeNull();

    await step("Kawaii by default: every switch, the Faces in the preview", async () => {
      expect(kawaii).toBeChecked();
      expect(hidden().every(s => s !== null)).toBe(true);
      expect(part).toHaveAttribute("data-look", "kawaii");
      await waitFor(() => expect(part.querySelectorAll("[data-face]").length).toBeGreaterThan(0));
      expect(description).toHaveTextContent(t("settings.look.kawaii"));
    });

    await step("Winniebert on, then Minimal: the three switches leave, and the preview turns Minimal at once", async () => {
      await userEvent.click(canvas.getByRole("switch", {
        name: t("overlaySettings.shows.winniebert"),
      }));
      expect(onUpdate).toHaveBeenLastCalledWith({ showWinniebert: true });
      await waitFor(() => expect(part.querySelector("[data-winniebert]")).not.toBeNull());

      await userEvent.click(minimal);
      expect(onUpdate).toHaveBeenLastCalledWith({ look: "minimal" });
      await waitFor(() => expect(hidden()).toEqual([null, null, null]));
      expect(part).toHaveAttribute("data-look", "minimal");
      expect(part.querySelectorAll("[data-face]")).toHaveLength(0);
      expect(part.querySelector("[data-winniebert]")).toBeNull();
      expect(part.querySelectorAll("[data-state-mark]").length).toBeGreaterThan(0);
      expect(part).toHaveAttribute("data-confetti", "off");
      expect(description).toHaveTextContent(t("settings.look.minimal"));
      // The Calm note stays as it is.
      expect(canvas.getByText(t("overlaySettings.motion.calmNote"))).toBeVisible();
    });

    await step("Kawaii again: the switches come back as they were", async () => {
      await userEvent.click(kawaii);
      expect(onUpdate).toHaveBeenLastCalledWith({ look: "kawaii" });
      await waitFor(() => expect(hidden().every(s => s !== null)).toBe(true));
      const [faces, winniebert, confetti] = hidden();
      expect(faces).toHaveAttribute("aria-checked", "true");
      expect(winniebert).toHaveAttribute("aria-checked", "true");
      expect(confetti).toHaveAttribute("aria-checked", "true");
      await waitFor(() => expect(part.querySelector("[data-winniebert]")).not.toBeNull());
    });
  });
});
