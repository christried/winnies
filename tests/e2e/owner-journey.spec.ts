import type { Locator, Page } from "@playwright/test";
import type { ChallengeInput } from "../support/owner-api";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { hold } from "./support/hold";
import { answered, expectAnswered } from "./support/rows";

// The Owner's journey from an empty Workspace to a Complete Winnie, one test per step of it. Every
// assertion pins what the app does today, placeholder copy included: the ticket that rebuilds the
// Workspace updates this file in its PR and names the change.

const NAME = "Kitty vs. the world";

// Only the step a test is about goes through the UI; the rest is seeded through the API as the Owner
// (`seedWinnie`, on the page's own request context), to keep a failure local.

// Challenges are ordered (Pinned, open, Won last), never by insertion, so a row is found by its game.
// Keep the games of one test from being substrings of each other.
function rowOf(page: Page, game: string) {
  return page.getByRole("listitem").filter({ hasText: game });
}

// The Winnie state, as the summary's Total Timer says it to a screen reader: the summary draws no state pill (#499).
function totalTimerOf(page: Page) {
  return page.locator("[data-hero]").getByRole("timer", { name: "Total Timer" });
}

// The add row is always open (#414): Game, Win Condition, the Counter switch that reveals Target to its left, and Add Challenge.
async function addChallengeThroughForm(page: Page, challenge: ChallengeInput) {
  const addRow = page.getByRole("form", { name: "Add Challenge" });
  const game = addRow.getByRole("textbox", { name: "Game" });
  await game.fill(challenge.game);
  if (challenge.spec !== undefined)
    await addRow.getByRole("textbox", { name: "Win Condition" }).fill(challenge.spec);

  if (challenge.target !== undefined) {
    const counter = addRow.getByRole("switch", { name: "Counter" });
    await counter.click();
    await expect(counter).toHaveAttribute("aria-checked", "true");
    await addRow.getByRole("spinbutton", { name: "Target" }).fill(String(challenge.target));
  }

  await addRow.getByRole("button", { name: "Add Challenge" }).click();
  // Ends once the row is there, so the caller never races its own next add.
  await expect(rowOf(page, challenge.game)).toBeVisible();
  // The row is cleared, its switch off, and the caret is back in Game for the next one.
  await expect(game).toHaveValue("");
  await expect(game).toBeFocused();
  await expect(addRow.getByRole("switch", { name: "Counter" })).toHaveAttribute("aria-checked", "false");
}

// A paused timer must not move. There is no event for "nothing happened", so wait one full tick of the
// page clock (it ticks every second) and look again. This can only pass wrongly, never fail wrongly.
async function expectFrozen(timeText: Locator) {
  const before = await timeText.textContent();
  await timeText.page().waitForTimeout(2_200);
  await expect(timeText).toHaveText(before ?? "");
}

const TIME_TEXT = /^\d{1,2}:\d{2}(:\d{2})?$/;

test("adds a timer Challenge and a Counter Challenge", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, { name: NAME });
  await visit(ownerPage, "/");
  const empty = ownerPage.getByRole("heading", { name: "Create your first Challenge" });
  await expect(empty).toBeVisible();
  // The empty state's button puts the caret in the add row's Game.
  await ownerPage.getByRole("button", { name: "Add your first Challenge" }).click();
  await expect(ownerPage.getByRole("textbox", { name: "Game" })).toBeFocused();

  await addChallengeThroughForm(ownerPage, { game: "Speedrun", spec: "Any%" });
  await expect(empty).toHaveCount(0);
  await addChallengeThroughForm(ownerPage, { game: "Boss Rush", spec: "Beat 3 bosses", target: 3 });

  const expectBothRows = async () => {
    const speedrun = rowOf(ownerPage, "Speedrun");
    await expect(speedrun).toContainText("Any%");
    await expect(speedrun.getByRole("textbox", { name: "Speedrun count" })).toHaveCount(0);

    const bossRush = rowOf(ownerPage, "Boss Rush");
    await expect(bossRush).toContainText("Beat 3 bosses");
    await expect(bossRush.getByRole("textbox", { name: "Boss Rush count" })).toHaveValue("0");
    await expect(bossRush.getByText("/ 3")).toBeVisible();
    await expect(ownerPage.getByText(/0 \/ 2 won/)).toBeVisible();
  };
  await expectBothRows();

  // They are on the server, not only on this page.
  await visit(ownerPage, "/");
  await expectBothRows();
});

