import { within } from "@testing-library/dom";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import UiLookSwitch from "../../../app/components/ui/look-switch.vue";
import { mount } from "../support/mount";
import { page, panel } from "../support/ui-kit";

// The Look switch's two pictures (#822): Winniebert, still and Locked in with his headband, before Kawaii, and the
// outlined circle before Minimal, in the settings menu and the Overlay settings alike. They are decorative and keep their
// colours whatever the Look and the Theme in force, so the test runs in both Looks and both Themes, and the axe check
// `mount` runs when it ends holds the words' contrast.

const labelled = panel({ wrap: false });

describe("UI/Look switch", {
  tags: ["look:minimal"],
}, () => {
  for (const modelValue of ["kawaii", "minimal"] as const) {
    it(`pictures with ${modelValue} chosen`, async () => {
      const canvasElement = await mount(() => page(`Look switch, ${modelValue}`, labelled(`modelValue ${modelValue}`, h(UiLookSwitch, {
        modelValue,
        "onUpdate:modelValue": vi.fn(),
      }))), { motion: {} });
      const group = within(canvasElement).getByRole("radiogroup", { name: "Look" });
      const kawaii = within(group).getByRole("radio", { name: "Kawaii" });
      const minimal = within(group).getByRole("radio", { name: "Minimal" });

      expect(kawaii).toHaveAttribute("aria-checked", String(modelValue === "kawaii"));
      expect(minimal).toHaveAttribute("aria-checked", String(modelValue === "minimal"));

      // Kawaii: one still Winniebert with his headband, hidden from assistive technology, small enough for the radio.
      const winniebert = kawaii.querySelector<HTMLElement>("[data-look-picture=\"kawaii\"]")!;
      expect(winniebert).toHaveAttribute("aria-hidden", "true");
      expect(winniebert.querySelector("svg")).toHaveAttribute("data-figure", "locked-in");
      expect(winniebert.querySelector("[data-part=\"band\"]")).not.toBeNull();
      expect(winniebert.querySelector("[data-part=\"crown\"]")).toBeNull();
      expect(winniebert.getBoundingClientRect().height).toBeLessThan(96);
      expect(winniebert.getBoundingClientRect().height).toBeLessThan(kawaii.getBoundingClientRect().height);
      expect(kawaii.querySelector("[data-winniebert]")).toBeNull();
      expect(winniebert.getAnimations({ subtree: true })).toEqual([]);

      // Minimal: the outlined circle of Material Symbols, a single ring path, hidden from assistive technology.
      const circle = minimal.querySelector<SVGElement>("svg[data-look-picture=\"minimal\"]")!;
      expect(circle).toHaveAttribute("aria-hidden", "true");
      expect(circle.querySelectorAll("path")).toHaveLength(1);
      expect(minimal.querySelector("[data-look-picture=\"kawaii\"]")).toBeNull();

      // Each radio's name is its word alone.
      expect(kawaii.textContent?.trim()).toBe("Kawaii");
      expect(minimal.textContent?.trim()).toBe("Minimal");
    });
  }
});
