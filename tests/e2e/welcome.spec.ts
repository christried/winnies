import type { Page } from "@playwright/test";
import { MAX_WINNIES_PER_DAY } from "../../shared/constants";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// The welcome (#399): the Workspace of an Owner with no Winnies, also after they delete their last one. Its form is
// Create Winnie's (#398), whose states the stories and workspace.spec.ts cover; here it runs against the server.

const NAME = "Kitty vs. the world";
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

test("a fresh Owner is welcomed and creates their first Winnie in it, landing on that Winnie", async ({ ownerPage }) => {
  await visit(ownerPage, "/");
  const welcome = welcomeOf(ownerPage);
  await expect(welcome.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
  await expect(welcome).toContainText("A Winnie is your list of gaming Challenges, with one Total Timer that runs while you play. Name your first one and let’s get winning.");
  await expect(welcome.getByRole("listitem")).toHaveText([
    "1Name your Winnie",
    "2Add your Challenges",
    "3Share your Winnie",
  ]);
  await expectNoWinniesNav(ownerPage);

  // An empty name is refused as in the modal.
  const field = welcome.getByRole("textbox", { name: "Winnie name" });
  await welcome.getByRole("button", { name: "Create Winnie" }).click();
  await expect(welcome.getByRole("alert")).toHaveText("Give your Winnie a name.");

  await field.fill(NAME);
  await field.press("Enter");

  // The new Winnie is the current one, and the nav is the Owner's full form.
  await expect(welcome).toHaveCount(0);
  await expect(ownerPage.getByRole("button", { name: NAME, exact: true })).toBeVisible();
  await expect(ownerPage.getByText(`${NAME} is ready. Add your first Challenge.`)).toBeVisible();
  await expect(navOf(ownerPage).getByRole("button", { name: "Create Winnie" })).toBeVisible();
  await expect(navOf(ownerPage).getByRole("button", { name: "Share" })).toBeVisible();

  // It is on the server, not only on this page.
  await visit(ownerPage, "/");
  await expect(ownerPage.getByRole("button", { name: NAME, exact: true })).toBeVisible();
});

test("the welcome refuses a name past the limit with its count", async ({ ownerPage }) => {
  await visit(ownerPage, "/");
  const welcome = welcomeOf(ownerPage);
  const field = welcome.getByRole("textbox", { name: "Winnie name" });

  await field.fill("Kitty vs. the world: Soulsborne edition");
  await expect(welcome.getByText("39 / 30 over the limit")).toBeVisible();
  await field.press("Enter");
  await expect(welcome.getByRole("alert")).toHaveText("Keep it to 30 characters. This one has 39.");
  await expect(ownerPage.getByRole("button", { name: "Kitty vs. the world: Soulsborne edition", exact: true })).toHaveCount(0);
});

test("with the Quota used up the welcome says when to try again", async ({ ownerPage }) => {
  // Ten created and deleted again: no Winnies, but the Quota counts creations (#389).
  for (let i = 1; i <= MAX_WINNIES_PER_DAY; i++) {
    const { id } = await seedWinnie(ownerPage.request, { name: `Winnie ${i}` });
    await ownerRequest(ownerPage.request, "DELETE", `/api/winnies/${id}`);
  }
  await visit(ownerPage, "/");
  const welcome = welcomeOf(ownerPage);
  await welcome.getByRole("textbox", { name: "Winnie name" }).fill(NAME);
  await welcome.getByRole("button", { name: "Create Winnie" }).click();

  // The database stamps the creations, and its clock may run a few seconds ahead of the browser's (a Podman VM does):
  // the countdown rounds up, so that reads as one minute more.
  await expect(welcome.getByRole("status")).toHaveText(/^You can create 10 Winnies per day\. Try again in 24 h( 1 min)?\.$/);
  await expect(welcome.getByRole("textbox")).toHaveCount(0);
  await expect(welcome.getByRole("button", { name: "Create Winnie" })).toHaveCount(0);
});

test("deleting the last Winnie shows the welcome again", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, { name: NAME });
  await visit(ownerPage, "/");
  await expect(welcomeOf(ownerPage)).toHaveCount(0);

  await ownerPage.getByRole("button", { name: "More actions" }).click();
  await ownerPage.getByRole("menuitem", { name: "Delete" }).click();
  await ownerPage.getByRole("dialog").getByRole("button", { name: "Delete Winnie" }).click();

  await expect(welcomeOf(ownerPage).getByRole("heading", { name: TITLE })).toBeVisible();
  await expectNoWinniesNav(ownerPage);
});
