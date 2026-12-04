import type { Page } from "@playwright/test";
import type { QuotaRefusal } from "../../shared/types/quota";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// Duplicate Winnie from the Winnie's overflow menu (#413): the copy is selected, Not started, with the same Challenges,
// and a toast says so. A Quota's refusal says which Quota in an error toast, copies nothing and keeps the selection.

const NAME = "Kitty vs. the world";

/**
 * Chooses Duplicate Winnie in the summary's menu.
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

  await expect(ownerPage.getByRole("alert").filter({ hasText: `Couldn’t duplicate ${NAME}.` }))
    .toContainText(/Couldn’t duplicate Kitty vs\. the world\. You can create 10 Winnies per day\. Try again in (24 h|23 h \d+ min)\./);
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

  await expect(ownerPage.getByRole("alert").filter({ hasText: `Couldn’t duplicate ${NAME}.` }))
    .toContainText(`Couldn’t duplicate ${NAME}. It has 3 Challenges, and you have 2 of today’s 200 left.`);
  await expect(ownerPage.getByRole("heading", { level: 1, name: NAME, exact: true })).toBeVisible();
});
