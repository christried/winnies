import type { Locator, Page } from "@playwright/test";
import { signInAsOwner } from "../../support/owner";
import { test as base } from "../fixtures";

// What the Play this myself! specs share: the signed-in Viewer and the prompt's parts.

/** The button's label, and the prompt's title while it shows the sign-in or the form. */
export const PLAY = "Play this myself!";

export const test = base.extend<{ viewerPage: Page }>({
  // A Viewer who is signed in as an Owner of their own, beside the Owner of the Winnie (`ownerPage`).
  viewerPage: async ({ browser, clientAddress }, use) => {
    const viewer = await signInAsOwner();
    const context = await browser.newContext({ extraHTTPHeaders: clientAddress });
    await context.addCookies(viewer.cookies);
    await use(await context.newPage());
    await context.close();
  },
});

/**
 * The Shared View header's Play this myself! button.
 * @param page the Viewer's page
 * @returns the button
 */
export function playButton(page: Page): Locator {
  return page.getByRole("banner").getByRole("button", { name: PLAY });
}

/**
 * The prompt while it is titled Play this myself!: the sign-in, the form and the copying step.
 * @param page the Viewer's page
 * @returns the dialog
 */
export function promptOf(page: Page): Locator {
  return page.getByRole("dialog", { name: PLAY });
}

/**
 * The prompt's name field.
 * @param dialog the prompt
 * @returns the field
 */
export function nameField(dialog: Locator): Locator {
  return dialog.getByRole("textbox", { name: "Name your copy" });
}

/**
 * The prompt's confirm, "Make my copy", held for one second (#509).
 * @param dialog the prompt
 * @returns the button
 */
export function makeMyCopy(dialog: Locator): Locator {
  return dialog.getByRole("button", { name: "Make my copy, hold to confirm", exact: true });
}
