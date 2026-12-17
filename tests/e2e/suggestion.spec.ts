import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { order } from "./support/rows";
import { seedSurpriseCatalog } from "./support/surprise";

// A Suggestion (spec #849 stories 33–41, #860): beside Add, the die opens a dialog with a first Suggestion drawn from
// all Genres. The Owner rerolls it and takes it, and it lands at the bottom of the Open Challenges, above the Won one.
// The Catalog holds every test's Games, so the dialog may draw others' too: the test reads what it drew from the page.

test("an Owner rolls a Suggestion, rerolls it and takes it into the Winnie", async ({ browser, clientAddress, owner, ownerPage }) => {
  const word = owner.user.id.slice(0, 8);
  await seedSurpriseCatalog(browser, clientAddress, [1, 2, 3].map(n => `Suggestion ${word} ${n}`), ["rpg"]);
  const { challengeIds: [, won] } = await seedWinnie(ownerPage.request, {
    name: "Rainy Sunday",
    challenges: [
      { game: "Celeste" },
      { game: "Hades" },
    ],
  });
  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${won}`, { status: "won" });
  await visit(ownerPage, "/");
  await expect.poll(() => order(ownerPage)).toEqual(["Celeste", "Hades"]);

  const addRow = ownerPage.getByRole("form", { name: "Add Challenge" });
  await expect(addRow.getByRole("button", { name: "Add", exact: true })).toBeVisible();
  await addRow.getByRole("button", { name: "Suggest", exact: true }).click();

  // The first Suggestion, as the row it would become
  const dialog = ownerPage.getByRole("dialog", { name: "A Challenge for this Winnie" });
  const preview = dialog.getByRole("group", { name: "Suggested Challenge" });
  const game = preview.locator("[data-name]");
  await expect(game).not.toBeEmpty();
  const first = await game.textContent();
  await expect(preview.getByRole("timer")).toHaveCount(0);

  // The die rerolls: never the same one twice in a row while another is left
  await dialog.getByRole("button", { name: "Roll again" }).click();
  await expect(game).not.toHaveText(first!);
  const taken = await game.textContent();

  await dialog.getByRole("button", { name: "Add to Winnie" }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => order(ownerPage)).toEqual(["Celeste", taken, "Hades"]);
});
