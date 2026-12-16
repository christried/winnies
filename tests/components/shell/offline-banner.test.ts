import { within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { h } from "vue";
import OfflineBanner from "../../../app/components/offline-banner.vue";
import { finish } from "../support/component-checks";
import { mount } from "../support/mount";

// The offline banner (#401, frame 11, 03-components.md `offline-banner`): the Mist pill under the nav, with and
// without "Last saved". The Workspace's container decides when it shows and passes the time; here it is a fixture.

const SENTENCE = "Offline. Changes won’t save until you’re back.";

/**
 * The banner in a column, as it sits under the nav, inside a landmark with the test's heading.
 *
 * @param lastSaved the "{m:ss}" since the last save, or null
 * @returns the test's view
 */
function column(lastSaved: string | null) {
  return h("div", {
    "role": "region",
    "aria-label": "Offline banner",
    "class": "flex flex-col",
    "style": "box-sizing:border-box;width:100%;padding:24px 32px",
  }, [
    h("h1", { class: "sr-only" }, "Offline banner"),
    h(OfflineBanner, { lastSaved }),
  ]);
}

/**
 * The banner of the test.
 *
 * @param canvasElement the part's container
 * @returns the banner
 */
function bannerOf(canvasElement: HTMLElement) {
  const banner = canvasElement.querySelector<HTMLElement>("[data-offline-banner]");
  expect(banner).not.toBeNull();
  return banner!;
}

describe("Shell/Offline banner", () => {
  it("nothing saved", async () => {
    const canvasElement = await mount(() => column(null));
    const banner = bannerOf(canvasElement);
    expect(within(banner).getByText(SENTENCE)).toBeVisible();
    // Nothing was saved in this tab, so the line is left out.
    expect(banner.textContent).not.toMatch(/Last saved/);
    // Not a live region: the Workspace's polite region says it once.
    expect(banner).not.toHaveAttribute("role");
    expect(banner).not.toHaveAttribute("aria-live");
    await finish(canvasElement);
  });

  it("last saved", async () => {
    const canvasElement = await mount(() => column("0:42"));
    const banner = bannerOf(canvasElement);
    expect(within(banner).getByText(SENTENCE)).toBeVisible();
    expect(within(banner).getByText("Last saved 0:42 ago")).toBeVisible();
    await finish(canvasElement);
  });

  // The banner in German (#543, spec #483).
  it("last saved, auf Deutsch", async () => {
    const canvasElement = await mount(() => column("0:42"), {
      globals: { locale: "de" },
    });
    const banner = bannerOf(canvasElement);
    expect(within(banner).getByText("Offline. Änderungen werden erst gespeichert, wenn du wieder da bist.")).toBeVisible();
    expect(within(banner).getByText("Zuletzt gespeichert vor 0:42")).toBeVisible();
    await finish(canvasElement);
  });
});
