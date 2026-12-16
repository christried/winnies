import { within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { h } from "vue";
import UiSegmented from "../../../app/components/ui/segmented.vue";
import { finish } from "../support/component-checks";
import { mount } from "../support/mount";
import { labelled, page } from "../support/ui-kit";

// The kit's segmented choice (#688). Its choices are as wide as each other unless it is told to size each to its words
// (`fit`, spec #808 story 7, #834): the admin panel's filters, whose words differ in length, use that.

const OPTIONS = [
  { value: "all", label: "All" },
  { value: "approved", label: "Approved" },
  { value: "unreviewed", label: "Unreviewed" },
  { value: "rejected", label: "Rejected" },
  { value: "none", label: "Fits no Genre at all" },
] as const;

/**
 * The widths of a group's choices.
 * @param group the radiogroup
 * @returns each radio's width, in pixels
 */
function widthsOf(group: HTMLElement) {
  return within(group).getAllByRole("radio").map(radio => radio.getBoundingClientRect().width);
}

/**
 * Expects every choice's word inside its choice, and every choice inside the group.
 * @param group the radiogroup
 */
function expectWordsInside(group: HTMLElement) {
  const box = group.getBoundingClientRect();
  for (const radio of within(group).getAllByRole("radio")) {
    expect(radio.scrollWidth, radio.textContent ?? "").toBeLessThanOrEqual(radio.clientWidth);
    const own = radio.getBoundingClientRect();
    expect(own.left).toBeGreaterThanOrEqual(box.left);
    expect(own.right).toBeLessThanOrEqual(box.right + 0.5);
  }
}

describe("UI/Segmented", {
  tags: ["look:minimal"],
}, () => {
  it("equal widths", async () => {
    const canvasElement = await mount(() => page("Segmented", labelled("equal", h(UiSegmented, {
      modelValue: "all",
      options: OPTIONS,
      label: "Equal",
    }))), { motion: {} });

    const widths = widthsOf(within(canvasElement).getByRole("radiogroup", { name: "Equal" }));
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(1);
    await finish(canvasElement);
  });

  it("fit", async () => {
    const canvasElement = await mount(() => page("Segmented", labelled("fit", h(UiSegmented, {
      modelValue: "all",
      options: OPTIONS,
      label: "Fit",
      fit: true,
    }))), { motion: {} });

    const group = within(canvasElement).getByRole("radiogroup", { name: "Fit" });
    const widths = widthsOf(group);
    expect(widths.at(-1)! - widths[0]!).toBeGreaterThan(80);
    expectWordsInside(group);
    await finish(canvasElement);
  });

  // On a phone the group takes the row, and choices that do not fit on one line wrap to the next, each still holding its
  // words.
  it("fit phone", async () => {
    const canvasElement = await mount(() => page("Segmented", h("div", { style: "width:100%;max-width:300px" }, [
      h(UiSegmented, {
        modelValue: "all",
        options: OPTIONS,
        label: "Fit",
        fit: true,
      }),
    ])), { motion: {}, viewport: "phone" });

    const group = within(canvasElement).getByRole("radiogroup", { name: "Fit" });
    expectWordsInside(group);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
    await finish(canvasElement);
  });
});
