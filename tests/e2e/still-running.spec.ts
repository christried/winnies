import type { Page } from "@playwright/test";
import type { TimerResponse, WinnieRow } from "../support/rows";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { leaveRunningAlone } from "./support/still-running";

// Still running? (#622, spec #603): once the shown Winnie's Total Timer has run for 30 minutes with no Challenge Timer
// running, the Workspace asks. The 30 minutes never pass in real time: the page's clock is the test's (`page.clock`),
// or the Winnie is left running alone in the database (`leaveRunningAlone`). The rule's edges are in its unit test and
// the moments' in the API test; here the Owner meets the question.

const NAME = "Forgotten run";
const MINUTE = 60_000;

const question = (page: Page) => page.getByRole("dialog", { name: "Still running?" });
// The Total Timer's text is its digits and then what a screen reader hears: "15:00" and "15 minutes, paused".
const totalTimer = (page: Page) => page.locator("[data-hero]").getByRole("timer", { name: "Total Timer" });

/**
 * Seeds a Winnie with one Challenge.
 * @param page the Owner's page
 * @param name the Winnie's name
 * @returns the seeded Winnie
 */
function seed(page: Page, name = NAME) {
  return seedWinnie(page.request, {
    name,
    challenges: [
      { game: "Speedrun" },
    ],
  });
}

/**
 * Reads a Winnie as its Owner.
 * @param page the Owner's page
 * @param winnieId the Winnie
 * @returns the Winnie as the server holds it
 */
function read(page: Page, winnieId: string) {
  return ownerRequest<WinnieRow>(page.request, "GET", `/api/winnies/${winnieId}`);
}

test("the question comes once the Total Timer has run alone for 30 minutes, and not before", async ({ ownerPage }) => {
  const winnie = await seed(ownerPage);
  await ownerRequest(ownerPage.request, "POST", `/api/winnies/${winnie.id}/timer`, { action: "start" });
  await ownerPage.clock.install();
  await ownerPage.clock.pauseAt(Date.now() + 1_000);
  await visit(ownerPage, "/");
  await expect(totalTimer(ownerPage)).toHaveText(/, running$/);

  // 29 minutes on, the page's clock has ticked and nothing asks.
  await ownerPage.clock.fastForward(29 * MINUTE);
  await expect(totalTimer(ownerPage)).toHaveText(/^29:\d\d29 minutes, running$/);
  await expect(question(ownerPage)).toHaveCount(0);

  await ownerPage.clock.fastForward(MINUTE);
  await expect(question(ownerPage)).toBeVisible();
  await expect(question(ownerPage)).toContainText(NAME);
  await expect(question(ownerPage)).toContainText(/Only the Total Timer has been running since \d\d:\d\d\. No Challenge Timer is\./);
  await expect(question(ownerPage).getByRole("button", { name: "Keep running" })).toBeFocused();

  // Nothing paused without the Owner.
  expect((await read(ownerPage, winnie.id)).totalRunningSince).not.toBeNull();
});

test("Pause takes back the time the Total Timer ran alone", async ({ ownerPage }) => {
  const winnie = await seed(ownerPage);
  // Started an hour ago, alone for the last 45 minutes: 15 minutes were played.
  await leaveRunningAlone(winnie.id, { started: 60, alone: 45 });
  const { totalAloneSince } = await read(ownerPage, winnie.id);
  await visit(ownerPage, "/");
  await expect(question(ownerPage)).toBeVisible();

  await question(ownerPage).getByRole("button", { name: "Pause" }).click();

  await expect(question(ownerPage)).toHaveCount(0);
  await expect(totalTimer(ownerPage)).toHaveText("15:0015 minutes, paused");
  await expect(ownerPage.getByRole("button", { name: "Start Winnie" })).toBeVisible();
  expect(await read(ownerPage, winnie.id)).toMatchObject({
    totalAccumulatedSeconds: 15 * 60,
    totalRunningSince: null,
    lastPlayedAt: totalAloneSince,
  });
  // After a reload there is nothing left to ask.
  await ownerPage.reload();
  await expect(totalTimer(ownerPage)).toHaveText("15:0015 minutes, paused");
  await expect(question(ownerPage)).toHaveCount(0);
});

