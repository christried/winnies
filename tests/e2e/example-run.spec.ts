import type { Locator, Page } from "@playwright/test";
import { expect, test, visit } from "./fixtures";
import { chooseLanguageInBrowser } from "./support/preference";
import { servedHtml } from "./support/served-html";

// The Landing's example run (#462, spec #456): a script that plays itself on the page's clock, shown by three parts
// that read one state. The Workspace card shows from the start; the Overlay and the Shared View open one at a time under
// it (#530). The script's first step, its first Won, comes 3 s after the page is up (Overwatch is Won), and the next
// step 6 s after that (Pratfall starts); the waits below are those. Nothing is seeded: the example has no Winnie behind
// it.

const example = (page: Page) => page.locator("#example-run");
const part = (page: Page, name: "workspace" | "overlay" | "shared") => example(page).locator(`[data-example-part="${name}"]`);
const progress = (el: Locator) => el.locator("[data-progress-line]");
const totalTimer = (page: Page) => part(page, "workspace").locator("[data-hero] [data-digits]");
const rowState = (el: Locator, id: string) => el.locator(`[data-row="${id}"] > [data-state]`);
// The disclosure's two tiles (#608), each named by both of its lines.
const TILES = { "Stream Overlay": "For chat, Stream Overlay", "Shared View": "For friends, Shared View" } as const;
const disclosure = (page: Page, name: keyof typeof TILES) => example(page).getByRole("button", { name: TILES[name], exact: true });

/** Waits for the script's first Won in the Workspace card: Overwatch, 4 of 8. */
async function firstWon(page: Page) {
  await expect(progress(part(page, "workspace"))).toHaveText("4 / 8 won · 50%", { timeout: 10_000 });
}

test("the example run is in the first HTML, with the sample Winnie in the Workspace card and nothing opened", async ({ page }) => {
  const html = await servedHtml(page, "/");

  expect(html).toContain("Example run");
  // The example's own section, up to the final call after it.
  const section = html.slice(html.indexOf("id=\"example-run\""), html.indexOf("id=\"landing-final-heading\""));
  expect(section.match(/3 \/ 8 won/g)).toHaveLength(1);
  expect(section).toContain("data-dialect=\"workspace\"");
  expect(section).not.toContain("data-dialect=\"broadcast\"");
  expect(section).toContain("Share your Winnie with your friends or your stream.");
  expect(section).toContain("For friends");
  expect(section).toContain("Stream Overlay");
  expect(section).toContain("Shared View");
});

test("nothing shows under the two buttons until one is pressed; each shows its part, and the open one closes it", async ({ page }) => {
  await visit(page, "/");
  const overlay = disclosure(page, "Stream Overlay");
  const shared = disclosure(page, "Shared View");
  const obs = example(page).getByText("Add it to OBS as a Browser Source at 1920 × 1080. The background is already transparent.", { exact: true });

  await expect(overlay).toHaveAttribute("aria-pressed", "false");
  await expect(shared).toHaveAttribute("aria-pressed", "false");
  await expect(part(page, "overlay")).toHaveCount(0);
  await expect(part(page, "shared")).toHaveCount(0);
  await expect(obs).toHaveCount(0);

  await overlay.click();
  await expect(overlay).toHaveAttribute("aria-pressed", "true");
  await expect(overlay).toBeFocused();
  await expect(part(page, "overlay")).toBeVisible();
  await expect(part(page, "overlay").locator("[data-won-pill]")).toContainText("/ 8 won");
  await expect(obs).toBeVisible();
  await expect(part(page, "shared")).toHaveCount(0);

  await shared.press("Enter");
  await expect(shared).toHaveAttribute("aria-pressed", "true");
  await expect(overlay).toHaveAttribute("aria-pressed", "false");
  await expect(shared).toBeFocused();
  await expect(part(page, "shared")).toBeVisible();
  await expect(progress(part(page, "shared"))).toContainText("/ 8 won");
  await expect(part(page, "overlay")).toHaveCount(0);
  await expect(obs).toHaveCount(0);

  await shared.click();
  await expect(shared).toHaveAttribute("aria-pressed", "false");
  await expect(shared).toBeFocused();
  await expect(part(page, "overlay")).toHaveCount(0);
  await expect(part(page, "shared")).toHaveCount(0);
});