test("starts a Challenge Timer and pauses it", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun", spec: "Any%" },
    ],
  });
  await visit(ownerPage, "/");

  const row = rowOf(ownerPage, "Speedrun");
  // The Challenge Timer draws each character in a slot of its own; its digits read as one text.
  const timeText = row.getByRole("timer", { name: "Challenge Timer, Speedrun" }).locator("[data-digits]");
  await expect(timeText).toHaveText(TIME_TEXT);
  await expect(timeText).toHaveText("00:00");
  await expect(ownerPage.getByRole("button", { name: "Start Winnie" })).toBeVisible();

  await row.getByRole("button", { name: "Start, Speedrun" }).click();
  // The name flips at the click and the toggle is busy while the request runs: answered means the
  // server has.
  await expectAnswered(row.getByRole("button", { name: "Pause, Speedrun" }));
  await expect(totalTimerOf(ownerPage)).toHaveText(/, running$/);
  // Starting a Challenge Timer starts the Total Timer too.
  await expect(ownerPage.getByRole("button", { name: "Pause Winnie" })).toBeVisible();
  // The text is recomputed every second; 10 s is headroom for a loaded machine.
  await expect(timeText).not.toHaveText("00:00", { timeout: 10_000 });
  // Started, it reads `H:MM:SS`, also under an hour.
  await expect(timeText).toHaveText(/^0:\d{2}:\d{2}$/);

  // The start is on the server, not only on this page.
  await visit(ownerPage, "/");
  await expect(row.getByRole("button", { name: "Pause, Speedrun" })).toBeVisible();
  await expect(totalTimerOf(ownerPage)).toHaveText(/, running$/);

  await row.getByRole("button", { name: "Pause, Speedrun" }).click();
  await expectAnswered(row.getByRole("button", { name: "Start, Speedrun" }));
  // The Challenge pauses, the Total Timer runs on.
  await expect(totalTimerOf(ownerPage)).toHaveText(/, running$/);

  await visit(ownerPage, "/");
  await expect(row.getByRole("button", { name: "Start, Speedrun" })).toBeVisible();
  await expectFrozen(timeText);
});

test("Pause Winnie and Start Winnie resume the Challenge Timers that ran, without a reload", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun", spec: "Any%" },
      { game: "Platformer", spec: "All stars" },
    ],
  });
  await visit(ownerPage, "/");

  const running = rowOf(ownerPage, "Speedrun");
  const idle = rowOf(ownerPage, "Platformer");
  await running.getByRole("button", { name: "Start, Speedrun" }).click();
  await expectAnswered(running.getByRole("button", { name: "Pause, Speedrun" }));
  // A Total Timer paused in its first second holds nothing, and the Winnie reads Not started: let it run
  // past one. The page's clock may run a little ahead of the server's, so wait for two seconds on the page.
  await expect(running.getByText(TIME_TEXT)).not.toHaveText(/^(0:)?00:0[01]$/, { timeout: 10_000 });

  // The server holds the Pause until the test has seen the button busy: the button names the next press at once, and
  // while the request runs it says it is busy, as a row's play toggle does, instead of taking a press it would drop.
  let answer: () => void = () => undefined;
  const held = new Promise<void>(resolve => (answer = resolve));
  await ownerPage.route("**/api/winnies/*/timer", async (route) => {
    await held;
    await route.continue();
  }, { times: 1 });

  // The live region says so (#412).
  const live = ownerPage.locator("[data-live-region]");
  await ownerPage.getByRole("button", { name: "Pause Winnie" }).click();
  const start = ownerPage.getByRole("button", { name: "Start Winnie" });
  await expect(start).toHaveAttribute("aria-busy", "true");
  answer();
  await expectAnswered(start);
  await expect(running.getByRole("button", { name: "Start, Speedrun" })).toBeVisible();
  await expect(totalTimerOf(ownerPage)).toHaveText(/, paused$/);
  await expect(live).toHaveText("Winnie paused.");

  await start.click();
  await expectAnswered(ownerPage.getByRole("button", { name: "Pause Winnie" }));
  await expect(running.getByRole("button", { name: "Pause, Speedrun" })).toBeVisible();
  await expect(totalTimerOf(ownerPage)).toHaveText(/, running$/);
  await expect(live).toHaveText("Winnie started.");
  await expect(idle.getByRole("button", { name: "Start, Platformer" })).toBeVisible();
});

