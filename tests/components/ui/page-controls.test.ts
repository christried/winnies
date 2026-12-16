import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import UiPageControls from "../../../app/components/ui/page-controls.vue";
import { finish, parkPointer } from "../support/component-checks";
import { mount } from "../support/mount";
import { expectPhoneWidth } from "../support/phone";
import { t } from "../support/words";

// The controls under a list in pages (#824, spec #806 story 24): Back, the page numbers, Next and "Page 2 of 5". The
// Profile's Winnies use it first, the admin panel's lists after it (#832). The test holds the page as a caller does, in a
// ref; the label is the Profile's.

const LABEL = t("profile.winnies.pages");

/**
 * The controls on a surface panel, the page held in a ref as the caller holds it.
 * @param start the page shown first
 * @param count how many pages there are
 * @returns the test's page
 */
function controls(start: number, count: number) {
  return defineComponent({
    setup() {
      const page = ref(start);
      return () => h("main", { style: "box-sizing:border-box;width:100%;max-width:1080px;padding:16px" }, [
        h("div", { style: "padding:16px;background:var(--color-surface);border-radius:var(--radius-xl)" }, [
          h("h1", { class: "sr-only" }, t("profile.winnies.heading")),
          h(UiPageControls, {
            "page": page.value,
            "pageCount": count,
            "label": LABEL,
            "onUpdate:page": (next: number) => {
              page.value = next;
            },
          }),
        ]),
      ]);
    },
  });
}

const nav = (canvasElement: HTMLElement) => within(canvasElement).getByRole("navigation", { name: LABEL });

function back(canvasElement: HTMLElement) {
  return within(nav(canvasElement)).getByRole("button", {
    name: t("common.pages.back"),
  });
}

function next(canvasElement: HTMLElement) {
  return within(nav(canvasElement)).getByRole("button", {
    name: t("common.pages.next"),
  });
}

function numberButton(canvasElement: HTMLElement, page: number) {
  return within(nav(canvasElement)).getByRole("button", {
    name: t("common.pages.page", { page }),
  });
}

/**
 * The page numbers the controls show, and a gap as "…".
 * @param canvasElement the test's container
 * @returns the places, in order
 */
function places(canvasElement: HTMLElement) {
  return [
    ...nav(canvasElement).querySelectorAll<HTMLElement>("[data-page-number], [data-page-gap]"),
  ]
    .map(el => el.textContent?.trim());
}

/**
 * The page the controls mark as current, read off `aria-current` and "Page x of y".
 * @param canvasElement the test's container
 * @param page the page expected
 * @param count how many pages there are
 */
function expectCurrent(canvasElement: HTMLElement, page: number, count: number) {
  const current = nav(canvasElement).querySelectorAll("[aria-current=page]");
  expect(current).toHaveLength(1);
  expect(current[0]).toBe(numberButton(canvasElement, page));
  expect(within(nav(canvasElement)).getByText(t("common.pages.position", { page, count }))).toBeVisible();
}

/**
 * Expects every control inside the page's width, so nothing scrolls sideways.
 * @param canvasElement the test's container
 */
function expectInside(canvasElement: HTMLElement) {
  const root = document.documentElement;
  expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
  const box = nav(canvasElement).getBoundingClientRect();
  for (const button of within(nav(canvasElement)).getAllByRole("button")) {
    const own = button.getBoundingClientRect();
    expect(own.left).toBeGreaterThanOrEqual(box.left);
    expect(own.right).toBeLessThanOrEqual(box.right);
  }
}

describe("UI/Page controls", () => {
  it("five pages", async () => {
    const canvasElement = await mount(controls(2, 5), { motion: {} });
    expect(places(canvasElement)).toEqual(["1", "2", "3", "4", "5"]);
    expectCurrent(canvasElement, 2, 5);

    // Desktop: Back, the numbers and Next on one line, "Page 2 of 5" under them.
    const line = back(canvasElement).getBoundingClientRect();
    expect(Math.abs(next(canvasElement).getBoundingClientRect().top - line.top)).toBeLessThan(2);
    expect(Math.abs(numberButton(canvasElement, 3).getBoundingClientRect().top - line.top)).toBeLessThan(2);
    expect(numberButton(canvasElement, 1).getBoundingClientRect().left).toBeGreaterThan(line.right);
    expect(within(nav(canvasElement)).getByText(t("common.pages.position", { page: 2, count: 5 })).getBoundingClientRect().top)
      .toBeGreaterThanOrEqual(line.bottom);

    // Next and Back step a page; a number goes to its page.
    await userEvent.click(next(canvasElement));
    await waitFor(() => expectCurrent(canvasElement, 3, 5));
    await userEvent.click(back(canvasElement));
    await waitFor(() => expectCurrent(canvasElement, 2, 5));
    await userEvent.click(numberButton(canvasElement, 5));
    await waitFor(() => expectCurrent(canvasElement, 5, 5));

    // At the last page Next does nothing, and keeps the focus a press gave it.
    next(canvasElement).focus();
    expect(next(canvasElement)).toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("{Enter}");
    expectCurrent(canvasElement, 5, 5);
    expect(next(canvasElement)).toHaveFocus();
    // At the first page Back does nothing.
    await userEvent.click(numberButton(canvasElement, 1));
    await waitFor(() => expectCurrent(canvasElement, 1, 5));
    expect(back(canvasElement)).toHaveAttribute("aria-disabled", "true");
    expect(next(canvasElement)).not.toHaveAttribute("aria-disabled");

    await parkPointer();
    await finish(canvasElement);
  });

  it("many pages", async () => {
    const canvasElement = await mount(controls(1, 20), { motion: {} });
    // Seven places past seven pages: the first and the last, the current one with its neighbours, gaps between.
    expect(places(canvasElement)).toEqual(["1", "2", "3", "4", "5", "…", "20"]);
    await userEvent.click(numberButton(canvasElement, 5));
    await waitFor(() => expectCurrent(canvasElement, 5, 20));
    expect(places(canvasElement)).toEqual(["1", "…", "4", "5", "6", "…", "20"]);
    await userEvent.click(numberButton(canvasElement, 20));
    await waitFor(() => expectCurrent(canvasElement, 20, 20));
    expect(places(canvasElement)).toEqual(["1", "…", "16", "17", "18", "19", "20"]);
    expectInside(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // Phone: the numbers on a line of their own, then Back and Next at the line's two ends, then "Page 5 of 20", all inside
  // the page.
  it("many pages phone", async () => {
    const canvasElement = await mount(controls(5, 20), { motion: {}, viewport: "phone" });
    expectPhoneWidth();
    expectInside(canvasElement);
    const numbers = numberButton(canvasElement, 5).getBoundingClientRect();
    const backBox = back(canvasElement).getBoundingClientRect();
    const nextBox = next(canvasElement).getBoundingClientRect();
    const position = within(nav(canvasElement)).getByText(t("common.pages.position", { page: 5, count: 20 })).getBoundingClientRect();
    expect(backBox.top).toBeGreaterThanOrEqual(numbers.bottom);
    expect(Math.abs(nextBox.top - backBox.top)).toBeLessThan(2);
    const box = nav(canvasElement).getBoundingClientRect();
    expect(backBox.left).toBe(box.left);
    expect(nextBox.right).toBe(box.right);
    expect(position.top).toBeGreaterThanOrEqual(backBox.bottom);
    await userEvent.click(next(canvasElement));
    await waitFor(() => expectCurrent(canvasElement, 6, 20));
    expectInside(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });
});
