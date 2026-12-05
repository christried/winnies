// Captures the frames of the Landing's hero clip (#472, spec #456, #193) from the built Landing, in the capture's
// container (`run.sh` starts the server and calls this). The clip is the Landing's own example run, played by hand:
// made-up sample data, the real components and the real motion engine. No account, no database.
//
// The story (#193): the Workspace card (a Winnie, its Challenges, a Start, a Counter ticking), the Shared View at its
// Share Link, the Overlay over a screenshot of a real game (#531, always Fall Guys) with a WON! stamp, and the Wons that make the Winnie
// Complete. The camera is a 16:9 window on the page, drawn at 1920 × 1080; between two shots the picture dips to the
// page's colour. The Shared View and the Overlay are behind the example's disclosure (#530), which shows one of them at
// a time: the script opens the Shared View before the first frame and swaps the Overlay in while the picture is dipped.
//
// Time is stepped, not recorded: `page.clock` holds the page's clock and moves it one frame at a time, and
// `virtual-time.js` moves every Web Animation with it, so each frame shows the page at its exact time however slow the
// machine is. Two captures are the same to the eye, not to the byte: the browser paints a moving, scaled shape a pixel
// differently from run to run.
//
// Usage: node scripts/hero-clip/capture.mjs <the server's address> <the folder for the frames>
import { Buffer } from "node:buffer";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { chromium } from "playwright";

const [address, framesDir] = process.argv.slice(2);
if (!address || !framesDir)
  throw new Error("Usage: node scripts/hero-clip/capture.mjs <the server's address> <the folder for the frames>");

/** The clip's size and rate. */
const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;
/** The page is laid out for a desktop window; the camera looks at a part of it. */
const VIEWPORT = { width: 1920, height: 1080 };
/** The moment the page's clock is held at. Nothing in the example shows the date. */
const HELD_AT = new Date("2026-12-01T19:00:10Z");
/** How many frames the picture takes to dip to the page's colour, and to come back. */
const DIP = 7;

const seconds = s => Math.round(s * FPS);