test("counts a Counter to its Target and wins the timer Challenge until the Winnie is Complete", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun", spec: "Any%" },
      // A small Target on purpose: fewer clicks, fewer ways to race the save.
      { game: "Boss Rush", spec: "Beat 3 bosses", target: 2 },
    ],
  });
  await visit(ownerPage, "/");

  const area = ownerPage.getByRole("region", { name: "Winnie Complete" });
  const addRow = ownerPage.getByRole("form", { name: "Add Challenge" });
  const bossRush = rowOf(ownerPage, "Boss Rush");
  const count = bossRush.getByRole("textbox", { name: "Boss Rush count" });
  const increase = bossRush.getByRole("button", { name: "Increase Boss Rush" });

  await expect(area).toHaveCount(0);
  await expect(ownerPage.getByText(/0 \/ 2 won/)).toBeVisible();

  // The count is saved 400 ms after the last click. On a slow run the second click comes later than that, and two
  // saves in flight can answer out of order: the first one's answer is waited for before the second click.
  const savedCount = (n: number) => ownerPage.waitForResponse(response => response.request().method() === "PATCH"
    && /\/api\/challenges\/[^/]+\/counter$/.test(new URL(response.url()).pathname)
    && response.request().postDataJSON()?.count === n);
  const savedOne = savedCount(1);
  await increase.click();
  await expect(count).toHaveValue("1");
  await savedOne;

  // Reaching the Target wins the Challenge on the page at once, so wait for the save of the final count before
  // anything reloads.
  await Promise.all([
    savedCount(2),
    increase.click(),
  ]);

  await expect(count).toHaveValue("2");
  await expect(bossRush.getByRole("switch", { name: "Won · undo, Boss Rush" })).toBeVisible();
  // At the Target "+" counts on (#621): the Challenge stays Won, and the Winnie's progress stays where it is.
  await Promise.all([
    savedCount(3),
    increase.click(),
  ]);
  await expect(count).toHaveValue("3");
  await expect(count).toHaveAccessibleDescription("1 over target");
  await expect(bossRush.getByRole("switch", { name: "Won · undo, Boss Rush" })).toBeVisible();
  // Anchored: the live region also says "1 / 2 won." after the Won it announces.
  await expect(ownerPage.getByText(/^1 \/ 2 won/)).toBeVisible();
  // The timer Challenge is still open.
  await expect(area).toHaveCount(0);

  const speedrun = rowOf(ownerPage, "Speedrun");
  // Optimistic (#521): the label changes at once, so wait for the server's answer before the reload below.
  const won = answered(ownerPage, "win");
  await speedrun.getByRole("switch", { name: "Mark Won, Speedrun" }).click();
  await expect(speedrun.getByRole("switch", { name: "Won · undo, Speedrun" })).toBeVisible();
  await won;

  // The Complete area (#424) takes the add row's place, and the live region says Complete instead of the last Won.
  await expect(area).toContainText("Every Challenge Won!");
  await expect(area).toContainText(/2 Challenges Won in \d\d:\d\d on the Total Timer\. Share it, or run it again\./);
  await expect(addRow).toHaveCount(0);
  await expect(ownerPage.locator("[data-live-region]")).toHaveText("Complete. Every Challenge Won!");
  await expect(ownerPage.getByText(/^2 \/ 2 won/)).toBeVisible();
  await expect(speedrun.getByRole("button", { name: "Won, Speedrun" })).toBeDisabled();
  // A Complete Winnie cannot start: Start Winnie is gone (#412), and the Total Timer says Complete.
  await expect(ownerPage.getByRole("button", { name: /^(Start|Pause) Winnie$/ })).toHaveCount(0);
  await expect(totalTimerOf(ownerPage)).toHaveText(/, complete$/);

  // Complete is on the server, not only on this page.
  await visit(ownerPage, "/");
  await expect(area).toContainText("2 Challenges Won in");
  await expect(addRow).toHaveCount(0);
  await expect(ownerPage.getByText(/^2 \/ 2 won/)).toBeVisible();

  // An un-win brings the add row back.
  await speedrun.getByRole("switch", { name: "Won · undo, Speedrun" }).click();
  await expect(area).toHaveCount(0);
  await expect(addRow).toBeVisible();
});

test("types a count past the Target, which wins and counts on, and un-winning puts it one below the Target", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Boss Rush", spec: "Beat 3 bosses", target: 2 },
    ],
  });
  await visit(ownerPage, "/");

  const bossRush = rowOf(ownerPage, "Boss Rush");
  const count = bossRush.getByRole("textbox", { name: "Boss Rush count" });
  const savedCount = (n: number) => ownerPage.waitForResponse(response => response.request().method() === "PATCH"
    && /\/api\/challenges\/[^/]+\/counter$/.test(new URL(response.url()).pathname)
    && response.request().postDataJSON()?.count === n);

  // A typed count past the Target is taken and saved at once (#621); at or over the Target the Challenge is Won.
  await count.fill("5");
  await Promise.all([
    savedCount(5),
    count.press("Enter"),
  ]);
  await expect(count).toHaveValue("5");
  await expect(count).toHaveAccessibleDescription("3 over target");
  await expect(bossRush.getByRole("switch", { name: "Won · undo, Boss Rush" })).toBeVisible();

  // One down is still over the Target, so it stays Won.
  await Promise.all([
    savedCount(4),
    bossRush.getByRole("button", { name: "Decrease Boss Rush" }).click(),
  ]);
  await expect(count).toHaveValue("4");
  await expect(bossRush.getByRole("switch", { name: "Won · undo, Boss Rush" })).toBeVisible();

  // The Win toggle's un-win puts the Counter one below its Target, the Overshoot gone.
  const unwon = answered(ownerPage, "win");
  await bossRush.getByRole("switch", { name: "Won · undo, Boss Rush" }).click();
  await expect(count).toHaveValue("1");
  await expect(count).toHaveAccessibleDescription("");
  await expect(bossRush.getByRole("switch", { name: "Mark Won, Boss Rush" })).toBeVisible();
  await unwon;

  // It is on the server, not only on this page.
  await visit(ownerPage, "/");
  await expect(count).toHaveValue("1");
  await expect(bossRush.getByRole("switch", { name: "Mark Won, Boss Rush" })).toBeVisible();
});