test("Esc holds the question in every tab and after a reload, and it asks again 30 minutes later", async ({ ownerPage }) => {
  const winnie = await seed(ownerPage);
  await leaveRunningAlone(winnie.id, { started: 60, alone: 45 });
  await ownerPage.clock.install();
  await visit(ownerPage, "/");
  await expect(question(ownerPage)).toBeVisible();

  const held = ownerPage.waitForResponse(response => response.url().endsWith(`/api/winnies/${winnie.id}/keep-running`));
  await ownerPage.keyboard.press("Escape");
  await held;

  await expect(question(ownerPage)).toHaveCount(0);
  await expect(totalTimer(ownerPage)).toHaveText(/, running$/);
  expect((await read(ownerPage, winnie.id)).keepRunningUntil).not.toBeNull();

  // Another tab of the same Owner, and this one again after a reload: the Total Timer still runs alone, and nothing asks.
  const elsewhere = await ownerPage.context().newPage();
  await visit(elsewhere, "/");
  await expect(totalTimer(elsewhere)).toHaveText(/, running$/);
  await expect(question(elsewhere)).toHaveCount(0);
  await elsewhere.close();
  await ownerPage.reload();
  await expect(totalTimer(ownerPage)).toHaveText(/, running$/);
  await expect(question(ownerPage)).toHaveCount(0);

  // The hold is over 30 minutes later.
  await ownerPage.clock.fastForward(25 * MINUTE);
  await expect(totalTimer(ownerPage)).toHaveText(/^1:2\d:\d\d1 hour 2\d minutes, running$/);
  await expect(question(ownerPage)).toHaveCount(0);
  await ownerPage.clock.fastForward(6 * MINUTE);
  await expect(question(ownerPage)).toBeVisible();
});

test("the question goes once the tab learns that a Challenge Timer started elsewhere, and holds nothing", async ({ ownerPage }) => {
  const winnie = await seed(ownerPage);
  await leaveRunningAlone(winnie.id, { started: 60, alone: 45 });
  await visit(ownerPage, "/");
  await expect(question(ownerPage)).toBeVisible();

  // The Owner starts the Challenge on another device; this tab learns of it when the window is focused again.
  await ownerRequest<TimerResponse>(ownerPage.request, "POST", `/api/challenges/${winnie.challengeIds[0]}/timer`, { action: "start" });
  await ownerPage.evaluate(() => window.dispatchEvent(new Event("focus")));

  await expect(question(ownerPage)).toHaveCount(0);
  await expect(ownerPage.getByRole("button", { name: "Pause, Speedrun" })).toBeVisible();
  expect(await read(ownerPage, winnie.id)).toMatchObject({ keepRunningUntil: null, totalAloneSince: null });
});

test("only the shown Winnie asks, and switching to one that runs alone asks for that one", async ({ ownerPage }) => {
  const forgotten = await seed(ownerPage);
  await leaveRunningAlone(forgotten.id, { started: 60, alone: 45 });
  // Without a selection, the Workspace opens with the newest Winnie.
  await seed(ownerPage, "Fresh run");
  await visit(ownerPage, "/");
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Fresh run", exact: true })).toBeVisible();
  await expect(question(ownerPage)).toHaveCount(0);

  await ownerPage.getByRole("button", { name: /^Switch Winnie, / }).click();
  await ownerPage.getByRole("menu").getByRole("menuitem", {
    name: new RegExp(NAME),
  }).click();

  await expect(question(ownerPage)).toBeVisible();
  await expect(question(ownerPage)).toContainText(NAME);
});
