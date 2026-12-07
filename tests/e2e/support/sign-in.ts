import type { Page } from "@playwright/test";

/**
 * Starts the sign-in of the nav's menu (#575): presses the nav's Sign in and picks Discord in its menu.
 * @param page the signed-out page
 */
export async function signInWithDiscordFromNav(page: Page) {
  await page.getByRole("banner").getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("menu", { name: "Sign in" }).getByRole("menuitem", { name: "Sign in with Discord" }).click();
}
