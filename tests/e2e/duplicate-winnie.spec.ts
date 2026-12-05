import type { Page } from "@playwright/test";
import type { QuotaRefusal } from "../../shared/types/quota";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { confirmDuplicate, copyNameField, duplicateConfirm, duplicateDialogOf } from "./support/duplicate-winnie";
import { hold, holdHint, pressPastHold } from "./support/hold";

// Duplicate Winnie from the Winnie's overflow menu (#413): the copy is selected, Not started, with the same Challenges,
// and a toast says so. Since #508 the menu opens the Duplicate dialog first, with the name prefilled; nothing is copied
// before its confirm. A Quota's refusal says which Quota inside the dialog, copies nothing and keeps the selection.

const NAME = "Kitty vs. the world";

/**
 * Chooses Duplicate Winnie in the summary's menu, which opens the Duplicate dialog.
 * @param page the Owner's page
 */
async function duplicateFromMenu(page: Page) {
  await page.getByRole("button", { name: "More Winnie options" }).click();
  await page.getByRole("menuitem", { name: "Duplicate Winnie" }).click();
}

test("Duplicate Winnie selects a copy that is Not started and says so", async ({ ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Elden Ring", spec: "Malenia, no summons" },
      { game: "Celeste" },
    ],
  });
  await ownerRequest(ownerPage.request, "POST", `/api/winnies/${winnie.id}/timer`, { action: "start" });
  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[1]!}`, { status: "won" });
  await visit(ownerPage, "/");
  await expect(ownerPage.getByText("1 / 2 won · 50%")).toBeVisible();

  await duplicateFromMenu(ownerPage);
  await expect(copyNameField(duplicateDialogOf(ownerPage))).toHaveValue(`${NAME} (copy)`);
  await confirmDuplicate(ownerPage);

  await expect(duplicateDialogOf(ownerPage)).toHaveCount(0);
  await expect(ownerPage.getByRole("status").filter({ hasText: "Duplicated. Fresh timers, same Challenges." })).toBeVisible();
  await expect(ownerPage.getByRole("heading", { level: 1, name: `${NAME} (copy)`, exact: true })).toBeVisible();
  await expect(ownerPage.getByText("0 / 2 won · 0%")).toBeVisible();
  // The tab title of a Not started Winnie has no timer.
  await expect.poll(() => ownerPage.title()).toBe(`${NAME} (copy) · Winnies`);
  await expect(ownerPage.getByRole("listitem")).toHaveText([/Elden Ring\s*Malenia, no summons/, /Celeste/]);
  await expect(ownerPage.getByRole("button", { name: "Start Winnie" })).toBeVisible();

  // The copy stays selected after a reload, and the original is still there.
  await visit(ownerPage, "/");
  await expect(ownerPage.getByRole("heading", { level: 1, name: `${NAME} (copy)`, exact: true })).toBeVisible();
  await ownerPage.getByRole("button", { name: `Switch Winnie, ${NAME} (copy)` }).click();
  await expect(ownerPage.getByRole("menu").getByRole("menuitem", {
    name: new RegExp(`^${NAME}`),
  })).toHaveCount(2);
});

test("the menu's Duplicate opens the dialog and makes no Copy, and Cancel and Esc close it with nothing made", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Celeste" },
    ],
  });
  await visit(ownerPage, "/");

  await duplicateFromMenu(ownerPage);
  const dialog = duplicateDialogOf(ownerPage);
  await expect(dialog).toContainText(`Copy “${NAME}”`);
  await expect(copyNameField(dialog)).toBeFocused();
  await expect(copyNameField(dialog)).toHaveValue(`${NAME} (copy)`);
  await expect(dialog.getByRole("region", { name: "Comes with you" })).toContainText("1 Challenge");
  await expect(dialog.getByText("The original never changes.")).toHaveCount(0);

  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
  // The focus is back on the menu's trigger, which opened it.
  await expect(ownerPage.getByRole("button", { name: "More Winnie options" })).toBeFocused();

  await duplicateFromMenu(ownerPage);
  await expect(copyNameField(dialog)).toBeFocused();
  await ownerPage.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  const winnies = await ownerRequest<{ name: string }[]>(ownerPage.request, "GET", "/api/winnies");
  expect(winnies.map(w => w.name)).toEqual([NAME]);
  await expect(ownerPage.getByRole("heading", { level: 1, name: NAME, exact: true })).toBeVisible();
});

// Hold-to-confirm (#509): the confirm is held for a second; a click, Enter in the field or a refused name makes nothing.

/**
 * Counts the requests that would make a Copy, from now on.
 * @param page the Owner's page
 * @returns reads the count so far
 */
async function countDuplicates(page: Page) {
  let sent = 0;
  await page.route("**/api/winnies/*/duplicate", async (route) => {
    sent++;
    await route.fallback();
  });
  return () => sent;
}

test("a click on Duplicate makes no Copy and says to hold it, and Enter in the field only moves the focus to it", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Celeste" },
    ],
  });
  await visit(ownerPage, "/");
  const sent = await countDuplicates(ownerPage);

  await duplicateFromMenu(ownerPage);
  const dialog = duplicateDialogOf(ownerPage);
  const confirm = duplicateConfirm(dialog);
  await expect(copyNameField(dialog)).toBeFocused();

  await copyNameField(dialog).press("Enter");
  await expect(confirm).toBeFocused();

  await confirm.click();
  await expect(holdHint(dialog)).toBeVisible();
  // A negative cannot be awaited: past the hold, a click that was going to copy has copied.
  await ownerPage.waitForTimeout(1500);
  expect(sent()).toBe(0);
  await expect(dialog).toBeVisible();
  const winnies = await ownerRequest<{ name: string }[]>(ownerPage.request, "GET", "/api/winnies");
  expect(winnies.map(w => w.name)).toEqual([NAME]);
});

test("with an empty or too long name a hold doesn't start and the field's error shows", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Celeste" },
    ],
  });
  await visit(ownerPage, "/");
  const sent = await countDuplicates(ownerPage);

  await duplicateFromMenu(ownerPage);
  const dialog = duplicateDialogOf(ownerPage);
  await copyNameField(dialog).fill("   ");
  await pressPastHold(duplicateConfirm(dialog));
  await expect(dialog.getByText("Give your copy a name.")).toBeVisible();
  // No hold started, so letting go gives no hint.
  await expect(holdHint(dialog)).toBeHidden();

  await copyNameField(dialog).fill("Kitty vs. the world: the rematch edition");
  await pressPastHold(duplicateConfirm(dialog));
  await expect(dialog.getByText("Keep it to 30 characters. This one has 40.")).toBeVisible();
  expect(sent()).toBe(0);
  await expect(dialog).toBeVisible();
});

test("holding Duplicate with Enter or Space makes the Copy", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Celeste" },
    ],
  });
  await visit(ownerPage, "/");

  await duplicateFromMenu(ownerPage);
  const dialog = duplicateDialogOf(ownerPage);
  await copyNameField(dialog).fill("Keyboard rematch");
  // Enter in the field takes the focus to the confirm, and the same key held there confirms.
  await copyNameField(dialog).press("Enter");
  await hold(duplicateConfirm(dialog), "Enter");
  await expect(dialog).toHaveCount(0);
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Keyboard rematch", exact: true })).toBeVisible();

  await duplicateFromMenu(ownerPage);
  await copyNameField(dialog).fill("Space rematch");
  await hold(duplicateConfirm(dialog), "Space");
  await expect(dialog).toHaveCount(0);
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Space rematch", exact: true })).toBeVisible();
});

test("a typed name makes the Copy under that name, selected", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Celeste" },
    ],
  });
  await visit(ownerPage, "/");

  await duplicateFromMenu(ownerPage);
  await confirmDuplicate(ownerPage, "Rematch night");

  await expect(ownerPage.getByRole("status").filter({ hasText: "Duplicated. Fresh timers, same Challenges." })).toBeVisible();
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Rematch night", exact: true })).toBeVisible();
  const winnies = await ownerRequest<{ name: string }[]>(ownerPage.request, "GET", "/api/winnies");
  expect(winnies.map(w => w.name).sort()).toEqual([NAME, "Rematch night"]);
});

test("a failed request offers Try again with the typed name kept", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Celeste" },
    ],
  });
  await ownerPage.route("**/api/winnies/*/duplicate", route => route.fulfill({
    status: 500,
    json: { statusCode: 500, statusMessage: "Server Error" },
  }), { times: 1 });
  await visit(ownerPage, "/");

  await duplicateFromMenu(ownerPage);
  await confirmDuplicate(ownerPage, "Rematch night");

  const dialog = duplicateDialogOf(ownerPage);
  await expect(dialog.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(copyNameField(dialog)).toHaveValue("Rematch night");
  // Try again makes the Copy, so it is held too.
  await hold(dialog.getByRole("button", { name: "Try again, hold to confirm" }));

  await expect(dialog).toHaveCount(0);
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Rematch night", exact: true })).toBeVisible();
});

test("the Winnie Quota refuses with its wait, and the selection stays", async ({ ownerPage }) => {
  // Ten Winnies are the day's Winnie Quota; the newest is the one shown.
  for (let i = 1; i < 10; i++)
    await seedWinnie(ownerPage.request, { name: `Older ${i}` });
  await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Celeste" },
    ],
  });
  await visit(ownerPage, "/");

  await duplicateFromMenu(ownerPage);
  await confirmDuplicate(ownerPage);

  const refused = ownerPage.getByRole("dialog", { name: "That’s 10 for today" });
  await expect(refused)
    .toContainText(/Couldn’t duplicate Kitty vs\. the world, so nothing was copied\. You can create 10 Winnies per day\.\s*Try again in (24 h|23 h \d+ min)\./);
  await refused.getByRole("button", { name: "Got it" }).click();
  await expect(refused).toHaveCount(0);
  await expect(ownerPage.getByRole("heading", { level: 1, name: NAME, exact: true })).toBeVisible();
  await expect(ownerPage.getByRole("heading", { level: 1, name: `${NAME} (copy)` })).toHaveCount(0);
});

test("the Challenge Quota refuses with how many are left, and the selection stays", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Elden Ring" },
      { game: "Celeste" },
      { game: "Hades" },
    ],
  });
  // Reaching the Challenge Quota takes 200 creations; the server's refusal is pinned in the API tests, so the page gets it
  // as the server words it.
  const refusal: QuotaRefusal = {
    message: "You can add 200 Challenges per day.",
    reason: "challenge-quota",
    limit: 200,
    left: 2,
    asked: 3,
    retryAt: new Date(Date.now() + 60 * 60_000).toISOString(),
  };
  await ownerPage.route("**/api/winnies/*/duplicate", route => route.fulfill({
    status: 429,
    json: {
      statusCode: 429,
      statusMessage: refusal.message,
      message: refusal.message,
      data: refusal,
    },
  }));
  await visit(ownerPage, "/");

  await duplicateFromMenu(ownerPage);
  await confirmDuplicate(ownerPage);

  await expect(ownerPage.getByRole("dialog", { name: "Not enough Challenges left today" }))
    .toContainText(/Couldn’t duplicate Kitty vs\. the world, so nothing was copied\.\s*It has 3 Challenges, and you have 2 of today’s 200 left\./);
  await expect(ownerPage.getByRole("heading", { level: 1, name: NAME, exact: true })).toBeVisible();
});
