import type { Locator, Page, Response } from "@playwright/test";
import { expect } from "@playwright/test";

/**
 * Waits until a toggle whose request runs, a Challenge row's play toggle or Start and Pause Winnie (#412), has its answer
 * from the server. Its name flips at the click, and it is busy (`aria-busy`, the spinner) while the request runs; enabled
 * and no longer busy means the request has come back.
 *
 * @param toggle the play toggle, found by the name it should have once answered
 */
export async function expectAnswered(toggle: Locator): Promise<void> {
  await expect(toggle).toBeEnabled();
  await expect(toggle).not.toHaveAttribute("aria-busy", "true");
}

/**
 * Resolves once the server has answered a Won or an un-win. The row shows either at once (#521), so a test that then
 * reloads, presses the same Win toggle again or reads the Winnie elsewhere starts this before the press and waits for it.
 *
 * @param page the Owner's page
 * @returns the server's answer to the next Won or un-win
 */
export function winAnswered(page: Page): Promise<Response> {
  return page.waitForResponse(response => response.request().method() === "PATCH"
    && /\/api\/challenges\/[^/]+$/.test(new URL(response.url()).pathname));
}
