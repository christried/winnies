import type { Page } from "@playwright/test";
import type { SignedInOwner } from "../support/owner";
import { waitForHydration } from "@nuxt/test-utils/e2e";
import { test as base, expect } from "@nuxt/test-utils/playwright";
import { signInAsOwner } from "../support/owner";

// Shared by every e2e spec. Helpers shared with the API tests live in tests/support/: owner.ts signs an
// Owner in, owner-api.ts seeds and reads as that Owner, rows.ts types the answers. A later e2e ticket
// adds files of its own and edits none of fixtures.ts, global-setup.ts or playwright.config.ts, and
// does not edit tests/support/test-server.ts or env.ts: a fixture or helper only this suite needs lives
// in tests/e2e/support/<topic>.ts (or in its spec file) and extends this `test` with `test.extend`.
// Every test creates its own Owner and its own Winnies through `owner` and never reads another test's
// data: the config runs tests in parallel.

export { expect };

// The server under test has no proxy in front of it to forward a visitor's address, so without one Better Auth puts
// every request into one shared rate-limit bucket per path: three sign-ins in ten seconds across all workers, and the
// fourth test's sign-in is refused with 429. Each test is its own visitor, from its own address, as on Vercel.
let visitors = 0;

/**
 * A client address no other test of this run holds: the worker's index and the test's place in that worker.
 * @param workerIndex the worker's `testInfo.workerIndex`, unique in a run
 */
function visitorAddress(workerIndex: number) {
  const n = visitors++;
  return `10.${workerIndex & 255}.${(n >> 8) & 255}.${n & 255}`;
}

export const test = base.extend<{ clientAddress: Record<string, string>; owner: SignedInOwner; ownerPage: Page }>({
  // The header that gives a browser context the test's own client address: `page`, `ownerPage`, and any context a
  // test opens itself that hits the auth routes (`browser.newContext({ extraHTTPHeaders: clientAddress })`).
  // eslint-disable-next-line no-empty-pattern
  clientAddress: async ({}, use, testInfo) => {
    await use({
      "x-forwarded-for": visitorAddress(testInfo.workerIndex),
    });
  },
  extraHTTPHeaders: async ({ extraHTTPHeaders, clientAddress }, use) => {
    await use({
      ...extraHTTPHeaders,
      ...clientAddress,
    });
  },
  // A fresh Owner per test: its own user row, never shared.
  // eslint-disable-next-line no-empty-pattern
  owner: async ({}, use) => {
    await use(await signInAsOwner());
  },
  // A page in its own browser context that already holds the Owner's session cookies. The default
  // `page` stays signed out, so one test can hold a Viewer and an Owner side by side.
  ownerPage: async ({ browser, owner, clientAddress }, use) => {
    const context = await browser.newContext({ extraHTTPHeaders: clientAddress });
    await context.addCookies(owner.cookies);
    await use(await context.newPage());
    await context.close();
  },
});

/**
 * Goes to a path and waits until Nuxt has hydrated, so a click never lands on markup without handlers
 *
 * @param page the page to navigate
 * @param path where to go, relative to the server under test
 */
export async function visit(page: Page, path: string) {
  await page.goto(path);
  await waitForHydration(page, path, "hydration");
}
