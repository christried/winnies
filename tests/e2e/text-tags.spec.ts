import { LANGUAGE_COOKIE } from "../../shared/constants";
import { LANDING_CARD_PATH, landingCardPath } from "../../shared/utils/preview-card";
import { seedWinnie } from "../support/owner-api";
import { servedMeta } from "../support/served-meta";
import { goneSharePath, overlayPath, sharePath } from "../support/share-address";
import { expect, test } from "./fixtures";
import { servedHtml } from "./support/served-html";

// Text tags (#469, #189, spec #456): what an unfurler reads in the served HTML of each page, before any script runs.
// The pages a Share Link opens, the Imprint and the Privacy Policy (#534) are kept out of search; the Landing and the
// Changelog are not. Each page is asked for with a query string, which `og:url` leaves off. The Landing, the Changelog
// and Gone name the Landing's Preview Card (#470, #189), a Shared View its own (#471); the Overlay and the legal pages
// name none. The Owner's Landing at `/home` (#533) carries no tags and no picture and is kept out of search: `/` stays
// the indexed Landing. That an address answers with the picture is the API test's (preview-card).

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
    image: servedMeta(html, "og:image"),
  };
}

/**
 * The tags that describe the picture, for a page that names one.
 * @param html the served HTML
 * @returns its size and type, and the card the link preview draws
 */
function pictureOf(html: string) {
  return {
    width: servedMeta(html, "og:image:width"),
    height: servedMeta(html, "og:image:height"),
    type: servedMeta(html, "og:image:type"),
    twitterCard: servedMeta(html, "twitter:card"),
  };
}

const CARD_PICTURE = {
  width: "1200",
  height: "630",
  type: "image/png",
  twitterCard: "summary_large_image",
};

test("the Landing carries its tags, the Landing's picture and no noindex", async ({ page, baseURL }) => {
  const html = await servedHtml(page, "/?from=chat");
  const tags = tagsOf(html);

  expect(tags).toEqual({
    title: "Winnies",
    description: "Challenge runs, but make it a party.",
    siteName: "Winnies",
    url: new URL("/", baseURL).href,
    robots: undefined,
    image: new URL(LANDING_CARD_PATH, baseURL).href,
  });
  expect(pictureOf(html)).toEqual(CARD_PICTURE);
});

test("the Changelog carries its tags, the Landing's picture and no noindex", async ({ page, baseURL }) => {
  const html = await servedHtml(page, "/changelog?from=chat");
  const tags = tagsOf(html);

  expect(tags).toEqual({
    title: "Changelog · Winnies",
    description: "What’s new in Winnies.",
    siteName: "Winnies",
    url: new URL("/changelog", baseURL).href,
    robots: undefined,
    image: new URL(LANDING_CARD_PATH, baseURL).href,
  });
  expect(pictureOf(html)).toEqual(CARD_PICTURE);
  // One line for the page (#189): the search result reads what the link preview reads.
  expect(servedMeta(html, "description")).toBe("What’s new in Winnies.");
});

test("the Changelog of a German reader carries its tags and the Landing's German picture (#641)", async ({ page, baseURL }) => {
  const response = await page.request.get("/changelog?from=chat", {
    headers: { cookie: `${LANGUAGE_COOKIE}=de` },
  });
  expect(response.ok()).toBe(true);
  const html = await response.text();

  expect(tagsOf(html)).toEqual({
    title: "Changelog · Winnies",
    description: "Was es Neues in Winnies gibt.",
    siteName: "Winnies",
    url: new URL("/changelog", baseURL).href,
    robots: undefined,
    image: new URL(landingCardPath("de"), baseURL).href,
  });
  expect(pictureOf(html)).toEqual(CARD_PICTURE);
  expect(servedMeta(html, "description")).toBe("Was es Neues in Winnies gibt.");
});

