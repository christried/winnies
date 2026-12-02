import type { Locator, Page } from "@playwright/test";
import { expect } from "../fixtures";

// The nav's theme popover (#397): the button named after the theme in force ("Theme: Dark") opens a group with the
// three-way theme switch and the Reduce motion switch.

/** The theme button, whatever theme it names. */
export const themeButton = (page: Page) => page.getByRole("button", { name: /^Theme: / });

/**
 * Opens the theme popover, unless it is open already.
 * @param page the page
 * @returns the popover
 */
export async function openThemePopover(page: Page): Promise<Locator> {
  const popover = page.getByRole("group", { name: "Theme" });
  if (!(await popover.isVisible())) {
    await themeButton(page).click();
    await expect(popover).toBeVisible();
  }
  return popover;
}

/**
 * Picks a theme in the popover, opening it first when it is closed.
 * @param page the page
 * @param label the radio's label
 */
export async function pickTheme(page: Page, label: "Light" | "Dark" | "Match system") {
  const popover = await openThemePopover(page);
  await popover.getByRole("radio", { name: label }).click();
}
