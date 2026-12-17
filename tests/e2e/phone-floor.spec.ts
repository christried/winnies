import type { Locator, Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { apiErrorBody } from "../support/fetch-error";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { plainPicture } from "../support/pictures";
import { setReleaseSeen } from "../support/release-seen";
import { goneSharePath, shareApiPath, sharePath } from "../support/share-address";
import { BROKEN_RENDER_PATH } from "../support/test-pages";
import { test as base, expect, visit } from "./fixtures";
import { entranceInView } from "./support/entrance";
import { hold } from "./support/hold";
import { ownerPhone, PHONE, swipe, PHONE_WIDTH as WIDTH } from "./support/phone";
import { chooseLanguageInBrowser } from "./support/preference";
import { expectAnswered } from "./support/rows";
import { unfold } from "./support/settings-groups";

// The phone floor of spec #384 (#404, #326 decision 17): at 390 px every shell screen never scrolls sideways, every
// action stays reachable, and no control works on hover alone. The phone is a touch device that cannot hover, and each
// action is tapped, never clicked: a tap moves no mouse over anything first. No phone layout beyond that is asked for.
// The run's screens (spec #406, #430) hold the same floor: an empty Winnie, one mid-way, the edit card, a full Winnie, a
// Complete one, long content and the Delete Challenge modal; every row's grip shows without a hover. The Shared View
// (spec #432, #446) holds it in each of its states; the Overlay has no floor.

const NAME = "Kitty vs. the world";
const OTHER = "Cozy Sunday";
// Long content (#427, frame 12): a game and a Variant of the full 80 characters, a name of 30.
const LONG_GAME = "The Legend of Heroes: Trails of Cold Steel IV – The End of Saga (Nightmare Mode)";
const LONG_SPEC = "Every boss on Nightmare without upgrades, healing items, summons or a lone death";
const LONG_NAME = "The Neverending Soulslike Saga";

const test = base.extend<{ phone: Page; visitor: Page }>({
  // The Owner on a phone: their session in a touch context of its own.
  phone: async ({ browser, owner }, use) => {
    const { context, page } = await ownerPhone(browser, owner);
    await use(page);
    await context.close();
  },
  // A visitor on a phone, signed out.
  visitor: async ({ browser }, use) => {
    const context = await browser.newContext(PHONE);
    await use(await context.newPage());
    await context.close();
  },
});

/**
 * Checks that the page cannot be scrolled sideways: the document is no wider than the phone.
 * @param page the page
 */
async function expectNoSidewaysScroll(page: Page) {
  const { client, scroll, body } = await page.evaluate(() => ({
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));
  expect(client).toBe(WIDTH);
  expect(scroll, "the document scrolls sideways").toBeLessThanOrEqual(client);
  expect(body, "the body scrolls sideways").toBeLessThanOrEqual(client);
}

/**
 * Checks that something drawn above the page (a menu, a popover, a dialog) lies inside the phone's width: a fixed or
 * top-layer box adds no scroll, so a cut one would go unseen by the scroll check.
 * @param box the box
 */
async function expectInsideWidth(box: Locator) {
  await expect(box).toBeVisible();
  const rect = (await box.boundingBox())!;
  expect(rect.x, "starts left of the screen").toBeGreaterThanOrEqual(0);
  expect(rect.x + rect.width, "ends right of the screen").toBeLessThanOrEqual(WIDTH);
}

/**
 * Checks that a control can be reached on the phone without hovering: on screen once scrolled to, drawn (no ancestor
 * hides it with opacity or visibility until a hover), inside the width, and pressable.
 * @param control the control
 */
async function expectReachable(control: Locator) {
  await control.scrollIntoViewIfNeeded();
  await expect(control).toBeVisible();
  // A scroll lands on whole pixels and a box may not, so a sliver of a pixel of a scrolled-to control can stay above
  // the screen. The sideways cut is checked exactly by `expectInsideWidth`.
  await expect(control).toBeInViewport({ ratio: 0.98 });
  await expectInsideWidth(control);
  // Asked again until it holds: an entrance may still hold the control out of sight for a moment (the Landing hero's
  // buttons rise in once the wordmark has landed, #639), and a control hidden until hovered never shows here.
  await expect.poll(() => control.evaluate((element) => {
    // `pointer-events` is inherited, and a child may take it back (the Shared View's banner floats in a wrapper that
    // lets taps through): the control's own value is the one that counts.
    if (getComputedStyle(element).pointerEvents === "none")
      return `${element.tagName.toLowerCase()}.${element.className}`;
    for (let node: Element | null = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (Number(style.opacity) === 0 || style.visibility === "hidden")
        return `${node.tagName.toLowerCase()}.${node.className}`;
    }
    return null;
  }), { message: "hidden until hovered" }).toBeNull();
  await expect(control).toBeEnabled();
}

/**
 * Reaches a control and taps it.
 * @param control the control
 */
async function tap(control: Locator) {
  await expectReachable(control);
  await control.tap();
}

/**
 * Holds a hold button (#507) by a finger once it is reachable: a tap on it only hints.
 * @param control the hold button
 */
async function holdByFinger(control: Locator) {
  await expectReachable(control);
  await hold(control, "touch");
}

/**
 * Checks that the page never scrolls sideways while what `act` starts moves: a press's jelly scales a control for a
 * moment, and a check after it would race it. The page's animations stand still from here on (Chromium's DevTools
 * protocol), and each one started is walked through its timeline in tenths, checked at each.
 * @param page the page
 * @param act what starts the moves, e.g. a tap
 */
async function expectNoSidewaysScrollWhileMoving(page: Page, act: () => Promise<void>) {
  const cdp = await page.context().newCDPSession(page);
  const started = new Map<string, number>();
  cdp.on("Animation.animationStarted", ({ animation }) => started.set(animation.id, (animation.source?.delay ?? 0) + (animation.source?.duration ?? 0)));
  // One the page cancels, as a part replaces another's, moves nothing any more.
  cdp.on("Animation.animationCanceled", ({ id }) => started.delete(id));
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0 });
  try {
    await act();
    expect(started.size, "the moves started").toBeGreaterThan(0);
    for (let tenth = 0; tenth <= 10; tenth++) {
      for (const [id, length] of started) {
        await cdp.send("Animation.seekAnimations", {
          animations: [id],
          currentTime: length * tenth / 10,
        })
          // Gone between the event and the seek: it was removed with its element.
          .catch(() => started.delete(id));
      }
      await expectNoSidewaysScroll(page);
    }
  }
  finally {
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
    await cdp.detach();
  }
}

/**
 * Checks that a menu or popover opened as a sheet (#673, D36): docked to the phone's bottom edge at its full width, once
 * its slide has played.
 * @param part the menu, or the popover's panel, inside the sheet
 */
async function expectSheet(part: Locator) {
  // A menu or a group sits inside the sheet's card; a dialog is the sheet, and holds the card.
  const sheet = part.locator("xpath=ancestor-or-self::*[@data-sheet][1]").or(part.locator("[data-sheet]")).first();
  await expect(sheet).toBeVisible();
  await expect.poll(async () => {
    const box = (await sheet.boundingBox())!;
    return Math.round(box.y + box.height);
  }, { message: "docked to the bottom edge" }).toBe(PHONE.viewport.height);
  const box = (await sheet.boundingBox())!;
  expect(box.x, "from the left edge").toBe(0);
  expect(box.width, "the phone's full width").toBe(WIDTH);
}

/**
 * Checks that a control is a thumb's size on a phone: 44px each way at least.
 * @param control the control
 */
async function expectThumbSize(control: Locator) {
  const box = (await control.boundingBox())!;
  expect(box.width, "wide enough for a thumb").toBeGreaterThanOrEqual(44);
  expect(box.height, "tall enough for a thumb").toBeGreaterThanOrEqual(44);
}

const navOf = (page: Page) => page.getByRole("navigation", { name: "Main" });

/**
 * Checks the nav in one row (#497): every control reached, side by side from left to right without overlapping, each
 * whole inside the nav's one row, and the last one at the far right.
 * @param nav the nav
 * @param controls its controls from left to right
 */
async function expectOneRow(nav: Locator, controls: Locator[]) {
  await expectInsideWidth(nav);
  const box = (await nav.boundingBox())!;
  let right = box.x;
  let last = box;
  for (const control of controls) {
    await expectReachable(control);
    const b = (await control.boundingBox())!;
    expect(b.x, "beside the control before it").toBeGreaterThanOrEqual(right);
    expect(b.y, "inside the nav's row").toBeGreaterThanOrEqual(box.y);
    expect(b.y + b.height, "inside the nav's row").toBeLessThanOrEqual(box.y + box.height);
    right = b.x + b.width;
    last = b;
  }
  expect(right, "inside the nav").toBeLessThanOrEqual(box.x + box.width);
  expect(box.x + box.width - (last.x + last.width), "the last control at the far right").toBeLessThanOrEqual(16);
  expect(box.height, "one row").toBeLessThan(2 * last.height);
}

/**
 * Checks that every control of a Challenge row is reached without hover, its grip included, and that its menu opens
 * inside the phone's width with every item reached. The menu is closed again afterwards.
 * @param page the Owner's phone
 * @param game the row's game
 * @param row what the row holds
 * @param row.counter whether it has a Counter
 * @param row.won whether it is Won: its play toggle then reads "Won" and is disabled, though still in view
 */
async function expectRowReachable(page: Page, game: string, { counter = false, won = false } = {}) {
  await expectReachable(page.getByRole("button", { name: `Drag to reorder, ${game}` }));
  if (won) {
    const played = page.getByRole("button", { name: `Won, ${game}`, exact: true });
    await played.scrollIntoViewIfNeeded();
    await expectInsideWidth(played);
    await expect(played).toBeDisabled();
    await expectReachable(page.getByRole("switch", { name: `Won - undo, ${game}` }));
  }
  else {
    const subject = game.replace(/[()+.]/g, String.raw`\$&`);
    await expectReachable(page.getByRole("button", {
      name: new RegExp(`^(Start|Pause), ${subject}$`),
    }));
    await expectReachable(page.getByRole("switch", { name: `Mark Won, ${game}` }));
  }
  if (counter) {
    await expectReachable(page.getByRole("button", { name: `Decrease ${game}` }));
    await expectReachable(page.getByRole("textbox", { name: `${game} count` }));
    await expectReachable(page.getByRole("button", { name: `Increase ${game}` }));
  }
  await tap(page.getByRole("button", { name: `More options for ${game}` }));
  const menu = page.getByRole("menu", { name: `More options for ${game}` });
  await expectSheet(menu);
  await expectNoSidewaysScroll(page);
  const items = await menu.getByRole("menuitem").all();
  expect(items.length).toBeGreaterThan(0);
  for (const item of items)
    await expectReachable(item);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
}

/**
 * Checks the add row: its fields, its Counter switch and its button are reached without hover.
 * @param page the Owner's phone
 */
async function expectAddRowReachable(page: Page) {
  const row = page.getByRole("form", { name: "Add Challenge" });
  await expectInsideWidth(row);
  await expectReachable(row.getByRole("combobox", { name: "Game" }));
  await expectReachable(row.getByRole("combobox", { name: "Variant" }));
  await expectReachable(row.getByRole("switch", { name: "Counter" }));
  return row;
}

/**
 * Seeds a Winnie mid-way: Running, one Challenge running, one Won, one Pinned and one with a Counter.
 * @param page the Owner's phone
 * @param name the Winnie's name
 * @returns the seeded Winnie
 */
async function seedMidwayWinnie(page: Page, name: string) {
  const winnie = await seedWinnie(page.request, {
    name,
    challenges: [
      { game: "Celeste", spec: "Farewell", target: 8 },
      { game: "Hades", spec: "Heat 32" },
      { game: "Hollow Knight", spec: "Steel Soul" },
      { game: "Cuphead", spec: "Expert" },
    ],
  });
  const [celeste, hades, hollow, cuphead] = winnie.challengeIds;
  await ownerRequest(page.request, "PATCH", `/api/challenges/${celeste}/counter`, { op: "set", count: 3 });
  await ownerRequest(page.request, "PATCH", `/api/challenges/${hades}`, { pinned: true });
  await ownerRequest(page.request, "PATCH", `/api/challenges/${hollow}`, { status: "won" });
  await ownerRequest(page.request, "POST", `/api/challenges/${cuphead}/timer`, { action: "start" });
  return winnie;
}

