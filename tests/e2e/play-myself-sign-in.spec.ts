import type { Page } from "@playwright/test";
import { waitForHydration } from "@nuxt/test-utils/e2e";
import { signInAsOwner } from "../support/owner";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { sharePath } from "../support/share-address";
import { expect, visit } from "./fixtures";
import { hold } from "./support/hold";
import { navigateInBrowser } from "./support/navigate";
import { makeMyCopy, nameField, playButton, promptOf, test } from "./support/play-myself";
import { holdProvider, providerRefuses, SIGN_IN_START } from "./support/providers";
import { signInWithDiscordFromNav } from "./support/sign-in";

// Play this myself! signed out (#492, frames 04c, 04d, 04e): the prompt offers the sign-in with Discord and with Twitch
// (#574), which comes back to the same Shared View with a marker, and a signed-in browser arriving there finds the prompt
// open again with the chip that names the Viewer. The real providers cannot run here, so the browser's trip to one is
// answered in its place, as the sign-in failure spec does; the trip cannot end signed in, so the way out and the way
// back are two tests.

const NAME = "Kitty vs. the world";
const SIGN_IN = "Sign in with Discord";
const SIGN_IN_TWITCH = "Sign in with Twitch";
const START = SIGN_IN_START;

/**
 * Seeds the Winnie the Viewer wants to copy.
 * @param ownerPage the Owner's page
 * @returns its Share Link's path
 */
async function seedShared(ownerPage: Page) {
  const winnie = await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Elden Ring" },
      { game: "Celeste" },
    ],
  });
  return sharePath(winnie);
}

test("signed out, the prompt offers the sign-in, and the sign-in is told to come back to this Shared View with the marker", async ({ page, ownerPage }) => {
  const shared = await seedShared(ownerPage);
  // Discord answers No Content, so the browser stays on the page in its redirecting state (see landing.spec.ts).
  const visits = await holdProvider(page, "discord");
  await visit(page, shared);

  // 04c
  await playButton(page).click();
  const dialog = promptOf(page);
  await expect(dialog).toContainText(`Copy “${NAME}”`);
  await expect(dialog).toContainText("Copies live in your own account, so sign in first. It takes a few seconds and you land right back on this prompt.");
  await expect(dialog.getByRole("list", { name: "What happens next" }).getByRole("listitem")).toHaveText([
    /Sign in/,
    /Land back here/,
    /Name your copy/,
  ]);
  await expect(dialog.getByText("Just watching? You never need an account for that.")).toBeVisible();
  await expect(nameField(dialog)).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Make my copy" })).toHaveCount(0);

  // By keyboard: the focus is on the first sign-in, stays inside (the other sign-in and Close are the only other
  // stops), and Esc gives it back
  const signIn = dialog.getByRole("button", { name: SIGN_IN });
  await expect(signIn).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: SIGN_IN_TWITCH })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Close" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(signIn).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(playButton(page)).toBeFocused();

  // 04d
  await page.keyboard.press("Enter");
  await expect(signIn).toBeFocused();
  const started = page.waitForRequest(START);
  await page.keyboard.press("Enter");
  expect((await started).postDataJSON()).toEqual({
    provider: "discord",
    callbackURL: `${shared}?play=1`,
  });
  const busy = dialog.getByRole("button", { name: "Redirecting to Discord…" });
  await expect(busy).toHaveAttribute("aria-busy", "true");
  // The other sign-in is dimmed and ignores presses (15c)
  await expect(dialog.getByRole("button", { name: SIGN_IN_TWITCH })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Close" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  // A second press starts no second sign-in
  await busy.click({ force: true });
  await dialog.getByRole("button", { name: SIGN_IN_TWITCH }).click({ force: true });
  await expect.poll(() => visits().length).toBe(1);
  expect(new URL(page.url()).pathname).toBe(shared);
});

