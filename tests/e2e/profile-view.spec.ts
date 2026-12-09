import { ownerRequest, seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// The Profile's sort and filter chips (#725, spec #165 stories 108 to 116) live in the address: a reload and Back keep
// them, and nothing else stores them.

test("a filter and a sort on the Profile survive a reload, and Back undoes them one by one", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, { name: "Made first" });
  const played = await seedWinnie(ownerPage.request, {
    name: "Made second",
    challenges: [
      { game: "Celeste" },
    ],
  });
  await seedWinnie(ownerPage.request, { name: "Made third" });
  // The second one is Running, which a Winnie with an Open Challenge can be: played now, so first in today's order.
  await ownerRequest(ownerPage.request, "POST", `/api/winnies/${played.id}/timer`, { action: "start" });

  await visit(ownerPage, "/profile");
  const part = ownerPage.getByRole("region", { name: "Your Winnies" });
  const names = part.locator("[data-profile-winnie] h3");
  await expect(names).toHaveText(["Made second", "Made third", "Made first"]);

  // Not started only: the two never played, newest created first.
  await part.getByRole("button", { name: "Not started" }).click();
  await expect(names).toHaveText(["Made third", "Made first"]);
  await expect(part.getByText("2 of 3 shown")).toBeVisible();

  // Created, oldest first.
  await part.getByRole("button", { name: "Sort: Last played, newest first" }).click();
  await ownerPage.getByRole("menuitemradio", { name: "Created, oldest first" }).click();
  await expect(names).toHaveText(["Made first", "Made third"]);
  await expect(ownerPage).toHaveURL(/[?&]sort=created-oldest/);
  await expect(ownerPage).toHaveURL(/[?&]state=not-started/);

  await ownerPage.reload();
  await expect(names).toHaveText(["Made first", "Made third"]);
  await expect(part.getByRole("button", { name: "Not started" })).toHaveAttribute("aria-pressed", "true");
  await expect(part.getByRole("button", { name: "Sort: Created, oldest first" })).toBeVisible();

  // Each change was a history entry: Back takes the sort back, then the chip.
  await ownerPage.goBack();
  await expect(names).toHaveText(["Made third", "Made first"]);
  await ownerPage.goBack();
  await expect(names).toHaveText(["Made second", "Made third", "Made first"]);
  await expect(part.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
});

test("an address with a sort or a state the Profile doesn't know shows the default", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, { name: "Older" });
  await seedWinnie(ownerPage.request, { name: "Newer" });

  await visit(ownerPage, "/profile?sort=name&state=sleeping");
  const part = ownerPage.getByRole("region", { name: "Your Winnies" });
  await expect(part.locator("[data-profile-winnie] h3")).toHaveText(["Newer", "Older"]);
  await expect(part.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
  await expect(part.getByRole("button", { name: "Sort: Last played, newest first" })).toBeVisible();
});
