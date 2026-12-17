import type { Locator, Page } from "@playwright/test";
import { seedWinnie } from "../support/owner-api";
import { sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { countRequests, hold, holdHint } from "./support/hold";

// Giving up (spec #165, #722): the Owner gives up a Running Winnie by holding Give up's confirm, the Workspace stands
// still, the server keeps it Given up for a Viewer too, and Pick up again leaves it Paused. Give up's confirm is held, as
// Delete Winnie's (#507). A Given up Winnie is Glum (spec #763): Winniebert and every Face, on the Workspace and on a
// Viewer's Shared View; picked up again, Snooze.

const NAME = "Kitty vs. the world";

/**
 * A Challenge's row.
 * @param page an Owner's page
 * @param game the Challenge's game
 * @returns the row
 */
function row(page: Page, game: string): Locator {
  return page.getByRole("listitem").filter({
    has: page.locator("[data-name]", { hasText: game }),
  });
}

/**
 * The Given up pill a page shows: the summary draws one for the desktop and one for a phone, of which one shows.
 * @param scope where to look
 * @returns the pill that shows
 */
function givenUpPill(scope: Locator | Page): Locator {
  return scope.getByText("Given up", { exact: true }).filter({ visible: true });
}

/**
 * The Winnie's summary.
 * @param page an Owner's page
 * @returns the summary card
 */
function summary(page: Page): Locator {
  return page.locator("[data-hero]");
}

/**
 * Checks the Mood Winniebert and every Face show.
 * @param page an Owner's or a Viewer's page
 * @param mood the Mood they all show
 */
async function expectMood(page: Page, mood: string) {
  await expect(summary(page).locator("[data-winniebert]")).toHaveAttribute("data-mood", mood);
  const faces = page.getByRole("listitem").locator("[data-face]");
  await expect(faces).toHaveCount(2);
  for (const face of await faces.all())
    await expect(face).toHaveAttribute("data-mood", mood);
}

test("give up by holding, the Workspace stands still, and pick it up again", async ({ ownerPage, page }) => {
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Elden Ring" },
      { game: "Super Mario 64", target: 120 },
    ],
  });
  await visit(ownerPage, "/");
  const eldenRing = row(ownerPage, "Elden Ring");
  await eldenRing.getByRole("button", { name: "Start, Elden Ring" }).click();
  await expect(summary(ownerPage).getByRole("button", { name: "Pause Winnie" })).toBeVisible();

  // Give up asks first, and a click on its confirm gives nothing up.
  const sent = await countRequests(ownerPage, "**/api/winnies/*/give-up", "POST");
  await ownerPage.getByRole("button", { name: "More Winnie options" }).click();
  await ownerPage.getByRole("menuitem", { name: "Give up" }).click();
  const dialog = ownerPage.getByRole("dialog", { name: `Give up ${NAME}?` });
  await expect(dialog).toContainText("You can pick it up again any time.");
  const confirm = dialog.getByRole("button", { name: "Give up" });
  await confirm.click();
  await expect(holdHint(dialog)).toBeVisible();
  expect(sent()).toBe(0);

  // Held for a second, it gives up: every timer stops, and the Workspace stands still.
  const answered = ownerPage.waitForResponse(response => response.url().endsWith("/give-up") && response.ok());
  await hold(confirm);
  await expect(dialog).toBeHidden();
  await answered;
  expect(sent()).toBe(1);

  /** What a Given up Winnie's Workspace shows, before and after a reload. */
  const expectStill = async () => {
    await expect(givenUpPill(summary(ownerPage))).toBeVisible();
    await expect(summary(ownerPage).getByRole("button", { name: "Pick up again" })).toBeVisible();
    await expect(summary(ownerPage).getByRole("button", { name: /^(Start|Pause) Winnie$/ })).toHaveCount(0);
    await expect(ownerPage.getByText("Given up: pick this Winnie up again to add Challenges.")).toBeVisible();
    await expect(ownerPage.getByRole("combobox", { name: "Game" })).toHaveCount(0);
    await expect(eldenRing.getByRole("button", { name: "Start, Elden Ring" })).toBeDisabled();
    await expect(eldenRing.getByRole("switch", { name: "Mark Won, Elden Ring" })).toBeDisabled();
    await expect(row(ownerPage, "Super Mario 64").getByRole("button", { name: "Increase Super Mario 64" })).toBeDisabled();
    await expect(eldenRing.locator("[data-grip]")).toBeDisabled();
    await expect(ownerPage).toHaveTitle(`Winnies - ⚑ Given up - ${NAME}`);
    await expectMood(ownerPage, "glum");
  };
  await expectStill();
  // The server keeps it.
  await ownerPage.reload();
  await expectStill();

  // A Viewer sees it Given up too.
  await visit(page, sharePath(winnie));
  await expect(givenUpPill(page)).toBeVisible();
  await expectMood(page, "glum");

  // Pick up again acts at once and leaves it Paused: nothing starts by itself.
  await summary(ownerPage).getByRole("button", { name: "Pick up again" }).click();
  await expect(summary(ownerPage).getByRole("button", { name: "Start Winnie" })).toBeVisible();
  await expect(givenUpPill(summary(ownerPage))).toHaveCount(0);
  await expect(ownerPage.getByRole("combobox", { name: "Game" })).toBeVisible();
  await expect(eldenRing.getByRole("button", { name: "Start, Elden Ring" })).toBeEnabled();
  await expect(ownerPage).toHaveTitle(/^Winnies - ❚❚ /);
  // Snooze again where the Challenge has time; one that never started is Ready.
  await expect(summary(ownerPage).locator("[data-winniebert]")).toHaveAttribute("data-mood", "snooze");
  await expect(eldenRing.locator("[data-face]")).toHaveAttribute("data-mood", "snooze");
  await expect(row(ownerPage, "Super Mario 64").locator("[data-face]")).toHaveAttribute("data-mood", "ready");
  await ownerPage.reload();
  await expect(summary(ownerPage).getByRole("button", { name: "Start Winnie" })).toBeVisible();
  await expect(givenUpPill(summary(ownerPage))).toHaveCount(0);
});
