import type { Locator, Page } from "@playwright/test";
import { expect, test, visit } from "./fixtures";
import { holdProvider } from "./support/providers";
import { servedHtml } from "./support/served-html";
import { pickLanguage } from "./support/settings-popover";

// The Landing (#458, spec #456, frame 19a): `/` is one route with two surfaces, and the server picks one by the
// session. A visitor gets the Landing, an Owner the Workspace, each in the first HTML. Sign-in from the Landing cannot
// reach Discord or Twitch here, so the browser's trip to the provider ends in No Content (`holdProvider`): the button's
// redirecting state and the one request to the provider are what a visitor can see of the start of a sign-in.

const HEADLINE = "Challenge runs, but make it a party.";
test("signed out, / serves the Landing in the first HTML", async ({ page }) => {
  const html = await servedHtml(page, "/");

  expect(html).toContain(HEADLINE);
  // Every wordmark is named "winnies, home" (#533); a visitor's leads to `/`.
  expect(html).toContain("aria-label=\"winnies, home\"");
  expect(html).toContain("Sign in with Discord");
  expect(html).toContain("Sign in with Twitch");
  // The Workspace's nav is not in it.
  expect(html).not.toContain("Account, ");
});

test("signed in, / serves the Workspace and not the Landing", async ({ ownerPage }) => {
  const html = await servedHtml(ownerPage, "/");

  expect(html).not.toContain(HEADLINE);
  expect(html).toContain("aria-label=\"winnies, home\"");
  expect(html).toContain("Account, ");
});

