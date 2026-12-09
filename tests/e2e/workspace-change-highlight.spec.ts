import type { Locator, Page } from "@playwright/test";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { live, setHidden } from "./support/live";
import { order } from "./support/rows";

// The change highlight in the Workspace (#671, spec #165 stories 59–67): the same Owner in two browser contexts, as the
// change-highlight spec has the Viewer. A change made in one reaches the other's Workspace with the gold ring and its
// chip, and the live region says it in the Workspace's own sentence; the context that made it shows none. Both browsers
// ask for reduced motion, so a highlight stays until the next change instead of fading over 3 s: the check cannot race
// the fade. Each change is brought in by going away from the tab and coming back, which polls at once.

// The request and the render after the return, and room for a busy runner: two contexts poll the one test server.
const POLL_WAIT_MS = 15_000;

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
 * Makes a change while the page is away, and comes back to it: the return polls at once.
 * @param page the page that follows
 * @param change what the other context does
 */
async function whileAway(page: Page, change: () => Promise<unknown>) {
  await setHidden(page, true);
  await change();
  await setHidden(page, false);
}

live("each change made in one context rings its row with its chip in the other, and is said there", async ({ ownerPage, otherPage }) => {
  test.setTimeout(120_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Highlight run",
    challenges: [
      { game: "Speedrun" },
      { game: "Boss Rush", target: 5 },
      { game: "Pacifist" },
    ],
  });
  const [speedrun, bossRush, pacifist] = winnie.challengeIds as [string, string, string];
  const timer = (id: string, action: "start" | "stop" | "reset") => ownerRequest(ownerPage.request, "POST", `/api/challenges/${id}/timer`, { action });
  await ownerRequest(ownerPage.request, "PATCH", `/api/winnies/${winnie.id}`, { trackLosses: true });
  // Boss Rush runs from the start, so its pause later banks seconds: a pause with none banked reads as a reset.
  await timer(bossRush, "start");
  await ownerPage.emulateMedia({ reducedMotion: "reduce" });
  await otherPage.emulateMedia({ reducedMotion: "reduce" });
  await visit(ownerPage, `/?winnie=${winnie.id}`);
  await visit(otherPage, `/?winnie=${winnie.id}`);
  await expect(row(otherPage, "Speedrun")).toBeVisible();
  const chip = (game: string) => row(otherPage, game).locator("[data-chip]");
  const said = otherPage.locator("[data-live-region]");
  const summaryRing = otherPage.locator("[data-hero] [data-highlight]");

  // A Won by the first context's Workspace: it travels to the Won Group, and the summary rings for the progress.
  await whileAway(otherPage, async () => {
    const answered = ownerPage.waitForResponse(r => r.url().endsWith(`/api/challenges/${speedrun}`) && r.request().method() === "PATCH");
    await row(ownerPage, "Speedrun").getByRole("switch", { name: "Mark Won, Speedrun" }).click();
    await answered;
  });

  await expect(chip("Speedrun")).toHaveText("Won", { timeout: POLL_WAIT_MS });
  expect(await order(otherPage)).toEqual(["Boss Rush", "Pacifist", "Speedrun"]);
  await expect(summaryRing).toHaveCount(1);
  await expect(said).toHaveText("Changed on another device: Speedrun, 1 of 3.");
  await expect(otherPage.locator("[data-highlight]")).toHaveCount(2);

  // The context that made the Won shows none, also once its own poll has brought it back.
  const polled = ownerPage.waitForResponse(r => r.url().endsWith(`/api/winnies/${winnie.id}`) && r.request().method() === "GET");
  await setHidden(ownerPage, true);
  await setHidden(ownerPage, false);
  await polled;
  await expect(ownerPage.locator("[data-highlight]")).toHaveCount(0);

  // A Counter step: its chip and the Counter's sentence; the progress is the same, so the summary's ring goes.
  await whileAway(otherPage, () => ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${bossRush}/counter`, { op: "step", delta: 1 }));

  await expect(chip("Boss Rush")).toHaveText("0 → 1", { timeout: POLL_WAIT_MS });
  await expect(said).toHaveText("Changed on another device: Boss Rush, 1 of 5.");
  await expect(summaryRing).toHaveCount(0);
  await expect(otherPage.locator("[data-highlight]")).toHaveCount(1);

  // A Loss, a start, a reset, a pause and a new Challenge, one at a time.
  await whileAway(otherPage, () => ownerRequest(ownerPage.request, "POST", `/api/challenges/${pacifist}/loss`));
  await expect(chip("Pacifist")).toHaveText("0 → 1 loss", { timeout: POLL_WAIT_MS });

  await whileAway(otherPage, () => timer(pacifist, "start"));
  await expect(chip("Pacifist")).toHaveText("Started", { timeout: POLL_WAIT_MS });

  await whileAway(otherPage, () => timer(pacifist, "reset"));
  await expect(chip("Pacifist")).toHaveText("Reset", { timeout: POLL_WAIT_MS });

  await whileAway(otherPage, () => timer(bossRush, "stop"));
  await expect(chip("Boss Rush")).toHaveText("Paused", { timeout: POLL_WAIT_MS });

  await whileAway(otherPage, () => ownerRequest(ownerPage.request, "POST", `/api/winnies/${winnie.id}/challenges`, { game: "Added elsewhere" }));
  await expect(chip("Added elsewhere")).toHaveText("New", { timeout: POLL_WAIT_MS });
  await expect(summaryRing).toHaveCount(1);
  await expect(said).toHaveText("Changed on another device: Added elsewhere, 1 of 4.");

  // An un-win travels back up with Open.
  await whileAway(otherPage, () => ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${speedrun}`, { status: "todo" }));
  await expect(chip("Speedrun")).toHaveText("Open", { timeout: POLL_WAIT_MS });
  expect((await order(otherPage)).indexOf("Speedrun")).toBeLessThan(3);
});
