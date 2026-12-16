import { ownerRequest, seedWinnie } from "../support/owner-api";
import { overlayPath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";

// The Overlay's WON! stamp (#449, #174, B05): a Challenge the Owner marks Won reaches the Overlay with the next poll,
// which plays its stamp with "WON · {game}" over the card while the row holds its slot, and lets the row go down to the
// Won Group once the stamp has left. The queue, the flip to another page, the pause and the first snapshot are unit
// tests of `app/utils/overlay-paging.ts`; the stamp's look and motion are the component tests'.

/** The poll's 5 s, and room for the request and the render. */
const POLL_WAIT_MS = 5_000 + 5_000;

test.use({
  viewport: { width: 1920, height: 1080 },
});

test("a Challenge that becomes Won gets its stamp, and its row goes to the Won Group after it", async ({ page, ownerPage }) => {
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Stamp test Winnie",
    challenges: [
      { game: "Game 1" },
      { game: "Game 2" },
      { game: "Game 3" },
    ],
  });
  await visit(page, overlayPath(winnie));
  const games = page.getByRole("listitem").locator("[data-game]");
  const stamp = page.locator("[data-won-stamp]");
  await expect(games).toHaveText(["Game 1", "Game 2", "Game 3"]);
  await expect(page.getByText("0 / 3 won")).toBeVisible();
  await expect(stamp).toHaveCount(0);

  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[1]!}`, { status: "won" });

  await expect(stamp).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(stamp).toContainText("WON!");
  await expect(stamp).toContainText("WON · Game 2");
  // Under its stamp the row is Won and counted, in the slot it had.
  await expect(page.getByText("1 / 3 won")).toBeVisible();
  await expect(games).toHaveText(["Game 1", "Game 2, Won", "Game 3"]);

  // The stamp leaves, and only then the row goes down.
  await expect(stamp).toHaveCount(0, { timeout: 10_000 });
  await expect(games).toHaveText(["Game 1", "Game 3", "Game 2, Won"]);
});