test("the Landing shows its nav, its hero and its footer, and no Workspace controls", async ({ page }) => {
  await visit(page, "/");

  const banner = page.getByRole("banner");
  await expect(banner.getByRole("link", { name: "winnies, home" })).toHaveAttribute("href", "/");
  await expect(banner.getByRole("button", { name: "Settings" })).toBeVisible();
  // The nav's one Sign in opens a menu with both providers (#575), Discord first.
  await banner.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("menu", { name: "Sign in" }).getByRole("menuitem")).toHaveText([
    "With Discord",
    "With Twitch",
  ]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);

  const main = page.getByRole("main");
  const hero = main.getByRole("region", { name: "winnies" });
  await expect(main.getByRole("heading", { level: 1, name: "winnies" })).toBeVisible();
  await expect(main.getByText(HEADLINE)).toBeVisible();
  // Both sign-ins in the hero and in the final call (#574), Discord first.
  const finalCall = main.getByRole("region", { name: "Your first Winnie is 30 seconds away" });
  for (const place of [hero, finalCall]) {
    await expect(place.getByRole("button", { name: /^Sign in with / })).toHaveText([
      "Sign in with Discord",
      "Sign in with Twitch",
    ]);
  }

  const footer = page.getByRole("contentinfo");
  for (const name of [
    "Home",
    "Imprint",
    "Privacy Policy",
    "Changelog",
    "Report an issue",
  ])
    await expect(footer.getByRole("link", { name })).toBeVisible();
  await expect(footer.getByText(/^winnies v\d+\.\d+\.\d+/)).toBeVisible();

  await expect(page.getByRole("button", { name: /^Account/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Create Winnie" })).toHaveCount(0);
  await expect(banner.getByRole("link", { name: "Report an issue" })).toHaveCount(0);
  await expect(page).toHaveTitle("Winnies");
  await expect(page.locator("link[rel=icon]")).toHaveAttribute("href", /\/favicon\.svg$/);
});

// The hero clip (#472, spec #456): the video frame plays the clip `pnpm clip` made, muted and looping, from the first
// frame its poster shows. Since #578 it comes for a large screen and for a phone, each as a VP9 WebM first and an H.264
// MP4 for a browser without VP9. A Chromium that has no H.264 takes the WebM, one with it may take either, so the tests
// take either format of the screen's pair and hold it to its size.

/** The hero clip's sources as the Landing lists them: a large screen's pair, then a phone's. */
const HERO_SOURCES = [
  ["/hero/hero-large.webm", "video/webm", "(min-width: 640px)"],
  ["/hero/hero-large.mp4", "video/mp4", "(min-width: 640px)"],
  ["/hero/hero-phone.webm", "video/webm", null],
  ["/hero/hero-phone.mp4", "video/mp4", null],
] as const;
/** Each video's picture size. */
const HERO_SIZES: Record<string, [number, number]> = {
  "/hero/hero-large.webm": [1920, 1080],
  "/hero/hero-large.mp4": [1280, 720],
  "/hero/hero-phone.webm": [1280, 720],
  "/hero/hero-phone.mp4": [960, 540],
};

/**
 * The video the browser chose, as its path, and the size it plays at.
 * @param video the frame's video
 * @returns its path and its picture's width and height
 */
function playing(video: Locator) {
  return video.evaluate((el: HTMLVideoElement) => [new URL(el.currentSrc).pathname, el.videoWidth, el.videoHeight] as const);
}

/** Whether the frame's video is playing and has moved on from its start. */
function playsOn(video: Locator) {
  return video.evaluate((el: HTMLVideoElement) => !el.paused && el.currentTime > 0);
}

test("the video frame plays the hero clip, muted and looping, and its control pauses and plays it", async ({ page }) => {
  await visit(page, "/");

  const frame = page.getByRole("region", { name: "Winnies in action, video" });
  const video = frame.locator("video");
  await expect(video).toHaveJSProperty("muted", true);
  await expect(video).toHaveJSProperty("loop", true);
  await expect(video).toHaveAttribute("playsinline", "");
  await expect(video).toHaveAttribute("poster", "/hero/hero-poster.jpg");
  const sources = await video.locator("source").evaluateAll(els => els.map(el => [
    el.getAttribute("src"),
    el.getAttribute("type"),
    el.getAttribute("media"),
  ]));
  expect(sources).toEqual(HERO_SOURCES.map(source => [...source]));

  // It starts by itself, and it is the large screen's clip, at its size and some twenty seconds long.
  await expect.poll(() => playsOn(video)).toBe(true);
  const [path, width, height] = await playing(video);
  expect(path).toMatch(/^\/hero\/hero-large\.(?:mp4|webm)$/);
  expect([width, height]).toEqual(HERO_SIZES[path]);
  const seconds = await video.evaluate((el: HTMLVideoElement) => el.duration);
  expect(seconds).toBeGreaterThan(15);
  expect(seconds).toBeLessThan(30);

  await frame.getByRole("button", { name: "Pause video" }).click();
  await expect(video).toHaveJSProperty("paused", true);
  await frame.getByRole("button", { name: "Play video" }).click();
  await expect(video).toHaveJSProperty("paused", false);
  await expect(frame.getByRole("button", { name: "Pause video" })).toBeVisible();
});

test("a phone plays the hero clip's lighter video", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    baseURL,
  });
  const page = await context.newPage();
  await visit(page, "/");

  const video = page.getByRole("region", { name: "Winnies in action, video" }).locator("video");
  await expect.poll(() => playsOn(video)).toBe(true);
  const [path, width, height] = await playing(video);
  expect(path).toMatch(/^\/hero\/hero-phone\.(?:mp4|webm)$/);
  expect([width, height]).toEqual(HERO_SIZES[path]);
  await context.close();
});

test("the site serves the clip's files: a WebM and an MP4 for each screen, and the poster", async ({ request }) => {
  for (const [path, type] of [
    ...HERO_SOURCES.map(([path, type]) => [path, type] as const),
    ["/hero/hero-poster.jpg", "image/jpeg"],
  ] as const) {
    const response = await request.head(path);
    expect(response.status(), path).toBe(200);
    expect(response.headers()["content-type"], path).toBe(type);
  }
});

