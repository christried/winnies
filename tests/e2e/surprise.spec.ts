import { migratedGenre } from "../support/genres";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { seedSurpriseCatalog } from "./support/surprise";

// Surprise me in Create Winnie (spec #655, #714): the Owner sees the Genres with Games to draw from (ADR 0014, #858), picks A day, lets
// Winnies surprise them, rerolls one Challenge, removes another and creates the Winnie, which holds the listed Challenges. The Catalog holds every test's
// Games, so the list may draw others' too: the test reads what it drew from the page.

test("an Owner lets Winnies surprise them with A day, rerolls one, removes another and creates the Winnie", async ({ browser, clientAddress, owner, ownerPage }) => {
  const word = owner.user.id.slice(0, 8);
  await seedSurpriseCatalog(browser, clientAddress, Array.from({ length: 14 }, (_, i) => `Surprise ${word} ${String(i + 1).padStart(2, "0")}`), ["rpg", "puzzle"]);
  await seedWinnie(ownerPage.request, { name: "Soulslike marathon" });
  await visit(ownerPage, "/");

  await ownerPage.getByRole("button", { name: "Create Winnie" }).click();
  const dialog = ownerPage.getByRole("dialog", { name: "Create Winnie" });
  await dialog.getByRole("button", { name: "Or let Winnies surprise you" }).click();
  const panel = dialog.getByRole("region", { name: "Or let Winnies surprise you" });

  // The Genres are the list the server keeps, with Games to draw from, read once the Surprise opens.
  await panel.getByRole("button", { name: /^Genres - / }).click();
  const genres = panel.getByRole("group", { name: /^Genres - / });
  for (const genre of ["rpg", "puzzle"])
    await expect(genres.getByRole("button", { name: migratedGenre(genre).name.en, exact: true })).toBeVisible();

  await panel.getByRole("radio", { name: "A day 12 h" }).click();
  await expect(panel.getByRole("spinbutton", { name: "Hours" })).toHaveValue("12");
  await panel.getByRole("button", { name: "Surprise me" }).click();

  // The list, headed by the hours, and no time anywhere in it.
  await expect(panel.getByRole("heading", { name: "for about 12 h" })).toBeVisible();
  const rows = panel.getByRole("list").getByRole("listitem");
  await expect(rows.first()).toBeVisible();
  expect(await rows.count()).toBeGreaterThan(1);
  await expect(panel.getByRole("list")).not.toContainText(/\d+\s*(h|min|s)\b|:\d\d/);
  const gameOf = (index: number) => rows.nth(index).locator("[data-surprise-game]").textContent();

  // A reroll swaps the first in its place.
  const first = await gameOf(0);
  await rows.nth(0).getByRole("button", { name: /^Reroll, / }).click();
  await expect(rows.nth(0).locator("[data-surprise-game]")).not.toHaveText(first!);

  // A removal takes the second out.
  const count = await rows.count();
  const removed = await gameOf(1);
  await rows.nth(1).getByRole("button", { name: /^Remove, / }).click();
  await expect(rows).toHaveCount(count - 1);
  await expect(panel.getByRole("list")).not.toContainText(removed!);

  const listed: string[] = [];
  for (let i = 0; i < count - 1; i++)
    listed.push((await gameOf(i))!);

  // No name typed: the Winnie is named after the hours, and holds the listed Challenges.
  await expect(dialog.getByRole("textbox", { name: "Winnie name" })).toHaveAttribute("placeholder", "Surprise - 12 h");
  await dialog.getByRole("button", { name: "Create Winnie" }).click();
  await expect(dialog).toBeHidden();
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Surprise - 12 h", exact: true })).toBeVisible();
  for (const game of listed)
    await expect(ownerPage.getByRole("listitem").filter({ hasText: game })).toHaveCount(1);
  await expect(ownerPage.getByRole("listitem").filter({ hasText: removed! })).toHaveCount(0);
});
