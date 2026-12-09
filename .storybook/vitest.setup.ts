import * as a11yAnnotations from "@storybook/addon-a11y/preview";
import { setProjectAnnotations } from "@storybook/vue3-vite";
import { beforeEach } from "vitest";
import { userEvent } from "vitest/browser";
import preview from "./preview";

const WIDTH = 1440;
const MIN_HEIGHT = 900;
/** The Overlay's browser source (#184): a story that picks the viewport `source` is rendered at its size. */
const SOURCE = { width: 1920, height: 1080 };
/** The phone the layouts are designed at (spec #165): a story that picks the viewport `phone` is rendered at its size. */
const PHONE = { width: 390, height: 844 };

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
          phone: {
            name: "Phone",
            styles: { width: `${PHONE.width}px`, height: `${PHONE.height}px` },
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
// story renders under it some frames later: whether a play's check met that hover was a race (#406). Every story starts with the pointer in the page's top left corner, on no control; a story that shows
// a hover moves it itself.
beforeEach(async () => {
  await userEvent.hover(document.body, {
    position: { x: 0, y: 0 },
    force: true,
  });
});
