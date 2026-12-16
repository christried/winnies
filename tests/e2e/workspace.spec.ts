import { MAX_WINNIES_PER_DAY } from "../../shared/constants";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

const NAME = "Kitty vs. the world";
/** A Winnie the Owner already has: with none, the nav has no Create Winnie and the welcome makes the first (#399). */
const OTHER = "Soulslike marathon";

test("opens the Workspace already signed in as a fresh Owner", async ({ ownerPage }) => {
  await visit(ownerPage, "/");

  await expect(ownerPage.getByRole("button", { name: "Account, Test Owner" })).toBeVisible();
  await expect(ownerPage.getByRole("button", { name: "Sign in with Discord" })).toHaveCount(0);
  // A fresh Owner has no Winnie yet, so the welcome greets them (welcome.spec.ts).
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Welcome, Test Owner!" })).toBeVisible();
  await expect(ownerPage.getByRole("heading", { level: 1, name: NAME, exact: true })).toHaveCount(0);
});

test("creates a Winnie and sees it", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, { name: OTHER });
  await visit(ownerPage, "/");
  const winnie = ownerPage.getByRole("heading", { level: 1, name: NAME, exact: true });
  await expect(winnie).toHaveCount(0);

  await ownerPage.getByRole("button", { name: "Create Winnie" }).click();

  const dialog = ownerPage.getByRole("dialog", { name: "Create Winnie" });
  await expect(dialog.getByText("Name it after the challenge you’re taking on. You can rename it any time.")).toBeVisible();
  const field = dialog.getByRole("textbox", { name: "Winnie name" });
  await expect(field).toBeFocused();
  // Enter submits.
  await field.fill(NAME);
  await field.press("Enter");

  await expect(dialog).toBeHidden();
  // The new Winnie is the current one.
  await expect(winnie).toBeVisible();
  await expect(ownerPage.getByText(`${NAME} is ready. Add your first Challenge.`)).toBeVisible();

  // It is on the server, not only on this page.
  await visit(ownerPage, "/");
  await expect(winnie).toBeVisible();
});

// Boop Winniebert in the Winnie card (#536): he shows Cheer for a moment, then the Winnie's Mood again, and the Boop is
// the Owner's own, with no request.
test("Boop Winniebert in the Winnie card: Cheer for a moment, then Ready again, with no request", async ({ ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, { name: NAME });
  await visit(ownerPage, "/");
  const boop = ownerPage.getByRole("button", { name: "Boop Winniebert" });
  const face = boop.locator("[data-winniebert]");
  await expect(face).toHaveAttribute("data-mood", "ready");

  const requests: string[] = [];
  // The app's own requests, but the live Workspace's poll (#669): its reads of the Winnies and the open one come every
  // 5 s on their own cadence, and the two Boops with the entrance before the click can outlast one. Nuxt's check for a
  // new build (`/_nuxt/builds/meta/`) comes on its own schedule too.
  const polled = new Set(["/api/winnies", `/api/winnies/${winnie.id}`]);
  ownerPage.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/api/") && !(request.method() === "GET" && polled.has(path)))
      requests.push(`${request.method()} ${request.url()}`);
  });
  await boop.click();
  await expect(face).toHaveAttribute("data-mood", "cheer");
  await expect(face).toHaveAttribute("data-mood", "ready", { timeout: 4000 });
  // By keyboard too.
  await boop.focus();
  await ownerPage.keyboard.press("Enter");
  await expect(face).toHaveAttribute("data-mood", "cheer");
  await expect(face).toHaveAttribute("data-mood", "ready", { timeout: 4000 });
  expect(requests).toEqual([]);
});

