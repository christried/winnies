import type { Mock } from "vitest";
import type { Look } from "../../../shared/constants";
import { within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h, ref } from "vue";
import UiLookSwitch from "../../../app/components/ui/look-switch.vue";
import { materialIconBody } from "../../../app/utils/material-icons";
import { mount } from "../support/mount";
import { page, panel } from "../support/ui-kit";

// The Look switch (spec #653, #806 stories 14 to 16): Kawaii shows Winniebert tiny with his headband, Minimal Material
// Symbols' outlined circle, whichever Look is chosen. The tests run in both Looks and both Themes (`look:minimal`, the
// variants), each with axe on the whole page, which keeps the switch's contrast.

const labelled = panel({ wrap: false });

type Spy = Mock;
const spy = (args: unknown) => (args as { "onUpdate:modelValue": Spy })["onUpdate:modelValue"];

function stage(title: string, start: Look, args: unknown) {
  const look = ref<Look>(start);
  return () => page(title, labelled(`modelValue ${look.value}`, h(UiLookSwitch, {
    "modelValue": look.value,
    "onUpdate:modelValue": (next: Look) => {
      look.value = next;
      spy(args)(next);
    },
  })));
}

/**
 * What every rest picture checks: the group, its two radios, the checked one and the roving tab stop, and each radio's
 * picture before its word.
 *
 * @param canvasElement the part's container
 * @param checked the radio that is checked
 */
function expectRest(canvasElement: HTMLElement, checked: "Kawaii" | "Minimal") {
  const group = within(canvasElement).getByRole("radiogroup", { name: "Look" });
  const radios = within(group).getAllByRole("radio");
  expect(radios.map(r => r.textContent?.trim())).toEqual(["Kawaii", "Minimal"]);
  for (const el of radios) {
    const on = el.textContent?.trim() === checked;
    expect(el).toHaveAttribute("aria-checked", on ? "true" : "false");
    expect(el).toHaveAttribute("tabindex", on ? "0" : "-1");
  }
  const [kawaii, minimal] = radios as [HTMLElement, HTMLElement];

  // Kawaii: Winniebert, Locked in, with his headband, tiny, and hidden from assistive technology.
  const picture = kawaii.querySelector<HTMLElement>("[data-look-picture]")!;
  expect(picture).toHaveAttribute("aria-hidden", "true");
  const winniebert = picture.querySelector<SVGElement>("svg[data-figure=\"locked-in\"]")!;
  expect(winniebert).not.toBeNull();
  expect(winniebert.querySelector("[data-part=\"band\"]")).not.toBeNull();
  expect(winniebert.querySelector("[data-part=\"crown\"]")).toBeNull();
  const box = winniebert.getBoundingClientRect();
  expect(box.width).toBeGreaterThan(0);
  expect(box.height).toBeLessThan(40);

  // Minimal: the outlined circle, one ring and no fill, and no Winniebert.
  const circle = minimal.querySelector<HTMLElement>("[data-look-picture]")!;
  expect(circle).toHaveAttribute("aria-hidden", "true");
  expect(circle.querySelector("[data-figure]")).toBeNull();
  const mark = circle.querySelector("svg")!;
  expect(mark).not.toBeNull();
  expect(mark.innerHTML).toBe(materialIconBody("radio_button_unchecked", "w500"));
}

describe("UI/Look switch", {
  tags: ["look:minimal"],
}, () => {
  it("kawaii chosen", async () => {
    const args = {
      "onUpdate:modelValue": vi.fn(),
    };
    const canvasElement = await mount({
      setup: () => stage("Look switch, Kawaii", "kawaii", args),
    });
    expectRest(canvasElement, "Kawaii");
  });

  it("minimal chosen", async () => {
    const args = {
      "onUpdate:modelValue": vi.fn(),
    };
    const canvasElement = await mount({
      setup: () => stage("Look switch, Minimal", "minimal", args),
    });
    expectRest(canvasElement, "Minimal");
  });

  it("choosing", async () => {
    const args = {
      "onUpdate:modelValue": vi.fn(),
    };
    const canvasElement = await mount({
      setup: () => stage("Look switch, choosing", "kawaii", args),
    });
    const group = within(canvasElement).getByRole("radiogroup", { name: "Look" });
    const kawaii = within(group).getByRole("radio", { name: "Kawaii" });
    const minimal = within(group).getByRole("radio", { name: "Minimal" });

    // The checked radio does nothing.
    await userEvent.click(kawaii);
    expect(spy(args)).not.toHaveBeenCalled();

    // A click chooses, and the pictures stay.
    await userEvent.click(minimal);
    expect(spy(args)).toHaveBeenLastCalledWith("minimal");
    expectRest(canvasElement, "Minimal");

    // Arrow keys move the focus and choose.
    minimal.focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(spy(args)).toHaveBeenLastCalledWith("kawaii");
    expect(kawaii).toHaveFocus();
    expectRest(canvasElement, "Kawaii");
  });

  it("two switches on one page", async () => {
    const canvasElement = await mount({
      setup: () => () => page(
        "Look switch, twice",
        labelled("first", h(UiLookSwitch, { modelValue: "kawaii" })),
        labelled("second", h(UiLookSwitch, { modelValue: "minimal" })),
      ),
    });
    // The Overlay's settings hold two (its popover and its page): each picture's gradient and drop are its own, so no
    // id is in the page twice and each picture's references stay inside it.
    const ids = [
      ...document.querySelectorAll("[id]"),
    ].map(el => el.id);
    expect(ids.length).toBe(new Set(ids).size);
    const pictures = [
      ...canvasElement.querySelectorAll<SVGElement>("svg[data-figure]"),
    ];
    expect(pictures).toHaveLength(2);
    for (const picture of pictures) {
      const refs = [
        ...picture.innerHTML.matchAll(/url\(#([^)]+)\)/g),
      ].map(match => match[1]!);
      expect(refs.length).toBeGreaterThan(0);
      for (const name of refs)
        expect(picture.querySelector(`[id="${name}"]`)).not.toBeNull();
    }
  });
});
