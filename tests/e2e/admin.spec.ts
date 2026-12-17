import type { Page } from "@playwright/test";
import { setRole, signInAsOwner } from "../support/owner";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { servedMeta } from "../support/served-meta";
import { shareApiPath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { hold } from "./support/hold";
import { servedHtml } from "./support/served-html";

// The admin panel's door (#584, spec #566): for everyone but an Admin, `/admin` and everything under it is the 404
// page and the account menu has no entry; an Admin finds "Admin" in their account menu and, behind it, the list of
// every Winnie across all Owners, and from there the Owners (#586), whose role they change and whom they delete, and
// each Winnie's page (#585), where they rename and delete it, and the Catalog (spec #654, #702), whose Games and
// their Variants (#703) they review, whose Won Challenges' times they check (#705) into an Expected time (#706),
// and whose Games that are one they merge (#707): the Catalog's journey, end to end (#708); a Time check corrected in its
// row (#839).
//
// The Admin here is a throwaway Owner whose role is set in the test database, the way the first Admin is made (README).
// The server under test carries no dev sign-in (#235), so the dev Owner `admin` is not there to sign in as: that rule
// is pinned by `server/dev/dev-owner-role.test.ts`.

const ADMIN_PATHS = [
  "/admin",
  "/admin/winnies",
  "/admin/owners",
  "/admin/catalog",
  "/admin/anything/below",
];

/**
 * Expects the 404 page for an address, as for one that has never existed.
 *
 * @param page the page that asks
 * @param path the address
 */
async function expectNotFound(page: Page, path: string) {
  const response = await page.goto(path);
  expect(response?.status(), path).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "This page wandered off." })).toBeVisible();
  await expect(page.getByText(path, { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Winnies", exact: true })).toHaveCount(0);
}

/**
 * Opens the account menu of the signed-in Owner.
 *
 * @param page the Owner's page
 * @param name the Owner's name
 * @returns the open menu
 */
async function openAccountMenu(page: Page, name: string) {
  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: `Account, ${name}` }).click();
  const menu = page.getByRole("menu", { name: `Account, ${name}` });
  await expect(menu).toBeVisible();
  return menu;
}

test("a signed-out visitor gets the 404 page at /admin and below it", async ({ page }) => {
  for (const path of ADMIN_PATHS)
    await expectNotFound(page, path);

  expect((await page.request.get("/api/admin/winnies")).status()).toBe(404);
});

test("an Owner who is not an Admin gets the 404 page, and no Admin entry in their account menu", async ({ owner, ownerPage }) => {
  for (const path of ADMIN_PATHS)
    await expectNotFound(ownerPage, path);

  expect((await ownerPage.request.get("/api/admin/winnies")).status()).toBe(404);

  await visit(ownerPage, "/");
  const menu = await openAccountMenu(ownerPage, owner.user.name);
  await expect(menu.getByRole("menuitem")).toHaveText(["Profile", "Overlay settings", "Sign out"]);
});

