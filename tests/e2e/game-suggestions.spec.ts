import { signInAsOwner } from "../support/owner";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// Game suggestions (spec #213, #679): what other Owners played is suggested under the add row's game field, and picking
// one adds the Challenge with the Game's name.

test("an Owner types part of a game another Owner played, picks it and adds the Challenge with its name", async ({ browser, clientAddress, owner, ownerPage }) => {
  // A word of this test's own: the Catalog holds every test's games
  const word = `Zq${owner.user.id.replace(/[^a-f]/g, "").slice(0, 6)}`;
  const game = `The Legend of ${word}: Tears`;

  const other = await signInAsOwner("catalogkitty");
  const otherContext = await browser.newContext({ extraHTTPHeaders: clientAddress });
  await otherContext.addCookies(other.cookies);
  await seedWinnie(otherContext.request, {
    name: "Played before",
    challenges: [
      { game },
    ],
  });
  await otherContext.close();

  await seedWinnie(ownerPage.request, { name: "My first" });
  await visit(ownerPage, "/");
  const addRow = ownerPage.getByRole("form", { name: "Add Challenge" });
  const field = addRow.getByRole("combobox", { name: "Game" });

  await field.pressSequentially(`${word.toLowerCase()} tea`);
  const list = ownerPage.getByRole("listbox", { name: "Game suggestions" });
  await expect(list.getByRole("option")).toHaveText([game]);
  await expect(field).toHaveAttribute("aria-expanded", "true");
  await list.getByRole("option", { name: game }).click();

  await expect(list).toHaveCount(0);
  await expect(field).toHaveValue(game);
  await addRow.getByRole("textbox", { name: "Win Condition" }).fill("All shrines");
  await addRow.getByRole("button", { name: "Add Challenge" }).click();

  const row = ownerPage.getByRole("listitem").filter({ hasText: game });
  await expect(row).toBeVisible();
  await expect(row).toContainText("All shrines");
  await expect(field).toHaveValue("");
});
