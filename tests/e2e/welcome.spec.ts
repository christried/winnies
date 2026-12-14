import type { Page } from "@playwright/test";
import { MAX_WINNIES_PER_DAY } from "../../shared/constants";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { hold } from "./support/hold";

// The welcome (#399): the Workspace of an Owner with no Winnies, also after they delete their last one. Its Create Winnie
// opens the Create Winnie dialog (#398) with its name, and the dialog creates (#793); the dialog's states are the stories'
// and workspace.spec.ts's, here it runs against the server.

const NAME = "Kitty vs. the world";
const LONG_NAME = "Kitty vs. the world: Soulsborne edition";
const TITLE = "Welcome, Test Owner!";

const welcomeOf = (page: Page) => page.getByRole("region", { name: TITLE });
const navOf = (page: Page) => page.getByRole("navigation", { name: "Main" });

/**
 * Checks that the nav is its no-winnies form: no picker, no Share and no Create Winnie, the avatar still there.
 * @param page the Owner's page
 */
async function expectNoWinniesNav(page: Page) {
  const nav = navOf(page);
  await expect(nav.getByRole("button", { name: "Account, Test Owner" })).toBeVisible();
  await expect(nav.getByRole("button", { name: "Create Winnie" })).toHaveCount(0);
  await expect(nav.getByRole("button", { name: "Share" })).toHaveCount(0);
  await expect(nav.getByRole("button", { name: /^Switch Winnie/ })).toHaveCount(0);
}

