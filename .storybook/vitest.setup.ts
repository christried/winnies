import * as a11yAnnotations from "@storybook/addon-a11y/preview";
import { setProjectAnnotations } from "@storybook/vue3-vite";
import { afterEach, beforeEach, expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import { frames } from "../stories/support/motion-play";
import preview from "./preview";
import { isShot, screenshotName } from "./visual-variants";

const WIDTH = 1440;
const MIN_HEIGHT = 900;
/** The Overlay's browser source (#184): a story that picks the viewport `source` is rendered and shot at its size. */
const SOURCE = { width: 1920, height: 1080 };

// Playwright hides the caret for a shot with this rule, put in for the shot and taken out after it. A rule that comes
// and goes changes every field's caret colour twice, and the browser paints each field again on top of the picture it
// has: where a blurred shadow lies around a field (a Counter's well, the edit card's fields in Broadcast), that second
// paint's edge pixels differ from a paint of the whole page, so the first shot and the next disagreed and which of them
// the compare took was a race (#406). The rule is the page's own here, before the last paint, and the shot adds none
// (`caret: "initial"`): a shot changes nothing on the page it takes.
const NO_CARET = "*{caret-color:transparent !important}";

// A found `setProjectAnnotations` replaces addon-vitest's own provisioning of the preview and the addons' annotations,
// which is how the desktop width gets in without a viewport option in Storybook's toolbar: the addon sets the
// viewport from these parameters before every story.
setProjectAnnotations([
  a11yAnnotations,
  preview,
  {
    parameters: {
      viewport: {
        options: {
          desktop: {
            name: "Desktop",
            styles: { width: `${WIDTH}px`, height: `${MIN_HEIGHT}px` },
          },
          source: {
            name: "Browser source",
            styles: { width: `${SOURCE.width}px`, height: `${SOURCE.height}px` },
          },
        },
        defaultViewport: "desktop",
      },
    },
  },
]);

// The runner's real mouse stays where the last story left it, and the browser applies its hover to whatever the next
// story renders under it some frames later: whether a shot caught that was a race (a button drawn lifted in one variant
// of six, #406). Every story starts with the pointer in the page's top left corner, on no control; a story that shows
// a hover moves it itself.
beforeEach(async () => {
  await userEvent.hover(document.body, {
    position: { x: 0, y: 0 },
    force: true,
  });
});

// After the story's render and its axe run (a violation fails the test before this point is reached).
afterEach(async (ctx) => {
  const { story } = ctx as unknown as { story: { id: string; globals?: { viewport?: { value?: string } } } };
  const width = story.globals?.viewport?.value === "source"
    ? SOURCE.width
    : WIDTH;
  if (!isShot(import.meta.env.WINNIES_VISUAL_VARIANT, story.id)) {
    return;
  }
  await document.fonts.ready;
  const noCaret = document.createElement("style");
  noCaret.textContent = NO_CARET;
  document.head.append(noCaret);
  try {
    // The tester iframe clips what lies below the viewport, so the viewport is as tall as the story.
    await page.viewport(width, Math.max(MIN_HEIGHT, document.documentElement.scrollHeight));
    // The whole page is painted once more, at its final height and with the caret rule in: a layer of its own and back
    // makes the browser raster all of it anew, and the focus stays where the story left it.
    document.documentElement.style.willChange = "opacity";
    await frames();
    document.documentElement.style.willChange = "";
    await frames();
    await expect.element(page.elementLocator(document.body)).toMatchScreenshot(screenshotName(story.id), {
      screenshotOptions: { caret: "initial" },
    });
  }
  finally {
    noCaret.remove();
  }
});
