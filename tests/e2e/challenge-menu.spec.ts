import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { expectAnswered } from "./support/rows";

// The Challenge's overflow menu in the built app (#418): Reset timer, Remove counter and Duplicate, each against the
// server. The menu's words, its focus and the look are pinned in its stories; the Challenge Quota's toast in the unit test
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
  await visit(ownerPage, "/");
  const names = ownerPage.locator("li [data-name]");
  await expect(names).toHaveText(["Celeste", "Cuphead", "Hades"]);

  await ownerPage.getByRole("button", { name: "Start, Cuphead" }).click();
  await expectAnswered(ownerPage.getByRole("button", { name: "Pause, Cuphead" }));

  const trigger = ownerPage.getByRole("button", { name: "More options for Cuphead" });
  const timer = ownerPage.getByRole("timer", { name: "Challenge Timer, Cuphead" });

  // Reset timer stops the Challenge Timer and sets it to zero: the row reads as never started, and stays so on reload.
  await trigger.click();
  await ownerPage.getByRole("menuitem", { name: "Reset timer" }).click();
  await expect(ownerPage.getByRole("menu")).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(timer).toHaveText(NEVER_STARTED);
  await expect(ownerPage.getByRole("button", { name: "Start, Cuphead" })).toBeEnabled();
  await visit(ownerPage, "/");
  await expect(timer).toHaveText(NEVER_STARTED);
  await expect(ownerPage.getByRole("button", { name: "Start, Cuphead" })).toBeEnabled();

  // Remove counter acts at once.
  await expect(ownerPage.getByRole("button", { name: "Increase Cuphead" })).toBeVisible();
  await trigger.click();
  await ownerPage.getByRole("menuitem", { name: "Remove counter" }).click();
  await expect(ownerPage.getByRole("button", { name: "Increase Cuphead" })).toHaveCount(0);
  await trigger.click();
  await expect(ownerPage.getByRole("menuitem", { name: "Add counter" })).toBeVisible();
  await ownerPage.keyboard.press("Escape");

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
