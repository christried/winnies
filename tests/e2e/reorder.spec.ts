import type { Browser, Locator, Page } from "@playwright/test";
import type { SignedInOwner } from "../support/owner";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { entranceInView } from "./support/entrance";
import { ownerPhone, swipe } from "./support/phone";

// Reordering in the built app: a row dragged by its grip lands in the slot and the order is stored (#421), the keyboard
// picks a row up, moves and drops it from its grip (#422), and a save that fails puts the row back with the sticky toast. The slot, the clamp inside a Group and the
// look of the drag are pinned by the unit tests and the component tests. A mouse drags a row from anywhere on it but its
// controls, once the press has moved, and a press that does not move stays a click: on the game, it opens the edit card
// (#663).

const GAMES = ["Celeste", "Hades", "Cuphead"];

/**
 * The games of the Workspace's rows, from the top.
 * @param page the Owner's page
 * @returns the rows' games
 */
async function gamesOf(page: Page): Promise<string[]> {
  const names = await page.getByRole("button", { name: /^Drag to reorder, / }).evaluateAll(grips => grips.map(grip => grip.getAttribute("aria-label") ?? ""));
  return names.map(name => name.replace("Drag to reorder, ", ""));
}

/**
 * A game's row.
 * @param page the Owner's page
 * @param game the row's game
 * @returns the list item
 */
function rowOf(page: Page, game: string): Locator {
  return page.locator("li[data-row]").filter({
    has: page.locator("[data-name]", {
      hasText: new RegExp(`^${game}$`),
    }),
  });
}

/**
 * The game's own text on its row, not its tooltip's (#427).
 * @param page the Owner's page
 * @param game the row's game
 * @returns the game
 */
function gameOf(page: Page, game: string): Locator {
  return page.locator("li [data-name]").getByText(game, { exact: true });
}

/**
 * Presses the mouse on a part of a row and carries it, held, as far down or up as another row is from it, or by a
 * distance.
 * @param page the Owner's page
 * @param part where the press goes down: the grip, the game, the Challenge Timer or a control
 * @param onto the game whose row's place it is carried to, or how many px down it is carried
 */
async function hold(page: Page, part: Locator, onto: string | number) {
  const at = (await part.boundingBox())!;
  const x = at.x + at.width / 2;
  const y = at.y + at.height / 2;
  let dy = onto;
  if (typeof dy === "string") {
    const from = (await part.locator("xpath=ancestor::li[@data-row]").boundingBox())!;
    const to = (await rowOf(page, dy).boundingBox())!;
    dy = to.y - from.y;
  }
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + dy, { steps: 8 });
}

/**
 * Drags a game's row by its grip, with the mouse, until its grip is where another row's is.
 * @param page the Owner's page
 * @param game the row to move
 * @param onto the game whose place it takes
 */
async function dragOnto(page: Page, game: string, onto: string) {
  const grip = page.getByRole("button", { name: `Drag to reorder, ${game}` });
  // The entrance (#729) has played: the press goes down where the grip was measured, and a part still coming in is moved
  // and scaled, so a press taken from a box read before it came to rest misses the grip.
  await entranceInView(page);
  // The grip shows once its row is hovered.
  await gameOf(page, game).hover();
  await expect(grip).toBeVisible();
  await hold(page, grip, onto);
  await page.mouse.up();
}

test("a row dragged by its grip lands in the slot, and the order holds after a reload", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Reorder test Winnie",
    challenges: GAMES.map(game => ({ game })),
  });
  await visit(ownerPage, "/");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(GAMES);

  const saved = ownerPage.waitForResponse(response => response.url().includes("/reorder") && response.ok());
  await dragOnto(ownerPage, "Celeste", "Cuphead");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(["Hades", "Cuphead", "Celeste"]);
  await saved;

  await visit(ownerPage, "/");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(["Hades", "Cuphead", "Celeste"]);
});

