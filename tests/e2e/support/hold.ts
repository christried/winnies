import type { Locator, Page } from "@playwright/test";
import { HOLD_MS } from "../../../app/utils/hold-to-confirm";

// Hold-to-confirm (#507): a confirming button that is held for one second instead of clicked (`UiHoldButton`; in a
// modal, `UiModal`'s `hold`). A click on it only shows the hint, so every spec that confirms such a button holds it here.

/** How the button is held: the mouse's main button, a finger (Chromium's touch events), or Space or Enter. */
export type HoldWith = "mouse" | "touch" | "Space" | "Enter";

/**
 * Holds `button` until it has confirmed, then lets go, as a person who holds for the whole second would. It has
 * confirmed once it goes busy (`aria-busy`, as every confirm the app holds today does) or leaves the page; the wait
 * follows that, not a fixed sleep, so a slow runner never lets go early. It fails when nothing confirms within the hold
 * and 5 s.
 *
 * @param button the hold button, e.g. `dialog.getByRole("button", { name: "Delete Winnie" })`
 * @param how what holds it; the mouse by default
 */
export async function hold(button: Locator, how: HoldWith = "mouse") {
  const page = button.page();
  await button.scrollIntoViewIfNeeded();
  const handle = await button.elementHandle();
  // A request that fails fast is busy for less than a frame (the Copy dialog's Try again, #509): the flag keeps it.
  await handle?.evaluate((el) => {
    const flagged = el as Element & { holdConfirmed?: boolean };
    flagged.holdConfirmed = false;
    new MutationObserver(() => {
      if (el.getAttribute("aria-busy") === "true")
        flagged.holdConfirmed = true;
    }).observe(el, {
      attributes: true,
      attributeFilter: ["aria-busy"],
    });
  });
  const confirmed = () => page.waitForFunction(
    el => !el?.isConnected || (el as Element & { holdConfirmed?: boolean }).holdConfirmed || el.getAttribute("aria-busy") === "true",
    handle,
    { timeout: HOLD_MS + 5000 },
  );

  if (how === "Space" || how === "Enter") {
    await button.focus();
    await page.keyboard.down(how);
    await confirmed();
    await page.keyboard.up(how);
    return;
  }

  const box = await button.boundingBox();
  if (!box)
    throw new Error("The hold button is not on the page.");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  if (how === "mouse") {
    await button.hover();
    await page.mouse.down();
    await confirmed();
    await page.mouse.up();
    return;
  }

  // Playwright's touchscreen only taps; a press that stays down is the DevTools protocol's.
  const cdp = await page.context().newCDPSession(page);
  // A confirm that leaves the page (Delete account loads the Landing afresh, #616) swaps the document while the finger
  // lifts. Chromium answers a lift sent into that swap once the new document takes input, or, now and then on a busy
  // runner, never: the old document's answer is lost with it. So once a new document has loaded, the lift is not waited
  // for; a route change within the page loads none, and its lift is waited for.
  let onLoaded: (() => void) | undefined;
  const left = new Promise<void>((resolve) => {
    onLoaded = resolve;
    page.once("domcontentloaded", onLoaded);
  });
  try {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [
        { x, y },
      ],
    });
    await confirmed();
    const lift = cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    // A lift let go of is cut off by the detach below: its rejection is no failure.
    lift.catch(() => {});
    await Promise.race([lift, left]);
  }
  finally {
    page.off("domcontentloaded", onLoaded!);
    await cdp.detach();
  }
}

/**
 * Keeps the mouse's main button down on `button` past the hold, then lets go, without waiting for a confirm: for a hold
 * that must not start, as the Copy dialog's with a name it refuses (#509).
 *
 * @param button the hold button
 */
export async function pressPastHold(button: Locator) {
  const page = button.page();
  await button.hover();
  await page.mouse.down();
  await page.waitForTimeout(HOLD_MS + 300);
  await page.mouse.up();
}

/**
 * Counts the requests a confirm would send, from now on: a click or a hold let go early must send none.
 *
 * @param page the page that would send them
 * @param url the requests' glob, as `page.route` takes it
 * @param method only requests of this method, when given
 * @returns reads the count so far
 */
export async function countRequests(page: Page, url: string, method?: string) {
  let sent = 0;
  await page.route(url, async (route) => {
    if (!method || route.request().method() === method)
      sent++;
    await route.fallback();
  });
  return () => sent;
}

/**
 * The hint a press too short gets, at the button: "Hold to confirm" in a tooltip bubble. The bubble only repeats what
 * the button's name says, so it is hidden from the accessibility tree and found by its text.
 *
 * @param scope where to look, e.g. the dialog
 * @returns the bubble's text
 */
export const holdHint = (scope: Locator) => scope.getByText("Hold to confirm", { exact: true });