test("an empty Winnie: the summary and the add row, without hover", async ({ phone }) => {
  await seedWinnie(phone.request, { name: NAME });
  await visit(phone, "/");
  await expect(phone.getByRole("heading", { level: 1, name: NAME, exact: true })).toBeVisible();
  // The entrance (#729) has played: a part still coming in is moved and scaled.
  await entranceInView(phone);
  await expectNoSidewaysScroll(phone);

  // Start Winnie waits for a first Challenge: it is in view and disabled.
  const start = phone.getByRole("button", { name: "Start Winnie" });
  await start.scrollIntoViewIfNeeded();
  await expectInsideWidth(start);
  await expect(start).toBeDisabled();
  await tap(phone.getByRole("button", { name: "More Winnie options" }));
  const menu = phone.getByRole("menu", { name: "More Winnie options" });
  await expectSheet(menu);
  for (const item of await menu.getByRole("menuitem").all())
    await expectReachable(item);
  await phone.keyboard.press("Escape");

  const row = await expectAddRowReachable(phone);
  await tap(row.getByRole("switch", { name: "Counter" }));
  const target = row.getByRole("spinbutton", { name: "Target" });
  await tap(target);
  await target.fill("8");
  await expectNoSidewaysScroll(phone);
  const game = row.getByRole("combobox", { name: "Game" });
  await tap(game);
  await game.fill("Celeste");
  await tap(row.getByRole("button", { name: "Add", exact: true }));
  await expect(phone.locator("li [data-name]")).toHaveText(["Celeste"]);
  await expectNoSidewaysScroll(phone);
  await expectRowReachable(phone, "Celeste", { counter: true });
});

test("a Winnie mid-way: every row's controls and menu, the grip always shown, without hover", async ({ phone }) => {
  await seedMidwayWinnie(phone, NAME);
  await visit(phone, "/");
  await expect(phone.locator("li [data-name]")).toHaveCount(4);
  // The entrance (#729) has played: a part still coming in is moved and scaled.
  await entranceInView(phone);
  await expectNoSidewaysScroll(phone);

  await expectReachable(phone.getByRole("button", { name: "Pause Winnie" }));
  await expectReachable(phone.getByRole("button", { name: "More Winnie options" }));
  await expectRowReachable(phone, "Celeste", { counter: true });
  await expectRowReachable(phone, "Hades");
  await expectRowReachable(phone, "Hollow Knight", { won: true });
  await expectRowReachable(phone, "Cuphead");
  await expectAddRowReachable(phone);

  // Each control works by a tap.
  await tap(phone.getByRole("button", { name: "Increase Celeste" }));
  await expect(phone.getByRole("textbox", { name: "Celeste count" })).toHaveValue("4");
  await tap(phone.getByRole("button", { name: "Start, Hades" }));
  await expectAnswered(phone.getByRole("button", { name: "Pause, Hades" }));
  await tap(phone.getByRole("switch", { name: "Mark Won, Cuphead" }));
  await expect(phone.getByRole("switch", { name: "Won - undo, Cuphead" })).toBeVisible();
  await expectNoSidewaysScroll(phone);
});

/**
 * The box of a part that is on the page.
 * @param part the part
 * @returns its box
 */
async function boxOf(part: Locator) {
  await expect(part).toBeVisible();
  return (await part.boundingBox())!;
}

test("a row on a phone: who it is, then the play bar with its buttons on the right, then the Counter centred", async ({ phone }) => {
  const winnie = await seedWinnie(phone.request, {
    name: NAME,
    challenges: [
      { game: "Cuphead", spec: "Expert, every boss", target: 19 },
    ],
  });
  await ownerRequest(phone.request, "PATCH", `/api/winnies/${winnie.id}`, { trackLosses: true });
  await ownerRequest(phone.request, "POST", `/api/challenges/${winnie.challengeIds[0]}/loss`);
  await visit(phone, "/");
  // The entrance (#729) has played: a part still coming in is moved and scaled.
  await entranceInView(phone);
  const row = phone.getByRole("listitem").filter({
    has: phone.locator("[data-name]", { hasText: "Cuphead" }),
  });
  const card = await boxOf(row.locator("[data-mid]"));
  const grip = await boxOf(row.getByRole("button", { name: "Drag to reorder, Cuphead" }));
  const game = await boxOf(row.locator("[data-name]"));
  const menu = row.getByRole("button", { name: "More options for Cuphead" });
  const timer = await boxOf(row.getByRole("timer"));
  const loss = row.getByRole("button", { name: /Record a loss for Cuphead/ });
  const play = row.getByRole("button", { name: "Start, Cuphead" });
  const win = row.getByRole("switch", { name: "Mark Won, Cuphead" });
  const counter = await boxOf(row.getByRole("textbox", { name: "Cuphead count" }));

  // Line 1: the grip, the game and the menu, the grip always shown and 44px tall.
  expect(grip.height).toBeGreaterThanOrEqual(44);
  const menuBox = await boxOf(menu);
  expect(Math.abs((menuBox.y + menuBox.height / 2) - (grip.y + grip.height / 2)), "the menu on the grip's line").toBeLessThanOrEqual(4);
  expect(menuBox.x + menuBox.width, "the menu at the right").toBeGreaterThan(card.x + card.width - 24);
  // Line 2, under it: the Challenge Timer on the left; the Loss button, start and Win on the right, in that order.
  const lossBox = await boxOf(loss);
  const playBox = await boxOf(play);
  const winBox = await boxOf(win);
  expect(timer.y, "the play bar under the game").toBeGreaterThan(game.y + game.height);
  expect(timer.x, "the timer on the left").toBeLessThan(card.x + 80);
  expect(lossBox.x + lossBox.width).toBeLessThanOrEqual(playBox.x);
  expect(playBox.x + playBox.width).toBeLessThanOrEqual(winBox.x);
  expect(winBox.x + winBox.width, "Win at the right").toBeGreaterThan(card.x + card.width - 24);
  for (const control of [menu, loss, play, win])
    await expectThumbSize(control);
  // The Loss button is the broken heart and the count; its word stays in the name.
  await expect(loss).toHaveAccessibleName("1 loss. Record a loss for Cuphead.");
  await expect(loss.getByText("loss", { exact: true })).toBeHidden();
  // Line 3: the Counter, centred under the play bar, its buttons a thumb's size.
  expect(counter.y, "the Counter under the play bar").toBeGreaterThan(playBox.y + playBox.height);
  const decrease = await boxOf(row.getByRole("button", { name: "Decrease Cuphead" }));
  const increase = await boxOf(row.getByRole("button", { name: "Increase Cuphead" }));
  const middle = (decrease.x + increase.x + increase.width) / 2;
  expect(Math.abs(middle - (card.x + card.width / 2)), "the Counter centred").toBeLessThanOrEqual(3);
  await expectThumbSize(row.getByRole("button", { name: "Decrease Cuphead" }));
  await expectThumbSize(row.getByRole("button", { name: "Increase Cuphead" }));
  await expectNoSidewaysScroll(phone);
});

test("the summary on a phone: the Total Timer and its buttons at the card's width, one under the other", async ({ phone }) => {
  await seedWinnie(phone.request, {
    name: NAME,
    challenges: [
      { game: "Celeste" },
    ],
  });
  await visit(phone, "/");
  // The entrance (#729) has played: a part still coming in is moved and scaled.
  await entranceInView(phone);
  const card = await boxOf(phone.locator("[data-hero]"));
  const timer = await boxOf(phone.locator("[data-hero] [role=timer]"));
  const start = await boxOf(phone.getByRole("button", { name: "Start Winnie" }));
  const more = await boxOf(phone.getByRole("button", { name: "More Winnie options" }));
  expect(timer.width, "the Total Timer at the card's width").toBeGreaterThan(card.width - 60);
  expect(start.y, "Start Winnie under the Total Timer").toBeGreaterThan(timer.y + timer.height);
  expect(start.height).toBeGreaterThanOrEqual(56);
  expect(more.height).toBeGreaterThanOrEqual(56);
  expect(start.width, "Start Winnie takes the rest of the row").toBeGreaterThan(card.width - 60 - more.width - 24);

  // Rename has Cancel and Save on a phone, which has no Esc.
  await tap(phone.getByRole("heading", { level: 1, name: NAME }));
  const field = phone.getByRole("textbox", { name: "Winnie name" });
  await expect(field).toBeFocused();
  await field.fill("Cozy run");
  await tap(phone.getByRole("button", { name: "Cancel" }));
  await expect(phone.getByRole("heading", { level: 1, name: NAME })).toBeVisible();
  await tap(phone.getByRole("heading", { level: 1, name: NAME }));
  await phone.getByRole("textbox", { name: "Winnie name" }).fill("Cozy run");
  await tap(phone.getByRole("button", { name: "Save" }));
  await expect(phone.getByRole("heading", { level: 1, name: "Cozy run" })).toBeVisible();
  await expectNoSidewaysScroll(phone);
});

test("the add row on a phone: one field under the other, and Add with the die on its own line at full width", async ({ phone }) => {
  await seedWinnie(phone.request, { name: NAME });
  await visit(phone, "/");
  // The entrance (#729) has played: a part still coming in is moved and scaled.
  await entranceInView(phone);
  const row = phone.getByRole("form", { name: "Add Challenge" });
  const form = await boxOf(row);
  const game = row.getByRole("combobox", { name: "Game" });
  const spec = row.getByRole("combobox", { name: "Variant" });
  const add = await boxOf(row.getByRole("button", { name: "Add", exact: true }));
  const die = await boxOf(row.getByRole("button", { name: "Suggest", exact: true }));
  expect((await boxOf(spec)).y, "Variant under Game").toBeGreaterThan((await boxOf(game)).y + 20);
  expect(die.y, "the die beside Add").toBe(add.y);
  expect(die.x + die.width - add.x, "Add and the die at full width").toBeGreaterThan(form.width - 40);
  // The keyboard's Next goes to the Variant, its Done adds.
  await expect(game).toHaveAttribute("enterkeyhint", "next");
  await expect(spec).toHaveAttribute("enterkeyhint", "done");
  await tap(game);
  await game.fill("Celeste");
  await game.press("Enter");
  await expect(spec).toBeFocused();
  await spec.fill("Farewell");
  await spec.press("Enter");
  await expect(phone.locator("li [data-name]")).toHaveText(["Celeste"]);
});

test("the edit card on a phone: no Enter and Esc line, and Cancel and Save in reach", async ({ phone }) => {
  await seedWinnie(phone.request, {
    name: NAME,
    challenges: [
      { game: "Celeste", spec: "Farewell" },
    ],
  });
  await visit(phone, "/");
  await tap(phone.locator("li [data-name]", { hasText: "Celeste" }));
  const card = phone.getByRole("group", { name: "Edit Challenge" });
  await expect(card).toBeVisible();
  await expect(card.getByText("Enter saves, Esc cancels")).toBeHidden();
  const game = card.getByRole("combobox", { name: "Game" });
  await expect(game).toHaveAttribute("enterkeyhint", "next");
  // Its opening (R11) has played, so the buttons are their own size.
  await card.evaluate(el => Promise.all(el.getAnimations({ subtree: true }).map(a => a.finished)));
  await expectThumbSize(card.getByRole("button", { name: "Cancel" }));
  await expectThumbSize(card.getByRole("button", { name: "Save" }));
});

