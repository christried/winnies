import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// Players (#682, spec #481): an Owner switches Players on in the Winnie settings, builds a team on the Bench (add,
// rename, remove), switches Players off, which hides the Bench and keeps the team, and on again, which brings it back.

test("an Owner switches Players on, builds the team on the Bench, and switching off hides it and keeps it", async ({ ownerPage: page }) => {
  test.setTimeout(60_000);
  const winnie = await seedWinnie(page.request, {
    name: "Team night",
    challenges: [
      { game: "Elden Ring" },
    ],
  });
  await visit(page, "/");
  const bench = page.getByRole("region", { name: "Bench" });
  await expect(page.getByText("Elden Ring").first()).toBeVisible();
  await expect(bench).toHaveCount(0);

  /**
   * Switches Players in the Winnie settings and waits for the save.
   * @param on whether it ends on
   */
  async function switchPlayers(on: boolean) {
    await page.getByRole("button", { name: "More Winnie options" }).click();
    await page.getByRole("menuitem", { name: "Settings" }).click();
    const dialog = page.getByRole("dialog", { name: "Winnie settings" });
    const players = dialog.getByRole("switch", { name: "Players" });
    await expect(dialog.getByText("Viewers see the Players’ names on the Shared View.")).toBeVisible();
    await players.click();
    await expect(players).toHaveAttribute("aria-checked", String(on));
    await expect(dialog.getByRole("status")).toHaveText("Saved.");
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(dialog).toHaveCount(0);
  }

  await switchPlayers(true);
  await expect(bench).toBeVisible();
  await expect(bench.getByText("Add who plays this Winnie with you, then drag them onto the Challenges they play.")).toBeVisible();

  // Three Players, each with Enter
  for (const name of ["Chris", "Lars", "Steffi"]) {
    await bench.getByRole("button", { name: "Add a Player" }).click();
    await bench.getByRole("textbox", { name: "Player’s name" }).fill(name);
    await page.keyboard.press("Enter");
    await expect(bench.getByRole("button", { name })).toBeVisible();
  }
  await expect(bench.getByText("3 / 12 Players")).toBeVisible();

  // Lars is renamed, Steffi removed
  await bench.getByRole("button", { name: "Lars" }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await bench.getByRole("textbox", { name: "Player’s name" }).fill("Big Tom");
  await page.keyboard.press("Enter");
  await expect(bench.getByRole("button", { name: "Big Tom" })).toContainText("BT");
  await bench.getByRole("button", { name: "Steffi" }).click();
  await page.getByRole("menuitem", { name: "Remove" }).click();
  await expect(bench.getByRole("button", { name: "Steffi" })).toHaveCount(0);
  await expect.poll(async () => (await ownerRequest<{ players: { name: string }[] }>(page.request, "GET", `/api/winnies/${winnie.id}`)).players.map(p => p.name)).toEqual(["Chris", "Big Tom"]);

  // Off hides the Bench, the team is kept; a reload agrees
  await switchPlayers(false);
  await expect(bench).toHaveCount(0);
  await visit(page, "/");
  await expect(page.getByText("Elden Ring").first()).toBeVisible();
  await expect(bench).toHaveCount(0);

  // On again brings the team back
  await switchPlayers(true);
  await expect(bench.getByRole("button", { name: "Chris" })).toBeVisible();
  await expect(bench.getByRole("button", { name: "Big Tom" })).toBeVisible();
  await expect(bench.getByText("2 / 12 Players")).toBeVisible();
});
