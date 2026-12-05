import type { Locator, Page } from "@playwright/test";
import { expect } from "../fixtures";
import { hold } from "./hold";

// What the specs that duplicate a Winnie share (#508): the Duplicate dialog that the Winnie's menu and "Run it again"
// open, and its confirm, which is held (#509).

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
 * The dialog's confirm, "Duplicate", held for one second (#509).
 * @param dialog the dialog
 * @returns the button
 */
export function duplicateConfirm(dialog: Locator): Locator {
  return dialog.getByRole("button", { name: "Duplicate, hold to confirm", exact: true });
}

/**
 * Confirms the open Duplicate dialog by holding its confirm, with a typed name when one is given.
 * @param page the Owner's page
 * @param name the name to type over the prefilled one
 */
export async function confirmDuplicate(page: Page, name?: string) {
  const dialog = duplicateDialogOf(page);
  await expect(copyNameField(dialog)).toBeFocused();
  if (name !== undefined)
    await copyNameField(dialog).fill(name);
  await hold(duplicateConfirm(dialog));
}
