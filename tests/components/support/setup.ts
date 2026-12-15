// The component run's setup file (`vitest.components.config.ts`): the app's stylesheet, the element matchers, and before
// each test the variant's filter and a resting pointer. `mount` (`./mount.ts`) does the rest: the globals, the viewport and axe.
import * as jestDom from "@testing-library/jest-dom/matchers";
import { beforeEach, expect } from "vitest";
import { userEvent } from "vitest/browser";
import { variant } from "./mount";
import { frameOf, MINIMAL_TAG, runsIn } from "./variants";
import "../../../app/assets/css/main.css";

// jest-dom's matchers, as `storybook/test` had them, over Vitest's own of the same names, so a ported check means what it
// meant in its story (tests/components/seam/matchers.test.ts): Vitest's `toHaveTextContent` compares the whole text and
// takes no pattern, its `toBeVisible` calls an element at no opacity shown and an empty one hidden.
expect.extend(jestDom);

beforeEach(async (context) => {
  // A frame runs only where its page exists, the German run takes the frames only, and a Minimal variant the tests tagged
  // for Minimal: the tags of the test and its `describe` say which (`runsIn`), as a story's tags told Storybook's plugin.
  const tags = context.task.tags ?? [];
  if (!runsIn(variant(), frameOf(tags), tags.includes(MINIMAL_TAG)))
    context.skip(`not in ${variant().name}`);

  // The runner's real mouse stays where the last test left it, and the browser applies its hover to whatever the next
  // test mounts under it some frames later: whether a check met that hover was a race (#406). Every test starts with the
  // pointer in the page's top left corner, on no control; a test that shows a hover moves it itself.
  await userEvent.hover(document.body, {
    position: { x: 0, y: 0 },
    force: true,
  });
});