test("the footage behind the Overlay keeps its order for the page load, however often it is closed and opened", async ({ page }) => {
  await visit(page, "/");
  const overlay = disclosure(page, "Stream Overlay");
  const footage = () => part(page, "overlay").locator("[data-example-footage]");
  // The first clip of the shuffled order, by its still: the still alone before it plays (or where it cannot), the
  // clip's poster while it plays. Read within its first seconds, so a new shuffle shows.
  const firstStill = async () => {
    const first = footage().locator("img[data-footage-still], video[data-clip=\"0\"]").first();
    await expect(first).toBeAttached();
    return await first.evaluate(el => el instanceof HTMLVideoElement
      ? el.getAttribute("poster")
      : el.getAttribute("src"));
  };

  await overlay.click();
  await expect(footage()).toHaveAttribute("aria-hidden", "true");
  const first = await firstStill();
  expect(first).toMatch(/\.webp/);

  for (let round = 0; round < 3; round++) {
    await overlay.click();
    await expect(part(page, "overlay")).toHaveCount(0);
    await overlay.click();
    expect(await firstStill()).toBe(first);
  }
});

test("each clip of the footage plays on from its start and never jumps back while it is shown", async ({ page }) => {
  await visit(page, "/");
  await disclosure(page, "Stream Overlay").click();
  await expect(part(page, "overlay").locator("[data-example-footage] video[data-shown]")).toBeAttached();

  // The shown clip's place and playback position, every 50 ms over 4 s: past several beats of the page's clock, which
  // restarted the clip on each of them (#577), and short of the shortest clip's end.
  const samples = await page.evaluate(async () => {
    const out: { clip: string; at: number }[] = [];
    const end = performance.now() + 4000;
    while (performance.now() < end) {
      const video = document.querySelector<HTMLVideoElement>("[data-example-footage] video[data-shown]");
      if (video)
        out.push({ clip: video.dataset.clip!, at: video.currentTime });
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    return out;
  });

  const back = samples.filter((sample, i) => i > 0 && sample.clip === samples[i - 1]!.clip && sample.at < samples[i - 1]!.at);
  expect(back).toEqual([]);
  expect(Math.max(...samples.map(sample => sample.at))).toBeGreaterThan(1.5);
});

test("the run advances by itself: timers tick, a Challenge becomes Won, the Overlay part stamps it", async ({ page }) => {
  const complaints: string[] = [];
  page.on("console", (message) => {
    if (/hydration/i.test(message.text()))
      complaints.push(message.text());
  });
  await visit(page, "/");

  await expect(page.getByRole("heading", { level: 2, name: "Example run" })).toBeVisible();
  await expect(example(page).getByText(/A Winnie playing itself\. Timers tick/)).toBeVisible();

  // The Overlay opens before the first Won. Overwatch runs in the sample, so the Total Timer ticks.
  await disclosure(page, "Stream Overlay").click();
  const before = await totalTimer(page).textContent();
  await expect(totalTimer(page)).not.toHaveText(before!, { timeout: 5_000 });

  // The Overlay, open, stamps the Won; the Shared View, opened after it, shows it.
  await firstWon(page);
  await expect(part(page, "overlay").locator("[data-won-stamp]")).toContainText("WON · Overwatch");
  await expect(rowState(part(page, "workspace"), "overwatch")).toHaveAttribute("data-state", "won");
  await expect(part(page, "overlay").locator("[data-won-pill]")).toHaveText("4 / 8 won");
  await disclosure(page, "Shared View").click();
  await expect(progress(part(page, "shared"))).toHaveText("4 / 8 won · 50%");
  await expect(rowState(part(page, "shared"), "overwatch")).toHaveAttribute("data-state", "won");
  expect(complaints).toEqual([]);
});

test("Autoplay off stops the run, and on continues it", async ({ page }) => {
  // On the test's clock, held still: the time the script would need passes when the test says so, and at once.
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1_000);
  await visit(page, "/");
  const autoplay = example(page).getByRole("switch", { name: "Autoplay" });
  await expect(autoplay).toBeChecked();
  const pratfall = rowState(part(page, "workspace"), "pratfall");
  // The script's first Won, 3 s after the page's first beat.
  await page.clock.runFor(6_000);
  await firstWon(page);

  await autoplay.click();
  await expect(autoplay).not.toBeChecked();
  // The next step, Pratfall starting, was due 6 s after the Won. It does not come.
  await page.clock.runFor(8_000);
  await expect(pratfall).toHaveAttribute("data-state", "open");
  await expect(progress(part(page, "workspace"))).toHaveText("4 / 8 won · 50%");

  await autoplay.press("Space");
  await expect(autoplay).toBeChecked();
  // Still waiting until the clock moves on; then the step comes, a second after the next beat.
  await expect(pratfall).toHaveAttribute("data-state", "open");
  await page.clock.runFor(3_000);
  await expect(pratfall).toHaveAttribute("data-state", "running");
});

