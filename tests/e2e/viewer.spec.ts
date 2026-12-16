import type { WinnieRow } from "../support/rows";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { overlayPath, shareApiPath, sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";

// What a Viewer sees through a Share Link, pinned as the built app does it today (ADR-0001: behaviour
// stays). The Owner acts through the API with the Owner's session cookie (`ownerPage.request`); the
// default `page` is a signed-out browser context, which is the Viewer.
// Changed on purpose by #433 (#173): the poll runs every 5 s instead of 10 s, and it goes on while the Winnie is
// Complete, so an un-win reaches the Viewer.
// A deleted Winnie's Share Link is pinned in gone.spec.ts since #443, which split its copy into three lines.
// Changed on purpose by #435 (spec #432, frame 17b): the page is rebuilt in the Broadcast Dialect. The heading has the
// count of Challenges; every row has a Face with its Mood, and no row has a control.
// Changed on purpose by #499 (spec #494): no state pill and no "created"; a row's Challenge Timer says running or Won.

const NAME = "Viewer test Winnie";
// One Challenge with a counter, one with a Variant and no counter, one with neither.
const CHALLENGES = [
  { game: "Speedrun", spec: "Under an hour" },
  { game: "Collect stars", spec: "All of them", target: 3 },
  { game: "No hits" },
];

// The cadence of #173: POLL_INTERVAL_MS in app/utils/shared-poll.ts, written out here so that a changed constant
// there turns this spec red instead of moving with it. A change made after the page
// mounted is picked up by the next poll, so at most one interval later; a poll already in flight when the change
// lands can still read the old state, and then the next one follows one interval after it finished, so the worst
// case is one interval plus that request plus the next one. 5 s cover the requests and the render on a loaded
// machine, which adds well under a second to a request. Do not raise it without a run that shows a poll took
// longer, and then derive the new figure. The ticket that moves the cadence updates the constant here.
const POLL_INTERVAL_MS = 5_000;
const POLL_WAIT_MS = POLL_INTERVAL_MS + 5_000;

test("a Share Link opened signed out shows the same Winnie as the Owner's", async ({ page, ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, { name: NAME, challenges: CHALLENGES });
  // The expected values are the Owner's own read. This first check keeps the comparison from passing vacuously.
  const ownersView = await ownerRequest<WinnieRow>(ownerPage.request, "GET", `/api/winnies/${winnie.id}`);
  expect(ownersView.name).toBe(NAME);
  expect(ownersView.challenges.map(challenge => challenge.game)).toEqual(CHALLENGES.map(challenge => challenge.game));

  await visit(page, sharePath(winnie));

  await expect(page.getByText(ownersView.name, { exact: true })).toBeVisible();
  // Only the Shared View has this badge.
  await expect(page.getByText("View only")).toBeVisible();
  await expect(page.getByText(/^0 \/ 3 won/)).toBeVisible();
  // The Challenge rows are the only list items on the page.
  const rows = page.getByRole("listitem");
  await expect(rows).toHaveCount(ownersView.challenges.length);
  for (const [index, challenge] of ownersView.challenges.entries()) {
    const row = rows.nth(index);
    await expect(row).toContainText(challenge.game);
    if (challenge.spec)
      await expect(row).toContainText(challenge.spec);
    if (challenge.target > 0)
      await expect(row).toContainText(`${challenge.count} / ${challenge.target}`);
    else
      await expect(row).not.toContainText("/");
  }

  // The heading stands alone, with no count (#572), and the Total Timer shows no label but keeps its name.
  await expect(page.getByRole("heading", { level: 2, name: "Challenges", exact: true })).toBeVisible();
  await expect(page.getByText("3 Challenges", { exact: true })).toHaveCount(0);
  const hero = page.locator("[data-hero]");
  await expect(hero.getByRole("timer", { name: "Total Timer", exact: true })).toBeVisible();
  await expect(hero.getByText("Total Timer", { exact: true })).toHaveCount(0);
  // Every row has its Face, and none has a control: the page's one button is the theme's.
  await expect(rows.locator("[data-face]")).toHaveCount(ownersView.challenges.length);
  await expect(page.getByRole("list", { name: "Challenges" }).getByRole("button")).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Challenges" }).getByRole("switch")).toHaveCount(0);

  // The Viewer is signed out: no Workspace controls.
  await expect(page.getByRole("button", { name: "Create Winnie" })).toHaveCount(0);
});

test("each row's Face shows its Mood: never started, paused, running and Won", async ({ page, ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Never started" },
      { game: "Paused" },
      { game: "Running" },
      { game: "Won" },
    ],
  });
  const [, paused, running, won] = winnie.challengeIds as [string, string, string, string];
  const timer = (id: string, action: "start" | "stop") => ownerRequest(ownerPage.request, "POST", `/api/challenges/${id}/timer`, { action });
  await timer(paused, "start");
  // More than a second, so the paused Challenge Timer has run and the Face is Snooze, not Ready.
  await page.waitForTimeout(1_100);
  await timer(paused, "stop");
  await timer(running, "start");
  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${won}`, { status: "won" });

  await visit(page, sharePath(winnie));

  // The Workspace's order: the open Challenges by position, then the Won one.
  const rows = page.getByRole("listitem");
  await expect(rows).toHaveCount(4);
  const expected = [
    ["Never started", "ready"],
    ["Paused", "snooze"],
    ["Running", "fired-up"],
    ["Won", "too-easy"],
  ] as const;
  for (const [index, [game, mood]] of expected.entries()) {
    const row = rows.nth(index);
    await expect(row.locator("[data-name]")).toHaveText(game);
    await expect(row.locator("[data-face]")).toHaveAttribute("data-mood", mood);
  }
  // The running and the Won row say so in a word, not by colour alone: their Challenge Timer's spoken state (#499).
  await expect(rows.nth(2).getByRole("timer")).toHaveText(/, running$/);
  await expect(rows.nth(3).getByRole("timer")).toHaveText(/, won$/);
  await expect(rows.nth(1).getByRole("timer")).toHaveText(/, paused$/);
  await expect(page.locator("[data-words]")).toHaveCount(0);
});

// Winniebert on the Shared View (#537, spec #518): he sits in the summary in the Mood the Owner's Winnie card shows, and
// follows the Winnie as the page refreshes. A Viewer's Boop plays Cheer for a moment and then his Mood again; it asks
// the server for nothing (the poll goes on as before) and the page's data stays as it was.
test("Winniebert shows the Owner's Mood, follows the Winnie, and a Viewer's Boop leaves the page's data unchanged", async ({ page, ownerPage }) => {
  // Hydration, the setup calls, then up to POLL_WAIT_MS: more than the default 30 s allows for.
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, { name: NAME, challenges: CHALLENGES });
  await visit(page, sharePath(winnie));
  const summary = page.getByRole("region", { name: "Winnie summary" });
  const boop = summary.getByRole("button", { name: "Boop Winniebert" });
  const face = boop.locator("[data-winniebert]");
  await expect(face).toHaveAttribute("data-mood", "ready");
  await expect(page.locator("[data-winniebert]")).toHaveCount(1);

  // The Owner starts the Winnie and a Challenge: Fired up, on the Owner's card and, after a poll, on the Viewer's page.
  await ownerRequest(ownerPage.request, "POST", `/api/winnies/${winnie.id}/timer`, { action: "start" });
  await ownerRequest(ownerPage.request, "POST", `/api/challenges/${winnie.challengeIds[0]!}/timer`, { action: "start" });
  await visit(ownerPage, "/");
  await expect(ownerPage.getByRole("button", { name: "Boop Winniebert" }).locator("[data-winniebert]")).toHaveAttribute("data-mood", "fired-up");
  await expect(face).toHaveAttribute("data-mood", "fired-up", { timeout: POLL_WAIT_MS });

  // The change highlight of the poll that brought the start fades first (B01), so the page stands still.
  await expect(page.locator("[data-highlight]")).toHaveCount(0, { timeout: 10_000 });
  const data = await page.getByRole("main").textContent();
  /**
   * What the Owner's Winnie holds, but its timers' moving seconds.
   * @returns each Challenge's status and count
   */
  const owners = async () => (await ownerRequest<WinnieRow>(ownerPage.request, "GET", `/api/winnies/${winnie.id}`))
    .challenges
    .map(c => [c.status, c.count]);
  const ownersBefore = await owners();
  const requests: string[] = [];
  // Anything the app asks of the server, but the poll of the snapshot, which keeps its own cadence.
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/api/") && path !== shareApiPath(winnie))
      requests.push(request.url());
  });
  await boop.click();
  await expect(face).toHaveAttribute("data-mood", "cheer");
  await expect(face).toHaveAttribute("data-mood", "fired-up", { timeout: 4000 });
  // By keyboard too.
  await boop.focus();
  await page.keyboard.press("Enter");
  await expect(face).toHaveAttribute("data-mood", "cheer");
  await expect(face).toHaveAttribute("data-mood", "fired-up", { timeout: 4000 });
  expect(requests).toEqual([]);
  // The page's data is the snapshot's still: the name, the progress, the rows. The running timers' digits move on
  // their own, so the text is compared without digits.
  const withoutDigits = (text: string | null) => text?.replace(/\d/g, "");
  expect(withoutDigits(await page.getByRole("main").textContent())).toBe(withoutDigits(data));
  await expect(page.getByText(/^0 \/ 3 won/)).toBeVisible();
  // The Owner's Winnie is untouched.
  expect(await owners()).toEqual(ownersBefore);
});

test("the Shared View shows a change the Owner makes within the polling cadence, without a reload", async ({ page, ownerPage }) => {
  // Hydration, the setup calls, then up to POLL_WAIT_MS: more than the default 30 s allows for.
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, { name: NAME, challenges: CHALLENGES });
  await visit(page, sharePath(winnie));
  let navigations = 0;
  page.on("framenavigated", () => navigations++);
  // The before state, so the later text is a real change.
  await expect(page.getByText(/^0 \/ 3 won/)).toBeVisible();
  // The markup leaves one trailing space after the percent, which a regex sees, hence the `\s*`.
  const afterChange = page.getByText(/^1 \/ 3 won\D+33%\s*$/);
  await expect(afterChange).toHaveCount(0);

  // Wins "Speedrun", which has no counter. One of three leaves the Winnie not Complete.
  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[0]!}`, { status: "won" });

  await expect(afterChange).toBeVisible({ timeout: POLL_WAIT_MS });
  expect(navigations).toBe(0);
  await expect(page.getByRole("region", { name: "Winnie Complete" })).toHaveCount(0);
});

