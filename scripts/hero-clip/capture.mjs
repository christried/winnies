// Captures the frames of the Landing's hero clip (#472, spec #456; over real footage since #578, spec #565) from the
// built Landing, in the capture's container (`run.sh` starts the server and calls this, and lays the frames over the
// game footage with ffmpeg). The clip is the Landing's own Example run, played by its script: made-up sample data, the
// real components and the real motion engine. No account, no database.
//
// What it films: the Example run's Overlay alone, its 1920 × 1080 browser source drawn at its own size over a
// transparent background, as OBS lays it over a stream. The rest of the page, the footage player behind the Overlay and
// the Live chip of the Landing's frame are not drawn: the footage under it is ffmpeg's (`cuts.mjs`), so no video has to
// play under the capture's stepped time. The ~22 s it films begin 5.5 s after Fortnite's Counter has won it, so they
// show Trackmania Nations Forever start, its Counter count up to its Target and its WON! stamp, then Dead by Daylight
// start and its WON! stamp, and the Complete banner that makes the run's end.
//
// Time is stepped, not recorded: `page.clock` holds the page's clock and moves it one frame at a time, and
// `virtual-time.js` moves every Web Animation with it, so each frame shows the page at its exact time however slow the
// machine is. Two captures are the same to the eye, not to the byte.
//
// Usage: node scripts/hero-clip/capture.mjs <the server's address> <the folder for the frames>
import { Buffer } from "node:buffer";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { chromium } from "playwright";
import { committedCuts, FPS } from "./cuts.mjs";

const [address, framesDir] = process.argv.slice(2);
if (!address || !framesDir)
  throw new Error("Usage: node scripts/hero-clip/capture.mjs <the server's address> <the folder for the frames>");

/** The Overlay's browser source, the clip's size. */
const WIDTH = 1920;
const HEIGHT = 1080;
/** The moment the page's clock is held at. Nothing in the example shows the date. */
const HELD_AT = new Date("2026-12-01T19:00:10Z");
/** How many frames the clip lasts: as many as the footage's cuts. */
const FRAMES = committedCuts(new URL("../../app/assets/footage/footage.json", import.meta.url).pathname)
  .reduce((sum, cut) => sum + cut.frames, 0);
/** How long after Fortnite's Won the first frame is: a calm card, half a second before Trackmania starts. */
const LEAD = 5.5;

const seconds = s => Math.round(s * FPS);

rmSync(framesDir, { recursive: true, force: true });
mkdirSync(framesDir, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: WIDTH, height: HEIGHT },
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
const progress = example.locator("[data-example-part=\"workspace\"] [data-progress-line]");

let clock = 0;
let frames = 0;
let filming = false;

/**
 * Moves the page's clock on by one frame and every animation with it, and takes the frame while filming. Thirty
 * frames a second in whole milliseconds: 33, 33, 34.
 */
async function frame() {
  await page.clock.runFor(clock % 3 === 2
    ? 34
    : 33);
  clock++;
  // The screenshot's box is in the document: the window's corner, where the stage is pinned, is at the scroll.
  const scroll = await page.evaluate(() => {
    window.__seekAnimations();
    return { x: scrollX, y: scrollY };
  });
  if (!filming)
    return;
  const shot = await cdp.send("Page.captureScreenshot", {
    format: "png",
    clip: {
      ...scroll,
      width: WIDTH,
      height: HEIGHT,
      scale: 1,
    },
  });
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
 * Reads the Workspace card's progress line.
 * @returns its text
 */
async function progressLine() {
  return (await progress.textContent()).trim();
}

/**
 * Plays until the example's progress line reads a text, and stops when the script does not get there in its loop.
 * @param what the progress line's text
 */
async function playUntil(what) {
  for (let i = 0; i < seconds(60); i++) {
    if (await progressLine() === what)
      return;
    await frame();
  }
  throw new Error(`The example run never shows "${what}" where the clip's story expects it.`);
}

/**
 * Stops when the example does not show what the story expects there.
 * @param what the progress line's text
 */
async function expectProgress(what) {
  const text = await progressLine();
  if (text !== what)
    throw new Error(`The example run shows "${text}" where the clip's story expects "${what}".`);
}

// The Overlay opens in the disclosure under the Workspace card, and Replay demo starts the script from the sample, so
// the Overlay follows every change of the run from its start.
await example.getByRole("button", { name: "Stream Overlay" }).click();
await play(seconds(1));
await page.evaluate(() => window.__seedRandom(472));
await example.getByRole("button", { name: "Replay demo" }).click();
await page.mouse.move(0, HEIGHT - 1);
await play(seconds(1));
await expectProgress("3 / 8 won · 38%");

// Only the Overlay is drawn: its stage pinned to the window's corner at the source's own size, so the Overlay's scale
// is 1, without its frame, its footage and its Live chip, over a transparent page.
await page.addStyleTag({
  content: `
    html, body { background: transparent !important; }
    body * { visibility: hidden !important; }
    [data-example-box] { transform: none !important; }
    [data-example-part="overlay"] {
      position: fixed !important; inset: 0 auto auto 0 !important; z-index: 2147483647;
      width: ${WIDTH}px !important; max-width: none !important; height: ${HEIGHT}px !important;
      border-radius: 0 !important; box-shadow: none !important; background: transparent !important;
    }
    [data-example-part="overlay"] > :not([data-example-footage]):not(span),
    [data-example-part="overlay"] > :not([data-example-footage]):not(span) * { visibility: visible !important; }
    [data-example-footage] { display: none !important; }
  `,
});
await cdp.send("Emulation.setDefaultBackgroundColorOverride", {
  color: { r: 0, g: 0, b: 0, a: 0 },
});
await play(seconds(0.5));
const stage = await example.locator("[data-example-part=\"overlay\"]").evaluate((el) => {
  const rect = el.getBoundingClientRect();
  return [
    rect.left,
    rect.top,
    rect.width,
    rect.height,
  ].join(",");
});
if (stage !== `0,0,${WIDTH},${HEIGHT}`)
  throw new Error(`The Overlay's stage is drawn at ${stage}, not over the whole ${WIDTH} × ${HEIGHT} window.`);

// Fortnite's Counter wins it; the clip starts a little later.
await playUntil("6 / 8 won · 75%");
await play(seconds(LEAD));
await expectProgress("6 / 8 won · 75%");

filming = true;
await play(FRAMES);
await expectProgress("8 / 8 won · 100%");

await browser.close();
process.stdout.write(`${frames} frames, ${(frames / FPS).toFixed(1)} s at ${FPS} frames a second, in ${framesDir}\n`);