test("the run ends Complete, and the sample comes back after the Complete entrance", async ({ page }) => {
  // On the test's clock, held still, and under reduced motion, so the reset swaps the sample in at once.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1_000);
  await visit(page, "/");
  const card = part(page, "workspace");

  // Dead by Daylight, the last open Challenge, is Won 43 s after the page's first beat.
  await page.clock.runFor(45_000);
  await expect(progress(card)).toHaveText("8 / 8 won · 100%");
  await expect(rowState(card, "dead-by-daylight")).toHaveAttribute("data-state", "won");

  // 9 s after it the sample is back.
  await page.clock.runFor(10_000);
  await expect(progress(card)).toHaveText("3 / 8 won · 38%");
  await expect(rowState(card, "overwatch")).toHaveAttribute("data-state", "running");
});

test("with reduced motion the data still changes and nothing moves", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page, "/");

  // The box opens without motion.
  await disclosure(page, "Stream Overlay").click();
  await expect(part(page, "overlay")).toBeVisible();
  await firstWon(page);
  await expect(part(page, "overlay").locator("[data-won-stamp]")).toContainText("WON · Overwatch");

  const moving = await page.evaluate(() => document.getAnimations().filter(animation => animation.playState === "running").length);
  expect(moving).toBe(0);
  expect(await example(page).locator("[data-part-layer] > *").count()).toBe(0);
});

test("the address is a Share Link with a made-up id, and nothing copies it or leads anywhere", async ({ page }) => {
  await visit(page, "/");

  await disclosure(page, "Shared View").click();
  await expect(example(page).getByText("winnies.christried.me/s/kitty-vs-the-world-x7k2qp", { exact: true })).toBeVisible();
  await expect(example(page).getByRole("button", { name: /copy/i })).toHaveCount(0);
  await expect(example(page).getByRole("link")).toHaveCount(0);
  // The Overlay and the Shared View parts do not speak when open, and nothing in the example announces on its own.
  for (const name of ["shared", "overlay"] as const) {
    if (name === "overlay")
      await disclosure(page, "Stream Overlay").click();
    await expect(part(page, name)).toBeVisible();
    for (const role of [
      "button",
      "switch",
      "textbox",
      "timer",
      "heading",
    ] as const)
      await expect(part(page, name).getByRole(role)).toHaveCount(0);
  }
  await expect(example(page).getByRole("status")).toHaveCount(0);
  await expect(example(page).locator("[aria-live]")).toHaveCount(0);
});

