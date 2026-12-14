import type { Locator, Page } from "@playwright/test";
import { expect } from "../fixtures";

// The nav's settings popover (spec #483; the theme popover of #397 before it): the cog named "Settings" opens a group
// with the three-way theme switch, the Look (spec #653), the Reduce motion switch and the language. Both are named in
// the page's language.

const NAME = /^(?:Settings|Einstellungen)$/;

/** The cog, in either language. */
export const settingsButton = (page: Page) => page.getByRole("button", { name: NAME });

/** The popover, in either language. */
export const settingsPopover = (page: Page) => page.getByRole("group", { name: NAME });

/** The theme radio that is checked; the popover has to be open. */
export function checkedTheme(page: Page) {
  return settingsPopover(page).getByRole("radiogroup", { name: /^(?:Theme|Design)$/ }).getByRole("radio", { checked: true });
}

/**
 * Opens the settings popover, unless it is open already.
 * @param page the page
 * @returns the popover
 */
export async function openSettingsPopover(page: Page): Promise<Locator> {
  const popover = settingsPopover(page);
  if (!(await popover.isVisible())) {
    await settingsButton(page).click();
    await expect(popover).toBeVisible();
  }
  return popover;
}

/**
 * Picks a theme in the popover, opening it first when it is closed.
 * @param page the page
 * @param label the radio's label
 */
export async function pickTheme(page: Page, label: "Light" | "Dark" | "System") {
  const popover = await openSettingsPopover(page);
  await popover.getByRole("radio", { name: label }).click();
}

/**
 * Picks a language in the popover, opening it first when it is closed. Each language is named in itself.
 * @param page the page
 * @param name the radio's name
 */
export async function pickLanguage(page: Page, name: "English" | "Deutsch") {
  const popover = await openSettingsPopover(page);
  await popover.getByRole("radio", { name }).click();
}

/**
 * Picks a Look in the popover, opening it first when it is closed. Kawaii and Minimal are the same words in German.
 * @param page the page
 * @param name the radio's name
 */
export async function pickLook(page: Page, name: "Kawaii" | "Minimal") {
  const popover = await openSettingsPopover(page);
  await popover.getByRole("radiogroup", { name: "Look" }).getByRole("radio", { name }).click();
}
