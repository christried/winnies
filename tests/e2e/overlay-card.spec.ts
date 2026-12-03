import type { Page } from "@playwright/test";
import { MAX_CHALLENGE_TEXT_LENGTH } from "../../shared/constants";
import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { saveToAccount } from "./support/preference";
import { seedSpeedrunWinnie } from "./support/winnies";

// The Overlay's corner card (#447, #184): where it sits on a 1920 × 1080 browser source, its light look whatever the
// Preference, its entrance on load (B07) from the on-load pose (#169), and the empty Winnie. The look of each frame is
// the stories' (`stories/overlay/`); this spec drives the real page.

const SOURCE = { width: 1920, height: 1080 };
/** The handoff's `--overlay-card-w` and `--overlay-safe`. */
const CARD_WIDTH = 660;
const SAFE = 48;

/** The card's box, positioned by the page; its inner card is what moves. */
function cardBox(page: Page) {
  return page.locator("[data-overlay-card]");
}

/** The card that enters (`data-pose`), whose keyframes `recordEntrance` keeps. */
function movingCard(page: Page) {
  return page.locator("[data-pose=\"card-enter\"]");
}

/**
 * Keeps the keyframes of every animation the engine starts on the entering card, from before the page's first script.
 * @param page the page to watch
 */
async function recordEntrance(page: Page) {
  await page.addInitScript(() => {
    const state = window as unknown as { __entrances: string[] };
    state.__entrances = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (this: Element, keyframes, options) {
      if (this instanceof HTMLElement && this.dataset.pose === "card-enter")
        state.__entrances.push(JSON.stringify(keyframes));
      return Reflect.apply(animate, this, [keyframes, options]) as Animation;
    };
  });
}

function entrances(page: Page) {
  return page.evaluate(() => (window as unknown as { __entrances: string[] }).__entrances);
}

test.use({ viewport: SOURCE });

test("the card sits light in the bottom-right corner of a transparent page, whatever the Preference's theme", async ({ ownerPage }) => {
  await ownerPage.setViewportSize(SOURCE);
  const winnie = await seedSpeedrunWinnie(ownerPage, "Corner test Winnie");
  await saveToAccount(ownerPage, { theme: "dark" });

  await visit(ownerPage, `/shared/${winnie.shareSlug}/overlay`);

  await expect(ownerPage.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await ownerPage.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  const box = await cardBox(ownerPage).boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBe(CARD_WIDTH);
  expect(box!.x + box!.width).toBe(SOURCE.width - SAFE);
  expect(box!.y + box!.height).toBe(SOURCE.height - SAFE);
  await expect(movingCard(ownerPage)).toBeInViewport({ ratio: 1 });
});

test("the card enters on load from below", async ({ page, ownerPage }) => {
  const winnie = await seedSpeedrunWinnie(ownerPage, "Entrance test Winnie");
  await recordEntrance(page);

  await visit(page, `/shared/${winnie.shareSlug}/overlay`);

  await expect.poll(() => entrances(page)).toEqual([
    expect.stringContaining("translateY(140%) rotate(4deg)"),
  ]);
  await expect(movingCard(page)).toBeInViewport({ ratio: 1 });
});

test("the card fades in on a device that asks for reduced motion, whatever the Preference says", async ({ page, ownerPage }) => {
  const winnie = await seedSpeedrunWinnie(ownerPage, "Entrance test Winnie");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await recordEntrance(page);

  await visit(page, `/shared/${winnie.shareSlug}/overlay`);

  await expect.poll(() => entrances(page)).toEqual([
    JSON.stringify([
      { opacity: 0 },
      { opacity: 1 },
    ]),
  ]);
  await expect(movingCard(page)).toBeInViewport({ ratio: 1 });
});

test("with scripts off the card starts from its pose and is in view once the pose's safety timeout has dropped it", async ({ browser, ownerPage, baseURL }) => {
  const winnie = await seedSpeedrunWinnie(ownerPage, "No script Winnie");
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: SOURCE, baseURL });
  const page = await context.newPage();

  await page.goto(`/shared/${winnie.shareSlug}/overlay`);

  expect(await movingCard(page).evaluate(el => getComputedStyle(el).animationName)).toBe("winnies-pose-card-enter");
  await expect(movingCard(page)).toBeInViewport({ ratio: 1, timeout: 5000 });
  await context.close();
});

test("an 80-character game takes two lines and ends in an ellipsis", async ({ page, ownerPage }) => {
  const game = "The Legend of Zelda: Tears of the Kingdom, Master Mode Randomizer Edition, 100%".padEnd(MAX_CHALLENGE_TEXT_LENGTH, "!");
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Long test Winnie",
    challenges: [
      { game },
    ],
  });

  await visit(page, `/shared/${winnie.shareSlug}/overlay`);

  const text = page.getByRole("listitem").locator("[data-game]");
  await expect(text).toContainText(game);
  const lines = await text.evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      lines: Math.round(el.clientHeight / Number.parseFloat(style.lineHeight)),
      cut: el.scrollHeight > el.clientHeight,
      clamp: style.webkitLineClamp,
    };
  });
  expect(lines).toEqual({ lines: 2, cut: true, clamp: "2" });
});

test("an empty Winnie shows the card with Total 00:00 and \"No Challenges yet\"", async ({ page, ownerPage }) => {
  const winnie = await seedWinnie(ownerPage.request, { name: "Empty test Winnie" });

  await visit(page, `/shared/${winnie.shareSlug}/overlay`);

  await expect(page.getByRole("heading", { name: "Empty test Winnie" })).toBeVisible();
  await expect(page.getByText("No Challenges yet", { exact: true })).toBeVisible();
  await expect(page.getByRole("timer", { name: "Total Timer" }).locator("[data-digits]")).toHaveText("00:00");
  await expect(page.getByText("0 / 0 won", { exact: true })).toBeVisible();
});
