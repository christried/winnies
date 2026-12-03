import { randomUUID } from "node:crypto";
import { seedWinnie } from "../support/owner-api";
import { expect, test } from "./fixtures";
import { servedHtml, servedMeta } from "./support/served-html";

// Text tags (#469, #189, spec #456): what an unfurler reads in the served HTML of each page, before any script runs.
// The pages a Share Link opens are kept out of search; the Landing and the Changelog are not. Each page is asked for
// with a query string, which `og:url` leaves off.

/**
 * The tags an unfurler reads.
 * @param html the served HTML
 * @returns the `og:` tags and `robots`
 */
function tagsOf(html: string) {
  return {
    title: servedMeta(html, "og:title"),
    description: servedMeta(html, "og:description"),
    siteName: servedMeta(html, "og:site_name"),
    url: servedMeta(html, "og:url"),
    robots: servedMeta(html, "robots"),
  };
}

test("the Landing carries its tags and no noindex", async ({ page, baseURL }) => {
  const tags = tagsOf(await servedHtml(page, "/?from=chat"));

  expect(tags).toEqual({
    title: "Winnies",
    description: "Challenge runs, but make it a party.",
    siteName: "Winnies",
    url: new URL("/", baseURL).href,
    robots: undefined,
  });
});

test("the Changelog carries its tags and no noindex", async ({ page, baseURL }) => {
  const tags = tagsOf(await servedHtml(page, "/changelog?from=chat"));

  expect(tags).toEqual({
    title: "Changelog · Winnies",
    description: "What’s new in Winnies.",
    siteName: "Winnies",
    url: new URL("/changelog", baseURL).href,
    robots: undefined,
  });
});

test("a Shared View carries the Winnie's name and won count, and noindex", async ({ page, ownerPage, baseURL }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Text tags Winnie",
    challenges: [
      { game: "Speedrun" },
      { game: "Deathless" },
    ],
  });

  const tags = tagsOf(await servedHtml(page, `/shared/${winnie.shareSlug}?v=1`));

  expect(tags).toEqual({
    title: "Text tags Winnie",
    description: "0 / 2 Challenges won",
    siteName: "Winnies",
    url: new URL(`/shared/${winnie.shareSlug}`, baseURL).href,
    robots: "noindex, nofollow",
  });
});

test("an Overlay carries its title, no description, and noindex", async ({ page, ownerPage, baseURL }) => {
  const winnie = await seedWinnie(ownerPage.request, { name: "Text tags Overlay Winnie" });

  const tags = tagsOf(await servedHtml(page, `/shared/${winnie.shareSlug}/overlay?v=1`));

  expect(tags).toEqual({
    title: "Overlay · Winnies",
    description: undefined,
    siteName: "Winnies",
    url: new URL(`/shared/${winnie.shareSlug}/overlay`, baseURL).href,
    robots: "noindex, nofollow",
  });
});

test("a Gone link carries Gone's tags from the server, and noindex", async ({ page, baseURL }) => {
  const slug = randomUUID();

  const tags = tagsOf(await servedHtml(page, `/shared/${slug}?v=1`));

  expect(tags).toEqual({
    title: "This Winnie doesn’t exist.",
    description: "The link may have been deleted by its Owner.",
    siteName: "Winnies",
    url: new URL(`/shared/${slug}`, baseURL).href,
    robots: "noindex, nofollow",
  });
});
