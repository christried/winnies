import type { Page } from "@playwright/test";
import { expect, test, visit } from "./fixtures";

// The Workspace in German (#542, spec #483): the Winnie card, the list and the rows read German for an Owner who chose
// Deutsch. What the Owner typed stays as typed. The dialogs, toasts and announcements are #543's and the refusals #541's,
// so this reads only the card, the list, the rows and the menus.

const NAME = "Kitty vs. the world";

/**
 * Stores Deutsch as the account's language, as the cog does.
 * @param page the Owner's page
 */
async function chooseGerman(page: Page) {
  expect((await page.request.put("/api/user/language", {
    data: { language: "de" },
  })).ok()).toBe(true);
}

test("in German, creating a Winnie and adding a Challenge read German", async ({ ownerPage }) => {
  await chooseGerman(ownerPage);
  await visit(ownerPage, "/");

  // The welcome, which creates the first Winnie.
  const welcome = ownerPage.getByRole("region", { name: "Willkommen, Test Owner!" });
  await expect(welcome).toContainText("Ein Winnie ist deine Liste von Gaming-Challenges");
  await expect(welcome.getByRole("listitem")).toHaveText([
    "1Benenn deinen Winnie",
    "2Füg deine Challenges hinzu",
    "3Teil deinen Winnie",
  ]);
  const field = welcome.getByRole("textbox", { name: "Name des Winnies" });
  await expect(field).toHaveAttribute("placeholder", "Benenn deinen Winnie, z. B. Kitty vs. the world");
  await field.fill(NAME);
  await welcome.getByRole("button", { name: "Winnie erstellen" }).click();

  // The Winnie card and the empty list, the name as typed.
  await expect(ownerPage.getByRole("heading", { level: 1, name: NAME, exact: true })).toBeVisible();
  await expect(ownerPage.getByText("Noch keine Challenges")).toBeVisible();
  await expect(ownerPage.getByRole("button", { name: "Winnie starten" })).toBeDisabled();
  await expect(ownerPage.getByRole("timer", { name: "Gesamt-Timer" })).toBeVisible();
  await expect(ownerPage.getByRole("heading", { level: 2, name: "Challenges" })).toBeVisible();
  await expect(ownerPage.getByRole("heading", { level: 3, name: "Erstell deine erste Challenge" })).toBeVisible();

  // The add row.
  const add = ownerPage.getByRole("form", { name: "Challenge hinzufügen" });
  await add.getByRole("textbox", { name: "Spiel" }).fill("Elden Ring");
  await add.getByRole("textbox", { name: "Siegbedingung" }).fill("Malenia, no summons");
  await expect(add.getByRole("textbox", { name: "Siegbedingung" })).toHaveAttribute("placeholder", "Siegbedingung (optional)");
  await expect(add.getByRole("switch", { name: "Zähler" })).toBeVisible();
  await add.getByRole("button", { name: "Challenge hinzufügen" }).click();

  // The row: its controls are named in German and carry the game as typed.
  await expect(ownerPage.getByText("Malenia, no summons")).toBeVisible();
  await expect(ownerPage.getByText("0 / 1 gewonnen · 0 %")).toBeVisible();
  await expect(ownerPage.getByRole("button", { name: "Starten, Elden Ring" })).toBeVisible();
  await expect(ownerPage.getByRole("switch", { name: "Als gewonnen markieren, Elden Ring" })).toBeVisible();
  await expect(ownerPage.getByRole("timer", { name: "Challenge-Timer, Elden Ring" })).toBeVisible();
  await expect(ownerPage.getByRole("button", { name: "Ziehen zum Sortieren, Elden Ring" })).toBeAttached();

  // The Challenge's menu.
  await ownerPage.getByRole("button", { name: "Weitere Optionen für Elden Ring" }).click();
  await expect(ownerPage.getByRole("menu").getByRole("menuitem")).toHaveText([
    "Bearbeiten",
    "Zähler hinzufügen",
    "Anpinnen",
    "Timer zurücksetzen",
    "Duplizieren",
    "Löschen",
  ]);
  await ownerPage.keyboard.press("Escape");

  // The Winnie's menu, the picker with its German date, and the Share menu.
  await ownerPage.getByRole("button", { name: "Weitere Winnie-Optionen" }).click();
  await expect(ownerPage.getByRole("menu").getByRole("menuitem")).toHaveText([
    "Umbenennen",
    "Winnie duplizieren",
    "Winnie löschen",
  ]);
  await ownerPage.keyboard.press("Escape");

  await ownerPage.getByRole("button", { name: `Winnie wechseln, ${NAME}` }).click();
  const picker = ownerPage.getByRole("menu");
  await expect(picker.getByText("Deine Winnies")).toBeVisible();
  await expect(picker.getByRole("menuitem", { name: NAME })).toHaveAccessibleName(/^Kitty vs\. the world erstellt \d{2}\.\d{2}\.\d{2}$/);
  await ownerPage.keyboard.press("Escape");

  await ownerPage.getByRole("button", { name: "Teilen" }).click();
  await expect(ownerPage.getByRole("heading", { name: "Diesen Winnie teilen" })).toBeVisible();
  await expect(ownerPage.getByRole("heading", { name: "Zuschauer-Ansicht" })).toBeVisible();
  await expect(ownerPage.getByRole("button", { name: "Kopieren" })).toHaveCount(2);
});
