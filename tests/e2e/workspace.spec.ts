import { expect, test, visit } from "./fixtures";

const NAME = "Kitty vs. the world";

test("opens the Workspace already signed in as a fresh Owner", async ({ ownerPage }) => {
  await visit(ownerPage, "/");

  await expect(ownerPage.getByRole("button", { name: "Account, Test Owner" })).toBeVisible();
  await expect(ownerPage.getByRole("button", { name: "Sign in with Discord" })).toHaveCount(0);
  await expect(ownerPage.getByRole("button", { name: "Create Winnie" })).toBeVisible();
  // A fresh Owner has no Winnie yet.
  await expect(ownerPage.getByRole("button", { name: NAME, exact: true })).toHaveCount(0);
});

test("creates a Winnie and sees it", async ({ ownerPage }) => {
  await visit(ownerPage, "/");
  const winnie = ownerPage.getByRole("button", { name: NAME, exact: true });
  await expect(winnie).toHaveCount(0);

  await ownerPage.getByRole("button", { name: "Create Winnie" }).click();

  // A <dialog> opened with showModal(); it has no accessible name of its own.
  const dialog = ownerPage.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Create a new Winnie" })).toBeVisible();
  await dialog.getByRole("textbox", { name: "Winnie name" }).fill(NAME);
  // Exact, so Cancel and the nav's "Create Winnie" do not match. Not Enter: the form does not prevent its submit.
  await dialog.getByRole("button", { name: "Create", exact: true }).click();

  await expect(dialog).toBeHidden();
  await expect(winnie).toBeVisible();

  // It is on the server, not only on this page.
  await visit(ownerPage, "/");
  await expect(winnie).toBeVisible();
});

test("the account menu says who is signed in, and Sign out signs out", async ({ ownerPage }) => {
  await visit(ownerPage, "/");
  const avatar = ownerPage.getByRole("button", { name: "Account, Test Owner" });

  await avatar.click();
  const menu = ownerPage.getByRole("menu", { name: "Account, Test Owner" });
  await expect(menu.getByText("Signed in as Test Owner")).toBeVisible();
  await expect(menu.getByRole("menuitem")).toHaveText(["Sign out"]);

  // Esc gives the focus back to the avatar.
  await ownerPage.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(avatar).toBeFocused();

  await avatar.click();
  await menu.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(ownerPage.getByRole("button", { name: "Sign in with Discord" })).toBeVisible();
  await expect(avatar).toHaveCount(0);
});

test("neither the nav nor the footer says beta, and both show the version", async ({ ownerPage }) => {
  await visit(ownerPage, "/");
  const nav = ownerPage.getByRole("navigation", { name: "Main" });
  const footer = ownerPage.getByRole("contentinfo");

  await expect(nav).toContainText(/v\d+\.\d+\.\d+/);
  await expect(footer).toContainText(/winnies v\d+\.\d+\.\d+/);
  await expect(nav).not.toContainText(/beta/i);
  await expect(footer).not.toContainText(/beta/i);
});
