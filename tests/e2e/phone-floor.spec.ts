import type { Locator, Page } from "@playwright/test";
import { seedWinnie } from "../support/owner-api";
import { BROKEN_RENDER_PATH } from "../support/test-pages";
import { test as base, expect, visit } from "./fixtures";

// The phone floor of spec #384 (#404, #326 decision 17): at 390 px every shell screen never scrolls sideways, every
// action stays reachable, and no control works on hover alone. The phone is a touch device that cannot hover, and each
// action is tapped, never clicked: a tap moves no mouse over anything first. No phone layout beyond that is asked for.

const WIDTH = 390;
const PHONE = {
  viewport: { width: WIDTH, height: 844 },
  hasTouch: true,
  isMobile: true,
};

const NAME = "Kitty vs. the world";
const OTHER = "Cozy Sunday";

const test = base.extend<{ phone: Page; visitor: Page }>({
  // The Owner on a phone: their session in a touch context of its own.
  phone: async ({ browser, owner }, use) => {
    const context = await browser.newContext(PHONE);
    await context.addCookies(owner.cookies);
    await use(await context.newPage());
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
  await expect(control).toBeInViewport({ ratio: 1 });
  await expectInsideWidth(control);
  const hidden = await control.evaluate((element) => {
    for (let node: Element | null = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (Number(style.opacity) === 0 || style.visibility === "hidden" || style.pointerEvents === "none")
        return `${node.tagName.toLowerCase()}.${node.className}`;
    }
    return null;
  });
  expect(hidden, "hidden until hovered").toBeNull();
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

const navOf = (page: Page) => page.getByRole("navigation", { name: "Main" });

test("the nav of an Owner with Winnies: every control and every menu, without hover", async ({ phone }) => {
  await seedWinnie(phone.request, { name: OTHER });
  await seedWinnie(phone.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun", spec: "Any%" },
    ],
  });
  await visit(phone, "/");
  const nav = navOf(phone);
  await expectNoSidewaysScroll(phone);

  await expectReachable(nav.getByRole("link", { name: "winnies, go to your Workspace" }));
  await expectReachable(nav.getByRole("link", { name: "Report an issue" }));

  // The Winnie picker: both Winnies and its Create Winnie.
  const picker = nav.getByRole("button", { name: /^Switch Winnie, / });
  await tap(picker);
  const pickerMenu = phone.getByRole("menu", { name: /^Switch Winnie, / });
  await expectInsideWidth(pickerMenu);
  await expectNoSidewaysScroll(phone);
  await expectReachable(pickerMenu.getByRole("menuitem", {
    name: new RegExp(NAME),
  }));
  await expectReachable(pickerMenu.getByRole("menuitem", { name: "Create Winnie" }));
  const shown = (await picker.getAttribute("aria-label")) === `Switch Winnie, ${NAME}`
    ? NAME
    : OTHER;
  const other = shown === NAME
    ? OTHER
    : NAME;
  await tap(pickerMenu.getByRole("menuitem", {
    name: new RegExp(other),
  }));
  await expect(nav.getByRole("button", { name: `Switch Winnie, ${other}` })).toBeVisible();

  // Share: both addresses, their Copy and their Open in a new tab.
  await tap(nav.getByRole("button", { name: "Share", exact: true }));
  const share = phone.getByRole("dialog", { name: "Share this Winnie" });
  await expectInsideWidth(share);
  await expectNoSidewaysScroll(phone);
  for (const copy of await share.getByRole("button", { name: "Copy" }).all())
    await expectReachable(copy);
  for (const open of await share.getByRole("link", { name: "Open in a new tab" }).all())
    await expectReachable(open);
  await phone.keyboard.press("Escape");
  await expect(share).toBeHidden();

  // The theme popover: the three themes and Reduce motion.
  await tap(nav.getByRole("button", { name: /^Theme: / }));
  const theme = phone.getByRole("group", { name: "Theme" });
  await expectInsideWidth(theme);
  await expectNoSidewaysScroll(phone);
  for (const label of ["Light", "Dark", "Match system"])
    await expectReachable(theme.getByRole("radio", { name: label }));
  await expectReachable(theme.getByRole("switch", { name: "Reduce motion" }));
  await tap(theme.getByRole("radio", { name: "Dark" }));
  await expect(nav.getByRole("button", { name: "Theme: Dark" })).toBeVisible();
  await phone.keyboard.press("Escape");
  await expect(theme).toBeHidden();

  // The account menu: Sign out.
  await tap(nav.getByRole("button", { name: "Account, Test Owner" }));
  const account = phone.getByRole("menu", { name: "Account, Test Owner" });
  await expectInsideWidth(account);
  await expectNoSidewaysScroll(phone);
  await expectReachable(account.getByRole("menuitem", { name: "Sign out" }));
  await phone.keyboard.press("Escape");
  await expect(account).toBeHidden();
});

test("Create Winnie from the nav: the modal fits and its actions are reached", async ({ phone }) => {
  await seedWinnie(phone.request, { name: OTHER });
  await visit(phone, "/");

  await tap(navOf(phone).getByRole("button", { name: "Create Winnie" }));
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
  await tap(phone.getByRole("menuitem", { name: "Delete Winnie" }));
  const dialog = phone.getByRole("dialog", { name: `Delete ${NAME}?` });
  await expectInsideWidth(dialog);
  await expectNoSidewaysScroll(phone);
  await expectReachable(dialog.getByRole("button", { name: "Cancel" }));
  await tap(dialog.getByRole("button", { name: "Delete Winnie" }));
  await expect(dialog).toBeHidden();
});

test("the welcome and its no-winnies nav: every action, without hover", async ({ phone }) => {
  await visit(phone, "/");
  const welcome = phone.getByRole("region", { name: "Welcome, Test Owner!" });
  await expect(welcome).toBeVisible();
  await expectNoSidewaysScroll(phone);

  const nav = navOf(phone);
  await expectReachable(nav.getByRole("link", { name: "Report an issue" }));
  await expectReachable(nav.getByRole("button", { name: /^Theme: / }));
  await expectReachable(nav.getByRole("button", { name: "Account, Test Owner" }));

  const field = welcome.getByRole("textbox", { name: "Winnie name" });
  await tap(field);
  await field.fill(NAME);
  await tap(welcome.getByRole("button", { name: "Create Winnie" }));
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
  await expectReachable(navOf(visitor).getByRole("button", { name: "Sign in with Discord" }));
  await expectReachable(navOf(visitor).getByRole("button", { name: /^Theme: / }));
  await expectReachable(visitor.getByRole("link", { name: "winnies home" }));
  await expectReachable(visitor.getByRole("main").getByRole("link", { name: "Report an issue" }));

  await phone.goto("/no-such-page");
  await expect(phone.getByRole("heading", { level: 1, name: "This page wandered off." })).toBeVisible();
  await expectNoSidewaysScroll(phone);
  await expectReachable(phone.getByRole("link", { name: "Go to your Workspace", exact: true }));
});

test("the 500 for a visitor and for an Owner", async ({ visitor, phone }) => {
  // A page only the server under test has, whose render always fails (tests/support/test-pages.ts).
  const visited = await visitor.goto(BROKEN_RENDER_PATH);
  expect(visited?.status()).toBe(500);
  await expect(visitor.getByRole("heading", { level: 1, name: "Something broke on our side." })).toBeVisible();
  await expectNoSidewaysScroll(visitor);
  await expectReachable(visitor.getByRole("button", { name: "Try again" }));
  await expectReachable(visitor.getByRole("main").getByRole("link", { name: "Report an issue" }));
  await expectReachable(navOf(visitor).getByRole("button", { name: "Sign in with Discord" }));
  await expectReachable(navOf(visitor).getByRole("button", { name: /^Theme: / }));

  const response = await phone.goto(BROKEN_RENDER_PATH);
  expect(response?.status()).toBe(500);
  await expect(phone.getByRole("heading", { level: 1, name: "Something broke on our side." })).toBeVisible();
  await expectNoSidewaysScroll(phone);
  await expectReachable(phone.getByRole("button", { name: "Try again" }));
  await expectReachable(phone.getByRole("main").getByRole("link", { name: "Report an issue" }));
  await expectReachable(navOf(phone).getByRole("button", { name: "Account, Test Owner" }));
});