test("an Admin finds Admin in their account menu, and behind it every Owner's Winnies", async ({ browser, clientAddress, owner, ownerPage }) => {
  await setRole(owner, "admin");
  // Another Owner's Winnie, and one of the Admin's own.
  const other = await signInAsOwner("kittyspeedruns");
  const otherContext = await browser.newContext({ extraHTTPHeaders: clientAddress });
  await otherContext.addCookies(other.cookies);
  // The id's start keeps the name this test's own: the list holds every test's Winnies.
  const name = `Kitty vs. the world ${other.user.id.slice(0, 8)}`;
  await seedWinnie(otherContext.request, {
    name,
    challenges: [
      { game: "Celeste" },
      { game: "Hades", target: 3 },
    ],
  });
  await otherContext.close();
  const own = `The Admin's own ${owner.user.id.slice(0, 8)}`;
  await seedWinnie(ownerPage.request, { name: own });

  await visit(ownerPage, "/");
  const menu = await openAccountMenu(ownerPage, owner.user.name);
  await expect(menu.getByRole("menuitem")).toHaveText([
    "Admin",
    "Profile",
    "Overlay settings",
    "Sign out",
  ]);
  await menu.getByRole("menuitem", { name: "Admin" }).click();

  await expect(ownerPage).toHaveURL(/\/admin$/);
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Winnies", exact: true })).toBeVisible();
  await expect(ownerPage).toHaveTitle(/^Winnies - Admin$/);
  // The list comes in pages (#832): 25 a page as the address asks, then 50 as chosen, which goes into the address, and a
  // reload keeps; every test's Winnies are here.
  await visit(ownerPage, "/admin?size=25");
  const sizes = ownerPage.getByRole("navigation", { name: "Pages of the Winnies" }).getByRole("radiogroup", { name: "Per page" });
  await expect(sizes.getByRole("radio", { name: "25" })).toHaveAttribute("aria-checked", "true");
  await sizes.getByRole("radio", { name: "50" }).click();
  await expect(ownerPage).toHaveURL(/\/admin\?size=50$/);
  await visit(ownerPage, "/admin?size=50");
  await expect(sizes.getByRole("radio", { name: "50" })).toHaveAttribute("aria-checked", "true");
  const row = ownerPage.getByRole("row").filter({ hasText: name });
  await expect(row.getByRole("rowheader")).toHaveText(name);
  // Its Owner, the day it was created (today, UTC), its two Challenges, its Game Mode and its Winnie state.
  const today = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    timeZone: "UTC",
  });
  await expect(row.getByRole("cell")).toHaveText([
    "kittyspeedruns",
    today,
    "2",
    "Standard",
    "Not started",
  ]);
  await expect(ownerPage.getByRole("row").filter({ hasText: own }).getByRole("cell").first()).toHaveText(owner.user.name);

  // The page is there on a fresh load too, as the server renders it, and is kept out of search.
  const html = await servedHtml(ownerPage, "/admin?size=50");
  expect(html).toContain(name);
  expect(servedMeta(html, "robots")).toBe("noindex, nofollow");

  // The search, the state chips and the Game Mode (#833) ask the server and go into the address, from page 1.
  const winnies = ownerPage.locator("[data-admin-winnie]");
  await ownerPage.getByRole("searchbox", { name: "Search Winnies and Owners" }).fill(other.user.id.slice(0, 8));
  await expect(ownerPage).toHaveURL(new RegExp(`/admin\\?size=50&search=${other.user.id.slice(0, 8)}$`));
  await expect(winnies.getByRole("rowheader")).toHaveText([name]);
  await ownerPage.getByRole("group", { name: "Show Winnies by state" }).getByRole("button", { name: "Not started" }).click();
  await expect(ownerPage).toHaveURL(/&state=not-started$/);
  await expect(winnies.getByRole("rowheader")).toHaveText([name]);
  await ownerPage.getByRole("radiogroup", { name: "Game Mode" }).getByRole("radio", { name: "Gauntlet" }).click();
  await expect(ownerPage).toHaveURL(/&state=not-started&mode=gauntlet$/);
  await expect(ownerPage.getByText("No Winnies match.")).toBeVisible();
  await visit(ownerPage, new URL(ownerPage.url()).pathname + new URL(ownerPage.url()).search);
  await expect(ownerPage.getByText("No Winnies match.")).toBeVisible();
});

