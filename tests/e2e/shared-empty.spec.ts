import { ownerRequest, seedWinnie } from "../support/owner-api";
import { sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";

// The Shared View of a Winnie with no Challenges (#436, frame 17h, #185, #187): "Nothing to watch yet" stands where the
// rows go, the Total Timer reads 00:00, no state pill shows and the heading carries no count (#572). It is not
// Complete. The poll runs as on any Winnie, so the first Challenge the Owner adds appears without a reload and the empty
// state leaves. The Owner acts through the API (`ownerPage.request`); the default `page` is a signed-out Viewer.

// The poll's cadence (POLL_INTERVAL_MS in app/utils/shared-poll.ts, 5 s) plus 5 s for the request and the render, as
// in viewer.spec.ts.
const POLL_WAIT_MS = 5_000 + 5_000;

test("a Winnie with no Challenges shows Nothing to watch yet, and its first Challenge appears on its own", async ({ page, ownerPage }) => {
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, { name: "Nothing yet" });

  await visit(page, sharePath(winnie));

  const empty = page.locator("[data-shared-empty]");
  await expect(empty.getByRole("heading", { name: "Nothing to watch yet" })).toBeVisible();
  await expect(empty.getByText("No Challenges in this Winnie yet. Leave this tab open and they’ll pop up here on their own.")).toBeVisible();
  const hero = page.locator("[data-hero]");
  await expect(hero.getByRole("timer", { name: "Total Timer", exact: true })).toContainText("00:00");
  await expect(hero.getByText("Total Timer", { exact: true })).toHaveCount(0);
  await expect(hero.locator("span[data-state]")).toHaveCount(0);
  await expect(page.getByText("0 Challenges")).toHaveCount(0);
  // Not Complete: no card and no pill that says so.
  await expect(page.getByRole("region", { name: "Winnie Complete" })).toHaveCount(0);
  await expect(page.getByText("Complete", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("listitem")).toHaveCount(0);

  let navigations = 0;
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame())
      navigations++;
  });
  await ownerRequest(ownerPage.request, "POST", `/api/winnies/${winnie.id}/challenges`, { game: "First game" });

  await expect(page.getByRole("listitem")).toHaveCount(1, { timeout: POLL_WAIT_MS });
  await expect(page.getByRole("listitem")).toContainText("First game");
  await expect(empty).toHaveCount(0);
  await expect(page.getByText("1 Challenge", { exact: true })).toHaveCount(0);
  expect(navigations).toBe(0);
});
