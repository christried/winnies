import type { Page } from "@playwright/test";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// The Workspace in German (#542, spec #483): the Winnie card, the list and the rows read German for an Owner who chose
// Deutsch. What the Owner typed stays as typed. The dialogs, toasts and announcements (#543) read German too: a Won's
// announcement and a Quota refusal stand for them here; the rest is pinned in the unit tests and the component tests.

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

  // The welcome, which opens Create Winnie for the first Winnie (#793).
  const welcome = ownerPage.getByRole("region", { name: "Willkommen, Test Owner!" });
  await expect(welcome.getByText("Eine Winnie ist deine Liste von Gaming-Challenges, mit einem Gesamt-Timer, der läuft, während du spielst.", { exact: true })).toBeVisible();
  await expect(welcome.getByRole("button", { name: "Winniebert anstupsen" })).toBeVisible();
  const field = welcome.getByRole("textbox", { name: "Name der Winnie" });
  await expect(field).toHaveAttribute("placeholder", "Benenn deine Winnie, z. B. Kitty vs. the world");
  await field.fill(NAME);
  await welcome.getByRole("button", { name: "Winnie erstellen" }).click();
  const dialog = ownerPage.getByRole("dialog", { name: "Winnie erstellen" });
  await expect(dialog.getByRole("textbox", { name: "Name der Winnie" })).toHaveValue(NAME);
  await dialog.getByRole("button", { name: "Winnie erstellen" }).click();
  // Until its leave has played the dialog is still modal and the page under it inert: a fill there types nowhere.
  await expect(dialog).toBeHidden();

  // The Winnie card and the empty list, the name as typed.
  await expect(ownerPage.getByRole("heading", { level: 1, name: NAME, exact: true })).toBeVisible();
  await expect(ownerPage.getByText("Noch keine Challenges")).toBeVisible();
  await expect(ownerPage.getByRole("button", { name: "Winnie starten" })).toBeDisabled();
  await expect(ownerPage.getByRole("timer", { name: "Gesamt-Timer" })).toBeVisible();
  await expect(ownerPage.getByRole("heading", { level: 2, name: "Challenges" })).toBeVisible();
  await expect(ownerPage.getByRole("heading", { level: 3, name: "Erstell deine erste Challenge" })).toBeVisible();

  // The add row.
  const add = ownerPage.getByRole("form", { name: "Challenge hinzufügen" });
  await add.getByRole("combobox", { name: "Spiel" }).fill("Elden Ring");
  await add.getByRole("combobox", { name: "Variante" }).fill("Malenia, no summons");
  await expect(add.getByRole("combobox", { name: "Variante" })).toHaveAttribute("placeholder", "Variante (optional)");
  await expect(add.getByRole("switch", { name: "Zähler" })).toBeVisible();
  await add.getByRole("button", { name: "Hinzufügen", exact: true }).click();

  // The row: its controls are named in German and carry the game as typed.
  await expect(ownerPage.getByText("Malenia, no summons")).toBeVisible();
  await expect(ownerPage.getByText("0 / 1 gewonnen - 0 %")).toBeVisible();
  await expect(ownerPage.getByRole("button", { name: "Starten, Elden Ring" })).toBeVisible();
  await expect(ownerPage.getByRole("switch", { name: "Als gewonnen markieren, Elden Ring" })).toBeVisible();
  await expect(ownerPage.getByRole("timer", { name: "Challenge-Timer, Elden Ring" })).toBeVisible();
  await expect(ownerPage.getByRole("button", { name: "Ziehen zum Sortieren, Elden Ring" })).toBeAttached();

  // The Challenge's menu.
  await ownerPage.getByRole("button", { name: "Weitere Optionen für Elden Ring" }).click();
  await expect(ownerPage.getByRole("menu").getByRole("menuitem")).toHaveText([
    "Bearbeiten",
    "Zähler hinzufügen",
    "Notiz hinzufügen",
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
    "Briefing hinzufügen",
    "Duplizieren",
    "Einstellungen",
    "Löschen",
  ]);
  await ownerPage.keyboard.press("Escape");

  await ownerPage.getByRole("button", { name: `Winnie wechseln, ${NAME}` }).click();
  const picker = ownerPage.getByRole("menu");
  await expect(picker.getByText("Deine Winnies")).toBeVisible();
  await expect(picker.getByRole("menuitem", { name: NAME })).toHaveAccessibleName(/^Kitty vs\. the world erstellt \d{2}\.\d{2}\.\d{2}$/);
  await ownerPage.keyboard.press("Escape");

  await ownerPage.getByRole("button", { name: "Teilen" }).click();
  await expect(ownerPage.getByRole("heading", { name: "Diese Winnie teilen" })).toBeVisible();
  await expect(ownerPage.getByRole("heading", { name: "Zuschauer-Ansicht" })).toBeVisible();
  await expect(ownerPage.getByRole("button", { name: "Kopieren" })).toHaveCount(2);
});

test("in German, a Won is announced in German", async ({ ownerPage }) => {
  await chooseGerman(ownerPage);
  await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Celeste" },
      { game: "Hades" },
      { game: "Tetris" },
    ],
  });
  await visit(ownerPage, "/");

  await ownerPage.getByRole("switch", { name: "Als gewonnen markieren, Celeste" }).click();
  await expect(ownerPage.locator("[data-live-region]")).toHaveText("Celeste gewonnen. 1 / 3 gewonnen.");
});

test("in German, the Winnie Quota refuses in German", async ({ ownerPage }) => {
  await chooseGerman(ownerPage);
  // Ten Winnies are the day's Winnie Quota.
  for (let i = 1; i <= 10; i++)
    await seedWinnie(ownerPage.request, { name: `Older ${i}` });
  await visit(ownerPage, "/");

  await ownerPage.getByRole("button", { name: "Winnie erstellen" }).click();
  const dialog = ownerPage.getByRole("dialog", { name: "Winnie erstellen" });
  await dialog.getByRole("textbox", { name: "Name der Winnie" }).fill(NAME);
  await dialog.getByRole("button", { name: "Winnie erstellen" }).click();

  await expect(dialog.getByRole("status"))
    .toHaveText(/^Du kannst 10 Winnies pro Tag erstellen\.\s*Versuch es in (24 Std\.|23 Std\. \d+ Min\.) nochmal\.$/);
  await dialog.getByRole("button", { name: "Alles klar" }).click();
  await expect(dialog).toHaveCount(0);
});
