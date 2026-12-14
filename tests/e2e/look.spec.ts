import { LOOK_COOKIE } from "../../shared/constants";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { openingTag, servedHtml } from "./support/served-html";
import { openSettingsPopover, pickLook } from "./support/settings-popover";

// The Look in the cog menu (spec #653, #717): an Owner picks Minimal and the Workspace turns calm at once, without
// Winniebert and without Faces, which are not rendered there; the account keeps it, so the next load is Minimal from its
// first paint. The Showcase pages stay Kawaii whatever the Look: the Landing keeps Winniebert. What the server rendered
// is read from the served HTML, which is what a browser gets before any script runs.

/** Whether the served <html> of a path carries Minimal. */
async function servedMinimal(page: Parameters<typeof servedHtml>[0], path: string) {
  return openingTag(await servedHtml(page, path), "html").includes("data-look=\"minimal\"");
}

test("an Owner picks Minimal in the cog menu: no Winniebert and no Faces on the Workspace, and still Minimal after a reload", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "A calm run",
    challenges: [
      { game: "Hades" },
      { game: "Celeste" },
    ],
  });
  await visit(ownerPage, "/");
  const html = ownerPage.locator("html");
  const challenges = ownerPage.getByRole("listitem").filter({ hasText: /Hades|Celeste/ });

  // Kawaii, the default: Winniebert on the summary and a Face on each Challenge.
  await expect(html).not.toHaveAttribute("data-look");
  await expect(challenges).toHaveCount(2);
  await expect(ownerPage.locator("[data-winniebert]").first()).toBeVisible();
  await expect(challenges.locator("[data-face]")).toHaveCount(2);

  // Minimal, at once and without a reload: neither is rendered.
  await pickLook(ownerPage, "Minimal");
  await expect(html).toHaveAttribute("data-look", "minimal");
  await expect((await openSettingsPopover(ownerPage)).getByRole("radio", { name: "Minimal" })).toBeChecked();
  await expect(ownerPage.locator("[data-winniebert]")).toHaveCount(0);
  await expect(challenges.locator("[data-face]")).toHaveCount(0);
  // The Challenges and their functions stay.
  await expect(challenges).toHaveCount(2);
  await expect(challenges.first().getByRole("button", { name: /^Start/ })).toBeVisible();
  // The plain font and the system's cursor
  await expect(ownerPage.locator("body")).toHaveCSS("font-family", /^Lexend,/);
  await expect(challenges.first()).not.toHaveCSS("cursor", /cursor-/);

  // Saved on the account: the next load is Minimal from the server on, with the cookie mirroring it.
  expect(await servedMinimal(ownerPage, "/")).toBe(true);
  await ownerPage.reload();
  await expect(html).toHaveAttribute("data-look", "minimal");
  await expect(challenges).toHaveCount(2);
  await expect(ownerPage.locator("[data-winniebert]")).toHaveCount(0);
  await expect(challenges.locator("[data-face]")).toHaveCount(0);
  const cookies = await ownerPage.context().cookies();
  expect(cookies.find(cookie => cookie.name === LOOK_COOKIE)?.value).toBe("minimal");

  // And back: Kawaii brings both back at once.
  await pickLook(ownerPage, "Kawaii");
  await expect(html).not.toHaveAttribute("data-look");
  await expect(ownerPage.locator("[data-winniebert]").first()).toBeVisible();
  await expect(challenges.locator("[data-face]")).toHaveCount(2);
});

test("with the Preference on Minimal, the Landing still shows Winniebert, and its cog says the page stays Kawaii", async ({ ownerPage }) => {
  expect((await ownerPage.request.put("/api/user/look", {
    data: { look: "minimal" },
  })).ok()).toBe(true);
  expect(await servedMinimal(ownerPage, "/home")).toBe(false);
  await visit(ownerPage, "/home");
  await expect(ownerPage.locator("html")).not.toHaveAttribute("data-look");
  await expect(ownerPage.locator("[data-winniebert]").first()).toBeVisible();

  // The cog has the Look, Minimal chosen, with its ⓘ tied to it (#796); a choice is saved and the page does not change.
  const popover = await openSettingsPopover(ownerPage);
  const looks = popover.getByRole("radiogroup", { name: "Look" });
  await expect(looks.getByRole("radio", { name: "Minimal" })).toBeChecked();
  await expect(looks).toHaveAccessibleDescription("The Look applies inside the app. This page stays Kawaii.");
  await pickLook(ownerPage, "Kawaii");
  await expect(looks.getByRole("radio", { name: "Kawaii" })).toBeChecked();
  await pickLook(ownerPage, "Minimal");
  await expect(looks.getByRole("radio", { name: "Minimal" })).toBeChecked();
  await expect(ownerPage.locator("html")).not.toHaveAttribute("data-look");
  await expect(ownerPage.locator("[data-winniebert]").first()).toBeVisible();
  // The Workspace takes it.
  expect(await servedMinimal(ownerPage, "/")).toBe(true);
});

test("signed out, Minimal kept in the browser leaves the Landing Kawaii", async ({ page, baseURL }) => {
  await page.context().addCookies([
    { name: LOOK_COOKIE, value: "minimal", url: baseURL! },
  ]);
  await visit(page, "/");
  await expect(page.locator("html")).not.toHaveAttribute("data-look");
  await expect(page.locator("[data-winniebert]").first()).toBeVisible();
});