test("a Complete Winnie on a phone: the Complete area before the list", async ({ phone }) => {
  const winnie = await seedWinnie(phone.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await ownerRequest(phone.request, "POST", `/api/winnies/${winnie.id}/timer`, { action: "start" });
  await phone.waitForTimeout(1500);
  await ownerRequest(phone.request, "PATCH", `/api/challenges/${winnie.challengeIds[0]}`, { status: "won" });
  await visit(phone, "/");
  // The entrance (#729) has played: a part still coming in is moved and scaled.
  await entranceInView(phone);
  const area = await boxOf(phone.getByRole("region", { name: "Winnie Complete" }));
  const row = await boxOf(phone.locator("li [data-name]").first());
  expect(area.y, "the Complete area above the list").toBeLessThan(row.y);
});

test("a row picked up with the keyboard: its chip stays inside the phone", async ({ phone }) => {
  await seedMidwayWinnie(phone, NAME);
  await visit(phone, "/");
  const grip = phone.getByRole("button", { name: "Drag to reorder, Celeste" });
  await grip.focus();
  await grip.press("Space");
  await expect(grip).toHaveAttribute("aria-pressed", "true");
  await expectInsideWidth(phone.locator("[data-pick-chip]"));
  await expectNoSidewaysScroll(phone);
  await grip.press("Escape");
  await expect(grip).toHaveAttribute("aria-pressed", "false");
});

test("the edit card: it fits, and its fields and actions are reached", async ({ phone }) => {
  await seedMidwayWinnie(phone, NAME);
  await visit(phone, "/");

  await tap(phone.locator("li [data-name]", { hasText: "Celeste" }));
  const card = phone.getByRole("group", { name: "Edit Challenge" });
  await expectInsideWidth(card);
  await expectNoSidewaysScroll(phone);
  await expectReachable(card.getByRole("combobox", { name: "Game" }));
  await expectReachable(card.getByRole("combobox", { name: "Variant (optional)" }));
  await expectReachable(card.getByRole("spinbutton", { name: "Target" }));
  await expectReachable(card.getByRole("button", { name: "Cancel" }));
  const game = card.getByRole("combobox", { name: "Game" });
  await game.fill("Celeste B-Sides");
  await tap(card.getByRole("button", { name: "Save" }));
  await expect(card).toHaveCount(0);
  await expect(phone.locator("li [data-name]", { hasText: "Celeste B-Sides" })).toBeVisible();

  // The menu's Edit opens it too.
  await tap(phone.getByRole("button", { name: "More options for Hades" }));
  await tap(phone.getByRole("menuitem", { name: "Edit" }));
  await expectInsideWidth(card);
  await tap(card.getByRole("button", { name: "Cancel" }));
  await expect(card).toHaveCount(0);
  await expectNoSidewaysScroll(phone);
});

test("a full Winnie: the locked add row and its link, and the last row, without hover", async ({ phone }) => {
  const challenges = Array.from({ length: 50 }, (_, i) => ({ game: `Game ${i + 1}` }));
  await seedWinnie(phone.request, { name: NAME, challenges });
  await visit(phone, "/");
  await expect(phone.locator("li [data-name]")).toHaveCount(50);
  // The entrance (#729) has played: a part still coming in is moved and scaled.
  await entranceInView(phone);
  await expectNoSidewaysScroll(phone);

  const row = phone.getByRole("form", { name: "Add Challenge" });
  await row.scrollIntoViewIfNeeded();
  await expectInsideWidth(row);
  await expectRowReachable(phone, "Game 50");
  await tap(row.getByRole("button", { name: "start a new Winnie" }));
  const dialog = phone.getByRole("dialog", { name: "Create Winnie" });
  await expectInsideWidth(dialog);
  await expectNoSidewaysScroll(phone);
});

test("a Complete Winnie: the Complete area and the Won rows, without hover", async ({ phone }) => {
  const winnie = await seedWinnie(phone.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun", spec: "Any%" },
      { game: "Boss Rush", target: 3 },
    ],
  });
  await ownerRequest(phone.request, "POST", `/api/winnies/${winnie.id}/timer`, { action: "start" });
  // A Total Timer stopped within its first second keeps no time and reads as Not started: let it count one.
  await phone.waitForTimeout(1500);
  for (const id of winnie.challengeIds)
    await ownerRequest(phone.request, "PATCH", `/api/challenges/${id}`, { status: "won" });
  await visit(phone, "/");

  const area = phone.getByRole("region", { name: "Winnie Complete" });
  await expect(area).toBeVisible();
  // The entrance (#729) has played: a part still coming in is moved and scaled.
  await entranceInView(phone);
  await expectInsideWidth(area);
  await expectNoSidewaysScroll(phone);
  await expectReachable(area.getByRole("button", { name: "Share the win" }));
  await expectReachable(area.getByRole("button", { name: "Run it again" }));
  await expectReachable(phone.getByRole("button", { name: "More Winnie options" }));
  await expectRowReachable(phone, "Speedrun", { won: true });
  await expectRowReachable(phone, "Boss Rush", { counter: true, won: true });
});

test("long content: the cut lines keep the row inside the phone, and a tap on the game shows it whole", async ({ phone }) => {
  await seedWinnie(phone.request, {
    name: LONG_NAME,
    challenges: [
      { game: LONG_GAME, spec: LONG_SPEC, target: 9999 },
      { game: "Celeste" },
    ],
  });
  await visit(phone, "/");
  await expect(phone.getByRole("heading", { level: 1, name: LONG_NAME })).toBeVisible();
  // The entrance (#729) has played: a part still coming in is moved and scaled.
  await entranceInView(phone);
  await expectNoSidewaysScroll(phone);
  await expectRowReachable(phone, LONG_GAME, { counter: true });
  await expectRowReachable(phone, "Celeste");

  // Touch brings up no tooltip; the edit card holds the whole text.
  await tap(phone.locator("li [data-name]", { hasText: LONG_GAME }));
  const card = phone.getByRole("group", { name: "Edit Challenge" });
  await expectInsideWidth(card);
  await expectNoSidewaysScroll(phone);
  await expect(card.getByRole("combobox", { name: "Game" })).toHaveValue(LONG_GAME);
  await expect(card.getByRole("combobox", { name: "Variant (optional)" })).toHaveValue(LONG_SPEC);
});

test("Delete Challenge: the modal fits and its actions are reached", async ({ phone }) => {
  await seedMidwayWinnie(phone, NAME);
  await visit(phone, "/");

  await tap(phone.getByRole("button", { name: "More options for Celeste" }));
  await tap(phone.getByRole("menuitem", { name: "Delete" }));
  const dialog = phone.getByRole("dialog", { name: "Delete Celeste?" });
  await expectInsideWidth(dialog);
  await expectNoSidewaysScroll(phone);
  await expectReachable(dialog.getByRole("button", { name: "Cancel" }));
  // Held by a finger (spec #165, D45): a tap only hints.
  await holdByFinger(dialog.getByRole("button", { name: "Delete Challenge" }));
  await expect(dialog).toBeHidden();
  await expect(phone.locator("li [data-name]")).toHaveCount(3);
  await expectNoSidewaysScroll(phone);
});