test("under the browser's reduced motion the clip is held paused on its poster, and Play still plays it", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ reducedMotion: "reduce", baseURL });
  const page = await context.newPage();
  await visit(page, "/");

  const frame = page.getByRole("region", { name: "Winnies in action, video" });
  const video = frame.locator("video");
  const play = frame.getByRole("button", { name: "Play video" });
  await expect(play).toBeVisible();
  // The sources are in, and nothing started.
  await expect(video.locator("source")).toHaveCount(HERO_SOURCES.length);
  await expect(video).toHaveJSProperty("paused", true);
  await expect(video).toHaveJSProperty("currentTime", 0);
  await expect(video).toHaveAttribute("poster", "/hero/hero-poster.jpg");

  await play.click();
  await expect.poll(() => playsOn(video)).toBe(true);
  await context.close();
});

test("Reduce motion switched on stops the playing clip", async ({ page }) => {
  await visit(page, "/");
  const frame = page.getByRole("region", { name: "Winnies in action, video" });
  const video = frame.locator("video");
  await expect.poll(() => playsOn(video)).toBe(true);

  await page.getByRole("banner").getByRole("button", { name: "Settings" }).click();
  await page.getByRole("group", { name: "Settings" }).getByRole("switch", { name: "Reduce motion" }).click();

  await expect(video).toHaveJSProperty("paused", true);
  await expect(frame.getByRole("button", { name: "Play video" })).toBeVisible();
});

test("none of the banned words", async ({ page }) => {
  await visit(page, "/");

  const text = await page.locator("#__nuxt").textContent();
  expect(text ?? "").not.toMatch(/\bfree\b|\bbeta\b|\bsoon\b|desktop only|a day\b/i);
});

test("Sign in with Discord in the hero starts the sign-in and shows the redirecting state", async ({ page }) => {
  const visits = await holdProvider(page, "discord");
  await visit(page, "/");
  const hero = page.getByRole("main").getByRole("region", { name: "winnies" });

  await hero.getByRole("button", { name: "Sign in with Discord" }).click();

  await expect(hero.getByRole("button", { name: "Redirecting to Discord…" })).toBeVisible();
  await expect.poll(() => visits().length).toBe(1);
});

test("Sign in with Discord in the nav's menu starts the sign-in, and the nav's Sign in shows the redirecting state", async ({ page }) => {
  const visits = await holdProvider(page, "discord");
  await visit(page, "/");
  const banner = page.getByRole("banner");

  await banner.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("menu", { name: "Sign in" }).getByRole("menuitem", { name: "Sign in with Discord" }).click();

  const busy = banner.getByRole("button", { name: "Redirecting to Discord…" });
  await expect(busy).toHaveAttribute("aria-busy", "true");
  await expect(busy).toBeFocused();
  await expect.poll(() => visits().length).toBe(1);
  // The page's pairs read it too: Discord's is busy, Twitch's dimmed (15c).
  await expect(page.getByRole("main").getByRole("button", { name: "Redirecting to Discord…" })).toHaveCount(2);
  for (const other of await page.getByRole("main").getByRole("button", { name: "Sign in with Twitch" }).all())
    await expect(other).toBeDisabled();
});

