import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { entranceInView } from "./support/entrance";
import { answered, expectAnswered } from "./support/rows";

// The Challenge's overflow menu in the built app (#418): Reset timer, Remove counter and Duplicate, each against the
// server. The menu's words, its focus and the look are pinned in its component tests; the Challenge Quota's toast in the unit test
// of its sentence (`app/utils/duplicate-challenge.test.ts`).

// The digits, then what a screen reader hears of them.
const NEVER_STARTED = /^00:00.*, not started$/;

test("the Challenge menu resets a running Challenge Timer, removes a Counter and duplicates a Challenge below itself", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Menu test Winnie",
    challenges: [
      { game: "Celeste" },
      { game: "Cuphead", spec: "Expert", target: 19 },
      { game: "Hades" },
    ],
  });
  // A window the whole Workspace fits in, the copy's row too: a click that has to try again scrolls its target into
  // view, and on a page that scrolls the open menu moves with its trigger under the press, which then lands on another
  // item or none.
  await ownerPage.setViewportSize({ width: 1280, height: 1100 });
  await visit(ownerPage, "/");
  const names = ownerPage.locator("li [data-name]");
  await expect(names).toHaveText(["Celeste", "Cuphead", "Hades"]);
  expect(await ownerPage.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(false);

  await ownerPage.getByRole("button", { name: "Start, Cuphead" }).click();
  await expectAnswered(ownerPage.getByRole("button", { name: "Pause, Cuphead" }));

  const trigger = ownerPage.getByRole("button", { name: "More options for Cuphead" });
  const timer = ownerPage.getByRole("timer", { name: "Challenge Timer, Cuphead" });

  // Reset timer stops the Challenge Timer and sets it to zero: the row reads as never started, and stays so on reload.
  // It shows before the server answered (#522), so the reload waits for the answer.
  await trigger.click();
  const reset = answered(ownerPage, "resetTimer");
  await ownerPage.getByRole("menuitem", { name: "Reset timer" }).click();
  await expect(ownerPage.getByRole("menu")).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(timer).toHaveText(NEVER_STARTED);
  await expect(ownerPage.getByRole("button", { name: "Start, Cuphead" })).toBeEnabled();
  await reset;
  await visit(ownerPage, "/");
  await expect(timer).toHaveText(NEVER_STARTED);
  await expect(ownerPage.getByRole("button", { name: "Start, Cuphead" })).toBeEnabled();

  // Remove counter acts at once, before the server answered (#522). Duplicate copies what the server holds, so it waits
  // for the answer.
  await expect(ownerPage.getByRole("button", { name: "Increase Cuphead" })).toBeVisible();
  await trigger.click();
  const removed = answered(ownerPage, "removeCounter");
  await ownerPage.getByRole("menuitem", { name: "Remove counter" }).click();
  await expect(ownerPage.getByRole("button", { name: "Increase Cuphead" })).toHaveCount(0);
  await trigger.click();
  await expect(ownerPage.getByRole("menuitem", { name: "Add counter" })).toBeVisible();
  await ownerPage.keyboard.press("Escape");
  expect((await removed).ok()).toBe(true);

  // Duplicate puts a fresh copy directly below the original, here and after a reload.
  await trigger.click();
  await ownerPage.getByRole("menuitem", { name: "Duplicate" }).click();
  await expect(names).toHaveText([
    "Celeste",
    "Cuphead",
    "Cuphead",
    "Hades",
  ]);
  await visit(ownerPage, "/");
  await expect(names).toHaveText([
    "Celeste",
    "Cuphead",
    "Cuphead",
    "Hades",
  ]);
});

// The menu keeps the side it opened on until it closes (#501): the pointer that moves from the trigger into the menu
// leaves the row's hover behind, and neither the row nor the menu may move under it. Near the window's bottom the menu
// still opens above its row.
test("the Challenge menu stays where it opened and its row holds its hover pose until it closes", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Menu place Winnie",
    challenges: [
      "Celeste",
      "Cuphead",
      "Hades",
      "Hollow Knight",
      "Ori",
      "Tunic",
    ].map(game => ({ game })),
  });
  await ownerPage.setViewportSize({ width: 1280, height: 900 });
  await visit(ownerPage, "/");
  // The entrance (#729) has played: a part still coming in is moved and scaled.
  await entranceInView(ownerPage);

  const row = (game: string) => ownerPage.locator("li", {
    has: ownerPage.locator("[data-name]", { hasText: game }),
  })
    .locator("[data-mid] > div");
  const tilt = (game: string) => row(game).evaluate(el => getComputedStyle(el).rotate);
  const menu = ownerPage.getByRole("menu");
  // Where the menu is once R04 and the row's lift have played: its box once every animation on the page that ends has
  // ended. Not two equal reads some time apart: on a busy machine no frame may be drawn between them, and the box of a
  // half-grown menu passes for its rest.
  const settledBox = async () => {
    await ownerPage.evaluate(async () => {
      // Two frames first, so a transition the last move started is among the animations.
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await Promise.all(document.getAnimations()
        .filter(animation => animation.effect?.getComputedTiming().endTime !== Infinity)
        .map(animation => animation.finished.catch(() => {})));
    });
    return (await menu.boundingBox())!;
  };

  // A row in the middle of the window: the menu opens below it.
  const trigger = ownerPage.getByRole("button", { name: "More options for Hades" });
  await trigger.evaluate(el => el.scrollIntoView({ block: "center" }));
  await trigger.click();
  await expect(menu).toBeVisible();
  await expect.poll(() => tilt("Hades")).not.toBe("none");
  const opened = await settledBox();
  const anchor = (await trigger.boundingBox())!;
  expect(opened.y).toBeGreaterThan(anchor.y + anchor.height);

  // The pointer leaves the trigger and crosses the gap into the menu: the menu stays where it opened, and the row
  // keeps its pose all the way.
  const item = (await ownerPage.getByRole("menuitem", { name: "Duplicate" }).boundingBox())!;
  await ownerPage.mouse.move(item.x + item.width / 2, item.y + item.height / 2, { steps: 12 });
  const moved = await settledBox();
  expect(moved.x).toBeCloseTo(opened.x, 0);
  expect(moved.y).toBeCloseTo(opened.y, 0);
  expect(await tilt("Hades")).not.toBe("none");

  // The pointer goes away while the menu is open: the row still holds its pose. Closed, it comes back to rest.
  await ownerPage.mouse.move(2, 2);
  await ownerPage.waitForTimeout(400);
  expect(await tilt("Hades")).not.toBe("none");
  await expect(menu).toBeVisible();
  await ownerPage.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect.poll(() => tilt("Hades")).toBe("none");

  // No room below the last row: its menu opens above it.
  const last = ownerPage.getByRole("button", { name: "More options for Tunic" });
  await ownerPage.setViewportSize({ width: 1280, height: 600 });
  await last.evaluate((el) => {
    const box = el.getBoundingClientRect();
    window.scrollBy(0, box.bottom - (window.innerHeight - 40));
  });
  await last.click();
  await expect(menu).toBeVisible();
  const above = await settledBox();
  const lastBox = (await last.boundingBox())!;
  expect(above.y + above.height).toBeLessThan(lastBox.y);
});