test("the nav of an Owner with Winnies: every control and every menu, without hover", async ({ phone }) => {
  await seedWinnie(phone.request, { name: OTHER });
  // The longest name a Winnie can have: the picker cuts it, so the row holds.
  await seedWinnie(phone.request, {
    name: LONG_NAME,
    challenges: [
      { game: "Speedrun", spec: "Any%" },
    ],
  });
  await visit(phone, "/");
  const nav = navOf(phone);
  await expectNoSidewaysScroll(phone);

  // One row (#497, #673): the wordmark, the picker with the Winnie's name, Share, the settings cog and the avatar, side
  // by side, nothing cut off, the avatar at the far right; each control a thumb's 44px. Create Winnie is in the picker,
  // not in the nav; no Report an issue.
  const picker = nav.getByRole("button", { name: /^Switch Winnie, / });
  const controls = [
    picker,
    nav.getByRole("button", { name: "Share", exact: true }),
    nav.getByRole("button", { name: "Settings" }),
    nav.getByRole("button", { name: "Account, Test Owner" }),
  ];
  await expectOneRow(nav, [
    nav.getByRole("link", { name: "winnies, home" }),
    ...controls,
  ]);
  for (const control of controls)
    await expectThumbSize(control);
  await expect(nav.getByRole("button", { name: "Create Winnie" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Report an issue" })).toHaveCount(0);
  const named = (await picker.getAttribute("aria-label"))!.replace("Switch Winnie, ", "");
  // The cut name, first; its whole waits in its hidden tooltip (#823).
  await expect(picker.getByText(named).first()).toBeVisible();

  // The Winnie picker: a sheet with both Winnies and its Create Winnie.
  await tap(picker);
  const pickerMenu = phone.getByRole("menu", { name: /^Switch Winnie, / });
  await expectSheet(pickerMenu);
  await expectNoSidewaysScroll(phone);
  await expectReachable(pickerMenu.getByRole("menuitem", {
    name: new RegExp(LONG_NAME),
  }));
  await expectReachable(pickerMenu.getByRole("menuitem", { name: "Create Winnie" }));
  const shown = (await picker.getAttribute("aria-label")) === `Switch Winnie, ${LONG_NAME}`
    ? LONG_NAME
    : OTHER;
  const other = shown === LONG_NAME
    ? OTHER
    : LONG_NAME;
  await tap(pickerMenu.getByRole("menuitem", {
    name: new RegExp(other),
  }));
  await expect(nav.getByRole("button", { name: `Switch Winnie, ${other}` })).toBeVisible();

  // Share: both addresses, their Copy and their Open in a new tab.
  await tap(nav.getByRole("button", { name: "Share", exact: true }));
  const share = phone.getByRole("dialog", { name: "Share this Winnie" });
  await expectSheet(share);
  await expectNoSidewaysScroll(phone);
  for (const copy of await share.getByRole("button", { name: "Copy" }).all())
    await expectReachable(copy);
  for (const open of await share.getByRole("link", { name: "Open in a new tab" }).all())
    await expectReachable(open);
  await phone.keyboard.press("Escape");
  await expect(share).toBeHidden();

  // The theme popover: the three themes, the two Looks and Reduce motion.
  await tap(nav.getByRole("button", { name: "Settings" }));
  const theme = phone.getByRole("group", { name: "Settings" });
  await expectSheet(theme);
  await expectNoSidewaysScroll(phone);
  for (const label of [
    "Light",
    "Dark",
    "System",
    "Kawaii",
    "Minimal",
  ])
    await expectReachable(theme.getByRole("radio", { name: label }));
  await expectReachable(theme.getByRole("switch", { name: "Reduce motion" }));
  await tap(theme.getByRole("radio", { name: "Dark" }));
  await expect(theme.getByRole("radio", { name: "Dark" })).toBeChecked();
  await phone.keyboard.press("Escape");
  await expect(theme).toBeHidden();

  // The account menu: Sign out.
  await tap(nav.getByRole("button", { name: "Account, Test Owner" }));
  const account = phone.getByRole("menu", { name: "Account, Test Owner" });
  await expectSheet(account);
  await expectNoSidewaysScroll(phone);
  await expectReachable(account.getByRole("menuitem", { name: "Sign out" }));
  await phone.keyboard.press("Escape");
  await expect(account).toBeHidden();
});

test("a sheet closes by a swipe down on its grabber, by its close button and by the scrim", async ({ phone }) => {
  await seedWinnie(phone.request, { name: NAME });
  await visit(phone, "/");
  const trigger = phone.getByRole("button", { name: "More Winnie options" });
  const menu = phone.getByRole("menu", { name: "More Winnie options" });
  const sheetOf = () => menu.locator("xpath=ancestor-or-self::*[@data-sheet][1]");

  await tap(trigger);
  await expectSheet(menu);
  await tap(sheetOf().getByRole("button", { name: "Close" }));
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();

  await tap(trigger);
  await expectSheet(menu);
  await phone.locator("[data-sheet-dialog] [data-scrim]").tap({
    position: { x: 195, y: 40 },
  });
  await expect(menu).toBeHidden();

  // A short pull springs back; a long one closes. Last: the touch emulation drops a tap that follows a swipe at once.
  await tap(trigger);
  await expectSheet(menu);
  await swipe(sheetOf().locator("[data-sheet-grabber]"), 20);
  await expectSheet(menu);
  await swipe(sheetOf().locator("[data-sheet-grabber]"), 200);
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("Create Winnie from the picker: the modal fits and its actions are reached", async ({ phone }) => {
  await seedWinnie(phone.request, { name: OTHER });
  await visit(phone, "/");

  await tap(navOf(phone).getByRole("button", { name: /^Switch Winnie, / }));
  await tap(phone.getByRole("menu", { name: /^Switch Winnie, / }).getByRole("menuitem", { name: "Create Winnie" }));
  const dialog = phone.getByRole("dialog", { name: "Create Winnie" });
  await expectInsideWidth(dialog);
  await expectNoSidewaysScroll(phone);
  await expectReachable(dialog.getByRole("button", { name: "Cancel" }));

  const field = dialog.getByRole("textbox", { name: "Winnie name" });
  await tap(field);
  await field.fill(NAME);
  await tap(dialog.getByRole("button", { name: "Create Winnie" }));
  await expect(dialog).toBeHidden();
  await expect(phone.getByRole("heading", { level: 1, name: NAME, exact: true })).toBeVisible();
  await expectNoSidewaysScroll(phone);
});

test("Delete Winnie: the modal fits and its actions are reached", async ({ phone }) => {
  await seedWinnie(phone.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun", spec: "Any%" },
    ],
  });
  await visit(phone, "/");

  await tap(phone.getByRole("button", { name: "More Winnie options" }).first());
  await tap(phone.getByRole("menuitem", { name: "Delete" }));
  const dialog = phone.getByRole("dialog", { name: `Delete ${NAME}?` });
  await expectInsideWidth(dialog);
  await expectNoSidewaysScroll(phone);
  await expectReachable(dialog.getByRole("button", { name: "Cancel" }));
  // A tap only hints: the confirm is held (#507), by a finger, with no text selected and no menu of the browser's.
  const confirm = dialog.getByRole("button", { name: "Delete Winnie" });
  await expectReachable(confirm);
  await hold(confirm, "touch");
  await expect(dialog).toBeHidden();
  expect(await phone.evaluate(() => window.getSelection()?.toString() ?? "")).toBe("");
});

// Giving up on a phone (spec #165 story 95): Give up, its dialog held by a finger, the Given up Workspace and Pick up
// again all fit and are reached by a tap.
test("Give up: the dialog fits, the Given up Workspace too, and Pick up again is reached", async ({ phone }) => {
  await seedMidwayWinnie(phone, NAME);
  await visit(phone, "/");

  await tap(phone.getByRole("button", { name: "More Winnie options" }).first());
  await tap(phone.getByRole("menuitem", { name: "Give up" }));
  const dialog = phone.getByRole("dialog", { name: `Give up ${NAME}?` });
  await expectInsideWidth(dialog);
  await expectNoSidewaysScroll(phone);
  await expectReachable(dialog.getByRole("button", { name: "Cancel" }));
  await holdByFinger(dialog.getByRole("button", { name: "Give up" }));
  await expect(dialog).toBeHidden();

  const pickUp = phone.getByRole("button", { name: "Pick up again" });
  await expectReachable(pickUp);
  await expectInsideWidth(phone.getByText("Everything stands still until you pick it up again."));
  await expectInsideWidth(phone.getByText("Given up: pick this Winnie up again to add Challenges."));
  await expectNoSidewaysScroll(phone);
  await tap(pickUp);
  await expect(phone.getByRole("button", { name: "Start Winnie" })).toBeVisible();
});

test("the welcome and its no-winnies nav: every action, without hover", async ({ phone }) => {
  await visit(phone, "/");
  const welcome = phone.getByRole("region", { name: "Welcome, Test Owner!" });
  await expect(welcome).toBeVisible();
  await expectNoSidewaysScroll(phone);

  const nav = navOf(phone);
  await expectOneRow(nav, [
    nav.getByRole("link", { name: "winnies, home" }),
    nav.getByRole("button", { name: "Settings" }),
    nav.getByRole("button", { name: "Account, Test Owner" }),
  ]);
  await expect(nav.getByRole("link", { name: "Report an issue" })).toHaveCount(0);

  const field = welcome.getByRole("textbox", { name: "Winnie name" });
  await tap(field);
  await field.fill(NAME);
  await tap(welcome.getByRole("button", { name: "Create Winnie" }));
  // It opens Create Winnie with the name, the phone's sheet, which creates the Winnie (#793).
  const dialog = phone.getByRole("dialog", { name: "Create Winnie" });
  await expect(dialog.getByRole("textbox", { name: "Winnie name" })).toHaveValue(NAME);
  await tap(dialog.getByRole("button", { name: "Create Winnie" }));
  await expect(phone.getByRole("heading", { level: 1, name: NAME, exact: true })).toBeVisible();
  await expectNoSidewaysScroll(phone);
});

test("the offline banner fits under the nav", async ({ phone }) => {
  await seedWinnie(phone.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun", spec: "Any%" },
    ],
  });
  await visit(phone, "/");

  await phone.context().setOffline(true);
  const banner = phone.locator("[data-offline-banner]");
  await expect(banner).toBeVisible();
  await expectInsideWidth(banner);
  await expectNoSidewaysScroll(phone);
});

test("the 404 for a visitor and for an Owner", async ({ visitor, phone }) => {
  await visitor.goto("/no-such-page/kitty-vs-the-world-soulsborne-edition");
  await expect(visitor.getByRole("heading", { level: 1, name: "This page wandered off." })).toBeVisible();
  await expectNoSidewaysScroll(visitor);
  // The signed-out nav in one row (#497): the wordmark, the theme control and Sign in (#575).
  const nav = navOf(visitor);
  await expectOneRow(nav, [
    nav.getByRole("link", { name: "winnies, home" }),
    nav.getByRole("button", { name: "Settings" }),
    nav.getByRole("button", { name: "Sign in", exact: true }),
  ]);
  await expectReachable(visitor.getByRole("link", { name: "winnies home" }));
  await expectReachable(visitor.getByRole("main").getByRole("link", { name: "Report an issue" }));

  await phone.goto("/no-such-page");
  await expect(phone.getByRole("heading", { level: 1, name: "This page wandered off." })).toBeVisible();
  await expectNoSidewaysScroll(phone);
  await expectReachable(phone.getByRole("link", { name: "Go to My Winnies", exact: true }));
});

test("the 500 for a visitor and for an Owner", async ({ visitor, phone }) => {
  // A page only the server under test has, whose render always fails (tests/support/test-pages.ts).
  const visited = await visitor.goto(BROKEN_RENDER_PATH);
  expect(visited?.status()).toBe(500);
  await expect(visitor.getByRole("heading", { level: 1, name: "Something broke on our side." })).toBeVisible();
  await expectNoSidewaysScroll(visitor);
  await expectReachable(visitor.getByRole("button", { name: "Try again" }));
  await expectReachable(visitor.getByRole("main").getByRole("link", { name: "Report an issue" }));
  await expectReachable(navOf(visitor).getByRole("button", { name: "Sign in", exact: true }));
  await expectReachable(navOf(visitor).getByRole("button", { name: "Settings" }));

  const response = await phone.goto(BROKEN_RENDER_PATH);
  expect(response?.status()).toBe(500);
  await expect(phone.getByRole("heading", { level: 1, name: "Something broke on our side." })).toBeVisible();
  await expectNoSidewaysScroll(phone);
  await expectReachable(phone.getByRole("button", { name: "Try again" }));
  await expectReachable(phone.getByRole("main").getByRole("link", { name: "Report an issue" }));
  await expectReachable(navOf(phone).getByRole("button", { name: "Account, Test Owner" }));
});

// The Landing's floor (#464, spec #456): a visitor on the phone. From the top of the page to its bottom nothing scrolls
// sideways; the nav keeps the wordmark, the theme popover and Sign in with its menu; every Sign in, Boop Winniebert, How
// it works' Counter and Won toggle, the example run's toggles, Autoplay and Replay demo are reached and work by a tap.
// The video frame's one control is reached and plays and pauses the clip by a tap (#472).

/**
 * Scrolls the Landing from its top to its bottom, a screen at a time, checking at each stop that nothing scrolls
 * sideways: a section that measures itself after it mounts (the example run's stage) is checked once it has.
 * @param page the visitor's phone
 */
async function expectNoSidewaysScrollTopToBottom(page: Page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 800) {
    await page.evaluate(to => window.scrollTo(0, to), y);
    await expectNoSidewaysScroll(page);
  }
}

