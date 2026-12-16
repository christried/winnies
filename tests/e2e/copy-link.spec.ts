import { sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { seedSpeedrunWinnie } from "./support/winnies";

// Copy link on the Shared View in the built app (#442, frames 17f and 17g, R31): the header's button puts the Share Link
// on the clipboard and reads "Copied!" for 2 s without a toast; a clipboard that refuses leaves the link selected in a
// field beside the button and shows the sticky error toast. The default `page` is a signed-out Viewer; the Owner only
// seeds the Winnie. The button's motion and the pictures are pinned by `tests/components/shared/frames.test.ts`.

const NAME = "Copy link test Winnie";

test("Copy link puts the Share Link on the clipboard and reads Copied! for 2 s", async ({ page, ownerPage }) => {
  const winnie = await seedSpeedrunWinnie(ownerPage, NAME);
  await visit(page, sharePath(winnie));
  const origin = new URL(page.url()).origin;
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin });

  const header = page.getByRole("banner");
  await header.getByRole("button", { name: "Copy link" }).click();

  await expect(header.getByRole("button", { name: "Copied!" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${origin}${sharePath(winnie)}`);
  // "Copied!" in place is the whole answer: no toast, and no field with the link.
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.locator("[data-share-link]")).toHaveCount(0);

  // It goes back on its own, 2 s after the press.
  await expect(header.getByRole("button", { name: "Copy link" })).toBeVisible({ timeout: 5_000 });
});

test("a clipboard that refuses leaves the link selected, with a sticky error toast", async ({ page, ownerPage }) => {
  const winnie = await seedSpeedrunWinnie(ownerPage, NAME);
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await visit(page, sharePath(winnie));
  const link = `${new URL(page.url()).origin}${sharePath(winnie)}`;

  await page.getByRole("banner").getByRole("button", { name: "Copy link" }).click();

  // The test browser runs on Linux or Windows: the key is Ctrl+C.
  const message = "Couldn’t copy. The link is selected: press ⌘C or Ctrl+C.";
  await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();
  await expect(page.locator("[data-share-link]")).toHaveText(link, { useInnerText: true });
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(link);
  // The button did not turn into "Copied!".
  await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible();

  // Sticky: the toast is still there after a success toast's time.
  await page.waitForTimeout(5_000);
  await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();
});
