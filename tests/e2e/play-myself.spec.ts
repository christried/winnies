import type { Page } from "@playwright/test";
import type { WinnieRow } from "../support/rows";
import { randomUUID } from "node:crypto";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, visit } from "./fixtures";
import { hold, holdHint, pressPastHold } from "./support/hold";
import { makeMyCopy, nameField, PLAY, playButton, promptOf, test } from "./support/play-myself";

// Play this myself! signed in (#489, frames 04a, 04b, 04f, 04g, 04h): the Shared View's header offers the button on a
// Winnie with Challenges, its prompt names no Owner, refuses a name as Create Winnie does, locks while copying and ends
// in "It's yours. Go win." The Copy is the Viewer's, in their own list.

const NAME = "Kitty vs. the world";

/**
 * Seeds the Owner's Winnie the Viewer copies: two Challenges, one Pinned, one with a Counter, and a run going on.
 * @param ownerPage the Owner's page
 * @returns the seeded Winnie
 */
async function seedSource(ownerPage: Page) {
  const winnie = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Elden Ring", spec: "Malenia, no summons" },
      { game: "Super Mario 64", spec: "All stars", target: 120 },
      { game: "Celeste" },
    ],
  });
  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[0]!}`, { pinned: true });
  await ownerRequest(ownerPage.request, "POST", `/api/challenges/${winnie.challengeIds[2]!}/timer`, { action: "start" });
  return winnie;
}

/**
 * Opens the prompt with the header's button and waits for the focus in the name field.
 * @param page the Viewer's page
 * @returns the prompt
 */
async function openPrompt(page: Page) {
  await playButton(page).click();
  const dialog = promptOf(page);
  await expect(nameField(dialog)).toBeFocused();
  return dialog;
}

test("the button shows on a Winnie with Challenges, and not on an empty Winnie or on Gone", async ({ page, ownerPage }) => {
  const full = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Celeste" },
    ],
  });
  const empty = await seedWinnie(ownerPage.request, { name: "Nothing yet" });

  await visit(page, `/shared/${full.shareSlug}`);
  const header = page.getByRole("banner");
  await expect(playButton(page)).toBeVisible();
  // After "View only", before Copy link
  await expect(header.getByRole("button")).toHaveText([PLAY, "Copy link", /.*/]);

  await visit(page, `/shared/${empty.shareSlug}`);
  await expect(page.getByRole("heading", { level: 1, name: "Nothing yet" })).toBeVisible();
  await expect(playButton(page)).toHaveCount(0);

  await visit(page, `/shared/${randomUUID()}`);
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByText("View only")).toHaveCount(0);
  await expect(playButton(page)).toHaveCount(0);
});

test("the prompt says what comes along, refuses a bad name as Create Winnie does, and Esc puts the focus back", async ({ viewerPage, ownerPage }) => {
  const winnie = await seedSource(ownerPage);
  await visit(viewerPage, `/shared/${winnie.shareSlug}`);

  const dialog = await openPrompt(viewerPage);

  await expect(dialog).toContainText(`Copy “${NAME}”`);
  await expect(dialog).not.toContainText(" by ");
  await expect(nameField(dialog)).toHaveValue(NAME);
  await expect(dialog.getByText("19 / 30")).toBeVisible();
  const keeps = dialog.getByRole("region", { name: "Comes with you" });
  await expect(keeps.getByRole("listitem")).toHaveText([
    /3 Challenges\s*Games and Win Conditions/,
    /Their order/,
    /1 Pin\s*Still on top/,
    /1 counter target\s*Like 0 \/ 120/,
  ]);
  await expect(dialog.getByRole("region", { name: "Starts fresh" }).getByRole("listitem")).toHaveText([
    /Every timer\s*Total and Challenges at 0:00/,
    /Counter counts\s*Back to 0, targets kept/,
    /Won states\s*Nothing is Won yet/,
  ]);
  await expect(dialog.getByText("The original never changes.")).toHaveCount(0);

  // 04f: too long, with the count over the limit
  const long = "Kitty vs. the world: the rematch edition";
  await nameField(dialog).fill(long);
  await expect(dialog.getByText("40 / 30")).toBeVisible();
  // A hold doesn't start on it (#509): the field says why, and letting go gives no hint.
  await pressPastHold(makeMyCopy(dialog));
  await expect(dialog.getByText("Keep it to 30 characters. This one has 40.")).toBeVisible();
  await expect(holdHint(dialog)).toBeHidden();
  // Empty
  await nameField(dialog).fill("   ");
  await nameField(dialog).press("Enter");
  await expect(makeMyCopy(dialog)).toBeFocused();
  await pressPastHold(makeMyCopy(dialog));
  await expect(dialog.getByText("Give your copy a name.")).toBeVisible();

  // The focus stays inside: Cancel, Make my copy and Close follow the field, and Tab comes round to it again
  await nameField(dialog).focus();
  for (let i = 0; i < 4; i++)
    await viewerPage.keyboard.press("Tab");
  await expect(nameField(dialog)).toBeFocused();

  await viewerPage.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(playButton(viewerPage)).toBeFocused();
  const list = await ownerRequest<{ id: string }[]>(viewerPage.request, "GET", "/api/winnies");
  expect(list).toEqual([]);
});

test("Make my copy locks the prompt while copying, then the Copy is the Viewer's and Keep watching stays on the Shared View", async ({ viewerPage, ownerPage }) => {
  const winnie = await seedSource(ownerPage);
  await visit(viewerPage, `/shared/${winnie.shareSlug}`);
  const dialog = await openPrompt(viewerPage);

  // The request waits until the locked state has been seen
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await viewerPage.route(`**/api/share/${winnie.shareSlug}/copy`, async (route) => {
    await held;
    await route.continue();
  });

  await nameField(dialog).fill("My rematch");
  await hold(makeMyCopy(dialog));

  // 04g
  await expect(dialog.getByRole("button", { name: "Copying…" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Close" })).toBeDisabled();
  await expect(nameField(dialog)).toHaveAttribute("readonly", "");
  await viewerPage.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  release();

  // 04h
  const ready = viewerPage.getByRole("dialog", { name: "It’s yours. Go win." });
  await expect(ready).toContainText(`Copied from “${NAME}”`);
  await expect(ready).toContainText("My rematch");
  await expect(ready).toContainText("It’s in your Workspace with 3 Challenges in the same order. Every timer is at 0:00, so it’s your run now.");
  await expect(ready.getByRole("link", { name: "Open my Winnie" })).toBeFocused();

  const list = await ownerRequest<{ id: string; name: string }[]>(viewerPage.request, "GET", "/api/winnies");
  expect(list.map(w => w.name)).toEqual(["My rematch"]);
  const copy = await ownerRequest<WinnieRow>(viewerPage.request, "GET", `/api/winnies/${list[0]!.id}`);
  expect(copy.challenges.map(c => [
    c.game,
    c.pinned,
    c.target,
    c.accumulatedSeconds,
  ])).toEqual([
    ["Elden Ring", true, 0, 0],
    ["Super Mario 64", false, 120, 0],
    ["Celeste", false, 0, 0],
  ]);

  await ready.getByRole("button", { name: "Keep watching" }).click();
  await expect(ready).toHaveCount(0);
  await expect(viewerPage).toHaveURL(new RegExp(`/shared/${winnie.shareSlug}$`));
  await expect(playButton(viewerPage)).toBeFocused();

  // Opened again, the prompt starts over with the original's name
  const again = await openPrompt(viewerPage);
  await expect(nameField(again)).toHaveValue(NAME);
});

// Hold-to-confirm (#509): Make my copy is held for a second; a click or Enter in the name field makes nothing.

test("a click on Make my copy makes no Copy and says to hold it, Enter in the field only moves the focus, and Space held copies", async ({ viewerPage, ownerPage }) => {
  const winnie = await seedSource(ownerPage);
  await visit(viewerPage, `/shared/${winnie.shareSlug}`);
  let sent = 0;
  await viewerPage.route(`**/api/share/${winnie.shareSlug}/copy`, async (route) => {
    sent++;
    await route.fallback();
  });
  const dialog = await openPrompt(viewerPage);
  const confirm = makeMyCopy(dialog);

  await confirm.click();
  await expect(holdHint(dialog)).toBeVisible();
  await nameField(dialog).press("Enter");
  await expect(confirm).toBeFocused();
  // A negative cannot be awaited: past the hold, a press that was going to copy has copied.
  await viewerPage.waitForTimeout(1500);
  expect(sent).toBe(0);
  await expect(dialog).toBeVisible();
  expect(await ownerRequest<{ id: string }[]>(viewerPage.request, "GET", "/api/winnies")).toEqual([]);

  await nameField(dialog).fill("Held rematch");
  await hold(confirm, "Space");
  const ready = viewerPage.getByRole("dialog", { name: "It’s yours. Go win." });
  await expect(ready).toContainText("Held rematch");
  expect(sent).toBe(1);
});

// "Open my Winnie" (#490): the Copy opens selected in a new tab of the Viewer's Workspace, the Shared View stays and
// says so in a toast, and 04h plays the card's jelly with C01's fountain from the button.

/**
 * Counts the particles the Shared View's layer receives from now on, however short-lived each one is.
 * @param page a page whose layer is rendered
 * @returns reads the count so far
 */
async function countParticles(page: Page): Promise<() => Promise<number>> {
  await page.evaluate(() => {
    const counter = window as unknown as { particles: number };
    counter.particles = 0;
    new MutationObserver((records) => {
      for (const record of records)
        counter.particles += record.addedNodes.length;
    }).observe(document.querySelector("[data-particle-layer]")!, { childList: true });
  });
  return () => page.evaluate(() => (window as unknown as { particles: number }).particles);
}

/**
 * Makes the Copy from the prompt and waits for 04h.
 * @param page the Viewer's page on the Shared View
 * @param name the Copy's name
 * @returns the ready prompt
 */
async function makeCopy(page: Page, name: string) {
  const dialog = await openPrompt(page);
  await nameField(dialog).fill(name);
  await hold(makeMyCopy(dialog));
  const ready = page.getByRole("dialog", { name: "It’s yours. Go win." });
  await expect(ready).toBeVisible();
  return ready;
}

test("Open my Winnie opens the Workspace in a new tab with the Copy selected, and the Shared View stays with a toast", async ({ viewerPage, ownerPage }) => {
  const winnie = await seedSource(ownerPage);
  // The Viewer's own Winnie is the one their Workspace selects today.
  await seedWinnie(viewerPage.request, { name: "Mine already" });
  await visit(viewerPage, "/");
  await expect(viewerPage.getByRole("heading", { level: 1, name: "Mine already" })).toBeVisible();

  await visit(viewerPage, `/shared/${winnie.shareSlug}`);
  const particles = await countParticles(viewerPage);
  const ready = await makeCopy(viewerPage, "My rematch");
  // 04h's celebration: C01's fountain on the Shared View is 28 pieces
  await expect.poll(particles).toBeGreaterThanOrEqual(28);

  const opened = viewerPage.context().waitForEvent("page");
  await ready.getByRole("link", { name: "Open my Winnie" }).click();
  const tab = await opened;

  await expect(viewerPage.getByRole("status").filter({ hasText: "Opening your Workspace in a new tab." })).toBeVisible();
  await expect(viewerPage).toHaveURL(new RegExp(`/shared/${winnie.shareSlug}$`));

  await expect(tab.getByRole("heading", { level: 1, name: "My rematch", exact: true })).toBeVisible();
  await expect(tab.getByText("0 / 3 won · 0%")).toBeVisible();
  // Once read, the address names no Winnie
  await expect(tab).toHaveURL(/\/$/);
  // The Copy stays the selection
  await visit(tab, "/");
  await expect(tab.getByRole("heading", { level: 1, name: "My rematch", exact: true })).toBeVisible();
});

test("with reduced motion, 04h shows at rest: no jelly and no fountain", async ({ viewerPage, ownerPage }) => {
  const winnie = await seedSource(ownerPage);
  await viewerPage.emulateMedia({ reducedMotion: "reduce" });
  await visit(viewerPage, `/shared/${winnie.shareSlug}`);
  const particles = await countParticles(viewerPage);
  const ready = await makeCopy(viewerPage, "Quiet rematch");

  // There is no event for "nothing happened": the fountain would start well inside this wait.
  await viewerPage.waitForTimeout(1000);
  expect(await particles()).toBe(0);
  expect(await ready.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
});

test("a Workspace address naming an unknown or another Owner's Winnie selects as today, and drops the Winnie", async ({ viewerPage, ownerPage }) => {
  const foreign = await seedSource(ownerPage);
  await seedWinnie(viewerPage.request, { name: "Older one" });
  await seedWinnie(viewerPage.request, { name: "Newest one" });

  for (const id of [
    foreign.id,
    randomUUID(),
    "not-an-id",
  ]) {
    // The rest of the address stays
    await visit(viewerPage, `/?winnie=${id}#top`);
    await expect(viewerPage.getByRole("heading", { level: 1, name: "Newest one", exact: true })).toBeVisible();
    await expect(viewerPage).toHaveURL(/\/#top$/);
    await expect(viewerPage.getByRole("status")).toHaveCount(0);
  }
});
