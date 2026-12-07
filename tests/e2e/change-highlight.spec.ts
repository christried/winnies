import { ownerRequest, seedWinnie } from "../support/owner-api";
import { shareApiPath, sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";

// The Shared View's change highlight (B01, #438, spec #432): a change the Owner makes reaches the signed-out Viewer with
// the poll, and its row gets the gold ring and its chip. New behaviour of spec #432 (ADR-0001). The Viewer's browser
// asks for reduced motion, so the highlight stays until the next change instead of fading over 3 s, B01's reduced end
// state: the check cannot race the fade. A Won (#439) gets "Won" and travels down to the Won Group, an un-win "Open".

// One poll interval of #173 (5 s), plus the request, the render and a poll already in flight (see viewer.spec.ts).
const POLL_WAIT_MS = 10_000;

test("a Counter step reaches the Viewer with its row ringed and its chip, and no other row changes", async ({ page, ownerPage }) => {
  // Hydration, the setup calls, then up to POLL_WAIT_MS.
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Highlight test Winnie",
    challenges: [
      { game: "Collect stars", spec: "All of them", target: 120 },
      { game: "No hits" },
    ],
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page, sharePath(winnie));
  const stars = page.getByRole("listitem").filter({ hasText: "Collect stars" });
  await expect(stars).toContainText("0 / 120");
  // A poll that changes nothing leaves the page untouched.
  await page.waitForResponse(response => response.url().endsWith(shareApiPath(winnie)) && response.ok(), { timeout: POLL_WAIT_MS });
  await expect(page.locator("[data-highlight]")).toHaveCount(0);

  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[0]!}/counter`, { op: "step", delta: 1 });

  await expect(stars.getByText("0 → 1")).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(stars).toContainText("1 / 120");
  await expect(stars.locator("[data-highlight]")).toHaveCount(1);
  await expect(page.locator("[data-highlight]")).toHaveCount(1);
});

test("a started Challenge Timer reaches the Viewer as Started", async ({ page, ownerPage }) => {
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Highlight test Winnie",
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page, sharePath(winnie));
  const row = page.getByRole("listitem").filter({ hasText: "Speedrun" });
  await expect(row).toBeVisible();

  await ownerRequest(ownerPage.request, "POST", `/api/challenges/${winnie.challengeIds[0]!}/timer`, { action: "start" });

  await expect(row.getByText("Started")).toBeVisible({ timeout: POLL_WAIT_MS });
});

test("a reset of a running Challenge Timer reaches the Viewer as Reset, not Paused", async ({ page, ownerPage }) => {
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Highlight test Winnie",
    challenges: [
      { game: "Speedrun" },
    ],
  });
  const timer = (action: "start" | "reset") => ownerRequest(ownerPage.request, "POST", `/api/challenges/${winnie.challengeIds[0]!}/timer`, { action });
  // Running and never paused: no time banked yet, which a reset must still be told from.
  await timer("start");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page, sharePath(winnie));
  const row = page.getByRole("listitem").filter({ hasText: "Speedrun" });
  await expect(row).toBeVisible();

  await timer("reset");

  await expect(row.locator("[data-chip]")).toHaveText("Reset", { timeout: POLL_WAIT_MS });
  await expect(row.getByRole("timer")).toContainText("00:00");
});

test("a Won reaches the Viewer with its Won chip, travels to the Won Group and is announced; an un-win shows Open", async ({ page, ownerPage }) => {
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Highlight test Winnie",
    challenges: [
      { game: "Speedrun" },
      { game: "Boss Rush" },
      { game: "Pacifist" },
    ],
  });
  const [speedrun] = winnie.challengeIds as [string, string, string];
  const won = (status: "won" | "todo") => ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${speedrun}`, { status });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page, sharePath(winnie));
  const rows = page.getByRole("listitem");
  await expect(rows).toHaveText([/Speedrun/, /Boss Rush/, /Pacifist/]);

  await won("won");

  const row = rows.filter({ hasText: "Speedrun" });
  await expect(row.locator("[data-chip]")).toHaveText("Won", { timeout: POLL_WAIT_MS });
  await expect(rows).toHaveText([/Boss Rush/, /Pacifist/, /Speedrun/]);
  await expect(page.locator("[data-live-region]")).toHaveText("Speedrun won. 1 of 3.");

  await won("todo");

  await expect(row.locator("[data-chip]")).toHaveText("Open", { timeout: POLL_WAIT_MS });
  await expect(rows).toHaveText([/Speedrun/, /Boss Rush/, /Pacifist/]);
});