for (const place of ["hero", "final call"] as const) {
  test(`Sign in with Twitch in the ${place} leaves for Twitch's authorise address, and Discord beside it is dimmed`, async ({ page }) => {
    const visits = await holdProvider(page, "twitch");
    const discord = await holdProvider(page, "discord");
    await visit(page, "/");
    const where = page.getByRole("main").getByRole("region", {
      name: place === "hero"
        ? "winnies"
        : "Your first Winnie is 30 seconds away",
    });

    await where.getByRole("button", { name: "Sign in with Twitch" }).click();

    await expect(where.getByRole("button", { name: "Redirecting to Twitch…" })).toHaveAttribute("aria-busy", "true");
    await expect.poll(() => visits().length).toBe(1);
    const address = visits()[0]!;
    expect(address.origin + address.pathname).toBe("https://id.twitch.tv/oauth2/authorize");
    expect(address.searchParams.get("redirect_uri")).toBe(new URL("/api/auth/callback/twitch", page.url()).href);
    // While it redirects, the other button is dimmed and ignores presses (15c), in both places of the page.
    for (const other of await page.getByRole("main").getByRole("button", { name: "Sign in with Discord" }).all()) {
      await expect(other).toBeDisabled();
      await other.click({ force: true });
    }
    await expect(page.getByRole("main").getByRole("button", { name: "Redirecting to Twitch…" })).toHaveCount(2);
    // The nav's Sign in is busy too and opens no menu (#575).
    const nav = page.getByRole("banner").getByRole("button", { name: "Redirecting to Twitch…" });
    await expect(nav).toHaveAttribute("aria-busy", "true");
    await nav.click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    expect(visits()).toHaveLength(1);
    expect(discord()).toHaveLength(0);
  });
}

test("the Landing's controls are reached by keyboard in reading order", async ({ page }) => {
  await visit(page, "/");

  const countField = page.getByRole("textbox", { name: "Ranked Duos count" });
  const howItWorks = page.getByRole("article", { name: "A Challenge" });
  const finalCall = page.getByRole("region", { name: "Your first Winnie is 30 seconds away" });
  /**
   * Tabs to each control in turn and checks its visible focus ring: the 3px outline of `--focus-width`, the Counter's
   * typeable count draws the card's 2px one.
   * @param controls the controls, in reading order
   */
  async function tabThrough(controls: Locator[]) {
    for (const control of controls) {
      await page.keyboard.press("Tab");
      await expect(control).toBeFocused();
      const width = await control.evaluate(element => getComputedStyle(element).outlineWidth);
      expect(width).toBe(await control.evaluate(element => element.tagName === "INPUT")
        ? "2px"
        : "3px");
    }
  }

  await tabThrough([
    page.getByRole("banner").getByRole("link", { name: "winnies, home" }),
    // The nav's section links (#532).
    ...[
      "Home",
      "How it works",
      "Example run",
      "Get started",
    ].map(name => page.getByRole("banner").getByRole("link", { name, exact: true })),
    page.getByRole("banner").getByRole("button", { name: "Settings" }),
    page.getByRole("banner").getByRole("button", { name: "Sign in", exact: true }),
    page.getByRole("main").getByRole("region", { name: "winnies" }).getByRole("button", { name: "Sign in with Discord" }),
    page.getByRole("main").getByRole("region", { name: "winnies" }).getByRole("button", { name: "Sign in with Twitch" }),
    // The hero's art column: Winniebert (#468).
    page.getByRole("main").getByRole("region", { name: "winnies" }).getByRole("button", { name: "Boop Winniebert" }),
    // The video frame's one control (#472): Pause while the clip plays, Play before it has started.
    page.getByRole("region", { name: "Winnies in action, video" }).getByRole("button", { name: /^(?:Pause|Play) video$/ }),
    // How it works: the Challenge's Counter and Won toggle.
    howItWorks.getByRole("button", { name: "Decrease Ranked Duos" }),
    countField,
    howItWorks.getByRole("button", { name: "Increase Ranked Duos" }),
    howItWorks.getByRole("switch", { name: "Mark Won, Fortnite" }),
    // The example run's.
    page.getByRole("main").getByRole("switch", { name: "Autoplay" }),
  ]);
  // Autoplay off holds the run still for the walk through the card: a step the script plays moves rows.
  await page.keyboard.press("Space");
  await expect(page.getByRole("main").getByRole("switch", { name: "Autoplay" })).not.toBeChecked();
  await tabThrough([
    page.getByRole("main").getByRole("button", { name: "Replay demo" }),
  ]);

  // The example's Workspace card: its toggles and Counters, and nothing else, each with a name. The script may have
  // played a step before Autoplay went off, so what is checked is what each stop is, not its place. A Won row's play
  // toggle is locked but still a stop, "Won, <game>", so the keyboard reaches its tooltip (#510).
  const toggle = /^(?:Start Winnie|Pause Winnie|(?:Start|Pause|Won|Mark Won|Won · undo), .+|(?:Increase|Decrease) .+|.+ count)$/;
  let stops = 0;
  for (;;) {
    await page.keyboard.press("Tab");
    const focused = page.locator(":focus");
    if (!(await focused.evaluate(element => !!element.closest("[data-example-part=\"workspace\"]"))))
      break;
    stops++;
    const name = await focused.evaluate(element => element.getAttribute("aria-label")
      ?? (element as HTMLInputElement).labels?.[0]?.textContent
      ?? element.textContent);
    expect(name?.trim()).toMatch(toggle);
  }
  expect(stops).toBeGreaterThan(10);

  // The disclosure's two tiles under the card (#530, #608), For friends first: the box under them is closed, so
  // nothing of it is a stop.
  await expect(page.getByRole("main").getByRole("button", { name: "For friends, Shared View", exact: true })).toBeFocused();
  await tabThrough([
    page.getByRole("main").getByRole("button", { name: "For chat, Stream Overlay", exact: true }),
  ]);

  // The final call's, and the footer's.
  await page.keyboard.press("Tab");
  await expect(finalCall.getByRole("button", { name: "Sign in with Discord" })).toBeFocused();
  await tabThrough([
    finalCall.getByRole("button", { name: "Sign in with Twitch" }),
    page.getByRole("contentinfo").getByRole("link", { name: "Home" }),
    page.getByRole("contentinfo").getByRole("link", { name: "Imprint" }),
  ]);
});