test("a toggle in the Workspace card takes the wheel: Autoplay goes off, then Replay demo plays the sample again", async ({ page }) => {
  // The page runs on the test's clock, held still: the script plays only when the test moves the clock. On the wall
  // clock its first step can come before the test's first press, and after Replay demo it can come before the test
  // has looked at the sample.
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1_000);
  await visit(page, "/");
  const autoplay = example(page).getByRole("switch", { name: "Autoplay" });
  const card = part(page, "workspace");

  // The card's name is a heading under the section's: the Landing keeps its one `<h1>`. Its rows have no grip.
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(card.getByRole("heading", { level: 3, name: "Kitty vs. the world" })).toBeVisible();
  await expect(card.getByRole("button", { name: /^Drag to reorder/ })).toHaveCount(0);

  // Dead by Daylight, on the Overlay's first page, is Won by keyboard, before the script's first step, with the Overlay
  // open: it stamps the Won. No sentence beside the switch says what happened (#530).
  await disclosure(page, "Stream Overlay").click();
  await card.getByRole("switch", { name: "Mark Won, Dead by Daylight" }).press("Space");
  await expect(autoplay).not.toBeChecked();
  await expect(example(page).getByText(/driving now|Kitty is playing/)).toHaveCount(0);
  await expect(rowState(card, "dead-by-daylight")).toHaveAttribute("data-state", "won");
  await expect(part(page, "overlay").locator("[data-won-stamp]")).toContainText("WON · Dead by Daylight");
  await expect(progress(card)).toHaveText("4 / 8 won · 50%");
  // The Shared View, opened after the visitor took over, shows the run where it stands.
  await disclosure(page, "Shared View").click();
  await expect(rowState(part(page, "shared"), "dead-by-daylight")).toHaveAttribute("data-state", "won");

  // The script stays where it was: Overwatch, due to be Won 3 s in, runs on.
  await page.clock.runFor(5_000);
  await expect(rowState(card, "overwatch")).toHaveAttribute("data-state", "running");

  await example(page).getByRole("button", { name: "Replay demo" }).click();
  await expect(progress(card)).toHaveText("3 / 8 won · 38%");
  await expect(progress(part(page, "shared"))).toHaveText("3 / 8 won · 38%");
  await expect(rowState(card, "dead-by-daylight")).toHaveAttribute("data-state", "open");
  await expect(autoplay).toBeChecked();

  // And the sample plays again: its first step, Overwatch Won, comes once the clock moves on, and the next, Pratfall
  // starting, 6 s after it.
  await expect(rowState(card, "overwatch")).toHaveAttribute("data-state", "running");
  await page.clock.runFor(3_000);
  await expect(rowState(card, "overwatch")).toHaveAttribute("data-state", "won");
  await expect(progress(card)).toHaveText("4 / 8 won · 50%");
  await page.clock.runFor(7_000);
  await expect(rowState(card, "pratfall")).toHaveAttribute("data-state", "running");
});

/**
 * The horizontal centre of the boxes from the first's left edge to the last's right edge.
 * @param first the box that starts the group
 * @param last the box that ends it
 */
async function centreOf(first: Locator, last: Locator) {
  const a = await first.boundingBox();
  const b = await last.boundingBox();
  if (!a || !b)
    throw new Error("the example run's controls have no box");
  return (a.x + b.x + b.width) / 2;
}

test("Autoplay and Replay demo sit centred, on the axis of the two disclosure tiles", async ({ page }) => {
  await visit(page, "/");
  const autoplay = example(page).locator("label", {
    has: page.getByRole("switch", { name: "Autoplay" }),
  });
  const replay = example(page).getByRole("button", { name: "Replay demo", exact: true });

  const row = await centreOf(autoplay, replay);
  const disclosureRow = await centreOf(disclosure(page, "Shared View"), disclosure(page, "Stream Overlay"));
  expect(Math.abs(row - disclosureRow)).toBeLessThanOrEqual(1);
});

test("the Overlay's card in the example run speaks the visitor's language, not an Owner's (#545)", async ({ browser, clientAddress, baseURL }) => {
  const context = await browser.newContext({ extraHTTPHeaders: clientAddress });
  await chooseLanguageInBrowser(context, baseURL!, "de");
  const page = await context.newPage();
  await visit(page, "/");
  await expect(page.locator("html")).toHaveAttribute("lang", "de");

  // The second of the two disclosure tiles, For chat, opens the Overlay part, whatever its words (#608).
  await example(page).locator("button[aria-pressed]").last().click();

  await expect(part(page, "overlay").locator("[data-won-pill]")).toContainText("/ 8 gewonnen");
  await context.close();
});