test("the keyboard picks a row up, moves and drops it, and the order holds after a reload", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Reorder test Winnie",
    challenges: GAMES.map(game => ({ game })),
  });
  await visit(ownerPage, "/");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(GAMES);
  const live = ownerPage.locator("[data-live-region]");
  const grip = ownerPage.getByRole("button", { name: "Drag to reorder, Celeste" });

  // The grip is a Tab stop, in view once it holds the focus.
  await grip.focus();
  await expect(grip).toBeVisible();
  await ownerPage.keyboard.press("Space");
  await expect(live).toHaveText("Celeste picked up. Position 1 of 3 in Open. Arrow keys move it, Space drops it, Escape cancels.");
  await ownerPage.keyboard.press("ArrowUp");
  await expect(live).toHaveText("Top of Open. It can’t go higher.");

  // Escape puts it back.
  await ownerPage.keyboard.press("ArrowDown");
  await expect(live).toHaveText("Celeste, position 2 of 3.");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(["Hades", "Celeste", "Cuphead"]);
  await ownerPage.keyboard.press("Escape");
  await expect(live).toHaveText("Reorder cancelled. Celeste is back at position 1.");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(GAMES);

  // Picked up again, two places down and dropped: saved, the focus still on the grip.
  await ownerPage.keyboard.press("Enter");
  await ownerPage.keyboard.press("ArrowDown");
  await expect(live).toHaveText("Celeste, position 2 of 3.");
  await ownerPage.keyboard.press("ArrowDown");
  await expect(live).toHaveText("Celeste, position 3 of 3.");
  const saved = ownerPage.waitForResponse(response => response.url().includes("/reorder") && response.ok());
  await ownerPage.keyboard.press("Space");
  await expect(live).toHaveText("Celeste dropped at position 3 of 3.");
  await saved;
  await expect(grip).toBeFocused();
  await expect.poll(() => gamesOf(ownerPage)).toEqual(["Hades", "Cuphead", "Celeste"]);

  await visit(ownerPage, "/");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(["Hades", "Cuphead", "Celeste"]);
});

test("a save that fails puts the row back and says so in a sticky toast", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Reorder test Winnie",
    challenges: GAMES.map(game => ({ game })),
  });
  await ownerPage.route("**/api/winnies/*/reorder", route => route.abort());
  await visit(ownerPage, "/");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(GAMES);

  await dragOnto(ownerPage, "Cuphead", "Celeste");

  const toast = ownerPage.getByRole("alert").filter({ hasText: "Couldn’t save the new order. It’s back where it was." });
  await expect(toast).toBeVisible();
  await expect.poll(() => gamesOf(ownerPage)).toEqual(GAMES);

  // Nothing was stored, and the toast stays until it is sent away.
  await ownerPage.unroute("**/api/winnies/*/reorder");
  await expect(toast.getByRole("button", { name: "Dismiss" })).toBeVisible();
  await visit(ownerPage, "/");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(GAMES);
});

test("picking a row up closes the open edit card without saving it", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Reorder test Winnie",
    challenges: GAMES.map(game => ({ game })),
  });
  await visit(ownerPage, "/");

  await gameOf(ownerPage, "Celeste").click();
  const card = ownerPage.getByRole("group", { name: "Edit Challenge" });
  await card.getByRole("combobox", { name: "Game" }).fill("Celeste B-Sides");

  await dragOnto(ownerPage, "Hades", "Cuphead");

  await expect(card).toHaveCount(0);
  await expect.poll(() => gamesOf(ownerPage)).toEqual(["Celeste", "Cuphead", "Hades"]);
});

test("a row carried from its body or from its game lands in the slot, and a click on the game opens its edit card", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Reorder test Winnie",
    challenges: GAMES.map(game => ({ game })),
  });
  await visit(ownerPage, "/");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(GAMES);
  // The entrance (#729) has played: a part still coming in is moved and scaled.
  await entranceInView(ownerPage);
  const card = ownerPage.getByRole("group", { name: "Edit Challenge" });

  // The row's body, here its Challenge Timer, which is no control: the open hand, and a press that moves drags the row.
  const timer = ownerPage.getByRole("timer", { name: "Challenge Timer, Celeste" });
  await expect(timer).toHaveCSS("cursor", /cursor-grab\.png/);
  let saved = ownerPage.waitForResponse(response => response.url().includes("/reorder") && response.ok());
  await hold(ownerPage, timer, "Cuphead");
  // The page shows the closed hand while the row is held, and nothing of the row is selected.
  await expect(ownerPage.locator("html")).toHaveCSS("cursor", /cursor-grabbing\.png/);
  await ownerPage.mouse.up();
  await expect.poll(() => gamesOf(ownerPage)).toEqual(["Hades", "Cuphead", "Celeste"]);
  await saved;

  // The game: the clay pencil, since a click opens the edit card (#665), its tooltip "Click to edit" on hover; a press
  // that moves drags its row, the text stays unselected, no tooltip shows while the row is dragged, and letting go opens
  // no edit card.
  const tooltips = ownerPage.locator("[role=tooltip]:popover-open");
  await expect(gameOf(ownerPage, "Cuphead")).toHaveCSS("cursor", /cursor-pencil\.png/);
  await gameOf(ownerPage, "Cuphead").hover();
  await expect(tooltips.filter({ hasText: "Click to edit" })).toBeVisible();
  saved = ownerPage.waitForResponse(response => response.url().includes("/reorder") && response.ok());
  await hold(ownerPage, gameOf(ownerPage, "Cuphead"), "Hades");
  expect(await ownerPage.evaluate(() => getSelection()?.toString())).toBe("");
  // Held past the pause a resting mouse waits for a tooltip (450 ms), over the rows the drag moves.
  await ownerPage.waitForTimeout(1000);
  await expect(tooltips).toHaveCount(0);
  await ownerPage.mouse.up();
  await expect.poll(() => gamesOf(ownerPage)).toEqual(["Cuphead", "Hades", "Celeste"]);
  await saved;
  await expect(card).toHaveCount(0);

  // Carried a little and let go where it was, the row stays, and letting go opens no edit card either. Reduced motion
  // holds the row flat, without R19's tilt, so the pointer is let go over the very game it pressed: the browser's click
  // lands on the game.
  await ownerPage.emulateMedia({ reducedMotion: "reduce" });
  await hold(ownerPage, gameOf(ownerPage, "Hades"), 20);
  await ownerPage.mouse.up();
  await expect(card).toHaveCount(0);
  await expect.poll(() => gamesOf(ownerPage)).toEqual(["Cuphead", "Hades", "Celeste"]);
  await ownerPage.emulateMedia({ reducedMotion: null });

  await visit(ownerPage, "/");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(["Cuphead", "Hades", "Celeste"]);

  // A press on the game that does not move is a click: the edit card opens in the row's place, and the rows around it
  // stay where they were (the open card has no grip).
  await gameOf(ownerPage, "Hades").click();
  await expect(card.getByRole("combobox", { name: "Game" })).toHaveValue("Hades");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(["Cuphead", "Celeste"]);
});

