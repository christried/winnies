import type { Locator } from "@playwright/test";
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
