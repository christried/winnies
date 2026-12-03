import type { Page } from "@playwright/test";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// The Winnie switch (#428, frame 01): the skeleton of the summary and the rows shows only while a switch takes longer than
// 200 ms, and never on the first load, which the server renders with its data.

const SHOWN = "Soulslike marathon";
const OTHER = "Cozy Sunday";
const LOADING = "Loading your Winnie";

/**
 * Seeds two Winnies and opens the Workspace on the first, whatever the server picks by itself.
 * @param page the Owner's page
 * @returns the id of the Winnie the switch goes to
 */
async function twoWinnies(page: Page): Promise<string> {
  const other = await seedWinnie(page.request, {
    name: OTHER,
    challenges: [
      { game: "Stardew Valley" },
      { game: "Tunic" },
    ],
  });
  // Without a selection, the Workspace opens with the newest Winnie.
  await seedWinnie(page.request, {
    name: SHOWN,
    challenges: [
      { game: "Elden Ring" },
    ],
  });
  await visit(page, "/");
  await expect(page.getByRole("heading", { level: 1, name: SHOWN, exact: true })).toBeVisible();
  return other.id;
}

/**
 * Picks a Winnie in the nav's picker.
 * @param page the Owner's page
 * @param name the Winnie to pick
 */
async function pick(page: Page, name: string) {
  await page.getByRole("button", { name: /^Switch Winnie, / }).click();
  await page.getByRole("menu").getByRole("menuitem", {
    name: new RegExp(name),
  }).click();
}

/**
 * Notes, from now on, whether the skeleton ever appears on the page.
 * @param page the Owner's page
 * @returns whether it appeared
 */
async function watchForSkeleton(page: Page): Promise<() => Promise<boolean>> {
  await page.evaluate((label) => {
    const w = window as unknown as { sawSkeleton: boolean };
    w.sawSkeleton = false;
    new MutationObserver(() => {
      if (document.querySelector(`[aria-label="${label}"]`))
        w.sawSkeleton = true;
    }).observe(document.body, { childList: true, subtree: true });
  }, LOADING);
  return () => page.evaluate(() => (window as unknown as { sawSkeleton: boolean }).sawSkeleton);
}

test("a switch slower than 200 ms shows the skeleton until the Winnie is there", async ({ ownerPage }) => {
  const otherId = await twoWinnies(ownerPage);
  let release!: () => void;
  const held = new Promise<void>(resolve => (release = resolve));
  await ownerPage.route(`**/api/winnies/${otherId}`, async (route) => {
    if (route.request().method() !== "GET")
      return route.fallback();
    await held;
    await route.continue();
  });

  await pick(ownerPage, OTHER);

  const skeleton = ownerPage.getByLabel(LOADING);
  await expect(skeleton).toBeVisible();
  await expect(skeleton).toHaveAttribute("aria-busy", "true");
  await expect(ownerPage.getByRole("heading", { level: 1, name: SHOWN, exact: true })).toBeHidden();

  release();

  await expect(ownerPage.getByRole("heading", { level: 1, name: OTHER, exact: true })).toBeVisible();
  await expect(skeleton).toHaveCount(0);
  await expect(ownerPage.getByText("Stardew Valley", { exact: true })).toBeVisible();
  await expect(ownerPage.getByText("0 / 2 won · 0%")).toBeVisible();
});

test("a fast switch shows no skeleton", async ({ ownerPage }) => {
  const otherId = await twoWinnies(ownerPage);
  // The answer is ready before the pick, so the switch is as fast as the page can take it.
  const answer = await ownerRequest(ownerPage.request, "GET", `/api/winnies/${otherId}`);
  await ownerPage.route(`**/api/winnies/${otherId}`, route => route.request().method() === "GET"
    ? route.fulfill({ json: answer })
    : route.fallback());
  const sawSkeleton = await watchForSkeleton(ownerPage);

  await pick(ownerPage, OTHER);

  await expect(ownerPage.getByRole("heading", { level: 1, name: OTHER, exact: true })).toBeVisible();
  await expect(ownerPage.getByText("Stardew Valley", { exact: true })).toBeVisible();
  expect(await sawSkeleton()).toBe(false);
});

test("the first load is served with its Winnie and shows no skeleton", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: SHOWN,
    challenges: [
      { game: "Elden Ring" },
    ],
  });

  const html = await ownerPage.request.get("/").then(response => response.text());
  expect(html).toContain(SHOWN);
  expect(html).toContain("Elden Ring");
  expect(html).not.toContain(LOADING);

  await visit(ownerPage, "/");
  await expect(ownerPage.getByRole("heading", { level: 1, name: SHOWN, exact: true })).toBeVisible();
  await expect(ownerPage.getByLabel(LOADING)).toHaveCount(0);
});
