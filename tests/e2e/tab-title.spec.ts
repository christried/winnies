import type { Page } from "@playwright/test";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { saveToAccount } from "./support/preference";

// The Workspace's tab title and favicon read the selected Winnie's state (#176, #426). The state is changed through
// the API and picked up by the refresh on return (a window focus), so this spec pins the tab, not the controls.

const FIRST = "Tab title Winnie";
const SECOND = "Second tab title Winnie";

async function winnieTimer(page: Page, winnieId: string, action: "start" | "stop") {
  await ownerRequest(page.request, "POST", `/api/winnies/${winnieId}/timer`, { action });
}

async function comeBack(page: Page) {
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
}

function favicon(page: Page) {
  return page.locator("link[rel=icon]").getAttribute("href");
}

test("the tab title reads each Winnie state of the selected Winnie", async ({ ownerPage }) => {
  await visit(ownerPage, "/");
  await expect.poll(() => ownerPage.title()).toBe("Winnies");

  const winnie = await seedWinnie(ownerPage.request, {
    name: FIRST,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await visit(ownerPage, "/");
  await expect.poll(() => ownerPage.title()).toBe(`${FIRST} · Winnies`);

  await winnieTimer(ownerPage, winnie.id, "start");
  await comeBack(ownerPage);
  await expect.poll(() => ownerPage.title()).toMatch(new RegExp(`^▶ \\d{2}:\\d{2} · ${FIRST}$`));
  const running = await ownerPage.title();
  await expect.poll(() => ownerPage.title(), { timeout: 10_000 }).not.toBe(running);

  await winnieTimer(ownerPage, winnie.id, "stop");
  await comeBack(ownerPage);
  await expect.poll(() => ownerPage.title()).toMatch(new RegExp(`^❚❚ \\d{2}:\\d{2} · ${FIRST}$`));

  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[0]!}`, { status: "won" });
  await comeBack(ownerPage);
  await expect.poll(() => ownerPage.title()).toBe(`✿ Complete · ${FIRST}`);

  // The picker lists the Winnies of the load, so the second one needs a reload; the selected one stays.
  await seedWinnie(ownerPage.request, { name: SECOND });
  await visit(ownerPage, "/");
  await expect.poll(() => ownerPage.title()).toBe(`✿ Complete · ${FIRST}`);
  await ownerPage.getByRole("button", { name: `Switch Winnie, ${FIRST}` }).click();
  await ownerPage.getByRole("menu").getByRole("menuitem", {
    name: new RegExp(SECOND),
  }).click();
  await expect.poll(() => ownerPage.title()).toBe(`${SECOND} · Winnies`);
});

test("the Running favicon draws a ticking ring, and a static dot with Reduce motion on", async ({ ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: FIRST,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await visit(ownerPage, "/");
  await expect.poll(() => favicon(ownerPage)).toBe("/favicon.svg");

  await winnieTimer(ownerPage, winnie.id, "start");
  await comeBack(ownerPage);
  await expect.poll(() => favicon(ownerPage)).toMatch(/^data:image\/svg\+xml,/);
  const ring = await favicon(ownerPage);
  await expect.poll(() => favicon(ownerPage), { timeout: 10_000 }).not.toBe(ring);

  await saveToAccount(ownerPage, { reduceMotion: true });
  await visit(ownerPage, "/");
  await expect.poll(() => favicon(ownerPage)).toBe("/favicon-reduced-running.svg");
  await expect.poll(() => ownerPage.title()).toMatch(new RegExp(`^▶ \\d{2}:\\d{2} · ${FIRST}$`));
});