test("a press on a row's control drags nothing, and the control still works", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Reorder test Winnie",
    challenges: [
      { game: "Celeste" },
      { game: "Hades" },
      { game: "Cuphead", target: 3 },
    ],
  });
  let reorders = 0;
  ownerPage.on("request", (request) => {
    if (request.url().includes("/reorder"))
      reorders++;
  });
  await visit(ownerPage, "/");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(GAMES);
  // The entrance (#729) has played: a part still coming in is moved and scaled.
  await entranceInView(ownerPage);
  const slot = ownerPage.locator("[data-drop-slot]");

  // The play toggle, the Counter (its well, which is no button, included) and the menu's trigger, each carried as far
  // as another row of its Group is.
  const controls: [Locator, string][] = [
    [
      ownerPage.getByRole("button", { name: "Start, Celeste" }),
      "Cuphead",
    ],
    [
      ownerPage.getByRole("button", { name: "Increase Cuphead" }),
      "Celeste",
    ],
    [
      rowOf(ownerPage, "Cuphead").locator("[data-counter] [data-target]"),
      "Celeste",
    ],
    [
      ownerPage.getByRole("button", { name: "More options for Hades" }),
      "Celeste",
    ],
  ];
  for (const [control, onto] of controls) {
    await expect(control).not.toHaveCSS("cursor", /cursor-grab\.png/);
    await hold(ownerPage, control, onto);
    await expect(slot).toBeHidden();
    await ownerPage.mouse.up();
    await expect.poll(() => gamesOf(ownerPage)).toEqual(GAMES);
  }

  // The controls work as before: the play toggle starts the Challenge Timer, and the Counter counts.
  await ownerPage.getByRole("button", { name: "Start, Celeste" }).click();
  await expect(ownerPage.getByRole("button", { name: "Pause, Celeste" })).toBeVisible();
  await ownerPage.getByRole("button", { name: "Increase Cuphead" }).click();
  await expect(rowOf(ownerPage, "Cuphead").getByRole("textbox")).toHaveValue("1");

  // A press on the row's body still drags it: the one order saved.
  const saved = ownerPage.waitForResponse(response => response.url().includes("/reorder") && response.ok());
  await hold(ownerPage, ownerPage.getByRole("timer", { name: "Challenge Timer, Hades" }), "Celeste");
  await ownerPage.mouse.up();
  await expect.poll(() => gamesOf(ownerPage)).toEqual(["Hades", "Celeste", "Cuphead"]);
  await saved;
  expect(reorders).toBe(1);
});

// Touch (#670): a finger drags a row by its grip alone, and a swipe on the row's body scrolls the page. A row carried to
// the window's top or bottom edge scrolls the page with it, by a finger or a mouse. A tap shows no tooltip, and a tap on
// the game opens its edit card.

/** Games enough for a list taller than the phone's window. */
const MANY = Array.from({ length: 14 }, (_, index) => `Game ${String(index + 1).padStart(2, "0")}`);

/**
 * The Owner's phone with a Winnie of `games`, its Workspace open.
 * @param browser the test's browser
 * @param owner the signed-in Owner
 * @param games the Challenges' games, in order
 * @returns the phone's context and page
 */
