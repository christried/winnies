import type { Locator, Page } from "@playwright/test";
import type { PlayerRow } from "../support/rows";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { ownerPhone, swipe } from "./support/phone";

// Players (#682, spec #481): an Owner switches Players on in the Winnie settings, builds a team on the Bench (add,
// rename, remove), switches Players off, which hides the Bench and keeps the team, and on again, which brings it back.
// Who plays what (#683): chips drag from the Bench onto a row, between rows and off the list, with a mouse and a finger,
// Put on… works from the keyboard, each move is said in the live region, and a Won sends its chips back to the Bench.
// Several at once and All (#684): with the second switch a Player stands on two rows, All drags onto a row like a
// Player's chip and puts the whole team there, and a Won ends All on its row. The Shared View (#685): a Viewer sees the
// chips, All and the legend, and a change of Players with the next poll, without a highlight.

// The Shared View's poll every 5 s (`POLL_INTERVAL_MS`, viewer.spec.ts), with room for the request and the render.
const POLL_WAIT_MS = 10_000;

/**
 * Switches Players in the Winnie settings and waits for the save.
 * @param page the Owner's Workspace
 * @param on whether it ends on
 */
async function switchPlayers(page: Page, on: boolean) {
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

/**
 * Adds Players on the Bench, each with Enter.
 * @param page the Owner's Workspace
 * @param names who, in order
 */
async function addPlayers(page: Page, names: string[]) {
  const bench = page.getByRole("region", { name: "Bench" });
  for (const name of names) {
    await bench.getByRole("button", { name: "Add a Player" }).click();
    await bench.getByRole("textbox", { name: "Player’s name" }).fill(name);
    await page.keyboard.press("Enter");
    await expect(bench.getByRole("button", { name })).toBeVisible();
  }
}

/**
 * Waits until a chip has landed: its flight and its hop are over, so its box is where it stands.
 * @param chip the chip's button
 */
async function landed(chip: Locator) {
  await expect(chip).toBeVisible();
  await expect.poll(() => chip.evaluate(el => el.getAnimations().length)).toBe(0);
}

/**
 * Carries a chip with the mouse, in steps, from the middle of one part to the middle of another, and lets it go.
 * @param page the Owner's Workspace
 * @param from the chip or seat pressed
 * @param to where it is let go
 */
async function mouseDrag(page: Page, from: Locator, to: Locator) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.mouse.up();
}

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

  await switchPlayers(page, true);
  await expect(bench).toBeVisible();
  await expect(bench.getByText("Add who plays this Winnie with you, then drag them onto the Challenges they play.")).toBeVisible();

  // Three Players, each with Enter
  await addPlayers(page, ["Chris", "Lars", "Steffi"]);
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
  await switchPlayers(page, false);
  await expect(bench).toHaveCount(0);
  await visit(page, "/");
  await expect(page.getByText("Elden Ring").first()).toBeVisible();
  await expect(bench).toHaveCount(0);

  // On again brings the team back
  await switchPlayers(page, true);
  await expect(bench.getByRole("button", { name: "Chris" })).toBeVisible();
  await expect(bench.getByRole("button", { name: "Big Tom" })).toBeVisible();
  await expect(bench.getByText("2 / 12 Players")).toBeVisible();
});