test("Create Winnie takes a long name, counts it near the limit and refuses it past the limit", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, { name: OTHER });
  await visit(ownerPage, "/");
  await ownerPage.getByRole("button", { name: "Create Winnie" }).click();
  const dialog = ownerPage.getByRole("dialog", { name: "Create Winnie" });
  const field = dialog.getByRole("textbox", { name: "Winnie name" });

  // Further than 10 characters from 30: no counter.
  await field.fill("Kitty vs. the world");
  await expect(dialog.getByText("19 / 30")).toHaveCount(0);
  await field.fill("Kitty vs. the world: Soulsborne edition");
  // The field takes all 39, and the counter says it is over.
  await expect(field).toHaveValue("Kitty vs. the world: Soulsborne edition");
  await expect(dialog.getByText("39 / 30 over the limit")).toBeVisible();

  await dialog.getByRole("button", { name: "Create Winnie" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Keep it to 30 characters. This one has 39.");
  await expect(field).toHaveAccessibleDescription(/Keep it to 30 characters\. This one has 39\./);

  // Cut to 30, it goes through.
  await field.fill("Kitty vs. the world: Soulsborn");
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await field.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Kitty vs. the world: Soulsborn", exact: true })).toBeVisible();
});

test("at the Winnie Quota, Create Winnie says when to try again and Got it closes it", async ({ ownerPage }) => {
  for (let i = 1; i <= MAX_WINNIES_PER_DAY; i++)
    await seedWinnie(ownerPage.request, { name: `Winnie ${i}` });
  await visit(ownerPage, "/");
  const trigger = ownerPage.getByRole("button", { name: "Create Winnie" });
  await trigger.click();
  const dialog = ownerPage.getByRole("dialog", { name: "Create Winnie" });
  await dialog.getByRole("textbox", { name: "Winnie name" }).fill(NAME);
  await dialog.getByRole("button", { name: "Create Winnie" }).click();

  // The form is replaced. The oldest of the ten was created moments ago, so the Quota frees one in 24 hours.
  await expect(dialog.getByRole("status")).toHaveText(/^You can create 10 Winnies per day\. Try again in 24 h\.$/);
  await expect(dialog.getByRole("textbox")).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Cancel" })).toHaveCount(0);
  const gotIt = dialog.getByRole("button", { name: "Got it" });
  await expect(gotIt).toBeFocused();

  // By keyboard, and the focus goes back to the button that opened it.
  await ownerPage.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(ownerPage.getByRole("heading", { level: 1, name: NAME, exact: true })).toHaveCount(0);

  // Opened again, it starts from the form.
  await trigger.click();
  await expect(dialog.getByRole("textbox", { name: "Winnie name" })).toBeVisible();
});

test("the account menu says who is signed in, and Sign out signs out", async ({ ownerPage }) => {
  await visit(ownerPage, "/");
  const avatar = ownerPage.getByRole("button", { name: "Account, Test Owner" });

  await avatar.click();
  const menu = ownerPage.getByRole("menu", { name: "Account, Test Owner" });
  await expect(menu.getByText("Signed in as Test Owner")).toBeVisible();
  await expect(menu.getByRole("menuitem")).toHaveText(["Profile", "Overlay settings", "Sign out"]);

  // Esc gives the focus back to the avatar.
  await ownerPage.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(avatar).toBeFocused();

  await avatar.click();
  await menu.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(ownerPage.getByRole("banner").getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await expect(avatar).toHaveCount(0);
});

test("neither the nav nor the footer says beta, and only the footer shows the version", async ({ ownerPage }) => {
  await visit(ownerPage, "/");
  const nav = ownerPage.getByRole("navigation", { name: "Main" });
  const footer = ownerPage.getByRole("contentinfo");

  // No version badge and no Report an issue in the nav (#497): the footer has both.
  await expect(nav).not.toContainText(/v\d+\.\d+\.\d+/);
  await expect(nav.getByRole("link", { name: "Report an issue" })).toHaveCount(0);
  await expect(footer).toContainText(/winnies v\d+\.\d+\.\d+/);
  const report = footer.getByRole("link", { name: "Report an issue" });
  await expect(report).toHaveAttribute("href", "https://github.com/christried/winnies/issues/new/choose");
  await expect(report).toHaveAttribute("target", "_blank");
  await expect(footer.getByRole("link", { name: /GitHub/ })).toHaveCount(0);
  await expect(nav).not.toContainText(/beta/i);
  await expect(footer).not.toContainText(/beta/i);
});
