import type { Locator, Page } from "@playwright/test";
import type { QuotaRefusal } from "../../shared/types/quota";
import { signInAsOwner } from "../support/owner";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { test as base, expect, visit } from "./fixtures";

// Play this myself! when no Copy is made (#491, frame 04i): a Quota's refusal in the prompt with its relative wait or the
// Challenges left, a Winnie deleted or emptied while the prompt was open, and a failed request with Try again. Each
// outcome is said in the prompt's own live region, and the Viewer's list stays as it was.

const NAME = "Kitty vs. the world";
const PLAY = "Play this myself!";

const test = base.extend<{ viewerPage: Page }>({
  // A Viewer signed in as an Owner of their own, beside the Owner of the Winnie (`ownerPage`).
  viewerPage: async ({ browser, clientAddress }, use) => {
    const viewer = await signInAsOwner();
    const context = await browser.newContext({ extraHTTPHeaders: clientAddress });
    await context.addCookies(viewer.cookies);
    await use(await context.newPage());
    await context.close();
  },
});

const playButton = (page: Page) => page.getByRole("banner").getByRole("button", { name: PLAY });
const nameField = (dialog: Locator) => dialog.getByRole("textbox", { name: "Name your copy" });
const announcer = (dialog: Locator) => dialog.getByRole("status");
// The words on the card, not the live region's copy of them
const shown = (dialog: Locator, text: string) => dialog.getByText(text).and(dialog.locator(":not([role=status])"));

/**
 * Seeds the Owner's Winnie with three Challenges and opens the Viewer's prompt on its Shared View.
 * @param viewerPage the Viewer's page
 * @param ownerPage the Owner's page
 * @returns the seeded Winnie and the open prompt
 */
async function openPrompt(viewerPage: Page, ownerPage: Page) {
  const winnie = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Elden Ring" },
      { game: "Celeste" },
      { game: "Hades" },
    ],
  });
  await visit(viewerPage, `/shared/${winnie.shareSlug}`);
  await playButton(viewerPage).click();
  const dialog = viewerPage.getByRole("dialog", { name: PLAY });
  await expect(nameField(dialog)).toBeFocused();
  return { winnie, dialog };
}

/**
 * The names of the Viewer's own Winnies.
 * @param viewerPage the Viewer's page
 * @returns the names, newest first
 */
async function viewerWinnies(viewerPage: Page) {
  const list = await ownerRequest<{ name: string }[]>(viewerPage.request, "GET", "/api/winnies");
  return list.map(w => w.name);
}

test("the Winnie Quota refuses in 04i with its wait, and Keep watching closes it", async ({ viewerPage, ownerPage }) => {
  // The Viewer has made today's ten Winnies
  for (let i = 1; i <= 10; i++)
    await seedWinnie(viewerPage.request, { name: `Mine ${i}` });
  const { dialog: prompt } = await openPrompt(viewerPage, ownerPage);

  await prompt.getByRole("button", { name: "Make my copy" }).click();

  const refused = viewerPage.getByRole("dialog", { name: "That’s 10 for today" });
  await expect(refused).toContainText(`Copy “${NAME}”`);
  await expect(refused).toContainText(/You can create 10 Winnies per day\.\s*Try again in (24 h|23 h \d+ min)\./);
  await expect(refused).not.toContainText("midnight");
  await expect(nameField(refused)).toHaveCount(0);
  await expect(announcer(refused)).toHaveText(/^That’s 10 for today\. You can create 10 Winnies per day\. Try again in /);
  const workspace = refused.getByRole("link", { name: "Go to my Workspace" });
  await expect(workspace).toHaveAttribute("href", "/");
  await expect(workspace).toHaveAttribute("target", "_blank");
  const keepWatching = refused.getByRole("button", { name: "Keep watching" });
  await expect(keepWatching).toBeFocused();

  await viewerPage.keyboard.press("Enter");
  await expect(refused).toHaveCount(0);
  await expect(playButton(viewerPage)).toBeFocused();
  expect(await viewerWinnies(viewerPage)).toHaveLength(10);
});

