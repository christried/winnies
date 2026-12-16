import type { Page } from "@playwright/test";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { overlayPath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";

// The Overlay's font in the built app (#691, spec #477 stories 34 to 36): the Overlay in OBS (here a signed-out context)
// downloads the display font its Owner chose, from Winnies itself, and none of the other eleven: neither the default Mochiy
// Pop One once another is chosen. Only the body face, M PLUS Rounded 1c, may come along, for the Variants and
// small text. The settings page downloads a font when its tile comes into view or it is chosen, not all twelve on render.
// The fonts' look is the component tests'.

test.use({
  viewport: { width: 1920, height: 1080 },
});

/** The twelve display fonts' families, as `app/assets/fonts/fonts.css` declares them. */
const DISPLAY_FAMILIES = [
  "Mochiy Pop One",
  "Fredoka",
  "Baloo 2",
  "Nunito",
  "Lexend",
  "Atkinson Hyperlegible",
  "Inter",
  "Poppins",
  "Montserrat",
  "Rubik",
  "Outfit",
  "Space Grotesk",
];

/**
 * The display fonts a page has downloaded, once its fonts are ready.
 * @param page the page
 * @returns the families of the display fonts it downloaded
 */
async function displayFontsOf(page: Page): Promise<string[]> {
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts]
      .filter(face => face.status !== "unloaded")
      .map(face => face.family.replace(/["']/g, ""));
  });
  return [
    ...new Set(loaded.filter(family => DISPLAY_FAMILIES.includes(family))),
  ];
}

/**
 * Opens the Overlay, waits for its fonts, and tells which faces it downloaded and from where.
 * @param page the signed-out page
 * @param path the Overlay's address
 * @returns the families of the display fonts it downloaded, and the address of every font file it asked for
 */
async function fontsOf(page: Page, path: string): Promise<{ display: string[]; files: URL[] }> {
  const files: URL[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "font")
      files.push(new URL(request.url()));
  });
  await visit(page, path);
  await expect(page.locator("[data-row]").first()).toBeVisible();
  return {
    display: await displayFontsOf(page),
    files,
  };
}

test("the Overlay downloads only the font its Owner chose, from Winnies itself", async ({ page, ownerPage, browser, baseURL }) => {
  const winnie = await seedWinnie(ownerPage.request, {
    name: "Bärenstarke Überraschungsparty",
    challenges: [
      { game: "Großes Jubiläumsabenteuer" },
      { game: "Hades" },
    ],
  });

  // By default the Overlay is today's: Mochiy Pop One, and none of the eleven.
  const today = await fontsOf(page, overlayPath(winnie));
  expect(today.display).toEqual(["Mochiy Pop One"]);

  // Fredoka chosen: a fresh source downloads Fredoka and nothing of Mochiy or the other ten.
  await ownerRequest(ownerPage.request, "PATCH", "/api/user/overlay-settings", { font: "fredoka" });
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 1920, height: 1080 },
  });
  const fresh = await context.newPage();
  const fonts = await fontsOf(fresh, overlayPath(winnie));
  expect(fonts.display).toEqual(["Fredoka"]);
  await expect(fresh.getByRole("heading", { level: 1 })).toHaveCSS("font-family", /^Fredoka, "M PLUS Rounded 1c"/);

  // Every font from Winnies' own origin.
  expect(fonts.files.length).toBeGreaterThan(0);
  for (const font of [
    ...today.files,
    ...fonts.files,
  ]) {
    expect(font.origin).toBe(new URL(baseURL!).origin);
    expect(font.pathname).toMatch(/^\/_nuxt\/.+\.woff2$/);
  }
  await context.close();
});

test("the settings page downloads a font when its tile comes into view, not all twelve on render", async ({ ownerPage }) => {
  // Short enough that the Font group starts out of view, under What shows and Placement.
  await ownerPage.setViewportSize({ width: 1280, height: 720 });
  await visit(ownerPage, "/overlay");
  const fonts = ownerPage.locator("[data-overlay-settings=\"font\"]");
  await expect(fonts).not.toBeInViewport();

  // Only the chosen font, Mochiy Pop One, which is also the page's own display face.
  expect(await displayFontsOf(ownerPage)).toEqual(["Mochiy Pop One"]);

  // In view, each tile's sample downloads its font.
  await fonts.getByRole("radiogroup").scrollIntoViewIfNeeded();
  for (const tile of await fonts.getByRole("radio").all())
    await tile.scrollIntoViewIfNeeded();
  await expect.poll(async () => (await displayFontsOf(ownerPage)).sort()).toEqual([...DISPLAY_FAMILIES].sort());
});