async function phoneWith(browser: Browser, owner: SignedInOwner, games: string[]) {
  const phone = await ownerPhone(browser, owner);
  await seedWinnie(phone.page.request, {
    name: "Reorder test Winnie",
    challenges: games.map(game => ({ game })),
  });
  await visit(phone.page, "/");
  await expect.poll(() => gamesOf(phone.page)).toEqual(games);
  // The entrance (#729) has played: a swipe starts at a box measured, and a part still coming in is moved and scaled.
  await entranceInView(phone.page);
  return phone;
}

test("on touch, a drag on the grip moves the row and saves the order, and a tap shows no tooltip", async ({ browser, owner }) => {
  const { context, page } = await phoneWith(browser, owner, GAMES);
  const tooltips = page.locator("[role=tooltip]:popover-open");

  // A tap on a control with a tooltip, and on the grip, shows no bubble.
  await page.getByRole("button", { name: "More options for Hades" }).tap();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await page.getByRole("button", { name: "Drag to reorder, Cuphead" }).tap();
  await page.waitForTimeout(1000);
  await expect(tooltips).toHaveCount(0);

  // A tap on the game opens its edit card.
  await gameOf(page, "Cuphead").tap();
  const card = page.getByRole("group", { name: "Edit Challenge" });
  await expect(card.getByRole("combobox", { name: "Game" })).toHaveValue("Cuphead");
  await card.getByRole("button", { name: "Cancel" }).tap();
  await expect(card).toHaveCount(0);

  const saved = page.waitForResponse(response => response.url().includes("/reorder") && response.ok());
  const from = (await rowOf(page, "Celeste").boundingBox())!;
  const onto = (await rowOf(page, "Cuphead").boundingBox())!;
  await swipe(page.getByRole("button", { name: "Drag to reorder, Celeste" }), onto.y - from.y);
  await expect.poll(() => gamesOf(page)).toEqual(["Hades", "Cuphead", "Celeste"]);
  await saved;

  await visit(page, "/");
  await expect.poll(() => gamesOf(page)).toEqual(["Hades", "Cuphead", "Celeste"]);
  await context.close();
});

test("on touch, a swipe on a row's body scrolls the page and moves nothing", async ({ browser, owner }) => {
  const { context, page } = await phoneWith(browser, owner, MANY);
  let reorders = 0;
  page.on("request", (request) => {
    if (request.url().includes("/reorder"))
      reorders++;
  });

  await swipe(page.getByRole("timer", { name: `Challenge Timer, ${MANY[2]}` }), -300);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  await expect(page.locator("[data-drop-slot]")).toBeHidden();
  expect(await gamesOf(page)).toEqual(MANY);
  expect(reorders).toBe(0);
  await context.close();
});

test("on touch, a row carried to the window's bottom edge scrolls the page with it", async ({ browser, owner }) => {
  const { context, page } = await phoneWith(browser, owner, MANY);
  const [first] = MANY;
  const grip = page.getByRole("button", { name: `Drag to reorder, ${first}` });
  // The Workspace's summary fills the phone's first screen: the first row is scrolled to.
  await grip.scrollIntoViewIfNeeded();
  const scrolled = await page.evaluate(() => window.scrollY);
  const at = (await grip.boundingBox())!;

  const saved = page.waitForResponse(response => response.url().includes("/reorder") && response.ok());
  // Down to 10 px above the window's bottom, and rested there while the page scrolls to its end.
  await swipe(grip, 844 - 10 - (at.y + at.height / 2), { hold: 3000 });
  await saved;
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(scrolled + 300);
  await expect.poll(() => gamesOf(page)).toEqual([
    ...MANY.slice(1),
    first,
  ]);
  await context.close();
});

test("with a mouse, a row carried to the window's top edge scrolls the page with it", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Reorder test Winnie",
    challenges: MANY.map(game => ({ game })),
  });
  await ownerPage.setViewportSize({ width: 1280, height: 600 });
  await visit(ownerPage, "/");
  await expect.poll(() => gamesOf(ownerPage)).toEqual(MANY);
  // The entrance (#729) has played: the press goes down at a box measured, and a part still coming in is moved and scaled.
  await entranceInView(ownerPage);
  const last = MANY.at(-1)!;
  await gameOf(ownerPage, last).scrollIntoViewIfNeeded();
  await ownerPage.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

  const saved = ownerPage.waitForResponse(response => response.url().includes("/reorder") && response.ok());
  const timer = ownerPage.getByRole("timer", { name: `Challenge Timer, ${last}` });
  const at = (await timer.boundingBox())!;
  // Up to 5 px below the window's top, and rested there while the page scrolls to its start.
  await hold(ownerPage, timer, 5 - (at.y + at.height / 2));
  await ownerPage.waitForTimeout(3000);
  await ownerPage.mouse.up();
  await saved;
  expect(await ownerPage.evaluate(() => window.scrollY)).toBe(0);
  await expect.poll(() => gamesOf(ownerPage)).toEqual([
    last,
    ...MANY.slice(0, -1),
  ]);
});
