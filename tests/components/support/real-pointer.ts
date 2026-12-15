// A real pointer for the component tests (#312). The `userEvent` of "@testing-library/user-event" only dispatches
// events, so `:hover` never matches: a hover ring cannot be asserted with it. In the Vitest runner the browser's own
// `userEvent` moves a real mouse, and that is what this loads. It is imported on demand because the module exists only
// inside Vitest: Storybook's own UI, where the stories use this until #818, has no `vitest/browser`.
import type { userEvent as BrowserUserEvent } from "vitest/browser";

/**
 * The browser's pointer, when the story runs in the Vitest runner.
 *
 * @returns `hover`, `unhover` and `click` that move and press a real mouse, and `keyboard`, which presses real keys (a
 *   range input moves only for those, #688), or null in Storybook's UI, where `:hover` cannot be driven
 */
export async function realPointer(): Promise<Pick<typeof BrowserUserEvent, "hover" | "unhover" | "click" | "keyboard"> | null> {
  try {
    const { userEvent } = await import("vitest/browser");
    return userEvent;
  }
  catch {
    return null;
  }
}
