import { Buffer } from "node:buffer";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { plainPicture } from "../support/pictures";
import { overlayPath, sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { hold } from "./support/hold";
import { giveAccount } from "./support/linked-accounts";
import { seedSpeedrunWinnie } from "./support/winnies";

// 1.5.0 – Make it yours (spec #602), kept small: what only a browser on the real app shows.

test("an old Share Link and its Overlay land on the new addresses", async ({ page, ownerPage }) => {
  // A Share Link from before 1.5.0 (ADR 0009, #610), as it sits in a chat's history and in OBS.
  const winnie = await seedSpeedrunWinnie(ownerPage, "Kitty vs the World");
  const old = `/shared/${winnie.shareSlug}`;
  expect(sharePath(winnie)).toBe(`/s/kitty-vs-the-world-${winnie.shareCode}`);

  await visit(page, old);

  await expect(page).toHaveURL(sharePath(winnie));
  await expect(page.getByText("Kitty vs the World", { exact: true })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Speedrun" })).toBeVisible();

  await visit(page, `${old}/overlay`);

  await expect(page).toHaveURL(overlayPath(winnie));
  await expect(page.locator("[data-overlay-card]")).toContainText("Speedrun");
});

test("Profile in the account menu opens the Owner's Winnies, Last played first, and a press opens one in the Workspace", async ({ owner, ownerPage }) => {
  const shown = await seedWinnie(ownerPage.request, {
    name: "Shown first",
    challenges: [
      { game: "One" },
    ],
  });
  const played = await seedWinnie(ownerPage.request, {
    name: "Played",
    challenges: [
      { game: "Two" },
      { game: "Three" },
    ],
  });
  // Never played, but created last: Last played goes first.
  await seedWinnie(ownerPage.request, { name: "Never played" });
  await ownerRequest(ownerPage.request, "POST", `/api/winnies/${played.id}/timer`, { action: "start" });
  await ownerRequest(ownerPage.request, "PATCH", `/api/challenges/${played.challengeIds[0]}`, { status: "won" });

  await visit(ownerPage, `/?winnie=${shown.id}`);
  await ownerPage.getByRole("navigation", { name: "Main" }).getByRole("button", { name: `Account, ${owner.user.name}` }).click();
  await ownerPage.getByRole("menu", { name: `Account, ${owner.user.name}` }).getByRole("menuitem", { name: "Profile" }).click();

  await expect(ownerPage).toHaveURL(/\/profile$/);
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Profile" })).toBeVisible();
  // The nav of a page that shows no one Winnie: the wordmark, the settings cog and the avatar.
  const nav = ownerPage.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("button")).toHaveCount(2);
  await expect(nav.getByRole("button", { name: "Settings" })).toBeVisible();
  await expect(nav.getByRole("link")).toHaveCount(1);

  const winnies = ownerPage.getByRole("region", { name: "Your Winnies" }).getByRole("listitem");
  await expect(winnies.getByRole("heading", { level: 3 })).toHaveText(["Played", "Never played", "Shown first"]);
  const first = winnies.first();
  await expect(first).toContainText("Running");
  await expect(first).toContainText("1 / 2 won");
  await expect(first.getByRole("progressbar", { name: "Progress, Played" })).toHaveAttribute("aria-valuenow", "1");
  await expect(first.getByRole("timer", { name: "Total Timer, Played" })).toBeVisible();

  await first.getByRole("link", { name: "Played" }).click();
  await expect(ownerPage).toHaveURL(/\/$/);
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Played", exact: true })).toBeVisible();
});

test("signed out, /profile lands on /, the visitor's Landing", async ({ page }) => {
  await page.goto("/profile");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("banner").getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
});

test("the Profile lists Discord and Twitch, says a refused link under its provider, and unlinks one of two", async ({ owner, ownerPage }) => {
  await giveAccount(owner, "discord", new Date("2026-03-14T12:00:00.000Z"));

  // As a link comes back that the server refused: Twitch belongs to another Owner.
  await visit(ownerPage, "/profile?linking=twitch&error=account_already_linked_to_different_user");

  const accounts = ownerPage.getByRole("region", { name: "Linked accounts" });
  const discord = accounts.getByRole("listitem").filter({
    has: ownerPage.getByRole("heading", { name: "Discord" }),
  });
  const twitch = accounts.getByRole("listitem").filter({
    has: ownerPage.getByRole("heading", { name: "Twitch" }),
  });
  await expect(discord).toContainText("Linked since 14/03/26");
  await expect(twitch).toContainText("Not linked");
  await expect(twitch.getByRole("alert")).toHaveText("This Twitch account already belongs to another Owner, so it wasn’t linked.");
  // Read once: the address is the Profile's again, so a reload does not say it a second time.
  await expect(ownerPage).toHaveURL(/\/profile$/);
  // With one linked there is no Unlink, and Twitch offers Link.
  await expect(accounts.getByRole("button", { name: /Unlink/ })).toHaveCount(0);
  await expect(twitch.getByRole("button", { name: "Link Twitch" })).toBeVisible();

  await giveAccount(owner, "twitch", new Date("2026-12-05T12:00:00.000Z"));
  await visit(ownerPage, "/profile");
  await expect(twitch).toContainText("Linked since 05/12/26");
  await expect(twitch.getByRole("alert")).toHaveCount(0);
  await expect(discord.getByRole("button", { name: "Unlink Discord" })).toBeVisible();

  await twitch.getByRole("button", { name: "Unlink Twitch" }).click();

  await expect(ownerPage.getByText("Twitch is unlinked.")).toBeVisible();
  await expect(twitch).toContainText("Not linked");
  await expect(accounts.getByRole("button", { name: /Unlink/ })).toHaveCount(0);
  await expect(discord).toContainText("Linked since 14/03/26");
});

test("an Owner changes their Display name on the Profile and the account menu shows it at once", async ({ owner, ownerPage }) => {
  await visit(ownerPage, "/profile");
  const part = ownerPage.getByRole("region", { name: "Display name" });
  const field = part.getByRole("textbox", { name: "Display name" });
  await expect(field).toHaveValue(owner.user.name);

  await field.fill("  Kitty vs. the world  ");
  await field.press("Enter");

  await expect(part.getByRole("status")).toHaveText("Display name saved.");
  await expect(field).toHaveValue("Kitty vs. the world");
  const nav = ownerPage.getByRole("navigation", { name: "Main" });
  await nav.getByRole("button", { name: "Account, Kitty vs. the world" }).click();
  await expect(ownerPage.getByRole("menu", { name: "Account, Kitty vs. the world" })).toBeVisible();

  // And it stays after a reload, from the session.
  await ownerPage.reload();
  await expect(nav.getByRole("button", { name: "Account, Kitty vs. the world" })).toBeVisible();
});

test("an Owner uploads a picture on the Profile, sees its round preview, saves it, and the account menu shows it at once", async ({ owner, ownerPage }) => {
  await visit(ownerPage, "/profile");
  const avatar = ownerPage.getByRole("navigation", { name: "Main" }).getByRole("button", { name: `Account, ${owner.user.name}` });
  const part = ownerPage.getByRole("region", { name: "Avatar" });
  // A new Owner without a sign-in picture: the initial, in the nav and on the Profile.
  await expect(avatar).toHaveText("T");
  await expect(part.getByRole("img", { name: "Your Avatar" })).toHaveText("T");

  const picture = await plainPicture("png", "green", 900, 600);
  const dialog = ownerPage.waitForEvent("filechooser");
  await part.getByRole("button", { name: "Upload picture" }).click();
  await (await dialog).setFiles({
    name: "me.png",
    mimeType: picture.type,
    buffer: Buffer.from(picture.bytes),
  });

  // The preview, before anything is saved: the nav still shows the initial.
  const preview = part.getByRole("img", { name: "Preview of your new picture" });
  await expect(preview).toBeVisible();
  await expect(avatar).toHaveText("T");

  await part.getByRole("button", { name: "Save picture" }).click();

  // The account menu's avatar loads the upload at once, as the server stored it: 256 px square.
  await expect(ownerPage.getByRole("status").filter({ hasText: "Your picture is saved." })).toBeVisible();
  const shown = avatar.locator("img");
  await expect(shown).toHaveAttribute("src", /^\/api\/user\/avatar\/[0-9a-f]{64}$/);
  await expect.poll(() => shown.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([256, 256]);
  await expect(part.getByRole("radio", { name: "Uploaded picture" })).toHaveAttribute("aria-checked", "true");

  // The initial instead: at once, and still after a reload, since the session carries the choice.
  await part.getByRole("radio", { name: "Initial" }).click();
  await expect(avatar).toHaveText("T");
  await expect(shown).toHaveCount(0);
  await visit(ownerPage, "/profile");
  await expect(avatar).toHaveText("T");
  await expect(part.getByRole("radio", { name: "Initial" })).toHaveAttribute("aria-checked", "true");
});

test("an Owner deletes their account on the Profile and lands signed out on the Landing, where their Share Link shows Gone", async ({ page, ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Mine",
    challenges: [
      { game: "Celeste" },
    ],
  });
  await seedWinnie(ownerPage.request, { name: "Also mine" });
  await visit(ownerPage, "/profile");

  await ownerPage.getByRole("region", { name: "Delete account" }).getByRole("button", { name: "Delete account" }).click();
  const dialog = ownerPage.getByRole("dialog", { name: "Delete your account?" });
  await expect(dialog).toContainText("This also deletes your 2 Winnies and their Challenges.");
  await hold(dialog.getByRole("button", { name: /Delete account/ }));

  await expect(ownerPage).toHaveURL(/\/$/);
  await expect(ownerPage.getByRole("status").filter({ hasText: "Your account is deleted." })).toBeVisible();
  await expect(ownerPage.getByRole("banner").getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  // Still signed out after a reload, and the toast does not come back.
  await ownerPage.reload();
  await expect(ownerPage.getByRole("banner").getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await expect(ownerPage.getByText("Your account is deleted.")).toHaveCount(0);

  await visit(page, sharePath(winnie));
  await expect(page.getByRole("heading", { name: "This Winnie doesn’t exist (anymore)." })).toBeVisible();
});