test("the Challenge Quota refuses in its own 04i, and Go to my Workspace opens the Workspace in a new tab", async ({ viewerPage, ownerPage }) => {
  // Reaching the Challenge Quota takes 200 creations; the server's refusal is pinned in the API tests. It tried to
  // copy five Challenges: two more than the three the page last showed.
  const refusal: QuotaRefusal = {
    message: "You can add 200 Challenges per day.",
    reason: "challenge-quota",
    limit: 200,
    left: 2,
    asked: 5,
    retryAt: new Date(Date.now() + 60 * 60_000).toISOString(),
  };
  await viewerPage.route("**/api/share/*/copy", route => route.fulfill({
    status: 429,
    json: {
      statusCode: 429,
      statusMessage: refusal.message,
      message: refusal.message,
      data: refusal,
    },
  }));
  const { dialog: prompt } = await openPrompt(viewerPage, ownerPage);

  await nameField(prompt).press("Enter");

  const refused = viewerPage.getByRole("dialog", { name: "Not enough Challenges left today" });
  await expect(refused).toContainText("You can add 200 Challenges per day.");
  await expect(refused).toContainText("It has 5 Challenges, and you have 2 of today’s 200 left.");
  await expect(refused).not.toContainText("midnight");
  await expect(announcer(refused)).toHaveText("Not enough Challenges left today. You can add 200 Challenges per day. It has 5 Challenges, and you have 2 of today’s 200 left.");

  const opened = viewerPage.context().waitForEvent("page");
  await refused.getByRole("link", { name: "Go to my Workspace" }).click();
  const tab = await opened;
  await tab.waitForLoadState();
  expect(new URL(tab.url()).pathname).toBe("/");
  await expect(refused).toBeVisible();
});

test("a Winnie deleted while the prompt was open copies nothing, and the page shows Gone with its next poll", async ({ viewerPage, ownerPage }) => {
  test.setTimeout(60_000);
  const { winnie, dialog: prompt } = await openPrompt(viewerPage, ownerPage);
  await ownerRequest(ownerPage.request, "DELETE", `/api/winnies/${winnie.id}`);

  await prompt.getByRole("button", { name: "Make my copy" }).click();

  const message = "That Winnie no longer exists, so nothing was copied.";
  await expect(shown(prompt, message)).toBeVisible();
  await expect(announcer(prompt)).toHaveText(message);
  await expect(nameField(prompt)).toHaveCount(0);
  await expect(prompt.getByRole("button", { name: "Make my copy" })).toHaveCount(0);
  await expect(prompt.getByRole("button", { name: "Keep watching" })).toBeFocused();
  expect(await viewerWinnies(viewerPage)).toEqual([]);

  await prompt.getByRole("button", { name: "Keep watching" }).click();
  await expect(prompt).toHaveCount(0);
  await expect(viewerPage.getByRole("region", { name: "This Winnie doesn’t exist. Does it? Did it?" }))
    .toBeVisible({ timeout: 10_000 });
});

test("a Winnie emptied of its Challenges while the prompt was open copies nothing", async ({ viewerPage, ownerPage }) => {
  const { winnie, dialog: prompt } = await openPrompt(viewerPage, ownerPage);
  for (const id of winnie.challengeIds)
    await ownerRequest(ownerPage.request, "DELETE", `/api/challenges/${id}`);

  await prompt.getByRole("button", { name: "Make my copy" }).click();

  const message = "That Winnie has no Challenges left to copy, so nothing was copied.";
  await expect(shown(prompt, message)).toBeVisible();
  await expect(announcer(prompt)).toHaveText(message);
  await expect(prompt.getByRole("button", { name: "Keep watching" })).toBeFocused();
  expect(await viewerWinnies(viewerPage)).toEqual([]);
});

test("a failed request says so and Try again copies with the typed name", async ({ viewerPage, ownerPage }) => {
  // The first request gets no answer, the second a server error, the third goes through
  let requests = 0;
  await viewerPage.route("**/api/share/*/copy", async (route) => {
    requests++;
    if (requests === 1) {
      await route.abort("internetdisconnected");
    }
    else if (requests === 2) {
      await route.fulfill({
        status: 500,
        json: { statusCode: 500, message: "Server Error" },
      });
    }
    else {
      await route.continue();
    }
  });
  const { dialog: prompt } = await openPrompt(viewerPage, ownerPage);
  await nameField(prompt).fill("My rematch");
  await prompt.getByRole("button", { name: "Make my copy" }).click();

  const offline = "Couldn’t reach winnies, so nothing was copied. Check your connection and try again.";
  await expect(shown(prompt, offline)).toBeVisible();
  await expect(announcer(prompt)).toHaveText(offline);
  await expect(nameField(prompt)).toHaveValue("My rematch");
  const retry = prompt.getByRole("button", { name: "Try again" });
  await expect(retry).toBeVisible();
  await expect(prompt.getByRole("button", { name: "Make my copy" })).toHaveCount(0);

  await retry.click();
  const failed = "Something went wrong on our side, so nothing was copied. Please try again.";
  await expect(shown(prompt, failed)).toBeVisible();
  await expect(announcer(prompt)).toHaveText(failed);
  await expect(nameField(prompt)).toHaveValue("My rematch");
  expect(await viewerWinnies(viewerPage)).toEqual([]);

  await retry.click();
  const ready = viewerPage.getByRole("dialog", { name: "It’s yours. Go win." });
  await expect(ready).toContainText("My rematch");
  await expect(announcer(ready)).toContainText("It’s yours. Go win.");
  expect(await viewerWinnies(viewerPage)).toEqual(["My rematch"]);
});