test("Boop Winniebert by keyboard: Enter and Space show Cheer, then Locked in again", async ({ page }) => {
  await visit(page, "/");

  const hero = page.getByRole("main").getByRole("region", { name: "winnies" });
  await hero.getByRole("button", { name: "Sign in with Twitch" }).focus();
  await page.keyboard.press("Tab");
  const boop = hero.getByRole("button", { name: "Boop Winniebert" });
  await expect(boop).toBeFocused();
  const face = boop.locator("[data-winniebert]");
  await expect(face).toHaveAttribute("data-mood", "locked-in");

  for (const key of ["Enter", "Space"]) {
    await page.keyboard.press(key);
    await expect(face).toHaveAttribute("data-mood", "cheer");
    await expect(face).toHaveAttribute("data-mood", "locked-in", { timeout: 4000 });
  }
});

test("the content sections show between the hero and the footer, in the frame's order", async ({ page }) => {
  await visit(page, "/");

  const headings = await page.getByRole("main").getByRole("heading", { level: 2 }).allTextContents();
  expect(headings.map(heading => heading.trim())).toEqual([
    "How it works",
    "Example run",
    "Your first Winnie is 30 seconds away",
  ]);
  const lead = "A Winnie is the run. A Challenge is one game in it, and everything else is timers.";
  await expect(page.getByRole("region", { name: "How it works" }).getByText(lead, { exact: true })).toBeVisible();
  const finalCall = page.getByRole("region", { name: "Your first Winnie is 30 seconds away" });
  await expect(finalCall.getByText("Sign in, name it, add a game, press start.", { exact: true })).toBeVisible();
  // Gone since #528: the section for streamers and the closing card under How it works.
  await expect(page.getByText("Made for going live")).toHaveCount(0);
  await expect(page.getByText("Challenges get Won", { exact: true })).toHaveCount(0);
});