test.describe("the Landing", () => {
  test("no sideways scroll from top to bottom, and every section inside the phone", async ({ visitor }) => {
    await visit(visitor, "/");
    await expect(visitor.getByRole("main").getByRole("heading", { level: 1, name: "winnies" })).toBeVisible();
    await expectNoSidewaysScrollTopToBottom(visitor);

    const main = visitor.getByRole("main");
    for (const section of [
      main.getByRole("region", { name: "winnies", exact: true }),
      main.getByRole("region", { name: "Winnies in action, video" }),
      main.getByRole("region", { name: "How it works" }),
      main.getByRole("region", { name: "Example run" }),
      main.getByRole("region", { name: "Your first Winnie is 30 seconds away" }),
      visitor.getByRole("contentinfo"),
    ]) {
      await section.scrollIntoViewIfNeeded();
      await expectInsideWidth(section);
    }
    // The example's three parts, each inside the phone: the Workspace card, then the Overlay over the stand-in as one
    // picture and the Shared View, each opened by its tile under the card (#530, #608).
    const example = main.getByRole("region", { name: "Example run" });
    for (const [part, button] of [
      ["workspace", null],
      ["overlay", "For chat, Stream Overlay"],
      ["shared", "For friends, Shared View"],
    ] as const) {
      if (button)
        await tap(example.getByRole("button", { name: button, exact: true }));
      const box = visitor.locator(`[data-example-part="${part}"]`);
      await box.scrollIntoViewIfNeeded();
      await expectInsideWidth(box);
      await expectNoSidewaysScroll(visitor);
    }
  });

  // Deutsch (spec #483, #546): German runs longer, and still nothing scrolls sideways and every section and part fits.
  test("in German: no sideways scroll from top to bottom, and every section and part inside the phone", async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      ...PHONE,
      baseURL,
    });
    await chooseLanguageInBrowser(context, baseURL!, "de");
    const visitor = await context.newPage();
    await visit(visitor, "/");
    const main = visitor.getByRole("main");
    await expect(main.getByText("Challenge-Runs, aber als Party.")).toBeVisible();
    await expectNoSidewaysScrollTopToBottom(visitor);

    for (const section of [
      main.getByRole("region", { name: "winnies", exact: true }),
      main.getByRole("region", { name: "Winnies in Aktion, Video" }),
      main.getByRole("region", { name: "So funktioniert’s" }),
      main.getByRole("region", { name: "Beispiel-Run" }),
      main.getByRole("region", { name: "Deine erste Winnie ist nur 30 Sekunden entfernt" }),
      visitor.getByRole("contentinfo"),
    ]) {
      await section.scrollIntoViewIfNeeded();
      await expectInsideWidth(section);
    }
    const example = main.getByRole("region", { name: "Beispiel-Run" });
    await expectReachable(example.getByRole("switch", { name: "Autoplay" }));
    await expectReachable(example.getByRole("button", { name: "Demo neu starten" }));
    for (const [part, button] of [
      ["workspace", null],
      ["overlay", "Für Chat, Stream-Overlay"],
      ["shared", "Für Friends, Zuschauer-Ansicht"],
    ] as const) {
      if (button)
        await tap(example.getByRole("button", { name: button, exact: true }));
      const box = visitor.locator(`[data-example-part="${part}"]`);
      await box.scrollIntoViewIfNeeded();
      await expectInsideWidth(box);
      await expectNoSidewaysScroll(visitor);
    }
    await context.close();
  });

  test("at /home the Owner's nav keeps one row: the wordmark, the theme control and the avatar; My Winnies is in the hero", async ({ phone }) => {
    await visit(phone, "/home");
    await expectNoSidewaysScroll(phone);
    const banner = phone.getByRole("banner");
    // One row (#464, #533): the nav leaves its own My Winnies out on a phone, and the hero's is right under it.
    await expectOneRow(banner.getByRole("navigation", { name: "Main" }), [
      banner.getByRole("link", { name: "winnies, home" }),
      banner.getByRole("button", { name: "Settings" }),
      banner.getByRole("button", { name: /^Account, / }),
    ]);
    await expect(banner.getByRole("link", { name: "My Winnies" })).toBeHidden();
    const main = phone.getByRole("main");
    await expectReachable(main.getByRole("region", { name: "winnies", exact: true }).getByRole("link", { name: "My Winnies" }));
    await expectReachable(main.getByRole("region", { name: "Your first Winnie is 30 seconds away" }).getByRole("link", { name: "My Winnies" }));
  });

  test("the nav keeps the wordmark, the theme popover and Sign in, each by a tap", async ({ visitor }) => {
    await visit(visitor, "/");
    const banner = visitor.getByRole("banner");
    await expectReachable(banner.getByRole("link", { name: "winnies, home" }));
    // Sign in opens its menu of both providers inside the screen (#575).
    await tap(banner.getByRole("button", { name: "Sign in", exact: true }));
    const signIn = visitor.getByRole("menu", { name: "Sign in" });
    // Its entrance (R04) has played.
    await expect(signIn).toHaveCSS("opacity", "1");
    await expectInsideWidth(signIn);
    await expectReachable(signIn.getByRole("menuitem", { name: "Sign in with Discord" }));
    await expectReachable(signIn.getByRole("menuitem", { name: "Sign in with Twitch" }));
    await visitor.keyboard.press("Escape");
    await expect(signIn).toHaveCount(0);

    await tap(banner.getByRole("button", { name: "Settings" }));
    const theme = visitor.getByRole("group", { name: "Settings" });
    await expectInsideWidth(theme);
    await expectNoSidewaysScroll(visitor);
    for (const label of ["Light", "Dark", "System"])
      await expectReachable(theme.getByRole("radio", { name: label }));
    const motion = theme.getByRole("switch", { name: "Reduce motion" });
    await tap(motion);
    await expect(motion).toBeChecked();
    await tap(theme.getByRole("radio", { name: "Dark" }));
    await expect(theme.getByRole("radio", { name: "Dark" })).toBeChecked();
    await visitor.keyboard.press("Escape");
    await expect(theme).toBeHidden();
    await expectNoSidewaysScroll(visitor);
  });

  test("the hero, How it works and the final call: every action by a tap", async ({ visitor }) => {
    await visit(visitor, "/");
    const main = visitor.getByRole("main");
    const hero = main.getByRole("region", { name: "winnies", exact: true });
    await expectReachable(hero.getByRole("button", { name: "Sign in with Discord" }));
    const boop = hero.getByRole("button", { name: "Boop Winniebert" });
    await tap(boop);
    await expect(boop.locator("[data-winniebert]")).toHaveAttribute("data-mood", "cheer");

    const challenge = main.getByRole("article", { name: "A Challenge" });
    await expectReachable(challenge.getByRole("button", { name: "Decrease Ranked Duos" }));
    await expectReachable(challenge.getByRole("textbox", { name: "Ranked Duos count" }));
    await expectReachable(challenge.getByRole("switch", { name: "Mark Won, Fortnite" }));
    // One tap of + from 1 of 2 wins Fortnite.
    await tap(challenge.getByRole("button", { name: "Increase Ranked Duos" }));
    await expect(challenge.getByRole("textbox", { name: "Ranked Duos count" })).toHaveValue("2");
    await expect(challenge.getByRole("switch", { name: "Won - undo, Fortnite" })).toBeChecked();

    const finalCall = main.getByRole("region", { name: "Your first Winnie is 30 seconds away" });
    await expectReachable(finalCall.getByRole("button", { name: "Sign in with Discord" }));
    const footer = visitor.getByRole("contentinfo");
    for (const name of [
      "Home",
      "Imprint",
      "Privacy Policy",
      "Changelog",
      "Report an issue",
    ])
      await expectReachable(footer.getByRole("link", { name }));
    await expectNoSidewaysScroll(visitor);
  });

  test("the video frame: its control is inside the well, and plays and pauses the clip by a tap", async ({ visitor }) => {
    await visit(visitor, "/");
    const frame = visitor.getByRole("main").getByRole("region", { name: "Winnies in action, video" });
    const video = frame.locator("video");
    const control = frame.getByRole("button", { name: /^(?:Pause|Play) video$/ });
    await expectReachable(control);
    await expectInsideWidth(video);

    // The control lies inside the well it is drawn over.
    const well = (await frame.locator("[data-video-well]").boundingBox())!;
    const disc = (await control.boundingBox())!;
    expect(disc.x).toBeGreaterThanOrEqual(well.x);
    expect(disc.y + disc.height).toBeLessThanOrEqual(well.y + well.height);

    // The clip plays inline by itself; a tap pauses it and the next one plays it.
    await expect(video).toHaveJSProperty("paused", false);
    await tap(frame.getByRole("button", { name: "Pause video" }));
    await expect(video).toHaveJSProperty("paused", true);
    await tap(frame.getByRole("button", { name: "Play video" }));
    await expect(video).toHaveJSProperty("paused", false);
    await expectNoSidewaysScroll(visitor);
  });

  test("the example run: its toggles, Autoplay and Replay demo by a tap", async ({ visitor }) => {
    // Some thirty controls in the card, each scrolled to and checked.
    test.setTimeout(90_000);
    await visit(visitor, "/");
    const example = visitor.getByRole("main").getByRole("region", { name: "Example run" });
    const autoplay = example.getByRole("switch", { name: "Autoplay" });
    await expectReachable(autoplay);
    await expectReachable(example.getByRole("button", { name: "Replay demo" }));

    // A toggle takes the wheel: Autoplay goes off.
    const card = visitor.locator("[data-example-part=\"workspace\"]");
    await expect(autoplay).toBeChecked();
    await tap(card.getByRole("button", { name: /^(Start|Pause) Winnie$/ }));
    await expect(autoplay).not.toBeChecked();
    await expectNoSidewaysScroll(visitor);

    // With the script stopped, every control of the Workspace card is reached without a hover, and a row's toggle
    // works by a tap. A Won row's play toggle is locked with `aria-disabled` and stays focusable for its tooltip (#510):
    // it is not a control a tap works, so it is left out with the natively disabled ones.
    const controls = await card.locator("button:enabled:not([aria-disabled=\"true\"]), input:enabled").all();
    expect(controls.length).toBeGreaterThan(10);
    for (const control of controls)
      await expectReachable(control);
    const markWon = card.getByRole("switch", { name: /^Mark Won, / }).first();
    const game = (await markWon.getAttribute("aria-label"))!.replace("Mark Won, ", "");
    await tap(markWon);
    await expect(card.getByRole("switch", { name: `Won - undo, ${game}` })).toBeChecked();
    // Autoplay by a tap, and Replay demo turns it on again.
    await tap(autoplay);
    await expect(autoplay).toBeChecked();
    await tap(autoplay);
    await expect(autoplay).not.toBeChecked();
    await tap(example.getByRole("button", { name: "Replay demo" }));
    await expect(autoplay).toBeChecked();
    // The disclosure's two tiles, each by a tap.
    for (const name of ["For friends, Shared View", "For chat, Stream Overlay"]) {
      const button = example.getByRole("button", { name, exact: true });
      await expectReachable(button);
      await tap(button);
      await expect(button).toHaveAttribute("aria-pressed", "true");
    }
    await expectNoSidewaysScroll(visitor);
  });

  // The row wraps at 390 px: Autoplay on one line, Replay demo under it, each centred on the section's axis.
  test("the example run: Autoplay and Replay demo centred on their own lines when the row wraps", async ({ visitor }) => {
    await visit(visitor, "/");
    const example = visitor.locator("#example-run");
    const autoplay = example.locator("label", {
      has: visitor.getByRole("switch", { name: "Autoplay" }),
    });
    const replay = example.getByRole("button", { name: "Replay demo", exact: true });
    const section = await example.boundingBox();
    const autoplayBox = await autoplay.boundingBox();
    const replayBox = await replay.boundingBox();
    if (!section || !autoplayBox || !replayBox)
      throw new Error("the example run has no box");

    expect(replayBox.y).toBeGreaterThan(autoplayBox.y + autoplayBox.height);
    const axis = section.x + section.width / 2;
    expect(Math.abs(autoplayBox.x + autoplayBox.width / 2 - axis)).toBeLessThanOrEqual(1);
    expect(Math.abs(replayBox.x + replayBox.width / 2 - axis)).toBeLessThanOrEqual(1);
  });

  // The tap's answer is the redirecting state in the hero and in the nav, whose longer words still keep the page from
  // scrolling sideways. The trip to Discord itself is the landing spec's.
  test("Sign in with Discord by a tap shows the redirecting state", async ({ visitor }) => {
    // The trip to Discord is answered, so the page stays where it is.
    await visitor.route("https://discord.com/**", route => route.fulfill({ status: 204 }));
    await visit(visitor, "/");
    const hero = visitor.getByRole("main").getByRole("region", { name: "winnies", exact: true });
    const signIn = hero.getByRole("button", { name: "Sign in with Discord" });
    // The hero's entrance (#639) has played: once the page's animations stand still, a rise under way would hold the
    // button out of sight for good.
    await expectReachable(signIn);
    // The redirecting state's longer label brings the hero's button close to the phone's edge, and the press's jelly
    // scales it past it: checked through the whole jelly.
    await expectNoSidewaysScrollWhileMoving(visitor, async () => {
      await tap(signIn);
      await expect(hero.getByRole("button", { name: "Redirecting to Discord…" })).toBeVisible();
      await expect(visitor.getByRole("banner").getByRole("button", { name: "Redirecting to Discord…" })).toBeVisible();
    });
    await expectNoSidewaysScroll(visitor);
  });
});

// The Shared View's floor (#446, spec #432): a signed-out Viewer on the phone. Each state of the page never scrolls
// sideways, Copy link, the theme popover with its switch, Retry now and Make your own Winnie are reached and work by a
// tap, and nothing on the page needs a hover: no control hides until hovered and no text waits in a tooltip.

/**
 * Checks that no information on the Shared View waits for a hover: no tooltip and no `title` text anywhere on the page.
 * @param page the Viewer's phone
 */
async function expectNothingOnHover(page: Page) {
  await expect(page.locator("[title]:not(title)")).toHaveCount(0);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
}

const sharedHeader = (page: Page) => page.getByRole("banner");

/**
 * Seeds a Winnie as the Owner and opens its Shared View on the Viewer's phone, checking the floor of what loaded.
 * @param visitor the Viewer's phone
 * @param path the Shared View's path
 * @param options what the page has
 * @param options.entrance whether it has an entrance (#729) to wait out: a Gone Winnie's page has none
 */
async function visitShared(visitor: Page, path: string, { entrance = true } = {}) {
  await visit(visitor, path);
  await expect(sharedHeader(visitor)).toBeVisible();
  // The entrance (#729) has played: a part still coming in is moved and scaled, and the tests measure the parts' boxes.
  if (entrance)
    await entranceInView(visitor);
  await expectNoSidewaysScroll(visitor);
  await expectNothingOnHover(visitor);
}

