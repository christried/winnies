import type { Page } from "@playwright/test";
import { ownerRequest, seedWinnie } from "../support/owner-api";
import { overlayPath } from "../support/share-address";
import { expect, test, visit } from "./fixtures";

// The Overlay's font in the built app (#691, spec #477 stories 34 to 36): the Overlay in OBS (here a signed-out context)
// downloads the display font its Owner chose, from Winnies itself, and none of the other five: neither the default Mochiy
// Pop One once another is chosen. Only the body face, M PLUS Rounded 1c, may come along, for the Win Conditions and
// small text. The fonts' look is the stories'.

test.use({
  viewport: { width: 1920, height: 1080 },
});

/** The six display fonts' families, as `app/assets/fonts/fonts.css` declares them. */
const DISPLAY_FAMILIES = [
  "Mochiy Pop One",
  "Fredoka",
  "Baloo 2",
  "Nunito",
  "Lexend",
  "Atkinson Hyperlegible",
];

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
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts]
      .filter(face => face.status !== "unloaded")
      .map(face => face.family.replace(/["']/g, ""));
  });
  return {
    display: [
      ...new Set(loaded.filter(family => DISPLAY_FAMILIES.includes(family))),
    ],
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

  // By default the Overlay is today's: Mochiy Pop One, and none of the five.
  const today = await fontsOf(page, overlayPath(winnie));
  expect(today.display).toEqual(["Mochiy Pop One"]);

  // Fredoka chosen: a fresh source downloads Fredoka and nothing of Mochiy or the other four.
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
