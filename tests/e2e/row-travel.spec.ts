import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { answered, order } from "./support/rows";

// A row moves to its place in its new Group when it is won, un-won, pinned or unpinned (#420), in the built app: the
// place is the stored position inside the Group, the focus follows the row after a Won, and a Won is announced with
// the progress and shows no toast. Each change shows before the server answered (spec #517), and the next one is made
// once it has: a Win toggle does nothing while its last press is in flight.

test("a row travels to its Group on a Won, an un-win, a pin and an unpin, and the focus follows a Won", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Travel",
    challenges: [
      { game: "Celeste" },
      { game: "Hades" },
      { game: "Tetris" },
    ],
  });
  await visit(ownerPage, "/");
  await expect.poll(() => order(ownerPage)).toEqual(["Celeste", "Hades", "Tetris"]);

  // A Won from the keyboard: the row sinks to the Won Group and the focus goes with it.
  await ownerPage.getByRole("switch", { name: "Mark Won, Celeste" }).focus();
  const wonAnswered = answered(ownerPage, "win");
  await ownerPage.keyboard.press("Space");
  const won = ownerPage.getByRole("switch", { name: "Won · undo, Celeste" });
  await expect(won).toBeVisible();
  await expect.poll(() => order(ownerPage)).toEqual(["Hades", "Tetris", "Celeste"]);
  await expect(won).toBeFocused();
  await expect(ownerPage.locator("[data-live-region]")).toHaveText("Celeste Won. 1 / 3 won.");
  await expect(ownerPage.getByRole("region", { name: "Notifications" }).getByRole("status")).toHaveCount(0);
  await wonAnswered;

  // A pin lifts the row to the Pinned Group.
  await ownerPage.getByRole("button", { name: "More options for Tetris" }).click();
  const pinned = answered(ownerPage, "pin");
  await ownerPage.getByRole("menuitem", { name: "Pin" }).click();
  await expect.poll(() => order(ownerPage)).toEqual(["Tetris", "Hades", "Celeste"]);
  await pinned;

  // Un-won, the row goes back above Hades, its stored place among the Open rows.
  const unwon = answered(ownerPage, "win");
  await won.click();
  await expect(ownerPage.getByRole("switch", { name: "Mark Won, Celeste" })).toBeVisible();
  await expect.poll(() => order(ownerPage)).toEqual(["Tetris", "Celeste", "Hades"]);
  await unwon;

  // Unpinned, it goes back below them.
  await ownerPage.getByRole("button", { name: "More options for Tetris" }).click();
  const unpinned = answered(ownerPage, "pin");
  await ownerPage.getByRole("menuitem", { name: "Unpin" }).click();
  await expect.poll(() => order(ownerPage)).toEqual(["Celeste", "Hades", "Tetris"]);

  // The order is the stored one: once the unpin is saved, a reload shows the same list.
  await unpinned;
  await ownerPage.reload();
  await expect.poll(() => order(ownerPage)).toEqual(["Celeste", "Hades", "Tetris"]);
});
