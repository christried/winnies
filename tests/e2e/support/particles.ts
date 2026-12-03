import type { Page } from "@playwright/test";

// The first Complete's rain (C02, #425): the engine drops confetti across the whole viewport into the page's particle
// layer (`[data-particle-layer]`), each drop starting 40 px above its top. A Won's own fountain (C01) and Winniebert's
// burst start where they come from, so a drop that starts above the viewport is the Complete moment's and nothing else's.

/**
 * Starts counting the rain drops the particle layer receives from now on, however short-lived each one is.
 * @param page a page whose layer is rendered
 * @returns reads the count so far
 */
export async function countRain(page: Page): Promise<() => Promise<number>> {
  await page.evaluate(() => {
    const counter = window as unknown as { rainDrops: number };
    counter.rainDrops = 0;
    new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof HTMLElement && node.style.top === "-40px")
            counter.rainDrops += 1;
        }
      }
    }).observe(document.querySelector("[data-particle-layer]")!, { childList: true });
  });
  return () => page.evaluate(() => (window as unknown as { rainDrops: number }).rainDrops);
}
