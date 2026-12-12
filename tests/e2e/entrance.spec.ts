import type { Browser, Page } from "@playwright/test";
import type { SignedInOwner } from "../support/owner";
import { seedWinnie } from "../support/owner-api";
import { sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { navigateInBrowser } from "./support/navigate";

// The entrance of the Changelog, the Profile, the Shared View and the Workspace (#729, spec #763 stories 27 to 33): the
// Landing's (#650), once per page load and page. Every part ends at rest, and under reduced motion it is there at once.
// The Workspace brings in only its summary and the rows in view at first paint, and nothing on a Winnie switch or a
// later visit. How it looks and moves is the stories' and Chris's on staging; the once-per-page-load rule is a unit test
// (`app/utils/motion/entrance.test.ts`).

/** The first keyframe of each way a part comes in (`m.landingEnter`), which tells an entrance from any other motion. */
const ENTRANCE_FROM = [
  "translateY(-120px)",
  "translateY(64px)",
  "translateX(-120px)",
  "translateX(120px)",
  "translateX(70%)",
];

/**
 * Notes every entrance that starts on the page from its first script on: the row's id for a row, `summary` for the
 * Winnie's summary, otherwise the part's tag.
 * @param page the page, before it loads
 */
async function recordEntrances(page: Page) {
  await page.addInitScript((from) => {
    const w = window as unknown as { __entrances: string[] };
    w.__entrances = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (this: Element, keyframes, options) {
      const first = Array.isArray(keyframes)
        ? keyframes[0]
        : undefined;
      const transform = typeof first?.transform === "string"
        ? first.transform
        : "";
      if (this.hasAttribute("data-entrance") && from.some(f => transform.startsWith(f))) {
        w.__entrances.push(this.closest("[data-row]")?.getAttribute("data-row")
          ?? (this.matches("[data-hero]")
            ? "summary"
            : this.tagName.toLowerCase()));
      }
      return animate.call(this, keyframes, options);
    };
  }, ENTRANCE_FROM);
}

/**
 * The entrances started so far.
 * @param page the page
 * @returns what `recordEntrances` noted
 */
function entrances(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as unknown as { __entrances: string[] }).__entrances);
}

/**
 * The parts that are not at rest: still waiting out of sight, moving, or not fully shown.
 * @param page the page
 * @returns a short description of each, empty when every part stands at rest
 */
function notAtRest(page: Page): Promise<string[]> {
  return page.evaluate(() => [
    ...document.querySelectorAll<HTMLElement>("[data-entrance]"),
  ].filter(el => el.hasAttribute("data-entrance-wait")
    || el.getAnimations().some(a => a.playState === "running")
    || getComputedStyle(el).opacity !== "1").map(el => `${el.tagName} ${el.textContent?.trim().slice(0, 30)}`));
}

/**
 * Scrolls down the whole page and back, a step at a time, so every part comes into view.
 * @param page the page
 */
async function scrollThrough(page: Page) {
  await page.evaluate(async () => {
    const step = () => new Promise(resolve => setTimeout(resolve, 60));
    for (let y = 0; y < document.documentElement.scrollHeight; y += 250) {
      window.scrollTo({ top: y, behavior: "instant" });
      await step();
    }
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
    await step();
  });
}

/**
 * A page of its own that holds the Owner's session, under the browser's reduced motion.
 * @param browser the browser
 * @param owner the Owner
 * @param clientAddress the test's client address header
 * @param baseURL the server under test
 * @returns the page
 */
async function reducedOwnerPage(browser: Browser, owner: SignedInOwner, clientAddress: Record<string, string>, baseURL: string | undefined): Promise<Page> {
  const context = await browser.newContext({ reducedMotion: "reduce", extraHTTPHeaders: clientAddress, baseURL });
  await context.addCookies(owner.cookies);
  return context.newPage();
}