test("an un-win of a Complete Winnie reaches the Shared View without a reload", async ({ page, ownerPage }) => {
  // Hydration, the setup calls, one poll while Complete, then up to POLL_WAIT_MS.
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, { name: NAME, challenges: CHALLENGES });
  for (const id of winnie.challengeIds)
    await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${id}`, { status: "won" });
  await visit(page, sharePath(winnie));
  let navigations = 0;
  page.on("framenavigated", () => navigations++);
  await expect(page.getByText(/^3 \/ 3 won/)).toBeVisible();
  await expect(page.getByRole("region", { name: "Winnie Complete" })).toBeVisible();
  // One poll has seen the Winnie Complete before the un-win, so the change below can only come from a poll after it.
  await page.waitForResponse(response => response.url().endsWith(shareApiPath(winnie)) && response.ok(), { timeout: POLL_WAIT_MS });

  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[0]!}`, { status: "todo" });

  await expect(page.getByText(/^2 \/ 3 won/)).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(page.getByRole("region", { name: "Winnie Complete" })).toHaveCount(0);
  expect(navigations).toBe(0);
});

test("the Overlay of a live Winnie's Share Link loads and shows the Winnie", async ({ page, ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, { name: NAME, challenges: CHALLENGES });

  await visit(page, overlayPath(winnie));

  await expect(page.getByText(NAME, { exact: true })).toBeVisible();
  for (const challenge of CHALLENGES)
    await expect(page.getByText(challenge.game, { exact: true })).toBeVisible();
  // The corner card (#447): its won-count pill, and a Counter's well with the count and its Target.
  await expect(page.getByText("0 / 3 won", { exact: true })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Collect stars" }).getByText("/ 3")).toBeVisible();
  // Not the Shared View, and not the gone state.
  await expect(page.getByText("View only")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "This Winnie doesn’t exist (anymore)." })).toHaveCount(0);
  await expect(page.getByText("This Winnie doesn't exist (anymore).")).toHaveCount(0);
  // Winniebert is on the Overlay by default (spec #807, #826).
  await expect(page.locator("[data-overlay-card] [data-winniebert]")).toHaveCount(1);
});
