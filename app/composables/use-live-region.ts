// The Workspace's one polite live region (#396, spec #384 "Announcements"; 07-accessibility.md: one polite region per
// page). `LiveRegion` (in the default layout) renders `message`; anything on the page says something to a screen reader
// with `announce(text)`. R3a announces copy results; R3b adds Won, Complete, Start and Pause and the reorder steps. The
// toast stack stays its own polite region for the toasts.
const message = ref("");
let pending: ReturnType<typeof setTimeout> | undefined;

// The region is emptied first and filled a moment later, so the same words said twice are announced twice: a screen
// reader only speaks a change of the region's text.
const REFILL_MS = 50;

/**
 * The Workspace's announcer.
 *
 * @returns `message`, the region's current text, and `announce(text)`, which puts new text into it
 */
export function useLiveRegion() {
  function announce(text: string) {
    clearTimeout(pending);
    message.value = "";
    pending = setTimeout(() => {
      message.value = text;
    }, REFILL_MS);
  }

  return {
    message: readonly(message),
    announce,
  };
}
