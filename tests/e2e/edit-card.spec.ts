import type { Page } from "@playwright/test";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// The edit card in the built app (#419): a click on the game and the menu's Edit and Add counter open it, Save is the
// one write of all three fields (#411), and a failed save leaves it open. The card's look, its refusals and one card at a
// time are pinned in its stories (`stories/run/edit-card.stories.ts`), the form's rules in its unit test.

/**
 * Counts the writes the page sends about Challenges, by route.
 * @param page the Owner's page
 * @returns the edits (`PATCH /api/challenges/:id`) and the Counter writes (`PATCH /api/challenges/:id/counter`) so far
 */
function challengeWrites(page: Page) {
  const writes = { edits: 0, counter: 0 };
  page.on("request", (request) => {
    if (request.method() !== "PATCH")
      return;
    const path = new URL(request.url()).pathname;
    if (/^\/api\/challenges\/[^/]+$/.test(path))
      writes.edits += 1;
    else if (/^\/api\/challenges\/[^/]+\/counter$/.test(path))
      writes.counter += 1;
  });
  return writes;
}

test("a click on the game opens the card, and Save stores game, Win Condition and Target in one request", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Edit card Winnie",
    challenges: [
      { game: "Celeste", spec: "Farewell" },
      { game: "Hades" },
    ],
  });
  await visit(ownerPage, "/");
  const writes = challengeWrites(ownerPage);

  await ownerPage.locator("li [data-name]", { hasText: "Celeste" }).click();
  const card = ownerPage.getByRole("group", { name: "Edit Challenge" });
  const game = card.getByRole("combobox", { name: "Game" });
  await expect(game).toBeFocused();
  await expect(card.getByRole("combobox", { name: "Win Condition (optional)" })).toHaveValue("Farewell");

  await game.fill("Celeste B-Sides");
  await card.getByRole("combobox", { name: "Win Condition (optional)" }).fill("Every cassette");
  await card.getByRole("spinbutton", { name: "Target" }).fill("8");
  await game.press("Enter");

  await expect(card).toHaveCount(0);
  await expect(ownerPage.locator("li [data-name]")).toHaveText(["Celeste B-Sides", "Hades"]);
  await expect(ownerPage.getByText("Every cassette")).toBeVisible();
  await expect(ownerPage.getByRole("textbox", { name: "Celeste B-Sides count" })).toHaveValue("0");
  expect(writes).toEqual({ edits: 1, counter: 0 });

  await visit(ownerPage, "/");
  await expect(ownerPage.locator("li [data-name]")).toHaveText(["Celeste B-Sides", "Hades"]);
  await expect(ownerPage.getByText("Every cassette")).toBeVisible();
  await expect(ownerPage.getByRole("textbox", { name: "Celeste B-Sides count" })).toHaveValue("0");
});

test("Add counter opens the card on an empty Target, and a Target lowered to the count wins the Challenge", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Add counter Winnie",
    challenges: [
      { game: "Hades" },
      { game: "Celeste" },
    ],
  });
  await visit(ownerPage, "/");

  // Add counter sets no Target of its own: the card asks for one.
  await ownerPage.getByRole("button", { name: "More options for Hades" }).click();
  await ownerPage.getByRole("menuitem", { name: "Add counter" }).click();
  const card = ownerPage.getByRole("group", { name: "Edit Challenge" });
  const target = card.getByRole("spinbutton", { name: "Target" });
  await expect(target).toBeFocused();
  await expect(target).toHaveValue("");
  await target.fill("5");
  await card.getByRole("button", { name: "Save" }).click();
  await expect(card).toHaveCount(0);
  const count = ownerPage.getByRole("textbox", { name: "Hades count" });
  await expect(count).toHaveValue("0");

  // Two up, then the Target lowered to 2: the Challenge is Won, here and after a reload. The Counter saves once it rests.
  const counted = ownerPage.waitForResponse(response => /\/api\/challenges\/[^/]+\/counter$/.test(response.url())
    && response.request().postDataJSON()?.count === 2);
  await ownerPage.getByRole("button", { name: "Increase Hades" }).click();
  await ownerPage.getByRole("button", { name: "Increase Hades" }).click();
  await expect(count).toHaveValue("2");
  await counted;

  await ownerPage.getByRole("button", { name: "More options for Hades" }).click();
  await ownerPage.getByRole("menuitem", { name: "Edit" }).click();
  await target.fill("2");
  await target.press("Enter");
  await expect(card).toHaveCount(0);
  await expect(ownerPage.getByRole("switch", { name: "Won · undo, Hades" })).toBeVisible();
  await visit(ownerPage, "/");
  await expect(ownerPage.getByRole("switch", { name: "Won · undo, Hades" })).toBeVisible();
});

test("a failed save keeps the card open with what was typed, and nothing is stored", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Failed save Winnie",
    challenges: [
      { game: "Hades", spec: "Heat 16" },
    ],
  });
  await visit(ownerPage, "/");

  await ownerPage.route(/\/api\/challenges\/[^/]+$/, route => route.request().method() === "PATCH"
    ? route.fulfill({
        status: 500,
        json: { statusCode: 500, message: "Server error" },
      })
    : route.fallback());

  await ownerPage.locator("li [data-name]", { hasText: "Hades" }).click();
  const card = ownerPage.getByRole("group", { name: "Edit Challenge" });
  const spec = card.getByRole("combobox", { name: "Win Condition (optional)" });
  await spec.fill("Heat 32");
  await card.getByRole("button", { name: "Save" }).click();

  await expect(ownerPage.getByRole("region", { name: "Notifications" }).getByRole("alert")).toBeVisible();
  await expect(card).toBeVisible();
  await expect(spec).toHaveValue("Heat 32");

  await ownerPage.unroute(/\/api\/challenges\/[^/]+$/);
  await visit(ownerPage, "/");
  await expect(ownerPage.getByText("Heat 16")).toBeVisible();
});

test("an info icon on the card shows the clay help cursor", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Help cursor Winnie",
    challenges: [
      { game: "Celeste" },
    ],
  });
  await visit(ownerPage, "/");

  await ownerPage.locator("li [data-name]", { hasText: "Celeste" }).click();
  const card = ownerPage.getByRole("group", { name: "Edit Challenge" });
  await expect(card.getByRole("button", { name: /^About / }).first()).toHaveCSS("cursor", /cursor-help\.png/);
});
