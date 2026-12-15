import { within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref } from "vue";
import UiPageControls from "../../../app/components/ui/page-controls.vue";
import { finish, parkPointer } from "../support/component-checks";
import { mount } from "../support/mount";
import { expectPhoneWidth } from "../support/phone";
import { t } from "../support/words";

// A list's page controls (#824, spec #806 story 24): Back, the page numbers and Next with "Page x of y". The Profile's
// Winnies use them first (`tests/components/profile/winnies.test.ts`), the admin lists later (#832). Here they stand
// alone, the page held as a parent holds it.

/**
 * The controls in a column as wide as the Profile's part, their page held in a ref.
 * @param start the first page
 * @param count the page count
 * @param onTurn told of every page asked for
 * @returns the part
 */
function held(start: number, count: number, onTurn: (page: number) => void) {
  return defineComponent({
    setup() {
      const page = ref(start);
      return () => h("main", { style: "box-sizing:border-box;width:100%;max-width:1080px;padding:16px 34px" }, [
        h("h1", { class: "sr-only" }, t("profile.heading")),
        h(UiPageControls, {
          "page": page.value,
          "pageCount": count,
          "onUpdate:page": (next: number) => {
            onTurn(next);
            page.value = next;
          },
        }),
      ]);
    },
  });
}

function controlsOf(canvasElement: HTMLElement) {
  return within(canvasElement).getByRole("navigation", {
    name: t("ui.pages.label"),
  });
}

const button = (controls: HTMLElement, name: string) => within(controls).getByRole("button", { name });

describe("UI/Page controls", () => {
  it("desktop", async () => {
    const onTurn = vi.fn();
    const canvasElement = await mount(held(1, 20, onTurn), { motion: {} });
    const controls = controlsOf(canvasElement);
    const count = within(controls).getByText(t("ui.pages.count", { page: 1, count: 20 }));
    expect(count).toHaveAttribute("aria-live", "polite");
    const back = button(controls, t("ui.pages.back"));
    const next = button(controls, t("ui.pages.next"));
    expect(back).toHaveAttribute("aria-disabled", "true");
    expect(button(controls, t("ui.pages.page", { page: 1 }))).toHaveAttribute("aria-current", "page");
    expect(button(controls, t("ui.pages.page", { page: 2 }))).not.toHaveAttribute("aria-current");

    // One line: the count at the left, Back, the numbers and Next at the right.
    const line = [
      back,
      ...controls.querySelectorAll("ol > li"),
      next,
    ].map(el => el.getBoundingClientRect());
    for (const box of line)
      expect(Math.round(box.top + box.height / 2)).toBe(Math.round(line[0]!.top + line[0]!.height / 2));
    expect(count.getBoundingClientRect().right).toBeLessThanOrEqual(back.getBoundingClientRect().left);
    expect(Math.round(next.getBoundingClientRect().right)).toBe(Math.round(controls.getBoundingClientRect().right));

    // Back on the first page asks for nothing; Next and a number ask for their page.
    await userEvent.click(back);
    expect(onTurn).not.toHaveBeenCalled();
    await userEvent.click(next);
    expect(onTurn).toHaveBeenLastCalledWith(2);
    await userEvent.click(button(controls, t("ui.pages.page", { page: 20 })));
    expect(onTurn).toHaveBeenLastCalledWith(20);
    expect(within(controls).getByText(t("ui.pages.count", { page: 20, count: 20 }))).toBeVisible();
    expect(next).toHaveAttribute("aria-disabled", "true");
    // The current page's own number asks for nothing.
    await userEvent.click(button(controls, t("ui.pages.page", { page: 20 })));
    expect(onTurn).toHaveBeenCalledTimes(2);

    await parkPointer();
    await finish(canvasElement);
  });

  it("phone", async () => {
    const onTurn = vi.fn();
    const canvasElement = await mount(held(10, 20, onTurn), { motion: {}, viewport: "phone" });
    expectPhoneWidth();
    const controls = controlsOf(canvasElement);
    const count = within(controls).getByText(t("ui.pages.count", { page: 10, count: 20 })).getBoundingClientRect();
    const back = button(controls, t("ui.pages.back")).getBoundingClientRect();
    const next = button(controls, t("ui.pages.next")).getBoundingClientRect();
    const numbers = controls.querySelector("ol")!.getBoundingClientRect();
    // Back, the count and Next on the first line, the numbers centred under them, all inside the column.
    expect(back.right).toBeLessThanOrEqual(count.left);
    expect(count.right).toBeLessThanOrEqual(next.left);
    expect(numbers.top).toBeGreaterThanOrEqual(Math.max(back.bottom, next.bottom));
    const box = controls.getBoundingClientRect();
    expect(Math.abs((numbers.left - box.left) - (box.right - numbers.right))).toBeLessThanOrEqual(1);
    expect(numbers.left).toBeGreaterThanOrEqual(box.left);
    expect(numbers.right).toBeLessThanOrEqual(box.right);
    expect(document.documentElement.scrollWidth).toBe(390);

    await userEvent.click(button(controls, t("ui.pages.back")));
    expect(onTurn).toHaveBeenLastCalledWith(9);

    await parkPointer();
    await finish(canvasElement);
  });
});