rmSync(framesDir, { recursive: true, force: true });
mkdirSync(framesDir, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: VIEWPORT,
  colorScheme: "light",
  reducedMotion: "no-preference",
});
const page = await context.newPage();
await page.addInitScript(readFileSync(new URL("virtual-time.js", import.meta.url), "utf8"));
await page.clock.install({
  time: new Date(HELD_AT.getTime() - 10_000),
});
await page.goto(address, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.clock.pauseAt(HELD_AT);
const cdp = await context.newCDPSession(page);

const example = page.locator("#example-run");
const part = name => example.locator(`[data-example-part="${name}"]`);
const card = part("workspace");

// The veil the dips are made of: the page's own colour over the whole window. It is the capture's, not the page's.
// `run.sh` dips the clip's end to the same colour.
const pageColour = await page.evaluate(() => {
  const colour = getComputedStyle(document.body).backgroundColor;
  const veil = document.createElement("div");
  veil.id = "hero-clip-veil";
  veil.setAttribute("aria-hidden", "true");
  veil.style.cssText = `position:fixed;inset:0;z-index:2147483647;pointer-events:none;opacity:0;background:${colour}`;
  document.body.append(veil);
  return colour;
});
// "rgb(255, 227, 236)" as "ffe3ec".
const pageHex = pageColour.match(/\d+/g).slice(0, 3).map(value => Number(value).toString(16).padStart(2, "0")).join("");
writeFileSync(join(framesDir, "page-colour.txt"), pageHex);

/**
 * Draws the veil.
 * @param opacity from 0, the page alone, to 1, the page's colour alone
 */
function veil(opacity) {
  return page.evaluate((value) => {
    document.getElementById("hero-clip-veil").style.opacity = String(value);
  }, opacity);
}

let frames = 0;
let clock = 0;
/** What the camera looks at: a box of the document, drawn at the clip's size. Null while nothing is recorded. */
let clip = null;

/**
 * Moves the page's clock on by one frame and every animation with it, and takes the frame when the camera is on.
 * Thirty frames a second in whole milliseconds: 33, 33, 34.
 */
async function frame() {
  await page.clock.runFor(clock % 3 === 2
    ? 34
    : 33);
  clock++;
  await page.evaluate(() => window.__seekAnimations());
  if (!clip)
    return;
  const shot = await cdp.send("Page.captureScreenshot", { format: "png", clip });
  writeFileSync(join(framesDir, `${String(frames).padStart(4, "0")}.png`), Buffer.from(shot.data, "base64"));
  frames++;
}

/**
 * Plays a number of frames.
 * @param count how many
 */
async function play(count) {
  for (let i = 0; i < count; i++)
    await frame();
}

/**
 * Points the camera at a part of the example: a 16:9 box, as wide as given, centred on the part and starting a
 * little above it. The page scrolls so the box sits under the sticky nav.
 * @param name the part
 * @param width the box's width in the page's pixels
 * @param above how far above the part's top the box starts
 */
async function look(name, width, above) {
  const box = await part(name).evaluate((el, { width, above }) => {
    const rect = el.getBoundingClientRect();
    const nav = document.querySelector("header").getBoundingClientRect().bottom;
    const y = rect.top + scrollY - above;
    scrollTo({ top: y - nav - 32, behavior: "instant" });
    return { x: rect.left + rect.width / 2 - width / 2, y };
  }, { width, above });
  clip = {
    ...box,
    width,
    height: width * HEIGHT / WIDTH,
    scale: WIDTH / width,
  };
}

/**
 * Changes the shot: the picture dips to the page's colour, the camera moves, the picture comes back.
 * @param name the part the camera looks at next
 * @param width the box's width
 * @param above how far above the part's top the box starts
 * @param [veiled] what happens while the picture is the page's colour alone: the camera is off, so the frames it plays
 *   are not in the clip
 */
async function cut(name, width, above, veiled) {
  for (let i = 1; i <= DIP; i++) {
    await veil(i / DIP);
    await frame();
  }
  if (veiled) {
    clip = null;
    await veiled();
  }
  await look(name, width, above);
  for (let i = DIP - 1; i >= 0; i--) {
    await veil(i / DIP);
    await frame();
  }
}

/**
 * Presses a control the camera sees, with the pointer, so the control shows its press.
 * @param control the control
 */
async function press(control) {
  const box = await control.boundingBox();
  await page.evaluate(() => window.__seedRandom(472));
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await play(4);
  await page.mouse.down();
  await play(3);
  await page.mouse.up();
  await play(5);
  await page.mouse.move(0, VIEWPORT.height - 1);
}

/**
 * Presses a control of the Workspace card while the camera looks elsewhere. Not with the pointer: that would scroll
 * the card into view and take the camera's picture with it.
 * @param control the control
 */
async function pressUnseen(control) {
  await page.evaluate(() => window.__seedRandom(472));
  await control.evaluate(el => el.click());
}

/**
 * Stops when the example does not show what the story expects there.
 * @param what the progress line's text
 */
async function expectProgress(what) {
  const text = (await card.locator("[data-progress-line]").textContent()).trim();
  if (text !== what)
    throw new Error(`The example run shows "${text}" where the clip's story expects "${what}".`);
}

// Before the first frame: the sample from its start on the held clock, and Autoplay off, so nothing but this script
// plays. Replay demo puts the sample in, with the rows' entrance; the script's first step would come 1.5 s later.
await example.getByRole("button", { name: "Replay demo" }).click();
await play(seconds(1));
await example.getByRole("switch", { name: "Autoplay" }).click();
// The disclosure under the card opens on the Shared View, below the camera's first box.
await example.getByRole("button", { name: "Shared View" }).click();
await page.mouse.move(0, VIEWPORT.height - 1);
await play(seconds(4));
await expectProgress("3 / 8 won · 38%");

// 1. The Workspace: the Winnie with its Total Timer running, a Challenge is started and its Counter ticks.
await look("workspace", 1200, 28);
// The loops of what has just scrolled into view start on the browser's own next frames.
await page.waitForTimeout(300);
await play(seconds(1));
frames = 0;
await play(seconds(1.2));
await press(card.getByRole("button", { name: "Start, Super Mario 64" }));
await play(seconds(0.5));
for (let i = 0; i < 4; i++) {
  await press(card.getByRole("button", { name: "Increase Super Mario 64" }));
  await play(seconds(0.1));
}
await play(seconds(0.6));

// 2. Share: the same Winnie as a Viewer sees it at its Share Link. A count made in the Workspace shows up.
await cut("shared", 1200, 28);
await play(seconds(0.8));
await pressUnseen(card.getByRole("button", { name: "Increase Super Mario 64" }));
await play(seconds(1.8));

// 3. The Overlay over a screenshot of a real game: a Challenge is Won, and the card stamps it. The disclosure swaps the
// Overlay in while the picture is dipped. Its slideshow shuffles its order once per page load, at this first opening,
// with the page's seeded randomness: seeded with 472 just before, the shuffle puts Fall Guys first, so every capture
// films it. The script stops if it is another one. The picture is decoded before the camera comes back, and the shot
// ends before the next one would fade in (10 s).
await cut("overlay", 1120, 22, async () => {
  await page.evaluate(() => window.__seedRandom(472));
  await example.getByRole("button", { name: "Stream Overlay" }).evaluate(el => el.click());
  const shown = part("overlay").locator("img[data-shown]");
  const src = await shown.getAttribute("src");
  if (!src.includes("fall-guys"))
    throw new Error(`The Overlay's slideshow starts on ${src} where the clip's story expects Fall Guys.`);
  await shown.evaluate(img => img.decode());
  await play(seconds(0.5));
});
await play(seconds(0.9));
await pressUnseen(card.getByRole("switch", { name: "Mark Won, Elden Ring" }));
await play(seconds(4.6));
await expectProgress("4 / 8 won · 50%");

// 4. Back in the Workspace: the last four Challenges are Won one after the other, and the Winnie is Complete.
await cut("workspace", 1200, 28);
await play(seconds(0.5));
for (const game of [
  "Super Mario 64",
  "Cuphead",
  "Celeste",
  "Dark Souls III",
]) {
  // A Won row travels to the Won Group, so the next open Challenge is in the camera's box.
  await press(card.getByRole("switch", { name: `Mark Won, ${game}` }));
  await play(seconds(0.45));
}
await play(seconds(3.2));
await expectProgress("8 / 8 won · 100%");

await browser.close();
process.stdout.write(`${frames} frames, ${(frames / FPS).toFixed(1)} s at ${FPS} frames a second, in ${framesDir}\n`);