test("signed out, Sign in with Twitch in the prompt leaves for Twitch and is told to come back to this Shared View with the marker", async ({ page, ownerPage }) => {
  const shared = await seedShared(ownerPage);
  const visits = await holdProvider(page, "twitch");
  const discord = await holdProvider(page, "discord");
  await visit(page, shared);

  await playButton(page).click();
  const dialog = promptOf(page);
  const started = page.waitForRequest(START);
  await dialog.getByRole("button", { name: SIGN_IN_TWITCH }).click();

  expect((await started).postDataJSON()).toEqual({
    provider: "twitch",
    callbackURL: `${shared}?play=1`,
  });
  await expect(dialog.getByRole("button", { name: "Redirecting to Twitch…" })).toHaveAttribute("aria-busy", "true");
  await expect(dialog.getByRole("button", { name: SIGN_IN })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Close" })).toBeDisabled();
  await expect.poll(() => visits().length).toBe(1);
  expect(visits()[0]!.origin + visits()[0]!.pathname).toBe("https://id.twitch.tv/oauth2/authorize");
  expect(discord()).toHaveLength(0);
  expect(new URL(page.url()).pathname).toBe(shared);
});

test("signed in, the address with the marker opens the prompt back from sign-in, and the marker leaves the address", async ({ browser, clientAddress, ownerPage }) => {
  const shared = await seedShared(ownerPage);
  const viewer = await signInAsOwner("beanbag");
  const context = await browser.newContext({ extraHTTPHeaders: clientAddress });
  await context.addCookies(viewer.cookies);
  const page = await context.newPage();
  const hydrationComplaints: string[] = [];
  page.on("console", (message) => {
    if (/hydration/i.test(message.text()))
      hydrationComplaints.push(message.text());
  });

  await visit(page, `${shared}?play=1`);

  // 04e
  const dialog = promptOf(page);
  await expect(dialog.getByRole("status").filter({ hasText: "Picking up where you left off." })).toContainText("Signed in as beanbag. Picking up where you left off.");
  await expect(nameField(dialog)).toHaveValue(NAME);
  await expect(nameField(dialog)).toBeFocused();
  await expect(dialog).toContainText(`Copy “${NAME}”`);
  // The Winnie's Owner is named nowhere, and the header gets no avatar
  await expect(page.locator("body")).not.toContainText("Test Owner");
  await expect(page.getByRole("banner")).not.toContainText(/beanbag/i);
  await expect(page.getByRole("banner").getByRole("img")).toHaveCount(0);
  await expect.poll(() => page.url()).toBe(new URL(shared, page.url()).href);
  expect(hydrationComplaints).toEqual([]);

  // The Copy is made from here like from the button's prompt
  await nameField(dialog).press("Enter");
  await expect(makeMyCopy(dialog)).toBeFocused();
  await hold(makeMyCopy(dialog), "Enter");
  await expect(page.getByRole("dialog", { name: "It’s yours. Go win." })).toBeVisible();
  const list = await ownerRequest<{ name: string }[]>(page.request, "GET", "/api/winnies");
  expect(list.map(w => w.name)).toEqual([NAME]);

  // The address no longer opens the prompt: a reload shows the Shared View alone
  await page.reload();
  await waitForHydration(page, shared, "hydration");
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Opened by the button, the prompt is the plain form: the chip is only for the arrival
  await playButton(page).click();
  await expect(nameField(promptOf(page))).toBeFocused();
  await expect(promptOf(page).getByRole("status").filter({ hasText: "Picking up where you left off." })).toHaveCount(0);
  await context.close();
});

test("signed in, the marker waits for the Winnie: a Shared View shown before its first snapshot opens the prompt once it is there", async ({ viewerPage, ownerPage }) => {
  const shared = await seedShared(ownerPage);
  await visit(viewerPage, "/");
  // Reached in the browser, the page is shown before its data: Loading, as after a first load that failed.
  await viewerPage.route("**/api/share/*", async (route) => {
    await new Promise(resolve => setTimeout(resolve, 1500));
    await route.continue();
  });

  await navigateInBrowser(viewerPage, `${shared}?play=1#top`);

  await expect(viewerPage.getByText("Fetching the latest.")).toBeVisible();
  expect(new URL(viewerPage.url()).search).toBe("?play=1");
  const dialog = promptOf(viewerPage);
  await expect(dialog.getByRole("status").filter({ hasText: "Picking up where you left off." })).toBeVisible({ timeout: 10_000 });
  await expect(nameField(dialog)).toHaveValue(NAME);
  // The marker is gone, and the rest of the address stays
  await expect.poll(() => viewerPage.url()).toBe(new URL(`${shared}#top`, viewerPage.url()).href);
});

test("signed out, the address with the marker opens nothing and loses the marker", async ({ page, ownerPage }) => {
  const shared = await seedShared(ownerPage);

  await visit(page, `${shared}?play=1`);

  await expect.poll(() => page.url()).toBe(new URL(shared, page.url()).href);
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a sign-in from the prompt that fails on Discord lands on / with the toast, as any failed sign-in does", async ({ page, ownerPage }) => {
  const shared = await seedShared(ownerPage);
  // Discord sends the browser back to the app's callback with an error (see sign-in-failure.spec.ts).
  await providerRefuses(page, "discord", "server_error");
  await visit(page, shared);

  await playButton(page).click();
  await promptOf(page).getByRole("button", { name: SIGN_IN }).click();
  await page.waitForURL(url => url.pathname === "/" && url.searchParams.has("error"));
  await waitForHydration(page, "/", "hydration");

  await expect(page.getByRole("alert").filter({ hasText: "Couldn’t sign you in with Discord." })).toBeVisible();
});

test("a sign-in from the prompt that fails on Twitch lands on / with the toast that names Twitch", async ({ page, ownerPage }) => {
  const shared = await seedShared(ownerPage);
  await providerRefuses(page, "twitch", "server_error");
  await visit(page, shared);

  await playButton(page).click();
  await promptOf(page).getByRole("button", { name: SIGN_IN_TWITCH }).click();
  await page.waitForURL(url => url.pathname === "/" && url.searchParams.has("error"));
  await waitForHydration(page, "/", "hydration");

  await expect(page.getByRole("alert").filter({ hasText: "Couldn’t sign you in with Twitch." })).toBeVisible();
});

test("a sign-in from the prompt that the server refuses to start says so in the prompt, and its button starts it again", async ({ page, ownerPage }) => {
  const shared = await seedShared(ownerPage);
  const visits = await holdProvider(page, "discord");
  await visit(page, shared);
  // The first start is refused, as Better Auth refuses a fourth one in ten seconds from one address.
  await page.route(START, route => route.fulfill({
    status: 429,
    json: { message: "Too many requests. Please try again later." },
  }), { times: 1 });

  await playButton(page).click();
  const dialog = promptOf(page);
  const signIn = dialog.getByRole("button", { name: SIGN_IN });
  await signIn.click();

  // In the prompt: a toast would lie under it, out of reach
  await expect(dialog.getByRole("alert")).toHaveText("Couldn’t sign you in with Discord.");
  await expect(signIn).not.toHaveAttribute("aria-busy");
  await expect(dialog.getByRole("button", { name: SIGN_IN_TWITCH })).toBeEnabled();
  await expect(dialog.getByRole("button", { name: "Close" })).toBeEnabled();
  expect(visits()).toHaveLength(0);

  const started = page.waitForRequest(START);
  await signIn.click();
  expect((await started).postDataJSON()).toMatchObject({ callbackURL: `${shared}?play=1` });
  await expect(dialog.getByRole("button", { name: "Redirecting to Discord…" })).toBeVisible();
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await expect.poll(() => visits().length).toBe(1);
});

test("Sign in with Discord on the Landing still comes back to /", async ({ page }) => {
  await holdProvider(page, "discord");
  await visit(page, "/");

  const started = page.waitForRequest(START);
  await signInWithDiscordFromNav(page);

  expect((await started).postDataJSON()).toEqual({ provider: "discord", callbackURL: "/" });
});