test("the Shared View mid-run: the header's Copy link and theme popover, by a tap", async ({ visitor, ownerPage }) => {
  const winnie = await seedMidwayWinnie(ownerPage, NAME);
  await visitShared(visitor, sharePath(winnie));
  await expect(visitor.getByRole("listitem")).toHaveCount(4);
  await expect(visitor.getByRole("heading", { level: 1, name: NAME })).toBeVisible();
  for (const row of await visitor.getByRole("listitem").all())
    await expectInsideWidth(row);
  // The freshness line wraps where it would be cut: its sentence is not lost on a phone.
  const cut = await visitor.locator("[data-freshness] span:not(:has(*))").evaluateAll(spans => spans
    .filter(span => span.textContent.trim() && span.scrollWidth > span.clientWidth)
    .map(span => span.textContent));
  expect(cut, "cut in the freshness line").toEqual([]);

  const origin = new URL(visitor.url()).origin;
  await visitor.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  await tap(sharedHeader(visitor).getByRole("button", { name: "Copy link" }));
  await expect(sharedHeader(visitor).getByRole("button", { name: "Copied!" })).toBeVisible();
  expect(await visitor.evaluate(() => navigator.clipboard.readText())).toBe(`${origin}${sharePath(winnie)}`);
  await expectNoSidewaysScroll(visitor);

  await tap(sharedHeader(visitor).getByRole("button", { name: "Settings" }));
  const theme = visitor.getByRole("group", { name: "Settings" });
  await expectInsideWidth(theme);
  await expectNoSidewaysScroll(visitor);
  for (const label of ["Light", "Dark", "System"])
    await expectReachable(theme.getByRole("radio", { name: label }));
  const motion = theme.getByRole("switch", { name: "Reduce motion" });
  await tap(motion);
  await expect(motion).toBeChecked();
  await tap(theme.getByRole("radio", { name: "Dark" }));
  await expect(theme.getByRole("radio", { name: "Dark" })).toBeChecked();
  await visitor.keyboard.press("Escape");
  await expect(theme).toBeHidden();
  await expectNoSidewaysScroll(visitor);
});

test("the Shared View when the clipboard refuses: the link's field fits beside Copy link", async ({ visitor, ownerPage }) => {
  const winnie = await seedMidwayWinnie(ownerPage, NAME);
  await visitor.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await visitShared(visitor, sharePath(winnie));

  await tap(sharedHeader(visitor).getByRole("button", { name: "Copy link" }));
  const field = visitor.locator("[data-share-link]");
  await expectInsideWidth(field);
  await expectInsideWidth(visitor.getByRole("alert"));
  await expectReachable(sharedHeader(visitor).getByRole("button", { name: "Settings" }));
  await expectNoSidewaysScroll(visitor);
});

test("the Shared View of an empty Winnie", async ({ visitor, ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, { name: NAME });
  await visitShared(visitor, sharePath(winnie));
  await expectInsideWidth(visitor.getByRole("heading", { name: "Nothing to watch yet" }));
  await expectReachable(sharedHeader(visitor).getByRole("button", { name: "Copy link" }));
  await expectReachable(sharedHeader(visitor).getByRole("button", { name: "Settings" }));
});

test("the Shared View with long content: the rows wrap inside the phone", async ({ visitor, ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: LONG_NAME,
    challenges: [
      { game: LONG_GAME, spec: LONG_SPEC, target: 9999 },
      { game: "Celeste" },
    ],
  });
  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[0]!}/counter`, { op: "set", count: 9998 });
  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[0]!}`, { pinned: true });
  await ownerRequest(ownerPage.request, "POST", `/api/challenges/${winnie.challengeIds[0]!}/timer`, { action: "start" });
  await visitShared(visitor, sharePath(winnie));
  await expect(visitor.getByRole("heading", { level: 1, name: LONG_NAME })).toBeVisible();
  for (const row of await visitor.getByRole("listitem").all())
    await expectInsideWidth(row);
  const row = visitor.getByRole("listitem").filter({ hasText: "Pinned" });
  await expectInsideWidth(row.getByText("9998 / 9999"));
  await expectInsideWidth(row.getByRole("timer"));
  // The game and the Variant wrap in full: neither is cut (spec #165)
  for (const [selector, text] of [
    ["[data-name]", LONG_GAME],
    ["[data-spec]", LONG_SPEC],
  ] as const) {
    const line = row.locator(selector);
    await expect(line).toHaveText(text);
    expect(await line.evaluate(el => el.scrollHeight <= el.clientHeight + 1 && getComputedStyle(el).webkitLineClamp === "none"), "cut").toBe(true);
  }
});

test("the Shared View's Note on a phone: a tap opens it inside its row, a tap elsewhere closes it", async ({ visitor, ownerPage }) => {
  const winnie = await seedMidwayWinnie(ownerPage, NAME);
  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${winnie.challengeIds[0]!}`, { note: "Farewell needs every golden strawberry." });
  await visitShared(visitor, sharePath(winnie));
  const row = visitor.getByRole("listitem").filter({ hasText: "Celeste" });
  const pill = row.getByRole("button", { name: "Note: Farewell needs every golden strawberry." });
  await tap(pill);
  const note = row.getByRole("note");
  await expectInsideWidth(note);
  await expect(note).toContainText("Farewell needs every golden strawberry.");
  await expectNoSidewaysScroll(visitor);
  await tap(note.getByRole("button", { name: "Close note" }));
  await expect(note).toHaveCount(0);
  await tap(pill);
  await visitor.getByRole("heading", { level: 1, name: NAME }).tap();
  await expect(row.getByRole("note")).toHaveCount(0);
});

test("the Shared View of a Complete Winnie", async ({ visitor, ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun", spec: "Any%" },
      { game: "Boss Rush", target: 3 },
    ],
  });
  await ownerRequest(ownerPage.request, "POST", `/api/winnies/${winnie.id}/timer`, { action: "start" });
  // A Total Timer stopped within its first second keeps no time and reads as Not started: let it count one.
  await ownerPage.waitForTimeout(1500);
  for (const id of winnie.challengeIds)
    await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${id}`, { status: "won" });
  await visitShared(visitor, sharePath(winnie));

  const card = visitor.getByRole("region", { name: "Winnie Complete" });
  await expectInsideWidth(card);
  for (const row of await visitor.getByRole("listitem").all())
    await expectInsideWidth(row);
});

test("the Shared View while Reconnecting: the banner fits and Retry now works by a tap", async ({ visitor, ownerPage }) => {
  test.setTimeout(60_000);
  const winnie = await seedMidwayWinnie(ownerPage, NAME);
  await visitor.emulateMedia({ reducedMotion: "reduce" });
  await visitShared(visitor, sharePath(winnie));

  const poll = `**${shareApiPath(winnie)}`;
  await visitor.route(poll, route => route.abort());
  const banner = visitor.locator("[data-reconnect-banner]");
  // A first failure is retried after 2 s, and each failure may take the poll's 5 s timeout; plus the first poll's 5 s.
  await expect(banner).toContainText("Reconnecting…", { timeout: 20_000 });
  await expectInsideWidth(banner);
  await expectNoSidewaysScroll(visitor);
  // The banner leaves the header's actions uncovered: a tap reaches them.
  await expectReachable(sharedHeader(visitor).getByRole("button", { name: "Copy link" }));
  await tap(sharedHeader(visitor).getByRole("button", { name: "Settings" }));
  await expect(visitor.getByRole("group", { name: "Settings" })).toBeVisible();
  await visitor.keyboard.press("Escape");

  await visitor.unroute(poll);
  await tap(banner.getByRole("button", { name: "Retry now" }));
  await expect(banner).toContainText("Back live");
  await expectInsideWidth(banner);
  await expectNoSidewaysScroll(visitor);
});

test("the Shared View when Gone: Make your own Winnie by a tap", async ({ visitor }) => {
  await visitShared(visitor, goneSharePath(), { entrance: false });
  const gone = visitor.getByRole("region", { name: "This Winnie doesn’t exist (anymore)." });
  await expectInsideWidth(gone);
  await expectReachable(sharedHeader(visitor).getByRole("button", { name: "Settings" }));
  // The header keeps Copy link on a phone (D51); there is nothing to play
  await expectReachable(sharedHeader(visitor).getByRole("button", { name: "Copy link" }));
  await expect(sharedHeader(visitor).getByRole("button", { name: "Play this myself!" })).toHaveCount(0);
  await tap(gone.getByRole("link", { name: "Make your own Winnie" }));
  await expect(visitor).toHaveURL("/");
});

test("the Shared View while Loading: the skeleton fits", async ({ visitor, ownerPage }) => {
  const winnie = await seedMidwayWinnie(ownerPage, NAME);
  await visit(visitor, "/");
  await visitor.route(`**${shareApiPath(winnie)}`, async (route) => {
    await new Promise(resolve => setTimeout(resolve, 3000));
    await route.continue();
  });
  // A navigation in the browser loads the data there, where the server's render does not wait for it.
  await visitor.evaluate(async (to) => {
    await (window as unknown as { useNuxtApp: () => { $router: { push: (to: string) => Promise<unknown> } } }).useNuxtApp().$router.push(to);
  }, sharePath(winnie));

  const busy = visitor.getByRole("region", { name: "Loading this Winnie" });
  await expectInsideWidth(busy);
  await expectNoSidewaysScroll(visitor);
  await expectNothingOnHover(visitor);
  await expectReachable(sharedHeader(visitor).getByRole("button", { name: "Copy link" }));
  await expectReachable(sharedHeader(visitor).getByRole("button", { name: "Settings" }));
});

// The Changelog's floor (#466, spec #456): a signed-out visitor on the phone. The page never scrolls sideways, the rail
// is a plain list of links above the cards and does not stick, and every action is reached and works by a tap: the
// header, Boop Winniebert, each rail link, a release's copy link and Found a bug? Tell me on GitHub.

test("the Changelog: the rail is a plain list above the releases, every action by a tap", async ({ visitor }) => {
  await visit(visitor, "/changelog");
  // The entrance (#729) has played: a part still coming in is moved and scaled.
  await entranceInView(visitor);
  await expectNoSidewaysScroll(visitor);

  const aside = visitor.getByRole("complementary", { name: "On this page" });
  expect(await aside.evaluate(element => getComputedStyle(element).position)).not.toBe("sticky");
  const railBox = (await aside.boundingBox())!;
  const firstCard = (await visitor.getByRole("main").getByRole("region").first().boundingBox())!;
  expect(railBox.y + railBox.height, "the rail sits above the cards").toBeLessThanOrEqual(firstCard.y);
  await expectInsideWidth(aside);

  await expectReachable(navOf(visitor).getByRole("link", { name: /^winnies/ }));
  await expectReachable(navOf(visitor).getByRole("button", { name: "Settings" }));
  await expectReachable(navOf(visitor).getByRole("button", { name: "Sign in", exact: true }));
  const boop = visitor.getByRole("region", { name: "Changelog" }).getByRole("button", { name: "Boop Winniebert" });
  await tap(boop);
  await expect(boop.locator("[data-winniebert]")).toHaveAttribute("data-mood", "cheer");
  await expectReachable(aside.getByRole("link", { name: "Found a bug? Tell me on GitHub" }));

  const releases = visitor.getByRole("navigation", { name: "Releases" });
  for (const link of await releases.getByRole("link").all())
    await expectReachable(link);
  await tap(releases.getByRole("link", { name: /^0\.9\.0/ }));
  const release = visitor.getByRole("region", { name: "0.9.0", exact: true });
  await expect(release).toBeInViewport();
  await expectInsideWidth(release);

  const origin = new URL(visitor.url()).origin;
  await visitor.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  await tap(release.getByRole("button", { name: "Copy link to 0.9.0" }));
  await expect(release.getByRole("button", { name: "Copied!" })).toBeVisible();
  expect(await visitor.evaluate(() => navigator.clipboard.readText())).toBe(`${origin}/changelog#0.9.0`);
  await expectNoSidewaysScroll(visitor);
});

test("the Changelog when the clipboard refuses: the release's link fits under its heading", async ({ visitor }) => {
  await visitor.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await visit(visitor, "/changelog");
  // The entrance (#729) has played: a part still coming in is moved and scaled.
  await entranceInView(visitor);

  await tap(visitor.getByRole("button", { name: "Copy link to 0.9.0" }));
  await expectInsideWidth(visitor.locator("[data-release-link]"));
  await expectInsideWidth(visitor.getByRole("alert"));
  await expectNoSidewaysScroll(visitor);
});

