import type { Page } from "@playwright/test";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { overlayPath, sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";

// What the surface clock must keep doing for an Owner and a Viewer, pinned on the old clocks first (#304, ADR-0001:
// behaviour stays): a Winnie refreshed on return, a tab title that counts, a Viewer's timers that tick. The one
// intended change, row timers that now keep counting in a hidden tab, is never asserted here.

const NAME = "Clock swap Winnie";
// A started Challenge Timer reads `H:MM:SS` on every surface, under an hour too.
const TIME_TEXT = /^\d{1,2}:\d{2}:\d{2}$/;
// A running Winnie's tab title (#426): `▶ mm:ss · <winnie>`, or `▶ h:mm:ss · <winnie>` from an hour on.
const RUNNING_TITLE = /^▶ \d+:\d{2}(:\d{2})? · /;

async function startTimer(page: Page, challengeId: string) {
  await ownerRequest(page.request, "POST", `/api/challenges/${challengeId}/timer`, { action: "start" });
}

// Headless Chromium has no hidden state to enter, so the tab is made to say it is hidden, and to come back.
async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((value) => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => value,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
}

test("the Workspace shows a Challenge started elsewhere once the window is focused again", async ({ ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await visit(ownerPage, "/");
  const row = ownerPage.getByRole("listitem").filter({ hasText: "Speedrun" });
  await expect(row.getByRole("button", { name: "Start, Speedrun" })).toBeVisible();

  // The page does not know about this start.
  await startTimer(ownerPage, winnie.challengeIds[0]!);
  await ownerPage.evaluate(() => window.dispatchEvent(new Event("focus")));

  await expect(row.getByRole("button", { name: "Pause, Speedrun" })).toBeVisible();
  await expect(ownerPage.locator("[data-hero]").getByRole("timer", { name: "Total Timer" })).toHaveText(/, running$/);
});

test("the Workspace shows a Challenge started elsewhere once the tab is visible again", async ({ ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await visit(ownerPage, "/");
  const row = ownerPage.getByRole("listitem").filter({ hasText: "Speedrun" });
  await expect(row.getByRole("button", { name: "Start, Speedrun" })).toBeVisible();

  // Away first, so coming back is a return.
  await setHidden(ownerPage, true);
  await startTimer(ownerPage, winnie.challengeIds[0]!);
  await setHidden(ownerPage, false);

  await expect(row.getByRole("button", { name: "Pause, Speedrun" })).toBeVisible();
  await expect(ownerPage.locator("[data-hero]").getByRole("timer", { name: "Total Timer" })).toHaveText(/, running$/);
});

test("an Owner's Shared View still asks for their current Winnie when the window is focused", async ({ ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  // Opening the Workspace makes this Winnie the current one (the cookie `winnies:current-id`).
  await visit(ownerPage, "/");
  await expect(ownerPage.getByRole("button", { name: "Start, Speedrun" })).toBeVisible();
  await visit(ownerPage, sharePath(winnie));
  await expect(ownerPage.getByText("View only")).toBeVisible();

  const refresh = ownerPage.waitForRequest(request => request.method() === "GET"
    && new URL(request.url()).pathname === `/api/winnies/${winnie.id}`);
  await ownerPage.evaluate(() => window.dispatchEvent(new Event("focus")));
  await refresh;
});

test("the tab title counts a running Winnie", async ({ ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await startTimer(ownerPage, winnie.challengeIds[0]!);
  await visit(ownerPage, "/");

  await expect.poll(() => ownerPage.title()).toMatch(RUNNING_TITLE);
  const first = await ownerPage.title();
  await expect.poll(() => ownerPage.title(), { timeout: 10_000 }).not.toBe(first);
});

test("the tab title keeps counting while the tab is hidden", async ({ ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await startTimer(ownerPage, winnie.challengeIds[0]!);
  await visit(ownerPage, "/");
  await expect.poll(() => ownerPage.title()).toMatch(RUNNING_TITLE);

  await setHidden(ownerPage, true);
  const first = await ownerPage.title();
  await expect.poll(() => ownerPage.title(), { timeout: 10_000 }).not.toBe(first);
});

test("a Viewer's row timer ticks on the Shared View", async ({ page, ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await startTimer(ownerPage, winnie.challengeIds[0]!);
  await visit(page, sharePath(winnie));

  const time = page.getByRole("listitem").getByText(TIME_TEXT);
  await expect(time).toBeVisible();
  const first = await time.textContent();
  await expect(time).not.toHaveText(first ?? "", { timeout: 10_000 });
});

test("a Streamer's row timer ticks on the Overlay", async ({ page, ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await startTimer(ownerPage, winnie.challengeIds[0]!);
  await visit(page, overlayPath(winnie));

  // The corner card's row timer (#447) draws its time in fixed slots, beside a spoken value for screen readers.
  const time = page.getByRole("listitem").getByRole("timer", { name: "Challenge Timer, Speedrun" }).locator("[data-digits]");
  await expect(time).toHaveText(TIME_TEXT);
  const first = await time.textContent();
  await expect(time).not.toHaveText(first ?? "", { timeout: 10_000 });
});
