import type { Locator, Page } from "@playwright/test";
import type { WinnieRow } from "../support/rows";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { live } from "./support/live";
import { holdWrite, order } from "./support/rows";

// The live Workspace (#669, spec #165): the same Owner in two browser contexts, as on a PC and a phone. A change made in
// one reaches the other's Workspace with its poll, every 5 s, as the Shared View's does (prior art:
// change-highlight.spec.ts). Each context keeps the Winnie it has open, what is typed in it, and its own writes; what is
// deleted in one closes in the other with a toast. The changes come from `ownerPage`, by its Workspace or by its request
// context; `otherPage` is the Workspace that follows.

// One poll interval (5 s), plus the request and the render, and room for a poll that times out (5 s) on a busy runner and
// its silent retry (2 s): two browser contexts per test poll the one test server.
const POLL_WAIT_MS = 15_000;

/**
 * The Winnie's name as the summary's heading shows it.
 * @param page an Owner's page
 * @param name the name
 * @returns the heading
 */
function title(page: Page, name: string): Locator {
  return page.getByRole("heading", { level: 1, name, exact: true });
}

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
 * The toast a poll shows when it finds something deleted on another device.
 * @param page an Owner's page
 * @param text what it says
 * @returns the toast
 */
function toast(page: Page, text: string): Locator {
  return page.getByRole("status").filter({ hasText: text });
}

/**
 * Renames a Winnie as the other device would. The tab title follows the open Winnie's name, so it shows when a poll has
 * brought the rename even where a dialog covers the page.
 * @param page the page whose request context makes the change
 * @param winnieId the Winnie
 * @param name its new name
 */
async function renameElsewhere(page: Page, winnieId: string, name: string) {
  await ownerRequest(page.request, "PATCH", `/api/winnies/${winnieId}`, { name });
}