// The Changelog's failure state (#467, frame CL-b) on the phone: the content requests fail after a client-side
// navigation from the Landing, and the card holds the floor, Try again and Back to winnies by a tap.
test("the Changelog's failure state: the card fits, Try again and Back to winnies by a tap", async ({ visitor }) => {
  await visit(visitor, "/");
  await visitor.route("**/__nuxt_content/**", route => route.abort("internetdisconnected"));
  await tap(visitor.getByRole("contentinfo").getByRole("link", { name: "Changelog" }));
  await expect(visitor).toHaveURL(/\/changelog$/);

  const card = visitor.getByRole("region", { name: "Changelog not found" });
  await expectInsideWidth(card);
  await expectNoSidewaysScroll(visitor);
  await expectReachable(card.getByRole("link", { name: "Back to winnies" }));
  await tap(card.getByRole("button", { name: "Try again" }));
  await expect(card.getByRole("status")).toHaveText("Still nothing…");
  await expectInsideWidth(card.getByRole("status"));
  await expectNoSidewaysScroll(visitor);
});

test("Play this myself! on a phone: the header in one row with the icon button, and each state of the sheet by a tap", async ({ phone }) => {
  // The Owner copies their own Winnie, which Play this myself! allows (#489)
  const winnie = await seedMidwayWinnie(phone, NAME);
  await visit(phone, sharePath(winnie));
  await expectNoSidewaysScroll(phone);
  const header = sharedHeader(phone);
  const play = header.getByRole("button", { name: "Play this myself!" });
  await expectReachable(play);
  // One row of 70px (#498, 17b-phone): the wordmark, View only with its word, then Copy link, the theme control and
  // Play this myself! as 44px icons, side by side, inside the header and the phone, none over the next
  await expect(play).not.toContainText("Play this myself!");
  await expect(header.locator("[data-view-only]")).toContainText("View only");
  const headerBox = (await header.boundingBox())!;
  expect(headerBox.height, "the header's one row").toBe(70);
  expect(headerBox.x + headerBox.width, "ends right of the screen").toBeLessThanOrEqual(WIDTH);
  const boxes = await Promise.all([
    header.getByRole("link").first(),
    header.locator("[data-view-only]"),
    header.getByRole("button", { name: "Copy link" }),
    header.getByRole("button", { name: "Settings" }),
    play,
  ].map(async part => (await part.boundingBox())!));
  for (const box of boxes.slice(2))
    expect(box.height, "a 44px control").toBe(44);
  const middle = headerBox.y + headerBox.height / 2;
  for (const [index, box] of boxes.entries()) {
    expect(Math.abs(box.y + box.height / 2 - middle), "on the header's one line").toBeLessThan(2);
    expect(box.x, "inside the header").toBeGreaterThanOrEqual(headerBox.x);
    expect(box.x + box.width, "inside the header").toBeLessThanOrEqual(headerBox.x + headerBox.width);
    const next = boxes[index + 1];
    if (next)
      expect(box.x + box.width, "over the next control").toBeLessThanOrEqual(next.x);
  }

  await tap(play);
  const dialog = phone.getByRole("dialog", { name: "Play this myself!" });
  await expectInsideWidth(dialog.locator("[data-card]"));
  await expectNoSidewaysScroll(phone);
  // A sheet docked to the bottom edge (D55), Make my copy with the hold line under it (D44)
  await expect.poll(async () => {
    const sheet = (await dialog.locator("[data-sheet]").boundingBox())!;
    return Math.round(sheet.y + sheet.height);
  }, { message: "docked to the bottom" }).toBe(844);
  await expect(dialog.getByText("Hold for a second to confirm")).toBeVisible();
  const field = dialog.getByRole("textbox", { name: "Name your copy" });
  await field.fill("Kitty vs. the world: the rematch edition");
  // The name is checked as the finger goes down (#509): no hold starts, and the field says why.
  await tap(dialog.getByRole("button", { name: "Make my copy" }));
  await expect(dialog.getByText("Keep it to 30 characters. This one has 40.")).toBeVisible();
  await expectInsideWidth(dialog.locator("[data-card]"));
  await expectReachable(dialog.getByRole("button", { name: "Cancel" }));

  await field.fill("My rematch");
  await holdByFinger(dialog.getByRole("button", { name: "Make my copy" }));
  const ready = phone.getByRole("dialog", { name: "It’s yours. Go win." });
  // Once the made step's jelly has played: it scales the full-width sheet for a moment.
  await ready.locator("[data-card]").evaluate(card => Promise.all(card.getAnimations().map(a => a.finished)));
  await expectInsideWidth(ready.locator("[data-card]"));
  await expectReachable(ready.getByRole("link", { name: "Open my Winnie" }));
  await tap(ready.getByRole("button", { name: "Keep watching" }));
  await expect(ready).toHaveCount(0);
  await expectNoSidewaysScroll(phone);

  // A swipe down on the grabber closes the sheet
  await tap(play);
  await expect(dialog).toBeVisible();
  // Once it has slid in, so the finger goes down on the grabber where it rests
  await dialog.locator("[data-sheet]").evaluate(card => Promise.all(card.getAnimations().map(a => a.finished)));
  await swipe(dialog.locator("[data-sheet-grabber]"), 300);
  await expect(dialog).toHaveCount(0);
});

test("Play this myself! on a phone: 04i, a Gone Winnie and a failed request fit, and their buttons work by a tap", async ({ phone }) => {
  // The server's answers are fulfilled in turn (#491): the Winnie Quota, a Gone Winnie, a failed request, then the Copy
  const winnie = await seedMidwayWinnie(phone, NAME);
  const answers = [
    {
      status: 429,
      json: apiErrorBody("winnie-quota", {
        limit: 10,
        left: 0,
        asked: 1,
        retryAt: new Date(Date.now() + 3 * 60 * 60_000).toISOString(),
      }),
    },
    {
      status: 404,
      json: apiErrorBody("winnie-not-found"),
    },
    {
      status: 500,
      json: { statusCode: 500, message: "Server Error" },
    },
  ];
  await phone.route("**/api/share/*/copy", async (route) => {
    const answer = answers.shift();
    if (answer)
      await route.fulfill(answer);
    else
      await route.continue();
  });
  await visit(phone, sharePath(winnie));
  const play = sharedHeader(phone).getByRole("button", { name: "Play this myself!" });

  await tap(play);
  const prompt = phone.getByRole("dialog", { name: "Play this myself!" });
  await holdByFinger(prompt.getByRole("button", { name: "Make my copy" }));
  const refused = phone.getByRole("dialog", { name: "That’s 10 for today" });
  await expectInsideWidth(refused.locator("[data-card]"));
  await expectNoSidewaysScroll(phone);
  await expectReachable(refused.getByRole("link", { name: "Go to My Winnies" }));
  await tap(refused.getByRole("button", { name: "Keep watching" }));
  await expect(refused).toHaveCount(0);

  await tap(play);
  await holdByFinger(prompt.getByRole("button", { name: "Make my copy" }));
  await expect(prompt.getByRole("status")).toHaveText("That Winnie no longer exists, so nothing was copied.");
  await expectInsideWidth(prompt.locator("[data-card]"));
  await tap(prompt.getByRole("button", { name: "Keep watching" }));
  await expect(prompt).toHaveCount(0);

  await tap(play);
  await holdByFinger(prompt.getByRole("button", { name: "Make my copy" }));
  await expect(prompt.getByRole("status")).toHaveText("Something went wrong on our side, so nothing was copied. Please try again.");
  await expectInsideWidth(prompt.locator("[data-card]"));
  await expectNoSidewaysScroll(phone);
  await holdByFinger(prompt.getByRole("button", { name: "Try again" }));
  await expectReachable(phone.getByRole("dialog", { name: "It’s yours. Go win." }).getByRole("link", { name: "Open my Winnie" }));
});

test("Play this myself! signed out on a phone: the sign-in, its redirecting state and the prompt back from sign-in", async ({ phone, visitor }) => {
  const winnie = await seedMidwayWinnie(phone, NAME);
  await visitor.route("https://discord.com/**", route => route.fulfill({ status: 204 }));
  await visit(visitor, sharePath(winnie));

  // 04c
  await tap(sharedHeader(visitor).getByRole("button", { name: "Play this myself!" }));
  const dialog = visitor.getByRole("dialog", { name: "Play this myself!" });
  const card = dialog.locator("[data-card]");
  await expectInsideWidth(card);
  await expectInsideWidth(dialog.getByText("Copies live in your own account, so you have to sign in first."));
  const signIn = dialog.getByRole("button", { name: "Sign in with Discord" });
  await expectReachable(signIn);
  await expectInsideWidth(signIn);
  await expectReachable(dialog.getByRole("button", { name: "Close" }));
  await expectReachable(dialog.getByRole("button", { name: "Keep watching" }));
  await expectNoSidewaysScroll(visitor);

  // 04d: the longer label still fits the card
  await tap(signIn);
  const busy = dialog.getByRole("button", { name: "Redirecting to Discord…" });
  await expect(busy).toBeVisible();
  const cardBox = (await card.boundingBox())!;
  const busyBox = (await busy.boundingBox())!;
  expect(busyBox.x + busyBox.width, "inside the card").toBeLessThanOrEqual(cardBox.x + cardBox.width);
  await expectNoSidewaysScroll(visitor);

  // 04e: the Owner arrives with the marker, as back from the sign-in
  await visit(phone, `${sharePath(winnie)}?play=1`);
  const back = phone.getByRole("dialog", { name: "Play this myself!" });
  const chip = back.getByRole("status").filter({ hasText: "Picking up where you left off." });
  await expect(chip).toContainText("Picking up where you left off.");
  await expectInsideWidth(chip);
  await expectInsideWidth(back.locator("[data-card]"));
  await expectReachable(back.getByRole("button", { name: "Make my copy" }));
  await expectNoSidewaysScroll(phone);
});

// The Workspace's dialogs on a phone (spec #165 stories 11 to 15, D36; #674): each opens as a sheet docked to the bottom
// edge at the full width, is filled and confirmed by taps, its confirm lowest; a held confirm is held by a finger.

/**
 * Checks that one control stands under the other in the sheet: the confirm comes last, nearest the thumb.
 * @param upper the upper control
 * @param lower the lower control
 */
async function expectAbove(upper: Locator, lower: Locator) {
  const a = (await upper.boundingBox())!;
  const b = (await lower.boundingBox())!;
  expect(b.y, "the lower control under the upper one").toBeGreaterThanOrEqual(a.y + a.height);
}

/**
 * Opens Create Winnie from the foot of the Winnie picker, where a phone has it (D37).
 * @param page the Owner's phone
 * @returns the dialog
 */
async function openCreateWinnie(page: Page) {
  await tap(navOf(page).getByRole("button", { name: /^Switch Winnie, / }));
  await tap(page.getByRole("menu", { name: /^Switch Winnie, / }).getByRole("menuitem", { name: "Create Winnie" }));
  return page.getByRole("dialog", { name: "Create Winnie" });
}

/**
 * Picks an item of the Winnie's menu.
 * @param page the Owner's phone
 * @param item the item's name
 */
async function winnieMenu(page: Page, item: string) {
  await tap(page.getByRole("button", { name: "More Winnie options" }).first());
  await tap(page.getByRole("menuitem", { name: item }));
}

test("the dialogs: Create Winnie with its settings groups, a sheet filled and confirmed by taps", async ({ phone }) => {
  await seedWinnie(phone.request, { name: OTHER });
  await visit(phone, "/");

  const dialog = await openCreateWinnie(phone);
  await expectSheet(dialog);
  const create = dialog.getByRole("button", { name: "Create Winnie" });
  await expectAbove(dialog.getByRole("button", { name: "Cancel" }), create);
  const trackLosses = (await unfold(dialog, "Losses", tap)).getByRole("switch", { name: "Track losses" });
  await tap(trackLosses);
  await expect(trackLosses).toBeChecked();
  const field = dialog.getByRole("textbox", { name: "Winnie name" });
  await tap(field);
  await field.fill(NAME);
  await tap(create);
  await expect(dialog).toBeHidden();
  await expect(phone.getByRole("heading", { level: 1, name: NAME, exact: true })).toBeVisible();
  await expectNoSidewaysScroll(phone);
});

