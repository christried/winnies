import type { Page } from "@playwright/test";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { hold } from "./support/hold";

// 2.0.0 – Showtime, the Gauntlet (spec #698), its one e2e journey (#737): an Owner creates a Gauntlet with two Lives,
// wins a Challenge, records a Loss, confirms the Loss that takes the last Life with a hold, sees the Win gone and Run 2,
// and opens Runs; a signed-out Viewer sees Run 2 and the Lives on the Shared View.

const NAME = "Kitty vs. the world";

/**
 * Adds a Challenge through the Workspace's add row, and waits for its row.
 * @param page the Owner's page
 * @param game the Challenge's game
 */
async function addChallenge(page: Page, game: string) {
  const addRow = page.getByRole("form", { name: "Add Challenge" });
  await addRow.getByRole("combobox", { name: "Game" }).fill(game);
  await addRow.getByRole("button", { name: "Add Challenge" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: game })).toBeVisible();
}

test("an Owner plays a Gauntlet to its Reset and opens Runs, and a Viewer sees the next Run and its Lives", async ({ page: viewer, ownerPage: page }) => {
  // Hydration, the dialogs, the hold, then the Viewer's load.
  test.setTimeout(90_000);
  // With a Winnie the nav has Create Winnie (#399).
  await seedWinnie(page.request, { name: "Soulslike marathon" });
  await visit(page, "/");

  await page.getByRole("button", { name: "Create Winnie" }).click();
  const create = page.getByRole("dialog", { name: "Create Winnie" });
  await create.getByRole("textbox", { name: "Winnie name" }).fill(NAME);
  await create.getByRole("button", { name: "Advanced settings" }).click();
  const gameMode = create.getByRole("region", { name: "Game Mode" });
  await gameMode.getByRole("radio", { name: "Gauntlet" }).click();
  await gameMode.getByRole("button", { name: "More Lives" }).click();
  await expect(gameMode.getByRole("spinbutton", { name: "Lives" })).toHaveValue("2");
  await create.getByRole("button", { name: "Create Winnie" }).click();
  await expect(create).toHaveCount(0);
  await expect(page.locator("[data-hero]").getByRole("heading", { name: NAME })).toBeVisible();

  await addChallenge(page, "Celeste");
  await addChallenge(page, "Elden Ring");
  const summary = page.locator("[data-hero]");
  await expect(summary.getByRole("button", { name: "Run 1. Open Runs" })).toBeVisible();
  await expect(summary.getByRole("img", { name: "2 of 2 Lives left" })).toBeVisible();

  // Celeste's timer starts the Total Timer, and Run 1's time runs with it
  const celeste = page.getByRole("listitem").filter({ hasText: "Celeste" });
  await celeste.getByRole("button", { name: "Start, Celeste" }).click();
  const runTime = summary.locator("[data-run-well]").getByRole("timer");
  await expect(runTime).toHaveText(/^0:00:0[3-9]/, { timeout: 10_000 });

  // A Win, then a Loss with a Life left
  await celeste.getByRole("switch", { name: "Mark Won, Celeste" }).click();
  await expect(celeste.getByRole("switch", { name: "Won · undo, Celeste" })).toBeVisible();
  const loss = page.getByRole("button", { name: /Record a loss for Elden Ring\.$/ });
  await loss.click();
  await expect(loss).toHaveAccessibleName("1 loss in this Run, 1 in total. Record a loss for Elden Ring.");
  await expect(summary.getByRole("img", { name: "1 of 2 Lives left" })).toBeVisible();

  // The Loss that takes the last Life asks first, and its confirm is held
  await loss.click();
  const lastLife = page.getByRole("dialog", { name: "Lose the last Life?" });
  await expect(lastLife).toBeVisible();
  await hold(lastLife.getByRole("button", { name: "End Run 1, hold to confirm" }));
  await expect(lastLife).toHaveCount(0);

  // The Reset: the Win is gone, the Lives are full and Run 2 has begun; the totals stay
  await expect(celeste.getByRole("switch", { name: "Mark Won, Celeste" })).toBeVisible();
  await expect(summary.getByRole("button", { name: "Run 2. Open Runs" })).toBeVisible();
  await expect(summary.getByRole("img", { name: "2 of 2 Lives left" })).toBeVisible();
  await expect(loss).toHaveAccessibleName("0 losses in this Run, 2 in total. Record a loss for Elden Ring.");
  // Run 2's time starts at 0:00 and runs on with the Total Timer (spec #791)
  await expect(runTime).toHaveText(/^0:00:0[0-2]/);
  await expect(runTime).toHaveText(/^0:00:0[2-9]/, { timeout: 10_000 });

  // Runs names the Run that ended and the Challenge that ended it
  await summary.getByRole("button", { name: "Run 2. Open Runs" }).click();
  const runs = page.getByRole("dialog", { name: "Runs" });
  await expect(runs).toBeVisible();
  await expect(runs.getByText(/Ended by Elden Ring · /)).toBeVisible();
  await expect(runs.getByRole("table", { name: "The Challenges in Run 1" }).getByRole("row", { name: /^Elden Ring / })).toContainText("Last Life");

  // A Viewer, signed out, sees Run 2 and the Lives on the Shared View
  const winnies = await ownerRequest<{ name: string; shareCode: string }[]>(page.request, "GET", "/api/winnies");
  const gauntlet = winnies.find(w => w.name === NAME)!;
  await visit(viewer, sharePath(gauntlet));
  const shared = viewer.locator("[data-hero]");
  await expect(shared.getByText("Gauntlet", { exact: true })).toBeVisible();
  await expect(shared.getByRole("button", { name: "Run 2. Open Runs" })).toBeVisible();
  await expect(shared.getByRole("img", { name: "2 of 2 Lives left" })).toBeVisible();
});
