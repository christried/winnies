import type { Browser, BrowserContext, Locator, Page } from "@playwright/test";
import type { SignedInOwner } from "../../support/owner";

// A phone (spec #384, #165): a touch screen 390 px wide that cannot hover, as the phone floor spec and the touch reorder
// (#670) drive it. Playwright's touchscreen only taps; a finger that stays down and moves is the DevTools protocol's.

/** The phone's width, in px. */
export const PHONE_WIDTH = 390;

/** A phone's browser context: its viewport, touch, and no hover. */
export const PHONE = {
  viewport: { width: PHONE_WIDTH, height: 844 },
  hasTouch: true,
  isMobile: true,
};

/**
 * The Owner on a phone: their session in a touch context of its own. The caller closes the context.
 * @param browser the test's browser
 * @param owner the signed-in Owner
 * @returns the context and its page
 */
export async function ownerPhone(browser: Browser, owner: SignedInOwner): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext(PHONE);
  await context.addCookies(owner.cookies);
  return { context, page: await context.newPage() };
}

/**
 * A finger put down on the middle of `part`, moved by `dy` px in steps, and then held or lifted.
 * @param part where the finger goes down
 * @param dy how far it moves down (negative: up), in px
 * @param options what happens after the move
 * @param options.steps how many moves it takes on its way
 * @param options.hold how long the finger rests where it went before it is lifted, in ms
 * @param options.dx how far it moves right on the way (negative: left), in px: a Player's chip carried (#683)
 */
export async function swipe(part: Locator, dy: number, { steps = 10, hold = 0, dx = 0 } = {}): Promise<void> {
  const page = part.page();
  const box = (await part.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [
        { x, y },
      ],
    });
    for (let step = 1; step <= steps; step++) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [
          { x: x + (dx * step) / steps, y: y + (dy * step) / steps },
        ],
      });
      // A frame between moves, as a finger gives.
      await page.waitForTimeout(16);
    }
    if (hold)
      await page.waitForTimeout(hold);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
  finally {
    await cdp.detach();
  }
}
