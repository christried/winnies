import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// What an Owner sees and a screen reader hears when a field is refused (#312): the message under the input, announced,
// tied to the input and gone once the input is right. The look and the shake are pinned in the component tests.

const NAME = "Kitty vs. the world";

test("the add row refuses an empty Game with a message tied to the input", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, { name: NAME });
  await visit(ownerPage, "/");
  const game = ownerPage.getByRole("combobox", { name: "Game" });
  await expect(game).not.toHaveAttribute("aria-invalid", "true");

  // Untouched and spaces alike: the row checks the trimmed game itself (#414).
  await ownerPage.getByRole("button", { name: "Add", exact: true }).click();

  const alert = ownerPage.getByRole("alert");
  await expect(alert).toHaveText("Type a game first, then add it.");
  await expect(game).toHaveAttribute("aria-invalid", "true");
  await expect(game).toHaveAccessibleDescription("Type a game first, then add it.");
  await expect(game).toBeFocused();

  // An edit takes the message away; spaces only are refused again, by Enter.
  await game.fill("   ");
  await expect(alert).toHaveCount(0);
  await expect(game).not.toHaveAttribute("aria-invalid", "true");
  await game.press("Enter");
  await expect(alert).toHaveText("Type a game first, then add it.");
});

test("the add row refuses a game past 80 characters and says how long it is", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, { name: NAME });
  await visit(ownerPage, "/");
  const game = ownerPage.getByRole("combobox", { name: "Game" });

  await game.fill("g".repeat(81));
  await game.press("Enter");

  await expect(ownerPage.getByRole("alert")).toHaveText("Keep it to 80 characters. This one has 81.");
  await expect(game).toHaveValue("g".repeat(81));
  await expect(ownerPage.getByRole("heading", { name: "Create your first Challenge" })).toBeVisible();
});

test("Create Winnie refuses an empty name with a message tied to the input", async ({ ownerPage }) => {
  // With no Winnie the nav has no Create Winnie: the welcome is where the first one is made (#399).
  await seedWinnie(ownerPage.request, { name: "Soulslike marathon" });
  await visit(ownerPage, "/");
  await ownerPage.getByRole("button", { name: "Create Winnie" }).click();

  const dialog = ownerPage.getByRole("dialog", { name: "Create Winnie" });
  const name = dialog.getByRole("textbox", { name: "Winnie name" });
  // Untouched and spaces alike: the form checks the trimmed name itself (#398).
  await dialog.getByRole("button", { name: "Create Winnie" }).click();

  await expect(dialog.getByRole("alert")).toHaveText("Give your Winnie a name.");
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(name).toHaveAccessibleDescription("Give your Winnie a name.");
  // Refused, so the dialog stays.
  await expect(dialog).toBeVisible();

  // An edit takes the message away; spaces only are refused again, by Enter.
  await name.fill("   ");
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await name.press("Enter");
  await expect(dialog.getByRole("alert")).toHaveText("Give your Winnie a name.");
});
