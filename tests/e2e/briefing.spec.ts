import type { WinnieRow } from "../support/rows";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { sharePath } from "../support/share-address";
import { expect, visit } from "./fixtures";
import { hold } from "./support/hold";
import { makeMyCopy, nameField, playButton, promptOf, test } from "./support/play-myself";

// The Briefing's journey (#766, spec #763): the Owner writes a Briefing with a link from the Winnie menu, and a Viewer's
// Shared View in a second context shows the card open under the Winnie's head. The Owner starts the Winnie and the card
// folds; the Owner edits the Briefing with the panel's pencil and the card shows the chip "Briefing updated", folded as
// it was, and the live region says so. Play this myself! carries the Briefing into the Viewer's Copy. The Viewer's
// browser asks for reduced motion, so the highlight stays until the next change (B01's reduced end state).

// One poll interval of #173 (5 s), plus the request, the render and a poll already in flight (see viewer.spec.ts).
const POLL_WAIT_MS = 10_000;

const NAME = "Kitty vs. the world";
const BRIEFING = "Download everything beforehand.\nMake an account at https://www.speedrun.com so your times count.";
const EDITED = `${BRIEFING}\nPlay the tutorial first.`;

test("a Briefing written on the Workspace shows open for a Viewer, folds once started, highlights an edit and comes along in a Copy", async ({ ownerPage, viewerPage }) => {
  test.setTimeout(90_000);
  const winnie = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Elden Ring" },
    ],
  });

  // The Owner adds it from the Winnie menu.
  await visit(ownerPage, "/");
  await ownerPage.getByRole("button", { name: "More Winnie options" }).click();
  await ownerPage.getByRole("menuitem", { name: "Add Briefing" }).click();
  let dialog = ownerPage.getByRole("dialog", { name: "Add Briefing" });
  const field = dialog.getByRole("textbox", { name: "Briefing" });
  await expect(field).toBeFocused();
  await field.fill(BRIEFING);
  await expect(dialog.getByText(`${BRIEFING.length} / 1000`)).toBeVisible();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  const panel = ownerPage.locator("[data-hero]").getByRole("region", { name: "Briefing", exact: true });
  await expect(panel.getByRole("button", { name: "Briefing", exact: true })).toHaveAttribute("aria-expanded", "true");
  await expect(panel.getByRole("link", { name: "https://www.speedrun.com (opens in a new tab)" })).toBeVisible();

  // A Viewer sees the card open, its address a link to a new tab.
  await viewerPage.emulateMedia({ reducedMotion: "reduce" });
  await visit(viewerPage, sharePath(winnie));
  const card = viewerPage.getByRole("region", { name: "Briefing", exact: true });
  const head = card.getByRole("button", { name: "Briefing", exact: true });
  await expect(head).toHaveAttribute("aria-expanded", "true");
  const link = card.getByRole("link", { name: "https://www.speedrun.com (opens in a new tab)" });
  await expect(link).toHaveAttribute("href", "https://www.speedrun.com");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");

  // The Owner starts the Winnie: the card folds, and so does the Owner's panel.
  await ownerPage.locator("[data-hero]").getByRole("button", { name: "Start Winnie" }).click();
  await expect(panel.getByRole("button", { name: "Briefing", exact: true })).toHaveAttribute("aria-expanded", "false");
  await expect(head).toHaveAttribute("aria-expanded", "false", { timeout: POLL_WAIT_MS });
  await expect(card.locator("[data-chip]")).toHaveCount(0);

  // The Owner edits it with the panel's pencil: the Viewer's folded card shows the chip and stays folded.
  await panel.getByRole("button", { name: "Edit Briefing" }).click();
  dialog = ownerPage.getByRole("dialog", { name: "Edit Briefing" });
  await expect(dialog.getByRole("textbox", { name: "Briefing" })).toHaveValue(BRIEFING);
  await dialog.getByRole("textbox", { name: "Briefing" }).fill(EDITED);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(card.locator("[data-chip]")).toHaveText("Briefing updated", { timeout: POLL_WAIT_MS });
  await expect(head).toHaveAttribute("aria-expanded", "false");
  await expect(viewerPage.locator("[data-live-region]")).toHaveText("The Briefing was updated.");

  // Play this myself! carries it, and the Copy dialog says so.
  await playButton(viewerPage).click();
  const prompt = promptOf(viewerPage);
  await expect(nameField(prompt)).toBeFocused();
  await expect(prompt.getByRole("region", { name: "Comes with you" })).toContainText("The Briefing comes along.");
  await nameField(prompt).fill("My try");
  await hold(makeMyCopy(prompt));
  await expect(viewerPage.getByRole("dialog", { name: "It’s yours. Go win." })).toBeVisible();
  const list = await ownerRequest<{ id: string }[]>(viewerPage.request, "GET", "/api/winnies");
  const copy = await ownerRequest<WinnieRow>(viewerPage.request, "GET", `/api/winnies/${list[0]!.id}`);
  expect(copy).toMatchObject({ name: "My try", briefing: EDITED });
});
