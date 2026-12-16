import type { FreshnessLook } from "../../../app/utils/freshness-line";
import { waitFor, within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { h, ref } from "vue";
import SharedFreshnessLine from "../../../app/components/shared/shared-freshness-line.vue";
import { freshnessLine } from "../../../app/utils/freshness-line";
import { expectQuietAfter, finish, parkPointer } from "../support/component-checks";
import { i18n } from "../support/i18n";
import { MINIMAL_GLOBALS } from "../support/minimal";
import { frames, stillLoops, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { step } from "../support/step";
import { page } from "../support/ui-kit";

// The Shared View's freshness line (#437, frames 17b and 17d): its four tones in the bar under the list. The line's
// wording comes from `freshnessLine` and is unit-tested there; this shows how each tone draws, and T10, the clock's
// pop when the data turns stale. In Minimal (#820) the bar is flat: no lips, 1px edges, the fresh disc a still dot with no
// ring round it, and the Look's display and strong weights.

const S = 1000;

// The third bar turns stale in the test; it starts ageing.
const turning = ref<FreshnessLook>(freshnessLine(i18n.global.t, 12 * S, "live"));

/**
 * The bar of the line whose tone is named.
 * @param canvasElement the part's container
 * @param tone the tone
 * @returns the bars with that tone
 */
function linesOf(canvasElement: HTMLElement, tone: string) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>(`[data-freshness][data-tone="${tone}"]`),
  ];
}

function tones() {
  return () => page(
    "Freshness line",
    h("div", { style: "max-width:900px;display:flex;flex-direction:column;gap:24px;padding-top:12px" }, [
      h(SharedFreshnessLine, {
        look: freshnessLine(i18n.global.t, 3 * S, "live"),
      }),
      h(SharedFreshnessLine, {
        look: freshnessLine(i18n.global.t, 12 * S, "live"),
      }),
      h(SharedFreshnessLine, { look: turning.value }),
      h(SharedFreshnessLine, {
        look: freshnessLine(i18n.global.t, 42 * S, "reconnecting"),
      }),
    ]),
  );
}

describe("Shared/Freshness line", () => {
  it("tones", async () => {
    turning.value = freshnessLine(i18n.global.t, 12 * S, "live");
    const canvasElement = await mount(tones(), {
      motion: { rate: 0.000001 },
    });
    const canvas = within(canvasElement);

    await step("each tone reads its line, with no live region", () => {
      expect(canvas.getByText("Updated just now")).toBeVisible();
      expect(canvas.getAllByText("Updated 12s ago")).toHaveLength(2);
      expect(canvas.getByText("Reconnecting…")).toBeVisible();
      expect(canvas.getByText("Last update 0:42 ago. Timers keep counting from there.")).toBeVisible();
      expect(canvasElement.querySelector("[aria-live], [role=status]")).toBeNull();
    });

    await step("T10 under reduced motion: the disc turns Butter and nothing moves", async () => {
      await expectQuietAfter(() => {
        turning.value = freshnessLine(i18n.global.t, 47 * S, "live");
      });
      await waitFor(() => expect(linesOf(canvasElement, "stale")).toHaveLength(1));
      turning.value = freshnessLine(i18n.global.t, 12 * S, "live");
      await frames(2);
    });

    await step("T10: the clock pops when the data turns stale", () => withMotion("full", async () => {
      turning.value = freshnessLine(i18n.global.t, 47 * S, "live");
      await waitFor(() => {
        const disc = linesOf(canvasElement, "stale")[0]?.querySelector("[data-fresh]");
        expect(disc?.getAnimations().length).toBeGreaterThan(0);
      });
    }));

    turning.value = freshnessLine(i18n.global.t, 47 * S, "live");
    expect(await canvas.findByText("Updated 47s ago")).toBeVisible();
    expect(canvas.getByText("Waiting for the next update. Timers keep counting.")).toBeVisible();
    stillLoops(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });
});

/**
 * The parts of each bar: the bar, its disc, its ring, its two lines.
 * @param canvasElement the part's container
 * @returns one entry per bar, in order
 */
function barsOf(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-freshness]"),
  ].map(line => ({
    tone: line.dataset.tone,
    bar: line.parentElement!,
    disc: line.querySelector<HTMLElement>("[data-fresh]")!,
    ring: line.querySelector<HTMLElement>("[data-fresh-ring]"),
    text: line.querySelector<HTMLElement>("[data-fresh-text]")!,
    detail: line.querySelector<HTMLElement>("[data-fresh-detail]")!,
  }));
}

/** A 1px edge drawn inside, with no lip under it: every other layer of the shadow is empty. */
const EDGE = /^(?:rgba\(0, 0, 0, 0\) 0px 0px 0px 0px, )*rgba?\([^)]*\) 0px 0px 0px 1px inset$/;

describe("Shared/Freshness line, Kawaii and Minimal", {
  tags: ["look:minimal"],
}, () => {
  for (const viewport of ["desktop", "phone"] as const) {
    it(`Kawaii keeps its lips, its ring and its weights, ${viewport}`, async () => {
      turning.value = freshnessLine(i18n.global.t, 12 * S, "live");
      const canvasElement = await mount(tones(), {
        globals: { look: "kawaii" },
        motion: { rate: 0.000001 },
        viewport,
      });
      const [fresh, ageing] = barsOf(canvasElement);
      expect(fresh!.ring, "the fresh disc's ring").not.toBeNull();
      expect(getComputedStyle(fresh!.disc).boxShadow).toMatch(/0px 4px 0px -1px$/);
      expect(getComputedStyle(ageing!.disc).boxShadow).toMatch(/0px 0px 0px 2px inset$/);
      expect(getComputedStyle(fresh!.detail).fontWeight).toBe(viewport === "phone"
        ? "600"
        : "700");
      stillLoops(canvasElement);
      await parkPointer();
      await finish(canvasElement);
    });

    it(`Minimal is flat: 1px edges, a still dot, Minimal's weights, ${viewport}`, async () => {
      turning.value = freshnessLine(i18n.global.t, 47 * S, "live");
      const canvasElement = await mount(tones(), {
        globals: MINIMAL_GLOBALS,
        motion: { rate: 0.000001 },
        viewport,
      });
      const bars = barsOf(canvasElement);
      expect(bars.map(b => b.tone)).toEqual([
        "fresh",
        "ageing",
        "stale",
        "reconnecting",
      ]);
      for (const { tone, bar, disc, ring, text, detail } of bars) {
        expect(ring, `the ${tone} disc's ring`).toBeNull();
        expect(getComputedStyle(disc).boxShadow, `the ${tone} disc's edge`).toMatch(EDGE);
        expect(getComputedStyle(bar).boxShadow, `the ${tone} bar's edge`).toMatch(/^(?:rgba\(0, 0, 0, 0\) 0px 0px 0px 0px, )*rgba?\([^)]*\) 0px 0px 0px 1px(?:,|$)/);
        // Minimal's tokens: --font-weight-display 600 and --font-weight-strong 500.
        expect(getComputedStyle(text).fontWeight, `the ${tone} line`).toBe("600");
        expect(getComputedStyle(detail).fontWeight, `the ${tone} detail`).toBe("500");
      }
      expect(bars[0]!.disc.getAnimations(), "the fresh dot moves").toHaveLength(0);
      stillLoops(canvasElement);
      await parkPointer();
      await finish(canvasElement);
    });
  }
});