live("a change made in one context shows in the other within the poll's wait", async ({ ownerPage, otherPage }) => {
  test.setTimeout(90_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Live run",
    challenges: [
      { game: "Speedrun" },
      { game: "Boss Rush", target: 5 },
      { game: "Pacifist" },
    ],
  });
  const [, bossRush, pacifist] = winnie.challengeIds as [string, string, string];
  await visit(ownerPage, `/?winnie=${winnie.id}`);
  await visit(otherPage, `/?winnie=${winnie.id}`);
  await expect(title(otherPage, "Live run")).toBeVisible();

  // A Won by the other device's Workspace.
  await row(ownerPage, "Speedrun").getByRole("switch", { name: "Mark Won, Speedrun" }).click();

  await expect(row(otherPage, "Speedrun").getByRole("switch", { name: "Won · undo, Speedrun" })).toBeVisible({ timeout: POLL_WAIT_MS });

  // A Counter step, a new Challenge, a changed order, the Winnie settings, a started timer and, last, a rename, by its
  // requests: once the rename shows, a poll has brought every one of them.
  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${bossRush}/counter`, { op: "step", delta: 1 });
  await ownerRequest(ownerPage.request, "POST", `/api/winnies/${winnie.id}/challenges`, { game: "Added elsewhere" });
  const now = await ownerRequest<WinnieRow>(ownerPage.request, "GET", `/api/winnies/${winnie.id}`);
  const ids = now.challenges.map(c => c.id);
  // The reorder answers with no body.
  const reordered = await ownerPage.request.post(`/api/winnies/${winnie.id}/reorder`, {
    data: {
      ids: [
        pacifist,
        ...ids.filter(id => id !== pacifist),
      ],
    },
  });
  expect(reordered.ok()).toBe(true);
  await ownerRequest(ownerPage.request, "PATCH", `/api/winnies/${winnie.id}`, { trackLosses: true });
  await ownerRequest(ownerPage.request, "POST", `/api/challenges/${pacifist}/timer`, { action: "start" });
  await renameElsewhere(ownerPage, winnie.id, "Renamed run");

  await expect(title(otherPage, "Renamed run")).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(otherPage.getByRole("textbox", { name: "Boss Rush count" })).toHaveValue("1");
  await expect(row(otherPage, "Pacifist").getByRole("button", { name: "Pause, Pacifist" })).toBeVisible();
  await expect(row(otherPage, "Pacifist").getByRole("button", { name: /Record a loss for Pacifist/ })).toBeVisible();
  expect(await order(otherPage)).toEqual([
    "Pacifist",
    "Boss Rush",
    "Added elsewhere",
    "Speedrun",
  ]);
});

live("a Winnie created, renamed or deleted in one context shows in the other's picker, and each keeps its own", async ({ ownerPage, otherPage }) => {
  test.setTimeout(120_000);
  const first = await seedWinnie(ownerPage.request, { name: "First run" });
  await seedWinnie(ownerPage.request, { name: "Second run" });
  await visit(ownerPage, `/?winnie=${first.id}`);
  await visit(otherPage, `/?winnie=${first.id}`);
  const picker = (name: string) => otherPage.getByRole("button", { name: `Switch Winnie, ${name}` });
  const listed = () => otherPage.getByRole("menu").getByRole("menuitem");

  // The other context switches; this one stays on its Winnie.
  await picker("First run").click();
  await otherPage.getByRole("menu").getByRole("menuitem", { name: /Second run/ }).click();
  await expect(title(otherPage, "Second run")).toBeVisible();
  const made = await ownerRequest<WinnieRow>(ownerPage.request, "POST", "/api/winnies", { name: "Made elsewhere" });

  await picker("Second run").click();
  await expect(listed().filter({ hasText: "Made elsewhere" })).toBeVisible({ timeout: POLL_WAIT_MS });
  await otherPage.keyboard.press("Escape");
  await expect(title(otherPage, "Second run")).toBeVisible();
  await ownerPage.waitForResponse(response => response.url().endsWith(`/api/winnies/${first.id}`) && response.request().method() === "GET", { timeout: POLL_WAIT_MS });
  await expect(title(ownerPage, "First run")).toBeVisible();

  await renameElsewhere(ownerPage, made.id, "Renamed elsewhere");
  await picker("Second run").click();
  await expect(listed().filter({ hasText: "Renamed elsewhere" })).toBeVisible({ timeout: POLL_WAIT_MS });
  await otherPage.keyboard.press("Escape");

  await ownerRequest(ownerPage.request, "DELETE", `/api/winnies/${made.id}`);
  await picker("Second run").click();
  await expect(listed().filter({ hasText: "Renamed elsewhere" })).toHaveCount(0, { timeout: POLL_WAIT_MS });
  await expect(listed().filter({ hasText: /^(?:First|Second) run/ })).toHaveCount(2);
});

live("a Winnie created in one context opens in the other's welcome, once no name is typed there", async ({ ownerPage, otherPage }) => {
  test.setTimeout(90_000);
  await visit(otherPage, "/");
  const welcome = otherPage.getByRole("region", { name: "Welcome, Test Owner!" });
  const field = welcome.getByRole("textbox", { name: "Winnie name" });
  await field.fill("Typed here");
  const polled = otherPage.waitForResponse(async response => response.url().endsWith("/api/winnies")
    && response.request().method() === "GET"
    && (await response.text()).includes("Made elsewhere"), { timeout: POLL_WAIT_MS });
  await ownerRequest<WinnieRow>(ownerPage.request, "POST", "/api/winnies", { name: "Made elsewhere" });

  // A poll has found it, and the welcome keeps the name typed in it.
  await polled;
  await expect(field).toHaveValue("Typed here");

  // Emptied, the field lets the next poll open the Winnie made elsewhere, with the picker.
  await field.fill("");
  await expect(title(otherPage, "Made elsewhere")).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(otherPage.getByRole("button", { name: "Switch Winnie, Made elsewhere" })).toBeVisible();
});

live("Still running? answered in one context closes in the other", async ({ ownerPage, otherPage }) => {
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Long run",
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await ownerRequest(ownerPage.request, "POST", `/api/winnies/${winnie.id}/timer`, { action: "start" });
  // This device's clock is half an hour on: its Total Timer has run alone for 30 minutes, so it asks.
  await otherPage.clock.setFixedTime(Date.now() + 31 * 60_000);
  await visit(otherPage, `/?winnie=${winnie.id}`);
  const question = otherPage.getByRole("dialog", { name: "Still running?" });
  await expect(question).toBeVisible();

  // Pause, answered on the other device.
  const started = await ownerRequest<WinnieRow>(ownerPage.request, "GET", `/api/winnies/${winnie.id}`);
  await ownerRequest(ownerPage.request, "POST", `/api/winnies/${winnie.id}/timer`, { action: "stop", aloneSince: started.totalAloneSince });

  await expect(question).toBeHidden({ timeout: POLL_WAIT_MS });
  await expect(otherPage.getByRole("button", { name: "Start Winnie" })).toBeVisible();
});

// Given up (spec #165, story 96): a give up and a pick up made on one device show on the other, as any change does.
live("a give up and a pick up made in one context show in the other", async ({ ownerPage, otherPage }) => {
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Given up run",
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await ownerRequest(ownerPage.request, "POST", `/api/challenges/${winnie.challengeIds[0]!}/timer`, { action: "start" });
  await visit(otherPage, `/?winnie=${winnie.id}`);
  await expect(row(otherPage, "Speedrun").getByRole("button", { name: "Pause, Speedrun" })).toBeVisible();

  await ownerRequest(ownerPage.request, "POST", `/api/winnies/${winnie.id}/give-up`);

  await expect(otherPage.getByRole("button", { name: "Pick up again" })).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(row(otherPage, "Speedrun").getByRole("button", { name: "Start, Speedrun" })).toBeDisabled();

  await ownerRequest(ownerPage.request, "POST", `/api/winnies/${winnie.id}/pick-up`);

  await expect(otherPage.getByRole("button", { name: "Start Winnie" })).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(row(otherPage, "Speedrun").getByRole("button", { name: "Start, Speedrun" })).toBeEnabled();
});

live("what is typed in the edit card, the add row, the rename and a dialog survives a poll that changes them", async ({ ownerPage, otherPage }) => {
  test.setTimeout(90_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Typing run",
    challenges: [
      { game: "Celeste", spec: "Farewell" },
      { game: "Hades" },
    ],
  });
  const [celeste] = winnie.challengeIds as [string, string];
  await visit(otherPage, `/?winnie=${winnie.id}`);

  // The add row and the edit card, with the same Challenge changed elsewhere.
  const addGame = otherPage.getByRole("form", { name: "Add Challenge" }).getByRole("combobox", { name: "Game" });
  await addGame.fill("Typed in the add row");
  await otherPage.locator("li [data-name]", { hasText: "Celeste" }).click();
  const card = otherPage.getByRole("group", { name: "Edit Challenge" });
  await card.getByRole("combobox", { name: "Game" }).fill("Typed in the card");
  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${celeste}`, {
    game: "Celeste",
    spec: "Changed elsewhere",
    note: null,
    target: null,
  });
  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${celeste}`, { status: "won" });
  await renameElsewhere(ownerPage, winnie.id, "Renamed once");

  await expect(otherPage).toHaveTitle(/Renamed once/, { timeout: POLL_WAIT_MS });
  await expect(card.getByRole("combobox", { name: "Game" })).toHaveValue("Typed in the card");
  await expect(card.getByRole("combobox", { name: "Win Condition (optional)" })).toHaveValue("Farewell");
  await expect(addGame).toHaveValue("Typed in the add row");
  await card.getByRole("button", { name: "Cancel" }).click();

  // The rename, with the Winnie renamed elsewhere.
  await title(otherPage, "Renamed once").click();
  const rename = otherPage.getByRole("textbox", { name: "Winnie name" });
  await rename.fill("Typed in the rename");
  await renameElsewhere(ownerPage, winnie.id, "Renamed twice");

  await expect(otherPage).toHaveTitle(/Renamed twice/, { timeout: POLL_WAIT_MS });
  await expect(rename).toHaveValue("Typed in the rename");
  await expect(rename).toBeFocused();
  await rename.press("Escape");

  // A dialog: Duplicate's name.
  await otherPage.getByRole("button", { name: "More Winnie options" }).click();
  await otherPage.getByRole("menuitem", { name: "Duplicate" }).click();
  const copyName = otherPage.getByRole("dialog", { name: "Duplicate Winnie" }).getByRole("textbox", { name: "Name your copy" });
  await copyName.fill("Typed in the dialog");
  await renameElsewhere(ownerPage, winnie.id, "Renamed thrice");

  await expect(otherPage).toHaveTitle(/Renamed thrice/, { timeout: POLL_WAIT_MS });
  await expect(copyName).toHaveValue("Typed in the dialog");
});

live("a poll asked before this device's write was answered never takes the write back", async ({ ownerPage, otherPage }) => {
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Own write run",
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await visit(otherPage, `/?winnie=${winnie.id}`);
  const speedrun = row(otherPage, "Speedrun");
  const { held, release } = await holdWrite(otherPage, "win");

  await speedrun.getByRole("switch", { name: "Mark Won, Speedrun" }).click();
  const won = await held;
  // A poll answers while the server has not taken the Won: it still reads the Challenge Open.
  const polled = await otherPage.waitForResponse(response => response.url().endsWith(`/api/winnies/${winnie.id}`) && response.request().method() === "GET", { timeout: POLL_WAIT_MS });
  expect((await polled.json() as WinnieRow).challenges[0]?.status).not.toBe("won");

  await expect(speedrun.getByRole("switch", { name: "Won · undo, Speedrun" })).toBeVisible();
  await won.continue();
  await release();
  await otherPage.waitForResponse(response => response.url().endsWith(`/api/winnies/${winnie.id}`) && response.request().method() === "GET", { timeout: POLL_WAIT_MS });
  await expect(speedrun.getByRole("switch", { name: "Won · undo, Speedrun" })).toBeVisible();
});

live("a Challenge deleted in one context closes the other's edit card or menu, with the toast", async ({ ownerPage, otherPage }) => {
  test.setTimeout(120_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Deleting run",
    challenges: [
      { game: "Celeste" },
      { game: "Hades" },
      { game: "Pacifist" },
    ],
  });
  const [celeste, hades] = winnie.challengeIds as [string, string, string];
  const deleted = toast(otherPage, "This Challenge was deleted on another device.");
  await visit(otherPage, `/?winnie=${winnie.id}`);

  await otherPage.locator("li [data-name]", { hasText: "Celeste" }).click();
  const card = otherPage.getByRole("group", { name: "Edit Challenge" });
  await expect(card).toBeVisible();
  await ownerRequest(ownerPage.request, "DELETE", `/api/challenges/${celeste}`);

  await expect(deleted).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(card).toHaveCount(0);
  await expect(row(otherPage, "Celeste")).toHaveCount(0);
  // The toast leaves after 5 s, so the next one is a toast of its own.
  await expect(deleted).toHaveCount(0, { timeout: POLL_WAIT_MS });

  await otherPage.getByRole("button", { name: "More options for Hades" }).click();
  const menu = otherPage.getByRole("menu");
  await expect(menu).toBeVisible();
  await ownerRequest(ownerPage.request, "DELETE", `/api/challenges/${hades}`);

  await expect(deleted).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(menu).toHaveCount(0);
  await expect(otherPage.locator("li [data-name]")).toHaveText(["Pacifist"]);
});

live("the open Winnie deleted in one context moves the other on, with the toast, and closes its dialogs", async ({ ownerPage, otherPage }) => {
  test.setTimeout(120_000);
  await seedWinnie(ownerPage.request, { name: "Kept run" });
  const next = await seedWinnie(ownerPage.request, { name: "Next run" });
  const doomed = await seedWinnie(ownerPage.request, {
    name: "Doomed run",
    challenges: [
      { game: "Celeste" },
    ],
  });
  const deleted = toast(otherPage, "This Winnie was deleted on another device.");
  await visit(otherPage, `/?winnie=${doomed.id}`);

  // The Delete Challenge dialog asks about a Challenge of the Winnie that goes.
  await otherPage.getByRole("button", { name: "More options for Celeste" }).click();
  await otherPage.getByRole("menuitem", { name: "Delete" }).click();
  const askDelete = otherPage.getByRole("dialog");
  await expect(askDelete).toBeVisible();
  await ownerRequest(ownerPage.request, "DELETE", `/api/winnies/${doomed.id}`);

  await expect(deleted).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(askDelete).toBeHidden();
  // As after its own Delete Winnie: the newest Winnie left.
  await expect(title(otherPage, "Next run")).toBeVisible();
  await expect(deleted).toHaveCount(0, { timeout: POLL_WAIT_MS });

  // The Winnie settings dialog of the next one.
  await otherPage.getByRole("button", { name: "More Winnie options" }).click();
  await otherPage.getByRole("menuitem", { name: "Settings" }).click();
  const settings = otherPage.getByRole("dialog", { name: "Winnie settings" });
  await expect(settings).toBeVisible();
  await ownerRequest(ownerPage.request, "DELETE", `/api/winnies/${next.id}`);

  await expect(deleted).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(settings).toBeHidden();
  await expect(title(otherPage, "Kept run")).toBeVisible();
});

live("a failed poll retries in silence, and the change still arrives", async ({ ownerPage, otherPage }) => {
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, { name: "Shaky run" });
  await visit(otherPage, `/?winnie=${winnie.id}`);
  let failures = 0;
  await otherPage.route(url => url.pathname === "/api/winnies", async (route) => {
    if (route.request().method() === "GET" && failures < 1) {
      failures += 1;
      await route.fulfill({ status: 500, body: "{}" });
      return;
    }
    await route.fallback();
  });
  await renameElsewhere(ownerPage, winnie.id, "Steady run");

  // The silent retry follows 2 s after the failure.
  await expect(title(otherPage, "Steady run")).toBeVisible({ timeout: POLL_WAIT_MS });
  expect(failures).toBe(1);
  await expect(otherPage.getByRole("alert")).toHaveCount(0);
  await expect(otherPage.getByRole("status")).toHaveCount(0);
  await expect(otherPage.getByText("Offline. Changes won’t save until you’re back.")).toHaveCount(0);
});