test("renames a Winnie with a click on its name: Esc cancels, a blur saves", async ({ ownerPage }) => {
  const renamed = "Kitty beats the world";
  await seedWinnie(ownerPage.request, { name: NAME });
  await visit(ownerPage, "/");

  const title = (name: string) => ownerPage.getByRole("heading", { level: 1, name, exact: true });
  const editor = ownerPage.getByRole("textbox", { name: "Winnie name" });

  // A single click opens the rename with the hint; Esc cancels.
  await title(NAME).click();
  await expect(editor).toBeFocused();
  await expect(editor).toHaveValue(NAME);
  await expect(ownerPage.getByText("Enter saves · Esc cancels")).toBeVisible();
  await editor.fill(renamed);
  await editor.press("Escape");
  await expect(editor).toHaveCount(0);
  await expect(title(NAME)).toBeVisible();

  // A blur saves. The new name shows before the server answered (#523), so the reload below waits for the answer.
  await title(NAME).click();
  await editor.fill(renamed);
  const saved = answered(ownerPage, "rename");
  await editor.blur();
  await expect(title(renamed)).toBeVisible();
  await expect(title(NAME)).toHaveCount(0);
  expect((await saved).ok()).toBe(true);

  // The new name is on the server, not only on this page.
  await visit(ownerPage, "/");
  await expect(title(renamed)).toBeVisible();

  // The menu's Rename opens it too, and Enter saves.
  await ownerPage.getByRole("button", { name: "More Winnie options" }).click();
  await ownerPage.getByRole("menuitem", { name: "Rename" }).click();
  await expect(editor).toBeFocused();
  await editor.fill(NAME);
  await editor.press("Enter");
  await expect(title(NAME)).toBeVisible();
});

test("a rename that fails to save opens again with the typed text and its error", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, { name: NAME });
  await visit(ownerPage, "/");
  await ownerPage.route("**/api/winnies/*", route => route.request().method() === "PATCH"
    ? route.fulfill({
        status: 500,
        json: { statusCode: 500, statusMessage: "Server Error" },
      })
    : route.fallback());

  await ownerPage.getByRole("heading", { level: 1, name: NAME }).click();
  const editor = ownerPage.getByRole("textbox", { name: "Winnie name" });
  await editor.fill("Kitty beats the world");
  await editor.press("Enter");

  await expect(ownerPage.getByText("Something went wrong. Please try again.")).toBeVisible();
  await expect(editor).toHaveValue("Kitty beats the world");
});

test("deletes a Winnie and it is gone from the Workspace", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun", spec: "Any%" },
    ],
  });
  await visit(ownerPage, "/");

  const winnie = ownerPage.getByRole("heading", { level: 1, name: NAME, exact: true });
  await expect(winnie).toBeVisible();

  await ownerPage.getByRole("button", { name: "More Winnie options" }).click();
  await ownerPage.getByRole("menuitem", { name: "Delete Winnie" }).click();

  const dialog = ownerPage.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: `Delete ${NAME}?` })).toBeVisible();
  await expect(dialog).toContainText("This also deletes its 1 Challenge. This cannot be undone.");
  await hold(dialog.getByRole("button", { name: "Delete Winnie" }));

  await expect(dialog).toBeHidden();
  await expect(winnie).toHaveCount(0);
  await expect(ownerPage.getByRole("status").filter({ hasText: `Deleted ${NAME}.` })).toBeVisible();
  // No Winnie, no card; the Owner is welcomed again (#399), with the welcome's Create Winnie.
  await expect(ownerPage.getByRole("button", { name: "More Winnie options" })).toHaveCount(0);
  await expect(ownerPage.getByRole("region", { name: "Welcome, Test Owner!" })
    .getByRole("button", { name: "Create Winnie" })).toBeVisible();

  // It is gone on the server, not only on this page.
  await visit(ownerPage, "/");
  await expect(winnie).toHaveCount(0);
});
