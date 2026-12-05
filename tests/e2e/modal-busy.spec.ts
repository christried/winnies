import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { hold } from "./support/hold";

// The modal's two rules a person would notice (#314, #186 decision 5): while its request is in flight it cannot be
// closed, and when it is idle every way of closing it hands the focus back to the button that opened it.

const NAME = "Kitty vs. the world";
/** A Winnie the Owner already has, so the nav offers Create Winnie. */
const OTHER = "Soulslike marathon";

test("a Winnie being deleted ignores Esc, a scrim click and Cancel, then closes when the request finishes", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: NAME,
    challenges: [
      { game: "Speedrun", spec: "Any%" },
    ],
  });

  // Hold the DELETE until the test lets it go; every other call to the route goes on as it was.
  let deletes = 0;
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await ownerPage.route("**/api/winnies/*", async (route) => {
    if (route.request().method() !== "DELETE") {
      await route.fallback();
      return;
    }
    deletes++;
    await gate;
    await route.continue();
  });

  await visit(ownerPage, "/");
  const winnie = ownerPage.getByRole("heading", { level: 1, name: NAME, exact: true });
  await expect(winnie).toBeVisible();

  await ownerPage.getByRole("button", { name: "More Winnie options" }).click();
  await ownerPage.getByRole("menuitem", { name: "Delete Winnie" }).click();

  const dialog = ownerPage.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: `Delete ${NAME}?` })).toBeVisible();
  await hold(dialog.getByRole("button", { name: "Delete Winnie" }));

  const busy = dialog.getByRole("button", { name: "Deleting…" });
  await expect(busy).toBeVisible();
  await expect(busy).toHaveAttribute("aria-busy", "true");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Close" })).toBeDisabled();

  // Twice: a browser lets a second Esc close a dialog whose page refused the first.
  await ownerPage.keyboard.press("Escape");
  await ownerPage.keyboard.press("Escape");
  // The scrim is everything outside the card.
  await ownerPage.mouse.click(5, 5);
  // A negative cannot be awaited. The leave is 160 ms, so after this a modal that was going to close has closed.
  await ownerPage.waitForTimeout(600);
  await expect(dialog).toBeVisible();
  expect(deletes).toBe(1);

  release();
  await expect(dialog).toBeHidden();
  await expect(winnie).toHaveCount(0);
});

test("Esc, a scrim click and Cancel close an idle Create Winnie modal and focus goes back to the button that opened it", async ({ ownerPage }) => {
  // With no Winnie the nav has no Create Winnie: the welcome is where the first one is made (#399).
  await seedWinnie(ownerPage.request, { name: OTHER });
  await visit(ownerPage, "/");
  const trigger = ownerPage.getByRole("button", { name: "Create Winnie" });
  const dialog = ownerPage.getByRole("dialog");

  const closers = [
    () => ownerPage.keyboard.press("Escape"),
    () => ownerPage.mouse.click(5, 5),
    () => dialog.getByRole("button", { name: "Cancel" }).click(),
  ];
  for (const close of closers) {
    await trigger.click();
    await expect(dialog.getByRole("heading", { name: "Create Winnie" })).toBeVisible();
    await expect(dialog.getByRole("textbox", { name: "Winnie name" })).toBeFocused();

    await close();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  }
});

test("a Winnie being created locks the field and ignores Esc, a scrim click and Cancel, then closes when the request finishes", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, { name: OTHER });
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await ownerPage.route("**/api/winnies", async (route) => {
    if (route.request().method() !== "POST") {
      await route.fallback();
      return;
    }
    await gate;
    await route.continue();
  });

  await visit(ownerPage, "/");
  await ownerPage.getByRole("button", { name: "Create Winnie" }).click();
  const dialog = ownerPage.getByRole("dialog", { name: "Create Winnie" });
  const field = dialog.getByRole("textbox", { name: "Winnie name" });
  await field.fill(NAME);
  await field.press("Enter");

  const busy = dialog.getByRole("button", { name: "Creating…" });
  await expect(busy).toHaveAttribute("aria-busy", "true");
  await expect(field).toHaveAttribute("readonly", "");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Close" })).toBeDisabled();

  await ownerPage.keyboard.press("Escape");
  await ownerPage.keyboard.press("Escape");
  await ownerPage.mouse.click(5, 5);
  // A negative cannot be awaited: see the delete's test.
  await ownerPage.waitForTimeout(600);
  await expect(dialog).toBeVisible();

  release();
  await expect(dialog).toBeHidden();
  await expect(ownerPage.getByRole("heading", { level: 1, name: NAME, exact: true })).toBeVisible();
});
