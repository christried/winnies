// What "vitest" is for the stories' helpers in tests/components/support/ (`.storybook/main.ts`), until #818: Storybook's
// `expect`, which has the DOM matchers in the story run and works in Storybook's own UI, where Vitest does not run.
import { expect as storybookExpect } from "storybook/test";

export const expect = storybookExpect;

/** No test of the component run is running: a step `withMotion` skips says nothing in a story. */
export const TestRunner = {
  getCurrentTest: () => undefined,
};
