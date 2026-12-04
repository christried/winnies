import type { Locator, Page } from "@playwright/test";
import { expect, test, visit } from "./fixtures";
import { servedHtml } from "./support/served-html";

// The Landing's example run (#462, spec #456): a script that plays itself on the page's clock, shown by three parts
// that read one state. The script's first step comes 3 s after the page is up (Elden Ring is Won), the next one 6 s
// later (Celeste starts); the waits below are those. Nothing is seeded: the example has no Winnie behind it.

const example = (page: Page) => page.locator("#example-run");
const part = (page: Page, name: "workspace" | "overlay" | "shared") => example(page).locator(`[data-example-part="${name}"]`);
const progress = (el: Locator) => el.locator("[data-progress-line]");
const totalTimer = (page: Page) => part(page, "workspace").locator("[data-hero] [data-digits]");
const rowState = (el: Locator, id: string) => el.locator(`[data-row="${id}"] > [data-state]`);

/** Waits for the script's first step in all three parts: Elden Ring is Won, 4 of 8. */
async function firstWon(page: Page) {
  await expect(progress(part(page, "workspace"))).toHaveText("4 / 8 won · 50%", { timeout: 10_000 });
  await expect(progress(part(page, "shared"))).toHaveText("4 / 8 won · 50%");
  await expect(part(page, "overlay").locator("[data-won-stamp]")).toContainText("WON · Elden Ring");
}

test("the example run is in the first HTML, with the sample Winnie in all three parts", async ({ page }) => {
  const html = await servedHtml(page, "/");

  expect(html).toContain("Kitty vs. the world, live-ish");
  // The example's own section: "Made for going live", the section after it, has a still that reads the same.
  const section = html.slice(html.indexOf("id=\"example-run\""), html.indexOf("id=\"landing-live-heading\""));
  expect(section.match(/3 \/ 8 won/g)).toHaveLength(3);
  expect(html).toContain("data-dialect=\"workspace\"");
  expect(html).toContain("data-dialect=\"broadcast\"");
});

test("the run advances by itself: timers tick, a Challenge becomes Won, the Overlay part stamps it", async ({ page }) => {
  const complaints: string[] = [];
  page.on("console", (message) => {
    if (/hydration/i.test(message.text()))
      complaints.push(message.text());
  });
  await visit(page, "/");

  await expect(page.getByRole("heading", { level: 2, name: "Kitty vs. the world, live-ish" })).toBeVisible();
  await expect(example(page).getByText(/A Winnie playing itself\. Timers tick/)).toBeVisible();

  // Elden Ring runs in the sample, so the Total Timer ticks.
  const before = await totalTimer(page).textContent();
  await expect(totalTimer(page)).not.toHaveText(before!, { timeout: 5_000 });

  await firstWon(page);
  await expect(rowState(part(page, "workspace"), "elden-ring")).toHaveAttribute("data-state", "won");
  await expect(rowState(part(page, "shared"), "elden-ring")).toHaveAttribute("data-state", "won");
  await expect(part(page, "overlay").locator("[data-won-pill]")).toHaveText("4 / 8 won");
  expect(complaints).toEqual([]);
});

test("Autoplay off stops the run, and on continues it", async ({ page }) => {
  // On the test's clock, held still: the time the script would need passes when the test says so, and at once.
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1_000);
  await visit(page, "/");
  const autoplay = example(page).getByRole("switch", { name: "Autoplay" });
  await expect(autoplay).toBeChecked();
  // The script's first step, 3 s after the page's first beat.
  await page.clock.runFor(5_000);
  await firstWon(page);

  await autoplay.click();
  await expect(autoplay).not.toBeChecked();
  // The next step, Celeste starting, was due 6 s after the Won. It does not come.
  await page.clock.runFor(8_000);
  await expect(rowState(part(page, "workspace"), "celeste")).toHaveAttribute("data-state", "open");
  await expect(progress(part(page, "workspace"))).toHaveText("4 / 8 won · 50%");

  await autoplay.press("Space");
  await expect(autoplay).toBeChecked();
  // Still waiting until the clock moves on; then the step comes, a second after the next beat.
  await expect(rowState(part(page, "workspace"), "celeste")).toHaveAttribute("data-state", "open");
  await page.clock.runFor(3_000);
  await expect(rowState(part(page, "workspace"), "celeste")).toHaveAttribute("data-state", "running");
  await expect(rowState(part(page, "shared"), "celeste")).toHaveAttribute("data-state", "running");
});

test("with reduced motion the data still changes and nothing moves", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page, "/");

  await firstWon(page);

  const moving = await page.evaluate(() => document.getAnimations().filter(animation => animation.playState === "running").length);
  expect(moving).toBe(0);
  expect(await example(page).locator("[data-part-layer] > *").count()).toBe(0);
});

test("the address is a Share Link with a made-up id, and nothing copies it or leads anywhere", async ({ page }) => {
  await visit(page, "/");

  await expect(example(page).getByText("winnies.christried.me/shared/4b1d7e52-9c3a…", { exact: true })).toBeVisible();
  await expect(example(page).getByRole("button", { name: /copy/i })).toHaveCount(0);
  await expect(example(page).getByRole("link")).toHaveCount(0);
  // The Overlay and the Shared View parts do not speak, and nothing in the example announces on its own.
  for (const name of ["overlay", "shared"] as const) {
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

  // Celeste is Won by keyboard, before the script's first step.
  await card.getByRole("switch", { name: "Mark Won, Celeste" }).press("Space");
  await expect(autoplay).not.toBeChecked();
  await expect(example(page).getByText("You’re driving now. Autoplay is off until you flip it back on.")).toBeVisible();
  await expect(rowState(card, "celeste")).toHaveAttribute("data-state", "won");
  await expect(rowState(part(page, "shared"), "celeste")).toHaveAttribute("data-state", "won");
  await expect(part(page, "overlay").locator("[data-won-stamp]")).toContainText("WON · Celeste");
  await expect(progress(card)).toHaveText("4 / 8 won · 50%");

  // The script stays where it was: Elden Ring, due 3 s in, is not Won.
  await page.clock.runFor(5_000);
  await expect(rowState(card, "elden-ring")).toHaveAttribute("data-state", "running");

  await example(page).getByRole("button", { name: "Replay demo" }).click();
  await expect(progress(card)).toHaveText("3 / 8 won · 38%");
  await expect(progress(part(page, "shared"))).toHaveText("3 / 8 won · 38%");
  await expect(rowState(card, "celeste")).toHaveAttribute("data-state", "open");
  await expect(autoplay).toBeChecked();
  await expect(example(page).getByText("Kitty is playing. Click any toggle to take over.")).toBeVisible();

  // And the sample plays again: its first step, Elden Ring Won, comes once the clock moves on.
  await page.clock.runFor(3_000);
  await expect(progress(card)).toHaveText("4 / 8 won · 50%");
  await expect(rowState(card, "elden-ring")).toHaveAttribute("data-state", "won");
});