test("an Admin goes to the Owners, makes another Owner an Admin and deletes them after confirming", async ({ browser, clientAddress, owner, ownerPage }) => {
  await setRole(owner, "admin");
  // The id's start keeps the name this test's own: the list holds every test's Owners.
  const name = `kitty ${owner.user.id.slice(0, 8)}`;
  const other = await signInAsOwner(name);
  const otherContext = await browser.newContext({ extraHTTPHeaders: clientAddress });
  await otherContext.addCookies(other.cookies);
  await seedWinnie(otherContext.request, {
    name: "Kitty's",
    challenges: [
      { game: "Celeste" },
    ],
  });
  await otherContext.close();

  await visit(ownerPage, "/admin");
  await ownerPage.getByRole("navigation", { name: "Admin panel" }).getByRole("link", { name: "Owners" }).click();

  await expect(ownerPage).toHaveURL(/\/admin\/owners$/);
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Owners", exact: true })).toBeVisible();
  // 50 a page (#832): every test's Owners are here.
  await visit(ownerPage, "/admin/owners?size=50");
  const row = ownerPage.getByRole("row").filter({ hasText: name });
  await expect(row.getByRole("cell").first()).toHaveText(other.user.email);
  await expect(row.getByRole("cell").nth(2)).toHaveText("1");
  // The Admin's own row offers neither.
  const own = ownerPage.getByRole("row").filter({ hasText: owner.user.email });
  await expect(own.getByRole("switch")).toBeDisabled();
  // The search (#833) asks the server and goes into the address.
  await ownerPage.getByRole("searchbox", { name: "Search names and emails" }).fill(name);
  await expect(ownerPage).toHaveURL(/\/admin\/owners\?size=50&search=kitty/);
  await expect(ownerPage.locator("[data-admin-owner]")).toHaveCount(1);

  const admin = row.getByRole("switch", { name: `Admin, ${name}` });
  await admin.click();
  await expect(admin).toHaveAttribute("aria-checked", "true");
  expect((await (await ownerPage.request.get("/api/admin/owners?size=50")).json()).rows.find((one: { id: string }) => one.id === other.user.id).role).toBe("admin");

  await row.getByRole("button", { name: `Delete ${name}` }).click();
  const dialog = ownerPage.getByRole("dialog", { name: `Delete ${name}?` });
  await expect(dialog).toContainText("This also deletes their Winnie and its Challenges. This cannot be undone.");
  await hold(dialog.getByRole("button", { name: "Delete Owner" }));

  await expect(dialog).toBeHidden();
  await expect(row).toHaveCount(0);
  await visit(ownerPage, "/admin/owners?size=50");
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Owners", exact: true })).toBeVisible();
  await expect(ownerPage.getByRole("row").filter({ hasText: name })).toHaveCount(0);
});