// Deutsch (spec #483, #546): choosing it in the cog turns every section German in place, without a reload. The sample
// (its games, "Kitty vs. the world") is the same in both languages.
test("choosing Deutsch turns the Landing German in place, and the sample stays as it is", async ({ page }) => {
  await visit(page, "/");
  const address = page.url();
  await pickLanguage(page, "Deutsch");
  await page.keyboard.press("Escape");

  const main = page.getByRole("main");
  await expect(main.getByText("Challenge-Runs, aber als Party.")).toBeVisible();
  await expect(main.getByRole("region", { name: "winnies", exact: true }).getByRole("button", { name: "Mit Discord anmelden" })).toBeVisible();
  await expect(main.getByRole("region", { name: "winnies", exact: true }).getByRole("button", { name: "Mit Twitch anmelden" })).toBeVisible();
  await expect(main.getByRole("button", { name: "Video pausieren" }).or(main.getByRole("button", { name: "Video abspielen" }))).toBeVisible();
  expect((await main.getByRole("heading", { level: 2 }).allTextContents()).map(heading => heading.trim())).toEqual([
    "So funktioniert’s",
    "Beispiel-Run",
    "Deine erste Winnie ist nur 30 Sekunden entfernt",
  ]);

  const challenge = main.getByRole("article", { name: "Eine Challenge" });
  await expect(challenge.getByRole("list", { name: "Teile einer Challenge" })).toBeVisible();
  await expect(challenge.getByText("Ranked Duos")).toBeVisible();
  await challenge.getByRole("button", { name: "Mehr für Ranked Duos" }).click();
  await expect(challenge.getByRole("textbox", { name: "Zählerstand für Ranked Duos" })).toHaveValue("2");
  await expect(challenge.getByRole("switch", { name: "Gewonnen · rückgängig, Fortnite" })).toBeChecked();
  const winnie = main.getByRole("article", { name: "Eine Winnie" });
  await expect(winnie.getByText("3 / 8 gewonnen · 38 %")).toBeVisible();
  await expect(winnie.getByText("+ 5 weitere Challenges")).toBeVisible();

  const example = main.getByRole("region", { name: "Beispiel-Run" });
  await expect(example.getByRole("switch", { name: "Autoplay" })).toBeVisible();
  await expect(example.getByRole("button", { name: "Demo neu starten" })).toBeVisible();
  await expect(example.getByRole("heading", { level: 3, name: "Kitty vs. the world" })).toBeVisible();
  await example.getByRole("button", { name: "Für Chat, Stream-Overlay" }).click();
  await expect(example.getByText("Füg es in OBS als Browserquelle mit 1920 × 1080 hinzu. Der Hintergrund ist schon transparent.")).toBeVisible();
  await example.getByRole("button", { name: "Für Friends, Zuschauer-Ansicht" }).click();
  await expect(example.locator("[data-example-part=\"shared\"] [data-progress-line]")).toContainText("gewonnen");

  await expect(main.getByText("Anmelden, benennen, ein Spiel eintragen, Start drücken.")).toBeVisible();
  expect(page.url()).toBe(address);
});

test("the Counter in How it works wins Fortnite at 2 of 2, and the Won toggle un-wins and wins it", async ({ page }) => {
  await visit(page, "/");

  const challenge = page.getByRole("article", { name: "A Challenge" });
  await expect(challenge.getByText("Ranked Duos")).toBeVisible();
  const count = challenge.getByRole("textbox", { name: "Ranked Duos count" });
  await expect(count).toHaveValue("1");
  await challenge.getByRole("button", { name: "Increase Ranked Duos" }).click();
  await expect(count).toHaveValue("2");
  const won = challenge.getByRole("switch", { name: "Won · undo, Fortnite" });
  await expect(won).toBeChecked();
  await won.click();
  await expect(count).toHaveValue("1");
  await challenge.getByRole("switch", { name: "Mark Won, Fortnite" }).click();
  await expect(challenge.getByRole("switch", { name: "Won · undo, Fortnite" })).toBeChecked();
  await expect(count).toHaveValue("2");
});