test("a fresh Owner is welcomed and creates their first Winnie through Create Winnie, landing on that Winnie", async ({ ownerPage }) => {
  await visit(ownerPage, "/");
  const welcome = welcomeOf(ownerPage);
  await expect(welcome.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
  // The lead's one sentence, without "Name your first one." and without the steps (#793).
  await expect(welcome.getByText("A Winnie is your list of gaming Challenges, with one Total Timer that runs while you play.", { exact: true })).toBeVisible();
  await expect(welcome).not.toContainText("Name your first one.");
  await expect(welcome.getByRole("listitem")).toHaveCount(0);
  await expectNoWinniesNav(ownerPage);

  // Winniebert can be booped there, as everywhere else.
  await expect(welcome.getByRole("button", { name: "Boop Winniebert" })).toBeVisible();

  // Create Winnie opens the dialog with the typed name; nothing is created by the press.
  const field = welcome.getByRole("textbox", { name: "Winnie name" });
  await field.fill(NAME);
  await welcome.getByRole("button", { name: "Create Winnie" }).click();
  const dialog = ownerPage.getByRole("dialog", { name: "Create Winnie" });
  const dialogField = dialog.getByRole("textbox", { name: "Winnie name" });
  await expect(dialogField).toHaveValue(NAME);
  await expect(dialogField).toBeFocused();

  // Cancelled, the dialog gives its last name back to the welcome.
  await dialogField.fill("Kitty vs. the world 2");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(field).toHaveValue("Kitty vs. the world 2");
  await expect(welcome).toBeVisible();

  // Empty, it opens the dialog all the same, which refuses no name.
  await field.fill("");
  await field.press("Enter");
  await expect(dialogField).toHaveValue("");
  await dialog.getByRole("button", { name: "Create Winnie" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Give your Winnie a name.");

  // Named in the dialog, it creates the Winnie: the new Winnie is the current one, and the nav is the Owner's full form.
  await dialogField.fill(NAME);
  await dialog.getByRole("button", { name: "Create Winnie" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(welcome).toHaveCount(0);
  await expect(ownerPage.getByRole("heading", { level: 1, name: NAME, exact: true })).toBeVisible();
  await expect(ownerPage.getByText(`${NAME} is ready. Add your first Challenge.`)).toBeVisible();
  await expect(navOf(ownerPage).getByRole("button", { name: "Create Winnie" })).toBeVisible();
  await expect(navOf(ownerPage).getByRole("button", { name: "Share" })).toBeVisible();

  // It is on the server, not only on this page.
  await visit(ownerPage, "/");
  await expect(ownerPage.getByRole("heading", { level: 1, name: NAME, exact: true })).toBeVisible();
});

test("the welcome's name is the dialog's, which creates a Gauntlet with its settings", async ({ ownerPage }) => {
  await visit(ownerPage, "/");
  const welcome = welcomeOf(ownerPage);
  await welcome.getByRole("textbox", { name: "Winnie name" }).fill(NAME);
  await welcome.getByRole("button", { name: "Create Winnie" }).click();

  const dialog = ownerPage.getByRole("dialog", { name: "Create Winnie" });
  await expect(dialog.getByRole("textbox", { name: "Winnie name" })).toHaveValue(NAME);
  await dialog.getByRole("button", { name: "Advanced settings" }).click();
  await dialog.getByRole("region", { name: "Game Mode" }).getByRole("radio", { name: "Gauntlet" }).click();
  await dialog.getByRole("button", { name: "Create Winnie" }).click();

  await expect(welcome).toHaveCount(0);
  const summary = ownerPage.locator("[data-hero]");
  await expect(summary.getByRole("heading", { level: 1, name: NAME, exact: true })).toBeVisible();
  await expect(summary.getByRole("button", { name: "Run 1. Open Runs" })).toBeVisible();
});

test("the dialog the welcome opens refuses a name past the limit with its count", async ({ ownerPage }) => {
  await visit(ownerPage, "/");
  const welcome = welcomeOf(ownerPage);
  const field = welcome.getByRole("textbox", { name: "Winnie name" });

  await field.fill(LONG_NAME);
  await expect(welcome.getByText("39 / 30 over the limit")).toBeVisible();
  await field.press("Enter");
  const dialog = ownerPage.getByRole("dialog", { name: "Create Winnie" });
  await expect(dialog.getByRole("textbox", { name: "Winnie name" })).toHaveValue(LONG_NAME);
  await dialog.getByRole("button", { name: "Create Winnie" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Keep it to 30 characters. This one has 39.");
  await expect(ownerPage.getByRole("heading", { level: 1, name: LONG_NAME, exact: true })).toHaveCount(0);
});

test("with the Quota used up the dialog the welcome opens says when to try again", async ({ ownerPage }) => {
  // Ten created and deleted again: no Winnies, but the Quota counts creations (#389).
  for (let i = 1; i <= MAX_WINNIES_PER_DAY; i++) {
    const { id } = await seedWinnie(ownerPage.request, { name: `Winnie ${i}` });
    await ownerRequest(ownerPage.request, "DELETE", `/api/winnies/${id}`);
  }
  await visit(ownerPage, "/");
  const welcome = welcomeOf(ownerPage);
  await welcome.getByRole("textbox", { name: "Winnie name" }).fill(NAME);
  await welcome.getByRole("button", { name: "Create Winnie" }).click();
  const dialog = ownerPage.getByRole("dialog", { name: "Create Winnie" });
  await dialog.getByRole("button", { name: "Create Winnie" }).click();

  await expect(dialog.getByRole("status")).toHaveText(/^You can create 10 Winnies per day\. Try again in 24 h\.$/);
  await expect(dialog.getByRole("textbox")).toHaveCount(0);

  // Got it closes the dialog, and the welcome keeps the name.
  await dialog.getByRole("button", { name: "Got it" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(welcome.getByRole("textbox", { name: "Winnie name" })).toHaveValue(NAME);
});

test("deleting the last Winnie shows the welcome again", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, { name: NAME });
  await visit(ownerPage, "/");
  await expect(welcomeOf(ownerPage)).toHaveCount(0);

  await ownerPage.getByRole("button", { name: "More Winnie options" }).click();
  await ownerPage.getByRole("menuitem", { name: "Delete" }).click();
  await hold(ownerPage.getByRole("dialog").getByRole("button", { name: "Delete Winnie" }));

  await expect(welcomeOf(ownerPage).getByRole("heading", { name: TITLE })).toBeVisible();
  await expectNoWinniesNav(ownerPage);
});
