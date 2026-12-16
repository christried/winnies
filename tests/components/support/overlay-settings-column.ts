// The Overlay settings page's column for the settings tests (#688, spec #477): groups that hold the settings they are
// told of, as the page does once a change is written, and report each change to the test's spies.

import type { Component, VNode } from "vue";
import type { OverlaySettings, OverlaySettingsPatch } from "../../../shared/schemas/overlay-settings";
import { defineComponent, h, ref } from "vue";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { t } from "./words";

/** What a test's view gets: the settings in hand, and the page's two handlers. */
export interface OverlaySettingsHandlers {
  /** The settings, today's at first and each written change since */
  settings: OverlaySettings;
  /** A change shown and written, as the page's `write` */
  onUpdate: (patch: OverlaySettingsPatch) => void;
  /** A change only shown, as the page's `show` (a slider while it is dragged): the settings in hand take it */
  onPreview: (patch: OverlaySettingsPatch) => void;
}

/**
 * A view that holds the Overlay settings and reports each change to the test's spies.
 * @param name the component's name, for Vue's devtools and warnings
 * @param args the test's spies: `onUpdate`, and `onPreview` where the test has it
 * @param view draws the part from the settings in hand and the handlers
 * @returns the render function
 */
export function withOverlaySettings(name: string, args: Record<string, unknown>, view: (handlers: OverlaySettingsHandlers) => VNode) {
  const Holder = defineComponent({
    name,
    setup() {
      const settings = ref<OverlaySettings>({ ...OVERLAY_SETTINGS_DEFAULTS });
      const onUpdate = (patch: OverlaySettingsPatch) => {
        settings.value = {
          ...settings.value,
          ...patch,
        } as OverlaySettings;
        (args.onUpdate as (patch: OverlaySettingsPatch) => void)(patch);
      };
      // A change only shown still changes the settings in hand, as the page's `show` does (#827): a slider being dragged
      // is handed the value under the drag back as its own.
      const onPreview = (patch: OverlaySettingsPatch) => {
        settings.value = {
          ...settings.value,
          ...patch,
        } as OverlaySettings;
        (args.onPreview as ((patch: OverlaySettingsPatch) => void) | undefined)?.(patch);
      };
      return () => view({ settings: settings.value, onUpdate, onPreview });
    },
  });
  return () => h(Holder);
}

/**
 * Groups in the page's column, 600px wide on a desktop and the screen's width on a phone, under the page's heading.
 * @param name the component's name, for Vue's devtools and warnings
 * @param groups the groups, in the page's order
 * @param args the test's spies: `onUpdate`, and `onPreview` where the test has it
 * @returns the render function
 */
export function overlaySettingsColumn(name: string, groups: Component[], args: Record<string, unknown>) {
  return withOverlaySettings(name, args, handlers => h("main", { class: "box-border w-full max-w-[632px] p-4" }, [
    h("h1", { class: "sr-only" }, t("overlaySettings.title")),
    h("div", { class: "flex flex-col" }, groups.map(group => h(group, handlers))),
  ]));
}
