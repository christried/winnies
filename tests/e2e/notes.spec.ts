import { seedWinnie } from "../support/owner-api";
import { overlayPath, sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";

// The Note on the Shared View (#582, spec #566): the Owner writes a note in the Workspace, an open Shared View shows it
// at its next poll, and a Viewer previews it with a resting mouse, pins it with a click and closes it with Esc. The
// Overlay reads the same payload and draws no note. The popover's look, its long notes and its other ways to close are
// pinned in the component tests (`tests/components/shared/challenge-row.test.ts`).

// The cadence of #173 (POLL_INTERVAL_MS in app/utils/shared-poll.ts) plus the margin `viewer.spec.ts` explains.
const POLL_WAIT_MS = 5_000 + 5_000;

const NOTE_FIRST_LINE = "Bleed build only.";
const NOTE_SECOND_LINE = "No Mimic Tear either.";
const NOTE = `${NOTE_FIRST_LINE}\n${NOTE_SECOND_LINE}`;

test("an Owner writes a note, a Viewer previews, pins and closes it on the Shared View, and the Overlay shows none", async ({ page, ownerPage }) => {
  // Hydration of two pages, the save, then up to POLL_WAIT_MS: more than the default 30 s allows for.
  test.setTimeout(60_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Notes test Winnie",
    challenges: [
      { game: "Elden Ring" },
      { game: "Celeste" },
    ],
  });

  // The Viewer has the Shared View open before the note exists: no row has a note button.
  await visit(page, sharePath(winnie));
  const row = page.getByRole("listitem").filter({ hasText: "Elden Ring" });
  await expect(row).toBeVisible();
  await expect(page.locator("[data-note-button]")).toHaveCount(0);

  // The Owner writes it in the Workspace: the menu's Add note opens the edit card at the note field, Shift+Enter makes
  // the line break, Enter saves.
  await visit(ownerPage, "/");
  await ownerPage.getByRole("button", { name: "More options for Elden Ring" }).click();
  await ownerPage.getByRole("menuitem", { name: "Add note" }).click();
  const field = ownerPage.getByRole("textbox", { name: "Note (optional)" });
  await expect(field).toBeFocused();
  await field.pressSequentially(NOTE_FIRST_LINE);
  await ownerPage.keyboard.press("Shift+Enter");
  await field.pressSequentially(NOTE_SECOND_LINE);
  const saved = ownerPage.waitForResponse(response => response.request().method() === "PATCH" && response.ok());
  await ownerPage.keyboard.press("Enter");
  await saved;

  // The open Shared View shows it at its next poll, without a reload: the pill after the game, named after the note.
  const pill = row.getByRole("button", { name: `Note: ${NOTE}` });
  await expect(pill).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(pill).toHaveText("Note");
  await expect(page.locator("[data-note-button]")).toHaveCount(1);
  const popover = page.getByRole("note");

  // A resting mouse previews it, with its line break; leaving the button closes the preview.
  await pill.hover();
  await expect(popover).toBeVisible();
  await expect(popover.locator("[data-note-text]")).toHaveText(NOTE, { useInnerText: true });
  await expect(pill).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("heading", { level: 1 }).hover();
  await expect(popover).toHaveCount(0);

  // A click pins it: the mouse leaving keeps it. Esc closes it with the focus back on the pill.
  await pill.click();
  await expect(popover).toBeVisible();
  await expect(popover.getByRole("button", { name: "Close note" })).toBeVisible();
  await page.getByRole("heading", { level: 1 }).hover();
  await expect(popover).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(popover).toHaveCount(0);
  await expect(pill).toBeFocused();
  await expect(pill).toHaveAttribute("aria-expanded", "false");

  // The Overlay draws no note: no button, and none of its words.
  await visit(page, overlayPath(winnie));
  await expect(page.getByText("Elden Ring", { exact: true })).toBeVisible();
  await expect(page.locator("[data-note-button]")).toHaveCount(0);
  await expect(page.getByText(NOTE_FIRST_LINE)).toHaveCount(0);
  await expect(page.getByText(NOTE_SECOND_LINE)).toHaveCount(0);
});