test("an Admin opens another Owner's Winnie, renames it and deletes it after confirming", async ({ browser, clientAddress, owner, ownerPage }) => {
  await setRole(owner, "admin");
  const other = await signInAsOwner("kittyspeedruns");
  const otherContext = await browser.newContext({ extraHTTPHeaders: clientAddress });
  await otherContext.addCookies(other.cookies);
  // The id's start keeps the names this test's own: the list holds every test's Winnies.
  const tag = other.user.id.slice(0, 8);
  const name = `Typo ${tag}`;
  const renamed = `Fixed ${tag}`;
  const seeded = await seedWinnie(otherContext.request, {
    name,
    challenges: [
      { game: "Celeste" },
      { game: "Hades", target: 3 },
    ],
  });

  await visit(ownerPage, "/admin");
  await ownerPage.getByRole("row").filter({ hasText: name }).getByRole("link", { name }).click();

  await expect(ownerPage).toHaveURL(new RegExp(`/admin/winnies/${seeded.id}$`));
  await expect(ownerPage.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(ownerPage.getByText("Owner: kittyspeedruns")).toBeVisible();
  await expect(ownerPage.getByRole("rowheader")).toHaveText(["Celeste", "Hades"]);

  await ownerPage.getByRole("button", { name: "Rename" }).click();
  const field = ownerPage.getByRole("textbox", { name: "Winnie name" });
  await field.fill(renamed);
  await field.press("Enter");
  await expect(ownerPage.getByRole("heading", { level: 1, name: renamed })).toBeVisible();
  // The Owner has the new name.
  const owned = await (await otherContext.request.get(`/api/winnies/${seeded.id}`)).json();
  expect(owned.name).toBe(renamed);

  await ownerPage.getByRole("button", { name: "Delete Winnie" }).click();
  const dialog = ownerPage.getByRole("dialog", { name: `Delete ${renamed}?` });
  await expect(dialog).toContainText("This also deletes its 2 Challenges. This cannot be undone.");
  await hold(dialog.getByRole("button", { name: "Delete Winnie" }));

  // Back on the list, where it is no more, and its Share Link is Gone.
  await expect(ownerPage).toHaveURL(/\/admin$/);
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Winnies", exact: true })).toBeVisible();
  await expect(ownerPage.getByRole("row").filter({ hasText: renamed })).toHaveCount(0);
  expect((await otherContext.request.get(shareApiPath(seeded))).status()).toBe(404);
  await otherContext.close();
});

test("an Admin approves a Variant, counts a time, sees the Expected time and merges CS2 into Counter-Strike 2, and an Owner is then suggested only Counter-Strike 2", async ({ browser, clientAddress, owner, ownerPage }) => {
  await setRole(owner, "admin");
  // The id's start keeps the Games this test's own: the Catalog holds every test's Games.
  const word = owner.user.id.slice(0, 8);
  const kept = `Counter-Strike 2 ${word}`;
  const gone = `CS2 ${word}`;
  const other = await signInAsOwner("catalogkitty");
  const otherContext = await browser.newContext({ extraHTTPHeaders: clientAddress });
  await otherContext.addCookies(other.cookies);
  const { challengeIds: [won] } = await seedWinnie(otherContext.request, {
    name: "Shooters",
    challenges: [
      { game: kept, spec: "Global Elite" },
      { game: gone, spec: "Global Elite" },
      { game: gone, spec: "Faceit level 10" },
    ],
  });
  // Counter-Strike 2's Global Elite is Won with a time, at least a second: its Time check waits (#705).
  await ownerRequest(otherContext.request, "POST", `/api/challenges/${won}/timer`, { action: "start" });
  await ownerPage.waitForTimeout(1500);
  await ownerRequest(otherContext.request, "PATCH", `/api/challenges/${won}`, { status: "won" });

  await visit(ownerPage, "/admin");
  // The nav says how much waits in the Catalog.
  await ownerPage.getByRole("navigation", { name: "Admin panel" }).getByRole("link", { name: /^Catalog, \d+ waiting$/ }).click();

  // The Games (#702): both wait Unreviewed; a search finds one.
  await expect(ownerPage).toHaveURL(/\/admin\/catalog$/);
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Games", exact: true })).toBeVisible();
  await expect(ownerPage.getByRole("radio", { name: "Unreviewed" })).toHaveAttribute("aria-checked", "true");
  const search = ownerPage.getByRole("searchbox", { name: "Search Games" });
  await search.fill(word);
  const rows = ownerPage.getByRole("row").filter({ hasText: word });
  // A Game's name is its row header's link: Fix name sits beside it (#837)
  const names = rows.getByRole("rowheader").getByRole("link");
  await expect(names).toHaveText([gone, kept]);
  await search.fill(`counter ${word}`);
  await expect(names).toHaveText([kept]);
  // The search lives in the address (#832): a reload keeps it.
  await expect(ownerPage).toHaveURL(/\/admin\/catalog\?search=counter/);
  const searched = new URL(ownerPage.url());
  await visit(ownerPage, `${searched.pathname}${searched.search}`);
  await expect(search).toHaveValue(`counter ${word}`);
  await expect(names).toHaveText([kept]);

  // The Game's page (#703): approving its Variant approves the Game.
  await rows.getByRole("link", { name: kept }).click();
  await expect(ownerPage).toHaveURL(/\/admin\/catalog\/games\/[\da-f-]+$/);
  const keptPage = ownerPage.url();
  await expect(ownerPage.getByRole("heading", { level: 1, name: kept })).toBeVisible();
  const review = ownerPage.getByRole("radiogroup", { name: "Review" });
  await expect(review.getByRole("radio", { name: "Unreviewed" })).toHaveAttribute("aria-checked", "true");
  const globalElite = ownerPage.getByRole("row").filter({ hasText: "Global Elite" });
  await expect(globalElite.locator("[data-admin-expected]")).toHaveText("None");
  await ownerPage.getByRole("button", { name: `Approve, ${kept}, Global Elite` }).click();
  await expect(review.getByRole("radio", { name: "Approved" })).toHaveAttribute("aria-checked", "true");
  await expect(globalElite.getByRole("cell").first()).toHaveText("Approved");

  // The Time checks (#705): the Won Challenge's time, its Variant with no Expected time yet; Counts makes it one.
  await ownerPage.getByRole("navigation", { name: "The Catalog’s lists" }).getByRole("link", { name: /^Time checks, \d+ waiting$/ }).click();
  await expect(ownerPage).toHaveURL(/\/admin\/catalog\/time-checks$/);
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Time checks" })).toBeVisible();
  // 50 a page (#832), so the Time check is on the first among every test's.
  await visit(ownerPage, "/admin/catalog/time-checks?size=50");
  const check = ownerPage.getByRole("row").filter({ hasText: kept });
  await expect(check).toHaveCount(1);
  const cells = check.getByRole("cell");
  // In the Catalog, Time, Counter, Units, Per Unit, Expected time, Counted times (#839)
  const expected = check.locator("[data-admin-expected]");
  await expect(expected).toHaveText("None");
  await expect(cells.nth(6)).toHaveText("0");
  const time = (await check.locator("[data-admin-loaded]").textContent())!.trim();
  expect(time).toMatch(/^0:00:0[1-9]$/);
  await check.getByRole("button", { name: `Counts, ${kept}, Global Elite` }).click();
  await expect(check.getByRole("status")).toHaveText("Counts");
  await expect(expected).toHaveText(time);
  await expect(cells.nth(6)).toHaveText("1");

  // Back on the Game's page, the counted time is Global Elite's Expected time, the median of one.
  await visit(ownerPage, new URL(keptPage).pathname);
  await expect(globalElite.locator("[data-admin-expected]")).toHaveText(time);

  // An Admin's Expected time (#706), set in hours and minutes, goes before the median; removing it gives the median back.
  await ownerPage.getByRole("button", { name: `Set Expected time, ${kept}, Global Elite` }).click();
  const timeDialog = ownerPage.getByRole("dialog", { name: `Set the Expected time of ${kept}, Global Elite` });
  await timeDialog.getByRole("spinbutton", { name: "Hours" }).fill("1");
  await timeDialog.getByRole("spinbutton", { name: "Minutes" }).fill("30");
  await timeDialog.getByRole("button", { name: "Save time" }).click();
  await expect(timeDialog).toBeHidden();
  await expect(globalElite.locator("[data-admin-expected]")).toContainText("1:30:00");
  await expect(globalElite.locator("[data-admin-expected]")).toContainText(`Set by an Admin, median ${time}`);
  await ownerPage.getByRole("button", { name: `Remove Expected time, ${kept}, Global Elite` }).click();
  await expect(globalElite.locator("[data-admin-expected]")).toHaveText(time);

  // CS2 is Counter-Strike 2 (#707): merged into it, found by a search and held.
  await ownerPage.getByRole("link", { name: "All Games" }).click();
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Games", exact: true })).toBeVisible();
  // Counter-Strike 2 is Approved now, CS2 still waits.
  await ownerPage.getByRole("searchbox", { name: "Search Games" }).fill(word);
  await ownerPage.getByRole("radio", { name: "Approved" }).click();
  await expect(names).toHaveText([kept]);
  await ownerPage.getByRole("radio", { name: "Unreviewed" }).click();
  await expect(names).toHaveText([gone]);
  await rows.getByRole("link", { name: gone }).click();
  await expect(ownerPage.getByRole("heading", { level: 1, name: gone })).toBeVisible();
  await ownerPage.getByRole("button", { name: "Merge into…", exact: true }).click();
  const mergeDialog = ownerPage.getByRole("dialog", { name: `Merge ${gone} into another Game` });
  await mergeDialog.getByRole("combobox", { name: "Game to keep" }).pressSequentially(`counter ${word}`);
  const choices = ownerPage.getByRole("listbox", { name: "Games to merge into" });
  await expect(choices.getByRole("option")).toHaveText([kept]);
  await choices.getByRole("option", { name: kept }).click();
  await expect(mergeDialog.locator("[data-admin-merge-body]")).toContainText(`${gone} goes.`);
  await hold(mergeDialog.getByRole("button", { name: "Merge" }));

  // On Counter-Strike 2's page: CS2's spelling and Variants joined it, its Global Elite joining the one that
  // reads the same; it keeps its counted time, and its names, held as fixed from now on.
  await expect(mergeDialog).toBeHidden();
  await expect(ownerPage.getByRole("status").filter({ hasText: `Merged ${gone} into ${kept}.` })).toBeVisible();
  expect(ownerPage.url()).toBe(keptPage);
  await expect(ownerPage.getByRole("heading", { level: 1, name: kept })).toBeVisible();
  await expect(ownerPage.locator("[data-admin-spelling]").getByRole("rowheader")).toHaveText([gone, kept]);
  await expect(ownerPage.locator("[data-admin-win-condition]").getByRole("rowheader")).toHaveText([/^Global Elite\s+\(fixed\)\s*$/, "Faceit level 10"]);
  await expect(globalElite.locator("[data-admin-expected]")).toHaveText(time);
  await expect(ownerPage.locator("[data-admin-name-fixed]").first()).toBeVisible();

  // An Owner typing "cs" in the add row is suggested Counter-Strike 2 alone: CS2 leads there, with both Variants.
  // Their own Challenges still read as they typed them.
  const otherPage = await otherContext.newPage();
  await visit(otherPage, "/");
  await expect(otherPage.getByRole("listitem").filter({ hasText: gone })).toHaveCount(2);
  const addRow = otherPage.getByRole("form", { name: "Add Challenge" });
  const field = addRow.getByRole("combobox", { name: "Game" });
  await field.pressSequentially(`cs ${word}`);
  const suggested = otherPage.getByRole("listbox", { name: "Game suggestions" });
  await expect(suggested.getByRole("option")).toHaveText([kept]);
  await suggested.getByRole("option", { name: kept }).click();
  await addRow.getByRole("combobox", { name: "Variant" }).click();
  await expect(otherPage.getByRole("listbox", { name: "Variant suggestions" }).getByRole("option")).toHaveText(["Global Elite", "Faceit level 10"]);
  await otherContext.close();
});

// Spec #808 stories 12 to 18 (#839): in a Time check's row an Admin corrects the time and the Units and sets the
// Variant's Expected time; Counts saves them all, and the Game's page shows the Expected time per Unit.
test("an Admin corrects a Time check in its row, sets the Expected time and Counts it, and the Game's page shows it per Unit", async ({ browser, clientAddress, owner, ownerPage }) => {
  await setRole(owner, "admin");
  const word = owner.user.id.slice(0, 8);
  const game = `Mystery Heroes ${word}`;
  const other = await signInAsOwner("unitkitty");
  const otherContext = await browser.newContext({ extraHTTPHeaders: clientAddress });
  await otherContext.addCookies(other.cookies);
  // 3 Wins, Won with a time of at least a second: its Time check waits, with 3 Units
  const { challengeIds: [wins] } = await seedWinnie(otherContext.request, {
    name: "Arena",
    challenges: [
      { game, spec: "Wins", target: 3 },
    ],
  });
  await ownerRequest(otherContext.request, "POST", `/api/challenges/${wins}/timer`, { action: "start" });
  await ownerPage.waitForTimeout(1500);
  await ownerRequest(otherContext.request, "PATCH", `/api/challenges/${wins}/counter`, { op: "set", count: 3 });
  await otherContext.close();

  await visit(ownerPage, "/admin/catalog/time-checks?size=50");
  const row = ownerPage.getByRole("row").filter({ hasText: word });
  await expect(row).toHaveCount(1);
  await expect(row.getByRole("spinbutton", { name: `Units, ${game}, Wins` })).toHaveValue("3");

  // The timer ran 1 hour 30 for its 3 Wins: 30 minutes a Unit; the Expected time is set to 40 minutes a Unit.
  await row.getByRole("spinbutton", { name: `Hours of the time, ${game}, Wins` }).fill("1");
  await row.getByRole("spinbutton", { name: `Minutes of the time, ${game}, Wins` }).fill("30");
  await expect(row.locator("[data-admin-per-unit]")).toHaveText("0:30:00");
  await row.getByRole("spinbutton", { name: `Minutes of the Expected time, ${game}, Wins` }).fill("40");
  await row.getByRole("button", { name: `Counts, ${game}, Wins` }).click();
  await expect(row.getByRole("status")).toHaveText("Counts");
  await expect(row.locator("[data-admin-expected]")).toHaveText("0:40:00 per Unit");

  // The Game's page: the Admin's Expected time per Unit, beside the median of the corrected time per Unit.
  await visit(ownerPage, `/admin/catalog?search=${encodeURIComponent(word)}`);
  await ownerPage.getByRole("row").filter({ hasText: word }).getByRole("link", { name: game }).click();
  await expect(ownerPage.getByRole("heading", { level: 1, name: game })).toBeVisible();
  const variant = ownerPage.getByRole("row").filter({ hasText: "Wins" });
  await expect(variant.locator("[data-admin-expected]")).toContainText("0:40:00 per Unit");
  await expect(variant.locator("[data-admin-expected]")).toContainText("Set by an Admin, median 0:30:00 per Unit");
});

test("an Admin whose role is taken away gets the 404 page at once", async ({ owner, ownerPage }) => {
  await setRole(owner, "admin");
  await visit(ownerPage, "/admin");
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Winnies", exact: true })).toBeVisible();

  // The session's cookie cache still names an Admin (five minutes); the admin API reads the database.
  await setRole(owner, "user");

  await expectNotFound(ownerPage, "/admin");
});
