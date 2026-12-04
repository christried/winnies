import type { Page } from "@playwright/test";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { saveToAccount } from "./support/preference";

// The Workspace's tab title and favicon read the selected Winnie's state (#176, #426). The state is changed through
// the API and picked up by the refresh on return (a window focus), so this spec pins the tab, not the controls.
// The Shared View's (#444) reads the same state off the poll's snapshot: a signed-out Viewer's `page` watches while the
// Owner acts through the API, and the poll brings each change within its cadence.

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

// A change made through the API reaches the Shared View with the next poll (5 s, 5 s more for the requests).
const POLL_WAIT = { timeout: 10_000 };

test("the Shared View's tab title reads each Winnie state, a rename and Gone", async ({ page, ownerPage }) => {
  test.setTimeout(90_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: FIRST,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await visit(page, `/shared/${winnie.shareSlug}`);
  await expect.poll(() => page.title()).toBe(`${FIRST} · Winnies`);

  await winnieTimer(ownerPage, winnie.id, "start");
  await expect.poll(() => page.title(), POLL_WAIT).toMatch(new RegExp(`^▶ \\d{2}:\\d{2} · ${FIRST}$`));
  const running = await page.title();
  await expect.poll(() => page.title(), { timeout: 5_000 }).not.toBe(running);

  await ownerPage.waitForTimeout(1500);
  await winnieTimer(ownerPage, winnie.id, "stop");
  await expect.poll(() => page.title(), POLL_WAIT).toMatch(new RegExp(`^❚❚ \\d{2}:\\d{2} · ${FIRST}$`));

  await ownerRequest(ownerPage.request, "PATCH", `/api/winnies/${winnie.id}`, { name: SECOND });
  await expect.poll(() => page.title(), POLL_WAIT).toMatch(new RegExp(`^❚❚ \\d{2}:\\d{2} · ${SECOND}$`));

  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[0]!}`, { status: "won" });
  await expect.poll(() => page.title(), POLL_WAIT).toBe(`✿ Complete · ${SECOND}`);

  await ownerRequest(ownerPage.request, "DELETE", `/api/winnies/${winnie.id}`);
  await expect.poll(() => page.title(), POLL_WAIT).toBe("Winnies");
  await expect.poll(() => favicon(page)).toBe("/favicon.svg");
});

test("the Shared View's favicon shows each state, with a ticking ring while Running", async ({ page, ownerPage }) => {
  test.setTimeout(90_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: FIRST,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await visit(page, `/shared/${winnie.shareSlug}`);
  await expect.poll(() => favicon(page)).toBe("/favicon.svg");

  await winnieTimer(ownerPage, winnie.id, "start");
  await expect.poll(() => favicon(page), POLL_WAIT).toMatch(/^data:image\/svg\+xml,/);
  const ring = await favicon(page);
  await expect.poll(() => favicon(page), { timeout: 5_000 }).not.toBe(ring);

  await ownerPage.waitForTimeout(1500);
  await winnieTimer(ownerPage, winnie.id, "stop");
  await expect.poll(() => favicon(page), POLL_WAIT).toBe("/favicon-paused.svg");

  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[0]!}`, { status: "won" });
  await expect.poll(() => favicon(page), POLL_WAIT).toBe("/favicon-complete.svg");
});

test("the Shared View's Running favicon is a still dot when the device asks for reduced motion", async ({ page, ownerPage }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const winnie = await seedWinnie(ownerPage.request, {
    name: FIRST,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await winnieTimer(ownerPage, winnie.id, "start");
  await visit(page, `/shared/${winnie.shareSlug}`);

  await expect.poll(() => favicon(page)).toBe("/favicon-reduced-running.svg");
  await expect.poll(() => page.title()).toMatch(new RegExp(`^▶ \\d{2}:\\d{2} · ${FIRST}$`));
});

test("the Overlay sets no favicon state and no tab title", async ({ page, ownerPage }) => {
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: FIRST,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await winnieTimer(ownerPage, winnie.id, "start");
  await visit(page, `/shared/${winnie.shareSlug}/overlay`);

  await expect.poll(() => favicon(page)).toBe("/favicon.svg");
  await page.waitForTimeout(2500);
  expect(await favicon(page)).toBe("/favicon.svg");
  expect(await page.title()).not.toContain("▶");
});