test("an Owner puts Players on Challenges by dragging and with Put on…, and a Won sends its Player back to the Bench", async ({ ownerPage: page }) => {
  test.setTimeout(90_000);
  const winnie = await seedWinnie(page.request, {
    name: "Team night",
    challenges: [
      { game: "Elden Ring" },
      { game: "Celeste", spec: "Farewell" },
      { game: "Hollow Knight" },
    ],
  });
  const [elden, celeste, hollow] = winnie.challengeIds as [string, string, string];
  // Tall enough that the Bench and every row are in sight together: the mouse carries a chip only where it can see.
  await page.setViewportSize({ width: 1280, height: 1200 });
  await visit(page, "/");
  await expect(page.getByText("Elden Ring").first()).toBeVisible();
  const bench = page.getByRole("region", { name: "Bench" });
  const row = (id: string) => page.locator(`[data-row="${id}"]`);
  const live = page.locator("[data-live-region]");
  const assignments = async () => (await ownerRequest<{ assignments: { challengeId: string; playerId: string }[] }>(page.request, "GET", `/api/winnies/${winnie.id}`)).assignments;

  await switchPlayers(page, true);
  await addPlayers(page, ["Chris", "Lars", "Steffi"]);

  // Chris dragged from the Bench onto Elden Ring
  await mouseDrag(page, bench.getByRole("button", { name: "Chris" }), row(elden));
  await expect(row(elden).getByRole("button", { name: "Chris" })).toBeVisible();
  await expect(bench.getByRole("button", { name: "Chris" })).toHaveCount(0);
  await expect(live).toHaveText("Chris is on Elden Ring.");
  await expect(bench.getByText("3 / 12 Players")).toBeVisible();

  // Lars put on Celeste with the keyboard: Enter opens his menu, ArrowRight Put on…, a letter finds Celeste
  await bench.getByRole("button", { name: "Lars" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Put on…" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  const menu = page.getByRole("menu", { name: "Lars" });
  await expect(menu.getByText("Put Lars on…")).toBeVisible();
  await expect(menu.getByRole("menuitemradio", { name: "Bench" })).toBeFocused();
  await expect(menu.getByRole("menuitemradio", { name: "Bench" })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("c");
  await expect(menu.getByRole("menuitemradio", { name: "Celeste" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(row(celeste).getByRole("button", { name: "Lars" })).toBeVisible();
  await expect(live).toHaveText("Lars is on Celeste.");

  // Lars dragged from Celeste onto Hollow Knight, then off the list back to the Bench
  await landed(row(celeste).getByRole("button", { name: "Lars" }));
  await mouseDrag(page, row(celeste).getByRole("button", { name: "Lars" }), row(hollow));
  await expect(row(hollow).getByRole("button", { name: "Lars" })).toBeVisible();
  await expect(row(celeste).getByRole("button", { name: "Lars" })).toHaveCount(0);
  await expect(live).toHaveText("Lars is on Hollow Knight.");
  await landed(row(hollow).getByRole("button", { name: "Lars" }));
  await mouseDrag(page, row(hollow).getByRole("button", { name: "Lars" }), bench);
  await expect(bench.getByRole("button", { name: "Lars" })).toBeVisible();
  await expect(live).toHaveText("Lars is back on the Bench.");
  await expect.poll(async () => (await assignments()).map(a => a.challengeId)).toEqual([elden]);

  // Elden Ring Won: Chris is back on the Bench, and the row shows no chip
  await page.getByRole("switch", { name: "Mark Won, Elden Ring" }).click();
  await expect(bench.getByRole("button", { name: "Chris" })).toBeVisible();
  await expect(row(elden).locator("[data-chip-player]")).toHaveCount(0);
  await expect.poll(assignments).toEqual([]);
});

test("with several at once a Player stands on two Challenges, and All goes on a Challenge until it is Won; a Viewer sees the chips and the legend", async ({ ownerPage: page, page: viewer }) => {
  test.setTimeout(120_000);
  const winnie = await seedWinnie(page.request, {
    name: "Team night",
    challenges: [
      { game: "Elden Ring" },
      { game: "Celeste" },
      { game: "Hollow Knight" },
    ],
  });
  const [elden, celeste, hollow] = winnie.challengeIds as [string, string, string];
  await ownerRequest(page.request, "PATCH", `/api/winnies/${winnie.id}`, { playersOn: true });
  for (const name of ["Chris", "Lars"])
    await ownerRequest<PlayerRow[]>(page.request, "POST", `/api/winnies/${winnie.id}/players`, { name });
  // Tall enough that the Bench and every row are in sight together: the mouse carries a chip only where it can see.
  await page.setViewportSize({ width: 1280, height: 1200 });
  await visit(page, "/");
  const bench = page.getByRole("region", { name: "Bench" });
  const row = (id: string) => page.locator(`[data-row="${id}"]`);
  const live = page.locator("[data-live-region]");
  const read = () => ownerRequest<{ assignments: { challengeId: string; playerId: string }[]; challenges: { id: string; allPlayers: boolean }[]; players: PlayerRow[] }>(page.request, "GET", `/api/winnies/${winnie.id}`);
  const allOn = async () => (await read()).challenges.filter(c => c.allPlayers).map(c => c.id);
  await expect(bench.getByRole("button", { name: "Chris" })).toBeVisible();

  // The second switch, under Players in the Winnie settings
  await page.getByRole("button", { name: "More Winnie options" }).click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  const dialog = page.getByRole("dialog", { name: "Winnie settings" });
  const several = dialog.getByRole("switch", { name: "A Player can be on several Challenges at once" });
  await several.click();
  await expect(several).toHaveAttribute("aria-checked", "true");
  await expect(dialog.getByRole("status")).toHaveText("Saved.");
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toHaveCount(0);

  // Chris dragged onto Elden Ring, then ticked on Celeste too: he stands on both
  await mouseDrag(page, bench.getByRole("button", { name: "Chris" }), row(elden));
  await expect(live).toHaveText("Chris is on Elden Ring.");
  await landed(row(elden).getByRole("button", { name: "Chris" }));
  await row(elden).getByRole("button", { name: "Chris" }).click();
  const menu = page.getByRole("menu", { name: "Chris" });
  await menu.getByRole("menuitem", { name: "Put on…" }).click();
  await expect(menu.getByText("Chris can be on several Challenges at once.")).toBeVisible();
  await expect(menu.getByRole("menuitemcheckbox", { name: "Elden Ring" })).toHaveAttribute("aria-checked", "true");
  await menu.getByRole("menuitemcheckbox", { name: "Celeste" }).click();
  await expect(row(celeste).getByRole("button", { name: "Chris" })).toBeVisible();
  await expect(row(elden).getByRole("button", { name: "Chris" })).toBeVisible();
  await expect(live).toHaveText("Chris is on Celeste.");
  await expect.poll(async () => (await read()).assignments.map(a => a.challengeId).sort()).toEqual([elden, celeste].sort());

  // All, the Bench's first seat, dragged onto Hollow Knight: the row shows the All chip
  await mouseDrag(page, bench.getByRole("button", { name: "All Players" }), row(hollow));
  const allChip = row(hollow).getByRole("button", { name: "All Players" });
  await expect(allChip).toBeVisible();
  await expect(live).toHaveText("All Players are on Hollow Knight.");
  await expect(bench.getByRole("button", { name: "All Players" })).toBeVisible();
  await expect.poll(allOn).toEqual([hollow]);

  // All ticked on Elden Ring too, from its chip's Put on…: Chris leaves that row, and stays on Celeste
  await landed(allChip);
  await allChip.click();
  const allMenu = page.getByRole("menu", { name: "All Players" });
  await allMenu.getByRole("menuitem", { name: "Put on…" }).click();
  await allMenu.getByRole("menuitemcheckbox", { name: "Elden Ring" }).click();
  await expect(row(elden).getByRole("button", { name: "All Players" })).toBeVisible();
  await expect(row(elden).getByRole("button", { name: "Chris" })).toHaveCount(0);
  await expect(row(celeste).getByRole("button", { name: "Chris" })).toBeVisible();
  await expect.poll(allOn).toEqual([elden, hollow]);

  // A Viewer (#685) sees each row's chips or All, read-only, and the legend of the team in the order added
  await visit(viewer, sharePath(winnie));
  const shared = (id: string) => viewer.locator(`[data-row="${id}"]`);
  const legend = viewer.getByRole("region", { name: "Players" });
  await expect(legend.getByRole("listitem")).toHaveText(["CChris", "LLars"]);
  await expect(shared(celeste).getByRole("img", { name: "Chris" })).toBeVisible();
  await expect(shared(elden).getByRole("img", { name: "All Players" })).toBeVisible();
  await expect(shared(hollow).getByRole("img", { name: "All Players" })).toBeVisible();
  await expect(viewer.getByRole("button", { name: "Chris" })).toHaveCount(0);

  // Lars put on Celeste reaches the Viewer with the next poll, and rings no row
  await ownerRequest(page.request, "POST", `/api/winnies/${winnie.id}/assign`, { player: (await read()).players.find(p => p.name === "Lars")!.id, target: celeste });
  await expect(shared(celeste).getByRole("img", { name: "Lars" })).toBeVisible({ timeout: POLL_WAIT_MS });
  await expect(shared(celeste).getByRole("img")).toHaveCount(2);
  await expect(viewer.locator("[data-highlight]")).toHaveCount(0);

  // Elden Ring Won: All ends there, Hollow Knight keeps it
  await page.getByRole("switch", { name: "Mark Won, Elden Ring" }).click();
  await expect(row(elden).locator("[data-chip-player]")).toHaveCount(0);
  await expect(row(hollow).getByRole("button", { name: "All Players" })).toBeVisible();
  await expect.poll(allOn).toEqual([hollow]);
  await expect(shared(elden).getByRole("img", { name: "All Players" })).toHaveCount(0, { timeout: POLL_WAIT_MS });
  await expect(shared(hollow).getByRole("img", { name: "All Players" })).toBeVisible();
});

test("on a phone, a finger carries a Player from the Bench onto a row and off the list back", async ({ browser, owner }) => {
  test.setTimeout(60_000);
  const { context, page } = await ownerPhone(browser, owner);
  const winnie = await seedWinnie(page.request, {
    name: "Team night",
    challenges: [
      { game: "Elden Ring" },
      { game: "Celeste" },
    ],
  });
  const [elden] = winnie.challengeIds as [string, string];
  await ownerRequest(page.request, "PATCH", `/api/winnies/${winnie.id}`, { playersOn: true });
  await ownerRequest<PlayerRow[]>(page.request, "POST", `/api/winnies/${winnie.id}/players`, { name: "Chris" });
  await visit(page, "/");
  const bench = page.getByRole("region", { name: "Bench" });
  const row = page.locator(`[data-row="${elden}"]`);
  const seat = bench.getByRole("button", { name: "Chris" });
  await expect(seat).toBeVisible();
  // The Bench at the top of the screen: the first row is in sight under it.
  await bench.evaluate(el => el.scrollIntoView({ block: "start" }));

  /**
   * The finger's way from the middle of one part to the middle of another.
   * @param from where the finger goes down
   * @param to where it is lifted
   * @returns how far right and down it moves, in px
   */
  async function way(from: Locator, to: Locator) {
    const a = (await from.boundingBox())!;
    const b = (await to.boundingBox())!;
    return { dx: b.x + b.width / 2 - (a.x + a.width / 2), dy: b.y + b.height / 2 - (a.y + a.height / 2) };
  }

  const onto = await way(seat, row);
  await swipe(seat, onto.dy, { dx: onto.dx, steps: 12 });
  const chip = row.getByRole("button", { name: "Chris" });
  await landed(chip);
  await expect(seat).toHaveCount(0);
  await expect(bench.getByText("Everyone is on a Challenge.")).toBeVisible();
  // The sheet did not open: the finger dragged, it did not tap.
  await expect(page.getByRole("menu")).toHaveCount(0);

  const back = await way(chip, bench);
  await swipe(chip, back.dy, { dx: back.dx, steps: 12 });
  await expect(seat).toBeVisible();
  await expect(chip).toHaveCount(0);
  await context.close();
});
