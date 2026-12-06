import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

const FIRST = "Soulslike marathon";
const SECOND = "Cozy Sunday";

test("the Winnie picker switches to the Winnie picked, and the Workspace keeps it", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, { name: FIRST });
  await seedWinnie(ownerPage.request, { name: SECOND });
  await visit(ownerPage, "/");

  // Whichever the Workspace opened with, pick the other one.
  const trigger = ownerPage.getByRole("button", { name: /^Switch Winnie, / });
  const shown = (await trigger.getAttribute("aria-label")) === `Switch Winnie, ${FIRST}`
    ? FIRST
    : SECOND;
  const other = shown === FIRST
    ? SECOND
    : FIRST;

  await trigger.click();
  const menu = ownerPage.getByRole("menu", { name: `Switch Winnie, ${shown}` });
  await expect(menu.getByText("Your Winnies")).toBeVisible();
  await expect(menu.getByRole("menuitem", {
    name: new RegExp(shown),
  })).toHaveAttribute("aria-current", "true");
  await menu.getByRole("menuitem", {
    name: new RegExp(other),
  }).click();

  await expect(menu).toBeHidden();
  await expect(ownerPage.getByRole("button", { name: `Switch Winnie, ${other}` })).toBeFocused();
  await expect(ownerPage.getByRole("heading", { level: 1, name: other, exact: true })).toBeVisible();

  // The pick holds over a reload.
  await visit(ownerPage, "/");
  await expect(ownerPage.getByRole("button", { name: `Switch Winnie, ${other}` })).toBeVisible();
});

test("the Winnie picker's Create Winnie opens the Create Winnie modal", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, { name: FIRST });
  await visit(ownerPage, "/");

  await ownerPage.getByRole("button", { name: `Switch Winnie, ${FIRST}` }).click();
  await ownerPage.getByRole("menu").getByRole("menuitem", { name: "Create Winnie" }).click();

  await expect(ownerPage.getByRole("dialog")).toBeVisible();
});

test("the Winnie picker reads created for a Winnie never started and played once its Total Timer has run", async ({ ownerPage }) => {
  const played = await seedWinnie(ownerPage.request, {
    name: FIRST,
    challenges: [
      { game: "Elden Ring" },
    ],
  });
  await ownerRequest(ownerPage.request, "POST", `/api/winnies/${played.id}/timer`, { action: "start" });
  await ownerRequest(ownerPage.request, "POST", `/api/winnies/${played.id}/timer`, { action: "stop" });
  await seedWinnie(ownerPage.request, {
    name: SECOND,
    challenges: [
      { game: "Stardew Valley" },
    ],
  });
  await visit(ownerPage, "/");

  // Both were made and one was played just now, so both dates are the browser's today.
  const today = await ownerPage.evaluate(() => new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "2-digit" }));

  await ownerPage.getByRole("button", { name: /^Switch Winnie, / }).click();
  const menu = ownerPage.getByRole("menu");
  await expect(menu.getByRole("menuitem", {
    name: new RegExp(FIRST),
  })).toContainText(`played ${today}`);
  await expect(menu.getByRole("menuitem", {
    name: new RegExp(SECOND),
  })).toContainText(`created ${today}`);
});