test("asked for on another host, a page names the site's own address, not the request's", async ({ page, baseURL }) => {
  // The same server by its other name: the site's address is the one the build was given (`NUXT_PUBLIC_APP_URL`).
  const elsewhere = new URL(baseURL!);
  elsewhere.hostname = "127.0.0.1";

  const html = await servedHtml(page, new URL("/changelog?from=chat", elsewhere).href);

  expect(servedMeta(html, "og:url")).toBe(new URL("/changelog", baseURL).href);
  expect(servedMeta(html, "og:image")).toBe(new URL(LANDING_CARD_PATH, baseURL).href);
});

test("a Shared View carries the Winnie's name and won count, and noindex", async ({ page, ownerPage, baseURL }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Text tags Winnie",
    challenges: [
      { game: "Speedrun" },
      { game: "Deathless" },
    ],
  });

  const html = await servedHtml(page, `${sharePath(winnie)}?v=1`);
  const { image, ...tags } = tagsOf(html);

  expect(tags).toEqual({
    title: "Text tags Winnie",
    description: "0 / 2 Challenges won",
    siteName: "Winnies",
    url: new URL(sharePath(winnie), baseURL).href,
    robots: "noindex, nofollow",
  });
  // Its own card (#471), rendered on request, with #189's alt line.
  expect(image?.startsWith(new URL("/_og/d/", baseURL).href)).toBe(true);
  expect(pictureOf(html)).toEqual(CARD_PICTURE);
  expect(servedMeta(html, "og:image:alt")).toBe("Text tags Winnie on Winnies: 0 of 2 Challenges won.");
});

test("an Overlay carries its title, no description, no picture and noindex", async ({ page, ownerPage, baseURL }) => {
  const winnie = await seedWinnie(ownerPage.request, { name: "Text tags Overlay Winnie" });

  const tags = tagsOf(await servedHtml(page, `${overlayPath(winnie)}?v=1`));

  expect(tags).toEqual({
    title: "Overlay · Winnies",
    description: undefined,
    siteName: "Winnies",
    url: new URL(overlayPath(winnie), baseURL).href,
    robots: "noindex, nofollow",
    image: undefined,
  });
});

test("a Gone link carries Gone's tags and the Landing's picture from the server, and noindex", async ({ page, baseURL }) => {
  const gone = goneSharePath();

  const html = await servedHtml(page, `${gone}?v=1`);
  const tags = tagsOf(html);

  expect(tags).toEqual({
    title: "This Winnie doesn’t exist (anymore).",
    description: "The link may have been deleted by its Owner.",
    siteName: "Winnies",
    url: new URL(gone, baseURL).href,
    robots: "noindex, nofollow",
    image: new URL(LANDING_CARD_PATH, baseURL).href,
  });
  expect(pictureOf(html)).toEqual(CARD_PICTURE);
});

test("/home, the Owner's Landing, carries no tags and no picture, and noindex", async ({ ownerPage }) => {
  const html = await servedHtml(ownerPage, "/home?from=chat");

  expect(tagsOf(html)).toEqual({
    title: undefined,
    description: undefined,
    siteName: undefined,
    url: undefined,
    robots: "noindex, nofollow",
    image: undefined,
  });
  expect(servedMeta(html, "twitter:card")).toBeUndefined();
  // It is the Landing all the same, under the app's name.
  expect(html).toContain("Challenge runs, but make it a party.");
});

for (const legal of [
  { path: "/imprint", title: "Imprint · Winnies" },
  { path: "/privacy", title: "Privacy Policy · Winnies" },
]) {
  test(`${legal.path} carries its English title, no description, no picture and noindex`, async ({ page, baseURL }) => {
    const tags = tagsOf(await servedHtml(page, `${legal.path}?from=chat`));

    expect(tags).toEqual({
      title: legal.title,
      description: undefined,
      siteName: "Winnies",
      url: new URL(legal.path, baseURL).href,
      robots: "noindex, nofollow",
      image: undefined,
    });
  });
}
