import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// A full Winnie (#415): at 50 Challenges the add row is locked, and its link opens the nav's Create Winnie. The look,
// the Tab order and the Challenge Quota's message are pinned in the component tests.

test("a Winnie with 50 Challenges locks the add row, and its link opens Create Winnie", async ({ ownerPage }) => {
  const challenges = Array.from({ length: 50 }, (_, i) => ({ game: `Game ${i + 1}` }));
  await seedWinnie(ownerPage.request, { name: "Fifty-game gauntlet", challenges });
  await visit(ownerPage, "/");

  const row = ownerPage.getByRole("form", { name: "Add Challenge" });
  await expect(row.getByRole("combobox", { name: "Game" })).toBeDisabled();
  await expect(row.getByRole("combobox", { name: "Game" })).toHaveAttribute("aria-disabled", "true");
  await expect(row.getByRole("button", { name: "Add", exact: true })).toBeDisabled();
  // Each control that is off says why in the line below, and shows the clay not-allowed cursor: the controls, not the row (#726).
  await expect(row.getByRole("combobox", { name: "Game" })).toHaveCSS("cursor", /cursor-not-allowed\.png/);
  await expect(row.getByRole("button", { name: "Add", exact: true })).toHaveCSS("cursor", /cursor-not-allowed\.png/);
  // The die is locked as Add is (#860)
  await expect(row.getByRole("button", { name: "Suggest", exact: true })).toBeDisabled();
  await expect(row).toContainText("This Winnie is full: 50 / 50 Challenges. Delete one to add another, or start a new Winnie.");

  await row.getByRole("button", { name: "start a new Winnie" }).click();
  await expect(ownerPage.getByRole("dialog", { name: "Create Winnie" })).toBeVisible();
});
