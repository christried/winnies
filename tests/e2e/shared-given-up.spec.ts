import type { WinnieRow } from "../support/rows";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { sharePath } from "../support/share-address";
import { expect, visit } from "./fixtures";
import { hold } from "./support/hold";
import { makeMyCopy, nameField, playButton, promptOf, test } from "./support/play-myself";

// Given up for Viewers (spec #165 stories 97–100, #723): with the Owner in one context and a Viewer in another, a give up
// reaches the Shared View with the poll: the summary says Given up and gets its highlight with the chip "Given up", and
// the live region says so in one sentence. Play this myself! still makes a fresh Copy. Picked up again, the chip says
// "Paused". The Viewer's browser asks for reduced motion, so each highlight stays until the next change (B01's reduced
// end state), as in the change-highlight spec.

// One poll interval of #173 (5 s), plus the request, the render and a poll already in flight (see viewer.spec.ts).
const POLL_WAIT_MS = 10_000;

const NAME = "Kitty vs. the world";

// A row's time on the Shared View once it has run two whole seconds or more. A Challenge Timer given up in the half
// second after its start banks no whole second, and a run that ended with nothing banked reads as a reset (#454's rule,
// as for a pause): the row must have run before its give up can read Paused.
const TIME_TEXT = /^\d{1,2}:\d{2}:\d{2}$/;
const RAN_TWO_SECONDS = /^(?!0:00:0[01]$)\d{1,2}:\d{2}:\d{2}$/;

test("a give up reaches the Viewer with Given up and its chip, Play this myself! copies it fresh, and a pick up shows Paused", async ({ viewerPage: page, ownerPage }) => {
  test.setTimeout(90_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Elden Ring" },
      { game: "Celeste" },
    ],
  });
  await ownerRequest(ownerPage.request, "POST", `/api/challenges/${winnie.challengeIds[0]!}/timer`, { action: "start" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page, sharePath(winnie));
  const summary = page.locator("[data-hero]");
  const live = page.locator("[data-live-region]");
  await expect(summary.getByRole("heading", { level: 1, name: NAME })).toBeVisible();
  await expect(summary.locator("[data-chip]")).toHaveCount(0);
  const eldenRing = page.getByRole("listitem").filter({ hasText: "Elden Ring" });
  await expect(eldenRing.getByText(TIME_TEXT)).toHaveText(RAN_TWO_SECONDS);

  await ownerRequest(ownerPage.request, "POST", `/api/winnies/${winnie.id}/give-up`);

  await expect(summary.locator("[data-chip]")).toHaveText("Given up", { timeout: POLL_WAIT_MS });
  await expect(summary.locator("[data-state=given-up]").filter({ visible: true })).toHaveText("Given up");
  await expect(summary.getByRole("timer", { name: "Total Timer" })).toContainText("given up");
  await expect(live).toHaveText("The Winnie was given up.");
  // Glum (spec #763): Winniebert and every Face.
  await expect(summary.locator("[data-winniebert]")).toHaveAttribute("data-mood", "glum");
  for (const face of await page.getByRole("listitem").locator("[data-face]").all())
    await expect(face).toHaveAttribute("data-mood", "glum");
  // The row that ran stopped: it reads Paused.
  await expect(eldenRing.locator("[data-chip]")).toHaveText("Paused");

  // Play this myself! stays, and the Copy starts fresh: not Given up.
  await playButton(page).click();
  const dialog = promptOf(page);
  await expect(nameField(dialog)).toBeFocused();
  await nameField(dialog).fill("My try");
  await hold(makeMyCopy(dialog));
  const ready = page.getByRole("dialog", { name: "It’s yours. Go win." });
  await expect(ready).toContainText("My try");
  const list = await ownerRequest<{ id: string }[]>(page.request, "GET", "/api/winnies");
  expect(list).toHaveLength(1);
  const copy = await ownerRequest<WinnieRow>(page.request, "GET", `/api/winnies/${list[0]!.id}`);
  expect(copy).toMatchObject({
    name: "My try",
    givenUpAt: null,
    totalAccumulatedSeconds: 0,
    totalRunningSince: null,
  });
  await ready.getByRole("button", { name: "Keep watching" }).click();
  await expect(ready).toHaveCount(0);

  await ownerRequest(ownerPage.request, "POST", `/api/winnies/${winnie.id}/pick-up`);

  await expect(summary.locator("[data-chip]")).toHaveText("Paused", { timeout: POLL_WAIT_MS });
  await expect(summary.locator("[data-state=given-up]")).toHaveCount(0);
  await expect(summary.getByRole("timer", { name: "Total Timer" })).toContainText("paused");
  await expect(live).toHaveText("The Winnie was picked up again and is paused.");
  await expect(summary.locator("[data-winniebert]")).toHaveAttribute("data-mood", "snooze");
});
