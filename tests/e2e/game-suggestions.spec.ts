import { signInAsOwner } from "../support/owner";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// Game suggestions (spec #213, #679, #680): what other Owners played is suggested under the add row's game field, and
// once the game is a known one, that Game's Win Conditions under the Win Condition field; picking both adds the Challenge
// with the Game's name and the Win Condition.

test("an Owner picks a game and a Win Condition another Owner played and adds the Challenge with both", async ({ browser, clientAddress, owner, ownerPage }) => {
  // A word of this test's own: the Catalog holds every test's games
  const word = `Zq${owner.user.id.replace(/[^a-f]/g, "").slice(0, 6)}`;
  const game = `The Legend of ${word}: Tears`;

  const other = await signInAsOwner("catalogkitty");
  const otherContext = await browser.newContext({ extraHTTPHeaders: clientAddress });
  await otherContext.addCookies(other.cookies);
  await seedWinnie(otherContext.request, {
    name: "Played before",
    challenges: [
      { game, spec: "All shrines" },
      { game, spec: "No paraglider" },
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

  const spec = addRow.getByRole("combobox", { name: "Win Condition" });
  await spec.click();
  const conditions = ownerPage.getByRole("listbox", { name: "Win Condition suggestions" });
  await expect(conditions.getByRole("option")).toHaveText(["All shrines", "No paraglider"]);
  await expect(spec).toHaveAttribute("aria-expanded", "true");
  await conditions.getByRole("option", { name: "All shrines" }).click();
  await expect(conditions).toHaveCount(0);
  await expect(spec).toHaveValue("All shrines");
  await addRow.getByRole("button", { name: "Add Challenge" }).click();

  const row = ownerPage.getByRole("listitem").filter({ hasText: game });
  await expect(row).toBeVisible();
  await expect(row).toContainText("All shrines");
  await expect(field).toHaveValue("");
});
