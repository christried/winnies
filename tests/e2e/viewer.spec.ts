import type { WinnieRow } from "../support/rows";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// What a Viewer sees through a Share Link, pinned as the built app does it today (ADR-0001: behaviour
// stays). The Owner acts through the API with the Owner's session cookie (`ownerPage.request`); the
// default `page` is a signed-out browser context, which is the Viewer.
// Changed on purpose by #433 (#173): the poll runs every 5 s instead of 10 s, and it goes on while the Winnie is
// Complete, so an un-win reaches the Viewer.
// Changed on purpose by #435 (spec #432, frame 17b): the page is rebuilt in the Broadcast Dialect. The summary has the
// state pill and the heading the count of Challenges; every row has a Face with its Mood, and no row has a control.

const NAME = "Viewer test Winnie";
// One Challenge with a counter, one with a Win Condition and no counter, one with neither.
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

  await visit(page, `/shared/${winnie.shareSlug}`);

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

  await expect(page.getByText("3 Challenges", { exact: true })).toBeVisible();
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

  await visit(page, `/shared/${winnie.shareSlug}`);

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
  // The running and the Won row say so in a word, not by colour alone.
  await expect(rows.nth(2).locator("[data-words]")).toHaveText("Running");
  await expect(rows.nth(3).locator("[data-words]")).toHaveText("Won");
  await expect(rows.nth(1).locator("[data-words]")).toHaveText("");
});

test("the Shared View shows a change the Owner makes within the polling cadence, without a reload", async ({ page, ownerPage }) => {
  // Hydration, the setup calls, then up to POLL_WAIT_MS: more than the default 30 s allows for.
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, { name: NAME, challenges: CHALLENGES });
  await visit(page, `/shared/${winnie.shareSlug}`);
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
  await visit(page, `/shared/${winnie.shareSlug}`);
  let navigations = 0;
  page.on("framenavigated", () => navigations++);
  await expect(page.getByText(/^3 \/ 3 won/)).toBeVisible();
  await expect(page.getByText("Win-challenge complete")).toBeVisible();
  // One poll has seen the Winnie Complete before the un-win, so the change below can only come from a poll after it.
  await page.waitForResponse(response => response.url().endsWith(`/api/share/${winnie.shareSlug}`) && response.ok(), { timeout: POLL_WAIT_MS });

  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[0]!}`, { status: "todo" });

  await expect(page.getByText(/^2 \/ 3 won/)).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(page.getByText("Win-challenge complete")).toHaveCount(0);
  expect(navigations).toBe(0);
});

test("a deleted Winnie's Share Link shows the gone state", async ({ page, ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, { name: NAME, challenges: CHALLENGES });
  await ownerRequest(ownerPage.request, "DELETE", `/api/winnies/${winnie.id}`);

  await visit(page, `/shared/${winnie.shareSlug}`);

  await expect(page.getByText("This Winnie doesn't exist. Does it? Did it?")).toBeVisible();
  await expect(page.getByText("View only")).toHaveCount(0);
  await expect(page.getByText(NAME, { exact: true })).toHaveCount(0);
});

test("the Overlay of a live Winnie's Share Link loads and shows the Winnie", async ({ page, ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, { name: NAME, challenges: CHALLENGES });

  await visit(page, `/shared/${winnie.shareSlug}/overlay`);

  await expect(page.getByText(NAME, { exact: true })).toBeVisible();
  for (const challenge of CHALLENGES)
    await expect(page.getByText(challenge.game, { exact: true })).toBeVisible();
  // The corner card (#447): its won-count pill, and a Counter's well with the count and its Target.
  await expect(page.getByText("0 / 3 won", { exact: true })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Collect stars" }).getByText("/ 3")).toBeVisible();
  // Not the Shared View, and not the gone state.
  await expect(page.getByText("View only")).toHaveCount(0);
  await expect(page.getByText("This Winnie doesn't exist (anymore).")).toHaveCount(0);
  await expect(page.getByText("This Winnie doesn't exist. Does it? Did it?")).toHaveCount(0);
});