test("the dialogs: Winnie settings, a sheet of stacked groups, a switch and Done by taps", async ({ phone }) => {
  await seedWinnie(phone.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun", spec: "Any%" },
    ],
  });
  await visit(phone, "/");

  await winnieMenu(phone, "Settings");
  const dialog = phone.getByRole("dialog", { name: "Winnie settings" });
  await expectSheet(dialog);
  const trackLosses = (await unfold(dialog, "Losses", tap)).getByRole("switch", { name: "Track losses" });
  await tap(trackLosses);
  await expect(trackLosses).toBeChecked();
  await expect(dialog.getByRole("status")).toHaveText("Saved.");
  await unfold(dialog, "Discord notifications", tap);
  // The webhook's field and Save webhook are reached in the body, which scrolls inside the sheet.
  await expectReachable(dialog.getByRole("textbox", { name: "Webhook URL" }));
  await expectReachable(dialog.getByRole("button", { name: "Save webhook" }));
  await tap(dialog.getByRole("button", { name: "Done" }));
  await expect(dialog).toBeHidden();
  await expect(phone.getByRole("button", { name: /Record a loss for Speedrun/ })).toBeVisible();
});

test("the dialogs: Duplicate, a sheet named and held by a finger", async ({ phone }) => {
  await seedWinnie(phone.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun", spec: "Any%" },
    ],
  });
  await visit(phone, "/");

  await winnieMenu(phone, "Duplicate");
  const dialog = phone.getByRole("dialog", { name: "Duplicate Winnie" });
  await expectSheet(dialog);
  const field = dialog.getByRole("textbox", { name: "Name your copy" });
  await tap(field);
  await field.fill("Rematch");
  const confirm = dialog.getByRole("button", { name: "Duplicate" });
  await expectAbove(dialog.getByRole("button", { name: "Cancel" }), confirm);
  await expect(dialog.getByText("Hold for a second to confirm")).toBeVisible();
  await holdByFinger(confirm);
  await expect(dialog).toBeHidden();
  await expect(phone.getByRole("heading", { level: 1, name: "Rematch", exact: true })).toBeVisible();
  await expectNoSidewaysScroll(phone);
});

test("the dialogs: Delete Winnie and Delete and complete, sheets held by a finger", async ({ phone }) => {
  const winnie = await seedWinnie(phone.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun" },
      { game: "Hades" },
    ],
  });
  await ownerRequest(phone.request, "PATCH", `/api/challenges/${winnie.challengeIds[1]}`, { status: "won" });
  await visit(phone, "/");

  // Delete and complete: Speedrun is the last Challenge left to win.
  await tap(phone.getByRole("button", { name: "More options for Speedrun" }));
  await tap(phone.getByRole("menuitem", { name: "Delete" }));
  let dialog = phone.getByRole("dialog", { name: "Delete Speedrun?" });
  await expectSheet(dialog);
  const complete = dialog.getByRole("button", { name: "Delete and complete" });
  await expectAbove(dialog.getByRole("button", { name: "Cancel" }), complete);
  await expect(dialog.getByText("Hold for a second to confirm")).toBeVisible();
  await holdByFinger(complete);
  await expect(dialog).toBeHidden();
  await expect(phone.locator("li [data-name]")).toHaveText(["Hades"]);

  await winnieMenu(phone, "Delete");
  dialog = phone.getByRole("dialog", { name: `Delete ${NAME}?` });
  await expectSheet(dialog);
  const confirm = dialog.getByRole("button", { name: "Delete Winnie" });
  await expectAbove(dialog.getByRole("button", { name: "Cancel" }), confirm);
  await holdByFinger(confirm);
  await expect(dialog).toBeHidden();
});

test("the dialogs: Still running?, a sheet answered by a tap on Pause", async ({ phone }) => {
  const winnie = await seedWinnie(phone.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await ownerRequest(phone.request, "POST", `/api/winnies/${winnie.id}/timer`, { action: "start" });
  // The phone's clock is half an hour on: the Total Timer has run alone for 30 minutes, so it asks.
  await phone.clock.setFixedTime(Date.now() + 31 * 60_000);
  await visit(phone, `/?winnie=${winnie.id}`);

  const dialog = phone.getByRole("dialog", { name: "Still running?" });
  await expectSheet(dialog);
  const pause = dialog.getByRole("button", { name: "Pause" });
  await expectAbove(dialog.getByRole("button", { name: "Keep running" }), pause);
  await tap(pause);
  await expect(dialog).toBeHidden();
  await expect(phone.getByRole("button", { name: "Start Winnie" })).toBeVisible();
});

test("the dialogs: What's new, a sheet closed by a tap on Got it", async ({ phone, owner }) => {
  // The Owner last saw an older Release, so What's new opens on the page load.
  await setReleaseSeen(owner, "1.6.3");
  await seedWinnie(phone.request, { name: NAME });
  await visit(phone, "/");

  const dialog = phone.getByRole("dialog", { name: "What’s new" });
  await expectSheet(dialog);
  const gotIt = dialog.getByRole("button", { name: "Got it" });
  await expectAbove(dialog.getByRole("link", { name: "Full changelog" }), gotIt);
  await tap(gotIt);
  await expect(dialog).toBeHidden();
  await expect(phone.getByRole("heading", { level: 1, name: NAME, exact: true })).toBeVisible();
  await expectNoSidewaysScroll(phone);
});

// The Profile on a phone (#675, frames 21a-phone to 21c-phone): every part's action by a tap, nothing sideways. A Winnie
// card's top line holds its state pill and a chevron; the Avatar's choices are a list; Delete account's confirm is a
// sheet held by a finger, with the hold line.
test("the Profile: every part's action by a tap, and Delete account a sheet held by a finger", async ({ phone }) => {
  const running = await seedWinnie(phone.request, {
    name: LONG_NAME,
    challenges: [
      { game: "Speedrun" },
    ],
  });
  await ownerRequest(phone.request, "POST", `/api/winnies/${running.id}/timer`, { action: "start" });
  await seedWinnie(phone.request, { name: OTHER });
  // A Link's trip to its provider is answered, so the page stays where it is.
  await phone.route("https://discord.com/**", route => route.fulfill({ status: 204 }));
  await phone.route("https://id.twitch.tv/**", route => route.fulfill({ status: 204 }));
  await visit(phone, "/profile");
  // The entrance (#729) has played: a part still coming in is moved and scaled.
  await entranceInView(phone);
  await expectNoSidewaysScroll(phone);
  await expectReachable(navOf(phone).getByRole("button", { name: "Settings" }));
  await expectReachable(navOf(phone).getByRole("button", { name: /^Account, / }));

  // Your Winnies: a chip, the sort's sheet and a card, each by a tap.
  const winnies = phone.getByRole("region", { name: "Your Winnies" });
  const names = winnies.locator("[data-profile-winnie] h3");
  await expect(names).toHaveText([LONG_NAME, OTHER]);
  const card = winnies.locator("[data-profile-winnie]").first();
  await expect(card.locator("[data-card-top] [data-state]")).toHaveText("Running");
  await tap(winnies.getByRole("button", { name: "Not started" }));
  await expect(names).toHaveText([OTHER]);
  await tap(winnies.getByRole("button", { name: "All" }));
  await tap(winnies.getByRole("button", { name: "Sort: Last played, newest first" }));
  const sort = phone.getByRole("menuitemradio", { name: "Created, oldest first" });
  await expectSheet(sort);
  await tap(sort);
  await expect(names).toHaveText([LONG_NAME, OTHER]);
  await expectNoSidewaysScroll(phone);
  await tap(card.getByRole("link", { name: LONG_NAME }));
  await expect(phone).toHaveURL(new RegExp(`[?&]winnie=${running.id}`));
  await visit(phone, "/profile");

  // Display name: the field and Save.
  const name = phone.getByRole("region", { name: "Display name" });
  await tap(name.getByRole("textbox", { name: "Display name" }));
  await name.getByRole("textbox", { name: "Display name" }).fill("Kitty");
  await tap(name.getByRole("button", { name: "Save" }));
  await expect(name.getByRole("status")).toHaveText("Display name saved.");

  // Avatar: the info, an upload from the phone's picker with its preview, the choices as rows, and Remove picture.
  const avatar = phone.getByRole("region", { name: "Avatar" });
  await tap(avatar.getByRole("button", { name: "About Avatar" }));
  const hint = phone.getByRole("tooltip", { name: /^A JPEG, PNG, WebP or GIF of at most \d+ MB\./ });
  await expect(hint).toBeVisible();
  await tap(avatar.getByRole("heading", { name: "Avatar" }));
  await expect(hint).toBeHidden();
  const picture = await plainPicture("png");
  const chooser = phone.waitForEvent("filechooser");
  await tap(avatar.getByRole("button", { name: "Upload picture" }));
  await (await chooser).setFiles({
    name: "avatar.png",
    mimeType: picture.type,
    buffer: Buffer.from(picture.bytes),
  });
  await expect(avatar.getByRole("img", { name: "Preview of your new picture" })).toBeVisible();
  await tap(avatar.getByRole("button", { name: "Save picture" }));
  const choices = avatar.getByRole("radiogroup", { name: "Avatar shown" });
  await expect(choices.getByRole("radio", { name: "Uploaded picture" })).toHaveAttribute("aria-checked", "true");
  for (const radio of await choices.getByRole("radio").all())
    expect((await radio.boundingBox())!.height).toBeGreaterThanOrEqual(52);
  await tap(choices.getByRole("radio", { name: "Initial" }));
  await expect(choices.getByRole("radio", { name: "Initial" })).toHaveAttribute("aria-checked", "true");
  await tap(avatar.getByRole("button", { name: "Remove picture" }));
  await expect(choices.getByRole("radio", { name: "Uploaded picture" })).toHaveCount(0);
  await expectNoSidewaysScroll(phone);

  // Linked accounts: each provider's button is reached; a Link shows its redirecting state.
  const accounts = phone.getByRole("region", { name: "Linked accounts" });
  for (const button of await accounts.getByRole("button").all())
    await expectReachable(button);
  const link = accounts.getByRole("button", { name: /^Link / }).first();
  if (await link.count()) {
    // The trip to the provider has begun before the page is visited again: one that began later would cut the visit short.
    const trip = phone.waitForRequest(/^https:\/\/(discord\.com|id\.twitch\.tv)\//);
    await tap(link);
    await expect(accounts.getByRole("button", { name: /^Redirecting to / })).toBeVisible();
    await trip;
  }

  // Delete account: a sheet, Cancel over the held confirm with the hold line; held by a finger, it deletes.
  await visit(phone, "/profile");
  const remove = phone.getByRole("region", { name: "Delete account" });
  await tap(remove.getByRole("button", { name: "Delete account" }));
  let dialog = phone.getByRole("dialog", { name: "Delete your account?" });
  await expectSheet(dialog);
  await tap(dialog.getByRole("button", { name: "Cancel" }));
  await expect(dialog).toBeHidden();
  await tap(remove.getByRole("button", { name: "Delete account" }));
  dialog = phone.getByRole("dialog", { name: "Delete your account?" });
  await expectSheet(dialog);
  const confirm = dialog.getByRole("button", { name: /Delete account/ });
  await expectAbove(dialog.getByRole("button", { name: "Cancel" }), confirm);
  await expect(dialog.getByText("Hold for a second to confirm")).toBeVisible();
  await holdByFinger(confirm);
  await expect(phone).toHaveURL(/\/$/);
  await expect(phone.getByRole("status").filter({ hasText: "Your account is deleted." })).toBeVisible();
});
