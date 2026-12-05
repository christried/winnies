import type { Locator, Page } from "@playwright/test";
import { expect } from "../fixtures";

// What the specs that duplicate a Winnie share (#508): the Duplicate dialog that the Winnie's menu and "Run it again"
// open, and its confirm.

/** The Duplicate dialog's title while it shows its form. */
export const DUPLICATE_TITLE = "Duplicate Winnie";

/**
 * The Duplicate dialog while it shows its form.
 * @param page the Owner's page
 * @returns the dialog
 */
export function duplicateDialogOf(page: Page): Locator {
  return page.getByRole("dialog", { name: DUPLICATE_TITLE });
}

/**
 * The dialog's name field.
 * @param dialog the dialog
 * @returns the field
 */
export function copyNameField(dialog: Locator): Locator {
  return dialog.getByRole("textbox", { name: "Name your copy" });
}

/**
 * Confirms the open Duplicate dialog, with a typed name when one is given.
 * @param page the Owner's page
 * @param name the name to type over the prefilled one
 */
export async function confirmDuplicate(page: Page, name?: string) {
  const dialog = duplicateDialogOf(page);
  await expect(copyNameField(dialog)).toBeFocused();
  if (name !== undefined)
    await copyNameField(dialog).fill(name);
  await dialog.getByRole("button", { name: "Duplicate", exact: true }).click();
}
