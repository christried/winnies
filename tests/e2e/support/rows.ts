import type { Locator, Page, Response, Route } from "@playwright/test";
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
 * The games of the Challenge rows, top to bottom.
 *
 * @param page the Owner's page
 * @returns the games in the list's order
 */
export function order(page: Page): Promise<string[]> {
  return page.locator("[data-row] [data-name]").allTextContents();
}

// The writes the Workspace shows before the server answered (spec #517), each by its request. A Won, an un-win, a Pin
// and an Unpin are the same request to the Challenge, so a test that makes two of them waits for the first one's answer
// before it makes the second.
const CHALLENGE = /^\/api\/challenges\/[^/]+$/;
const WRITES = {
  win: { method: "PATCH", path: CHALLENGE },
  pin: { method: "PATCH", path: CHALLENGE },
  removeCounter: { method: "PATCH", path: /^\/api\/challenges\/[^/]+\/counter$/ },
  resetTimer: { method: "POST", path: /^\/api\/challenges\/[^/]+\/timer$/ },
  deleteChallenge: { method: "DELETE", path: CHALLENGE },
  rename: { method: "PATCH", path: /^\/api\/winnies\/[^/]+$/ },
} as const;

/** A write the Workspace shows at once: `win` is a Won or an un-win, `pin` a Pin or an Unpin. */
export type OptimisticWrite = keyof typeof WRITES;

/**
 * Resolves once the server has answered a write that shows at once. A test that then reloads, makes another change of
 * the same thing or reads the Winnie elsewhere starts this before the press and waits for it: until then only the page
 * holds the change.
 *
 * @param page the Owner's page
 * @param write the write to wait for
 * @returns the server's answer to the next request of that write
 */
export function answered(page: Page, write: OptimisticWrite): Promise<Response> {
  const { method, path } = WRITES[write];
  return page.waitForResponse(response => response.request().method() === method
    && path.test(new URL(response.url()).pathname));
}

/**
 * Holds a write's request back until the test lets it go, so the test sees what the page shows before the answer.
 *
 * @param page the Owner's page
 * @param write the write to hold
 * @returns `held`, which resolves with the request once the page has sent it and it waits (`continue` or `fulfill` it),
 * and `release`, after which the write's requests pass again
 */
export async function holdWrite(page: Page, write: OptimisticWrite): Promise<{ held: Promise<Route>; release: () => Promise<void> }> {
  const { method, path } = WRITES[write];
  let arrived!: (route: Route) => void;
  const held = new Promise<Route>((resolve) => {
    arrived = resolve;
  });
  const matches = (url: URL) => path.test(url.pathname);
  await page.route(matches, route => route.request().method() === method
    ? arrived(route)
    : route.fallback());
  return {
    held,
    release: () => page.unroute(matches),
  };
}
