import type { Page } from "@playwright/test";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { overlayPath, sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";

// The Workspace's tab title reads the selected Winnie's state (#176, #426); the favicon stays one still icon (#556).
// The state is changed through the API while the tab is away, and picked up by the live Workspace's poll at once on the
// return to the tab (#669), so this spec pins the tab, not the controls.
// The Shared View's (#444) reads the same state off the poll's snapshot: a signed-out Viewer's `page` watches while the
// Owner acts through the API, and the poll brings each change within its cadence.

const FIRST = "Tab title Winnie";
const SECOND = "Second tab title Winnie";

async function winnieTimer(page: Page, winnieId: string, action: "start" | "stop") {
  await ownerRequest(page.request, "POST", `/api/winnies/${winnieId}/timer`, { action });
}

// Headless Chromium has no hidden state to enter, so the tab is made to say it is hidden, and to come back. A return to
// the tab polls at once (#669); a window focus no longer asks anything. Away first, so no poll asked before the change
// is shown after the return.
async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((value) => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => value,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
}

async function goAway(page: Page) {
  await setHidden(page, true);
}

async function comeBack(page: Page) {
  await setHidden(page, false);
}

// One still favicon on every page, whatever the state (#556).
const ICON = "/favicon.svg";

async function favicons(page: Page) {
  return page.locator("link[rel=icon]").evaluateAll(links => links.map(link => link.getAttribute("href")));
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

  await goAway(ownerPage);
  await winnieTimer(ownerPage, winnie.id, "start");
  await comeBack(ownerPage);
  await expect.poll(() => ownerPage.title()).toMatch(new RegExp(`^▶ \\d{2}:\\d{2} · ${FIRST}$`));
  const running = await ownerPage.title();
  await expect.poll(() => ownerPage.title(), { timeout: 10_000 }).not.toBe(running);

  await goAway(ownerPage);
  await winnieTimer(ownerPage, winnie.id, "stop");
  await comeBack(ownerPage);
  await expect.poll(() => ownerPage.title()).toMatch(new RegExp(`^❚❚ \\d{2}:\\d{2} · ${FIRST}$`));

  await goAway(ownerPage);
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

test("the favicon stays the one still icon whatever the Winnie's state", async ({ ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: FIRST,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await visit(ownerPage, "/");
  await expect.poll(() => favicons(ownerPage)).toEqual([ICON]);

  await goAway(ownerPage);
  await winnieTimer(ownerPage, winnie.id, "start");
  await comeBack(ownerPage);
  await expect.poll(() => ownerPage.title()).toMatch(/^▶ /);
  await ownerPage.waitForTimeout(2500);
  expect(await favicons(ownerPage)).toEqual([ICON]);

  await goAway(ownerPage);
  await winnieTimer(ownerPage, winnie.id, "stop");
  await comeBack(ownerPage);
  await expect.poll(() => ownerPage.title()).toMatch(/^❚❚ /);
  expect(await favicons(ownerPage)).toEqual([ICON]);

  await goAway(ownerPage);
  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[0]!}`, { status: "won" });
  await comeBack(ownerPage);
  await expect.poll(() => ownerPage.title()).toBe(`✿ Complete · ${FIRST}`);
  expect(await favicons(ownerPage)).toEqual([ICON]);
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
  await visit(page, sharePath(winnie));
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
  await expect.poll(() => favicons(page)).toEqual([ICON]);
});

test("the Shared View's favicon stays the one still icon while the Winnie runs", async ({ page, ownerPage }) => {
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: FIRST,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await winnieTimer(ownerPage, winnie.id, "start");
  await visit(page, sharePath(winnie));

  await expect.poll(() => page.title()).toMatch(new RegExp(`^▶ \\d{2}:\\d{2} · ${FIRST}$`));
  await page.waitForTimeout(2500);
  expect(await favicons(page)).toEqual([ICON]);
});

test("the Overlay shows the one favicon and no tab title", async ({ page, ownerPage }) => {
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: FIRST,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await winnieTimer(ownerPage, winnie.id, "start");
  await visit(page, overlayPath(winnie));

  await expect.poll(() => favicons(page)).toEqual([ICON]);
  await page.waitForTimeout(2500);
  expect(await favicons(page)).toEqual([ICON]);
  expect(await page.title()).not.toContain("▶");
});
