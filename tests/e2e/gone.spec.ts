import type { Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { ownerRequest } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { seedSpeedrunWinnie } from "./support/winnies";

// Gone on the Shared View (#443, frame 17j, #185, #187): a Share Link whose Winnie is deleted, or that no Winnie ever
// had, shows its own Gone state and never the 404 page, on load and when a poll answers 404 while a Viewer watches.
// The Owner acts through the API (`ownerPage.request`); the default `page` is a signed-out Viewer.

const NAME = "Gone test Winnie";

// The poll's cadence (POLL_INTERVAL_MS in app/utils/shared-poll.ts, 5 s) plus 5 s for the request and the render, as
// in viewer.spec.ts.
const POLL_WAIT_MS = 5_000 + 5_000;

/**
 * The checks every Gone shares: the card's heading and copy, a way to `/`, no Winnie and not the 404 page.
 * @param page the Viewer's page
 */
async function expectGone(page: Page) {
  const gone = page.getByRole("region", { name: "This Winnie doesn’t exist. Does it? Did it?" });
  await expect(gone).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(gone.getByText("The link may have been deleted by its Owner.")).toBeVisible();
  await expect(gone.getByRole("link", { name: "Make your own Winnie" })).toHaveAttribute("href", "/");
  // The Shared View's header stays, with the theme control and without "View only".
  await expect(page.getByRole("banner").getByRole("button", { name: /^Theme: / })).toBeVisible();
  await expect(page.getByText("This page wandered off.")).toHaveCount(0);
  await expect(page.getByText("View only")).toHaveCount(0);
  await expect(page.getByText(NAME, { exact: true })).toHaveCount(0);
  // Gone stays without Winniebert (#537).
  await expect(page.locator("[data-winniebert]")).toHaveCount(0);
}

test("a Share Link that no Winnie ever had shows Gone, not the 404 page", async ({ page }) => {
  await visit(page, `/shared/${randomUUID()}`);

  await expectGone(page);
});

test("a deleted Winnie's Share Link shows Gone", async ({ page, ownerPage }) => {
  const winnie = await seedSpeedrunWinnie(ownerPage, NAME);
  await ownerRequest(ownerPage.request, "DELETE", `/api/winnies/${winnie.id}`);

  await visit(page, `/shared/${winnie.shareSlug}`);

  await expectGone(page);
});

test("a Viewer watching a Winnie that the Owner deletes sees Gone without a reload", async ({ page, ownerPage }) => {
  test.setTimeout(60_000);
  const winnie = await seedSpeedrunWinnie(ownerPage, NAME);
  await visit(page, `/shared/${winnie.shareSlug}`);
  await expect(page.getByText(NAME, { exact: true })).toBeVisible();
  let navigations = 0;
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame())
      navigations++;
  });

  await ownerRequest(ownerPage.request, "DELETE", `/api/winnies/${winnie.id}`);

  await expectGone(page);
  expect(navigations).toBe(0);
});

test("Make your own Winnie leads to the Landing", async ({ page }) => {
  await visit(page, `/shared/${randomUUID()}`);

  await page.getByRole("link", { name: "Make your own Winnie" }).click();

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1, name: "winnies" })).toBeVisible();
  await expect(page.getByText("Challenge runs, but make it a party.")).toBeVisible();
});
