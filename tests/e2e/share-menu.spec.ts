import { overlayPath, sharePath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";
import { seedSpeedrunWinnie } from "./support/winnies";

// The Share menu in the built app (#396): it shows the current Winnie's two addresses from the request's origin, Copy
// writes them to the clipboard and says so in the Workspace's live region, and a blocked clipboard selects the address
// and shows the sticky toast. The dialog's focus, Esc and look are pinned by `tests/components/shell/share-menu.test.ts`.

test("Copy puts the Shared View address on the clipboard and announces it", async ({ ownerPage }) => {
  const winnie = await seedSpeedrunWinnie(ownerPage, "Copy test Winnie");
  await visit(ownerPage, "/");
  const origin = new URL(ownerPage.url()).origin;
  await ownerPage.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  const view = `${origin}${sharePath(winnie)}`;

  const region = ownerPage.locator("[data-live-region]");
  await expect(region).toHaveAttribute("aria-live", "polite");

  await ownerPage.getByRole("button", { name: "Share", exact: true }).click();
  const dialog = ownerPage.getByRole("dialog", { name: "Share this Winnie" });
  // Each address in its field; a cut one is in its bubble too (#823), so the field is found by its hook.
  for (const [key, address] of [
    ["view", view],
    ["overlay", `${view}/overlay`],
  ]) {
    const field = dialog.locator(`[data-share-address=${key}]`);
    await expect(field).toBeVisible();
    await expect(field).toHaveText(address!);
  }
  const links = dialog.getByRole("link", { name: "Open in a new tab" });
  await expect(links.first()).toHaveAttribute("href", view);
  await expect(links.last()).toHaveAttribute("href", `${view}/overlay`);

  await dialog.getByRole("button", { name: "Copy" }).first().click();
  await expect(dialog.getByRole("button", { name: "Copied!" })).toBeVisible();
  await expect(region).toHaveText("Copied!");
  expect(await ownerPage.evaluate(() => navigator.clipboard.readText())).toBe(view);
  // "Copied!" in place is the whole answer: no toast (#187).
  await expect(ownerPage.getByRole("region", { name: "Notifications" }).getByRole("status")).toHaveCount(0);

  await ownerPage.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(ownerPage.getByRole("button", { name: "Share", exact: true })).toBeFocused();
});

test("a blocked clipboard selects the Overlay address and shows the sticky toast", async ({ ownerPage }) => {
  const winnie = await seedSpeedrunWinnie(ownerPage, "Copy test Winnie");
  await ownerPage.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await visit(ownerPage, "/");
  const overlay = `${new URL(ownerPage.url()).origin}${overlayPath(winnie)}`;

  await ownerPage.getByRole("button", { name: "Share", exact: true }).click();
  const dialog = ownerPage.getByRole("dialog", { name: "Share this Winnie" });
  await dialog.getByRole("button", { name: "Copy" }).last().click();

  // The test browser runs on Linux or Windows: the key is Ctrl+C.
  const message = "Couldn’t copy. The link is selected: press ⌘C or Ctrl+C.";
  await expect(ownerPage.getByRole("alert").filter({ hasText: message })).toBeVisible();
  expect(await ownerPage.evaluate(() => window.getSelection()?.toString())).toBe(overlay);
  // Said once: the toast is an alert, so the live region does not repeat it.
  await expect(ownerPage.locator("[data-live-region]")).toHaveText("");
});