test("Sign in with Discord in the final call starts the sign-in and shows the redirecting state", async ({ page }) => {
  const visits = await holdProvider(page, "discord");
  await visit(page, "/");

  const finalCall = page.getByRole("region", { name: "Your first Winnie is 30 seconds away" });
  await finalCall.getByRole("button", { name: "Sign in with Discord" }).click();

  await expect(finalCall.getByRole("button", { name: "Redirecting to Discord…" })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("button", { name: "Redirecting to Discord…" })).toBeVisible();
  await expect.poll(() => visits().length).toBe(1);
});

// The hero's wordmark drop (S03, #459): once per page load, from the on-load pose, never under reduced motion.

/** The hero's wordmark letters, which the drop moves. */
function heroLetters(page: Page) {
  return page.getByRole("main").locator("h1 [data-wordmark-letter]");
}

/**
 * Counts every animation started on a letter of the hero's wordmark, from before the page's first script.
 * @param page the page to watch
 */
async function recordDrops(page: Page) {
  await page.addInitScript(() => {
    const state = window as unknown as { __drops: number };
    state.__drops = 0;
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (this: Element, keyframes, options) {
      if (this instanceof HTMLElement && "wordmarkLetter" in this.dataset && this.closest("h1"))
        state.__drops++;
      return Reflect.apply(animate, this, [keyframes, options]) as Animation;
    };
  });
}

function drops(page: Page) {
  return page.evaluate(() => (window as unknown as { __drops: number }).__drops);
}

test("the wordmark drops once per page load: not again on coming back, again after a reload", async ({ page }) => {
  await recordDrops(page);
  await visit(page, "/");
  await expect.poll(() => drops(page)).toBe(7);
  // The mark the pose waits for is still there with the app running: the letters never showed at rest before the drop.
  await expect(page.locator("html")).toHaveAttribute("data-scripts", "");

  await page.getByRole("contentinfo").getByRole("link", { name: "Changelog" }).click();
  await expect(page).toHaveURL(/\/changelog$/);
  await page.goBack();
  await expect(page.getByRole("main").getByRole("heading", { level: 1, name: "winnies" })).toBeVisible();
  await expect(heroLetters(page).last()).toHaveCSS("opacity", "1");
  expect(await drops(page)).toBe(7);

  await page.reload();
  await expect.poll(() => drops(page)).toBe(7);
});

test("with scripts off the wordmark is there at rest at once: no pose holds it back", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();

  await page.goto("/");

  // Playwright still evaluates in a page whose own scripts are off.
  expect(await heroLetters(page).first().evaluate(el => getComputedStyle(el).animationName)).toBe("none");
  expect(await heroLetters(page).last().evaluate(el => getComputedStyle(el).opacity)).toBe("1");
  await context.close();
});

test("with the app's scripts blocked the wordmark waits in its pose, and the pose's safety timeout shows it at rest", async ({ page }) => {
  // The scripts only: the stylesheet, which holds the pose, comes from the same folder.
  await page.route("**/_nuxt/**", route => route.request().resourceType() === "script"
    ? route.abort()
    : route.continue());

  // Not `visit`: it waits for hydration, which never comes here.
  await page.goto("/", { waitUntil: "load" });

  // The inline script in <head> ran, so the page counts on the drop: the letters wait out of sight, with no flash.
  expect(await heroLetters(page).first().evaluate(el => getComputedStyle(el).animationName)).toBe("winnies-pose-wordmark-drop");
  await expect(heroLetters(page).last()).toHaveCSS("opacity", "1");
});

test("under the browser's reduced motion the wordmark is there at rest and does not drop", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ reducedMotion: "reduce", baseURL });
  const page = await context.newPage();
  await recordDrops(page);

  await visit(page, "/");

  expect(await heroLetters(page).first().evaluate(el => getComputedStyle(el).animationName)).toBe("none");
  await expect(heroLetters(page).last()).toHaveCSS("opacity", "1");
  expect(await drops(page)).toBe(0);
  await context.close();
});
