import type { Page } from "@playwright/test";
import { expect, test, visit } from "./fixtures";

// The Landing's section links (#532, spec #518): the nav's Home, How it works, Example run and Get started. A press
// scrolls to its section, sets the hash and moves the focus there; Home goes back to the top and clears the hash. An
// address with a hash starts at its section, clear of the sticky nav. Signed out: the Landing at `/`.

const nav = (page: Page) => page.getByRole("navigation", { name: "Main" });
const link = (page: Page, name: string) => nav(page).getByRole("link", { name, exact: true });

/**
 * How far below the sticky nav's bottom edge a section's top sits: 0 or more is clear of it.
 * @param page the Landing
 * @param id the section's id
 * @returns the gap in px
 */
async function gapBelowNav(page: Page, id: string) {
  return page.evaluate((sectionId) => {
    const section = document.getElementById(sectionId)!.getBoundingClientRect();
    const header = document.querySelector("header")!.getBoundingClientRect();
    return Math.round(section.top - header.bottom);
  }, id);
}

test("each link scrolls to its section, sets the hash, marks itself and moves the focus there; Home clears it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await visit(page, "/");
  await expect(link(page, "Home")).toHaveAttribute("aria-current", "location");

  for (const [name, id] of [
    ["How it works", "how-it-works"],
    ["Example run", "example-run"],
    ["Get started", "get-started"],
  ] as const) {
    await link(page, name).click();
    await expect(page).toHaveURL(new RegExp(`/#${id}$`));
    await expect(page.locator(`#${id}`)).toBeFocused();
    await expect(link(page, name)).toHaveAttribute("aria-current", "location");
    // The last section is short, so the page ends before it reaches the nav: it is in view, below the nav.
    await expect.poll(() => gapBelowNav(page, id)).toBeGreaterThanOrEqual(0);
    if (id !== "get-started")
      await expect.poll(() => gapBelowNav(page, id)).toBeLessThan(40);
  }

  await link(page, "Home").click();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(link(page, "Home")).toHaveAttribute("aria-current", "location");
  await expect(link(page, "Get started")).not.toHaveAttribute("aria-current");
});

test("opening /#example-run starts at the Example run, clear of the nav", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await visit(page, "/#example-run");

  await expect.poll(() => gapBelowNav(page, "example-run")).toBeGreaterThanOrEqual(0);
  await expect.poll(() => gapBelowNav(page, "example-run")).toBeLessThan(40);
  await expect(link(page, "Example run")).toHaveAttribute("aria-current", "location");
});

test("under reduced motion a link jumps to its section", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page, "/");

  await link(page, "Example run").click();
  // Read once, at once: a jump is there in the press's own task, a smooth scroll is not.
  const gap = await gapBelowNav(page, "example-run");
  expect(gap).toBeGreaterThanOrEqual(0);
  expect(gap).toBeLessThan(40);
});

test("on a phone the nav has no section links and stays one row, and the addresses still work", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await visit(page, "/#how-it-works");

  await expect(link(page, "How it works")).toBeHidden();
  await expect(link(page, "Home")).toBeHidden();
  const height = await nav(page).evaluate(el => el.getBoundingClientRect().height);
  expect(height).toBeLessThan(80);
  await expect.poll(() => gapBelowNav(page, "how-it-works")).toBeGreaterThanOrEqual(0);
  await expect.poll(() => gapBelowNav(page, "how-it-works")).toBeLessThan(40);
});