test("the Changelog's parts come in, and every one ends at rest", async ({ page }) => {
  await recordEntrances(page);
  await visit(page, "/changelog");
  await scrollThrough(page);
  await expect.poll(() => notAtRest(page)).toEqual([]);
  expect((await entrances(page)).length).toBeGreaterThan(0);
});

test("the Profile's parts come in, and every one ends at rest", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, { name: "On the Profile" });
  await recordEntrances(ownerPage);
  await visit(ownerPage, "/profile");
  await scrollThrough(ownerPage);
  await expect.poll(() => notAtRest(ownerPage)).toEqual([]);
  expect((await entrances(ownerPage)).length).toBeGreaterThan(0);
});

test("the Shared View's parts come in, and every one ends at rest", async ({ page, ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Watched",
    challenges: [
      { game: "Celeste" },
      { game: "Hades" },
    ],
  });
  await recordEntrances(page);
  await visit(page, sharePath(winnie));
  await scrollThrough(page);
  await expect.poll(() => notAtRest(page)).toEqual([]);
  expect(await entrances(page)).toEqual(expect.arrayContaining(winnie.challengeIds));
});

test("the Workspace brings in its summary and the rows in view, once per page load, and never on a switch", async ({ ownerPage }) => {
  test.setTimeout(90_000);
  const other = await seedWinnie(ownerPage.request, {
    name: "Other",
    challenges: [
      { game: "Tunic" },
    ],
  });
  // Newest, so the Workspace opens on it: far more rows than a screen holds.
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Long list",
    challenges: Array.from({ length: 20 }, (_, i) => ({ game: `Game ${i + 1}` })),
  });
  await recordEntrances(ownerPage);
  await visit(ownerPage, "/");
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Long list", exact: true })).toBeVisible();
  await expect.poll(() => notAtRest(ownerPage)).toEqual([]);

  const first = await entrances(ownerPage);
  expect(first[0]).toBe("summary");
  expect(first).toContain(winnie.challengeIds[0]);
  // The last row, far below the first screen, stood at rest and never came in, not even when scrolled to.
  const last = winnie.challengeIds.at(-1)!;
  expect(first).not.toContain(last);
  await scrollThrough(ownerPage);
  await expect.poll(() => notAtRest(ownerPage)).toEqual([]);
  expect(await entrances(ownerPage)).toEqual(first);

  // A Winnie switch shows the other at once.
  await ownerPage.getByRole("button", { name: /^Switch Winnie, / }).click();
  await ownerPage.getByRole("menu").getByRole("menuitem", { name: /Other/ }).click();
  await expect(ownerPage.locator(`[data-row="${other.challengeIds[0]}"]`)).toBeVisible();
  // And a later visit in the same page load.
  await navigateInBrowser(ownerPage, "/profile");
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Profile" })).toBeVisible();
  await navigateInBrowser(ownerPage, "/");
  await expect(ownerPage.locator(`[data-row="${other.challengeIds[0]}"]`)).toBeVisible();
  await expect.poll(() => notAtRest(ownerPage)).toEqual([]);
  expect((await entrances(ownerPage)).filter(e => e === "summary" || e === other.challengeIds[0] || winnie.challengeIds.includes(e))).toEqual(first);
});

test("under reduced motion every part of every page is there at once", async ({ browser, owner, clientAddress, baseURL }) => {
  const reduced = await reducedOwnerPage(browser, owner, clientAddress, baseURL);
  const winnie = await seedWinnie(reduced.request, {
    name: "Calm",
    challenges: [
      { game: "Celeste" },
    ],
  });
  await recordEntrances(reduced);
  for (const path of [
    "/",
    "/profile",
    "/changelog",
    sharePath(winnie),
  ]) {
    await visit(reduced, path);
    await expect(reduced.locator("[data-entrance]").first()).toBeAttached();
    expect(await notAtRest(reduced), path).toEqual([]);
  }
  expect(await entrances(reduced)).toEqual([]);
  await reduced.context().close();
});
