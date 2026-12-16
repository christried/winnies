import { LOOK_COOKIE } from "../../shared/constants";
import { seedWinnie } from "../support/owner-api";
import { shareApiPath, sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";

// The Shared View in the Viewer's own Look (spec #653 stories 18, 36 and 38, #718): the Viewer's Preference decides,
// signed in or out, and the Owner's Look plays no part; the snapshot carries none. The Owner (`ownerPage`) is on
// Minimal through the account; the Viewer (`page`, signed out) keeps Kawaii, the default, or Minimal in the browser.

const CHALLENGES = [
  { game: "Hades" },
  { game: "Celeste" },
];

test("an Owner on Minimal and a Viewer on Kawaii open the same Shared View: each sees it in their own Look", async ({ page, ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, { name: "Two Looks", challenges: CHALLENGES });
  expect((await ownerPage.request.put("/api/user/look", {
    data: { look: "minimal" },
  })).ok()).toBe(true);

  // The snapshot says nothing of the Owner's Look.
  const snapshot = await (await page.request.get(shareApiPath(winnie))).text();
  expect(snapshot).not.toMatch(/minimal|kawaii|"look"/i);

  // The Viewer, signed out and on Kawaii: Winniebert in the summary and a Face on each Challenge.
  await visit(page, sharePath(winnie));
  const viewerRows = page.getByRole("listitem");
  await expect(viewerRows).toHaveCount(CHALLENGES.length);
  await expect(page.locator("html")).not.toHaveAttribute("data-look");
  await expect(page.locator("[data-hero] [data-winniebert]")).toBeVisible();
  await expect(viewerRows.locator("[data-face]")).toHaveCount(CHALLENGES.length);

  // The Owner on the same Shared View, on Minimal: neither is rendered; each row's state mark stands in the Face's slot,
  // with no status chip (#820): the timer says the state.
  await visit(ownerPage, sharePath(winnie));
  const ownerRows = ownerPage.getByRole("listitem");
  await expect(ownerRows).toHaveCount(CHALLENGES.length);
  await expect(ownerPage.locator("html")).toHaveAttribute("data-look", "minimal");
  await expect(ownerPage.locator("[data-winniebert]")).toHaveCount(0);
  await expect(ownerRows.locator("[data-face]")).toHaveCount(0);
  await expect(ownerRows.locator("[data-state-mark]")).toHaveCount(CHALLENGES.length);
  await expect(ownerRows.first().getByText("Not started", { exact: true })).toHaveCount(0);
  await expect(ownerRows.first().getByRole("timer")).toContainText(", not started");

  // The Viewer's page has not changed for it.
  await page.reload();
  await expect(viewerRows).toHaveCount(CHALLENGES.length);
  await expect(page.locator("html")).not.toHaveAttribute("data-look");
  await expect(viewerRows.locator("[data-face]")).toHaveCount(CHALLENGES.length);
});

test("a Viewer signed out with Minimal kept in the browser sees the Shared View in Minimal", async ({ page, ownerPage, baseURL }) => {
  const winnie = await seedWinnie(ownerPage.request, { name: "A Viewer's Minimal", challenges: CHALLENGES });
  await page.context().addCookies([
    { name: LOOK_COOKIE, value: "minimal", url: baseURL! },
  ]);
  await visit(page, sharePath(winnie));
  const rows = page.getByRole("listitem");
  await expect(rows).toHaveCount(CHALLENGES.length);
  await expect(page.locator("html")).toHaveAttribute("data-look", "minimal");
  await expect(page.locator("[data-winniebert]")).toHaveCount(0);
  await expect(rows.locator("[data-face]")).toHaveCount(0);
});
