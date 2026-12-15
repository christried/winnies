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
// pop when the data turns stale.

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

/**
 * The bar around a line.
 * @param line the line (`[data-freshness]`)
 * @returns its bar
 */
const barOf = (line: HTMLElement) => line.parentElement!;

/**
 * A token's value on the root.
 * @param name the custom property
 * @returns its value
 */
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/**
 * Checks Kawaii's bar (frames 17b and 17b-phone), as it was before Minimal got its own (#820): the fresh disc's breathing
 * ring, the lips under the fresh and the stale discs, and the weights of the handoff.
 * @param canvasElement the part's container
 * @param phone whether the page is a phone's
 */
function expectKawaiiBar(canvasElement: HTMLElement, phone: boolean) {
  const [fresh] = linesOf(canvasElement, "fresh");
  expect(fresh!.querySelector("[data-fresh-ring]"), "the breathing ring").not.toBeNull();
  expect(fresh!.querySelector("[data-fresh-dot]")).toBeNull();
  expect(getComputedStyle(fresh!.querySelector("[data-fresh]")!).boxShadow, "the fresh disc's lip").toMatch(/ 0px 4px 0px -1px$/);
  expect(getComputedStyle(fresh!.querySelector("[data-fresh-detail]")!).fontWeight).toBe(phone ? "600" : "700");
}

/**
 * Checks Minimal's bar (#820): flat, with a 1px edge round the bar and each disc and no lip; a still dot on the fresh
 * disc in place of the breathing ring; the Look's display and strong weights.
 * @param canvasElement the part's container
 */
function expectMinimalBar(canvasElement: HTMLElement) {
  expect(document.documentElement).toHaveAttribute("data-look", "minimal");
  for (const line of canvasElement.querySelectorAll<HTMLElement>("[data-freshness]")) {
    const tone = line.dataset.tone!;
    expect(getComputedStyle(barOf(line)).boxShadow, `${tone}: the bar's edge`).toMatch(/ 0px 0px 0px 1px(, |$)/);
    const disc = getComputedStyle(line.querySelector("[data-fresh]")!).boxShadow;
    expect(disc, `${tone}: the disc's edge`).toMatch(/ 0px 0px 0px 1px inset$/);
    expect(disc, `${tone}: the disc's lip`).not.toMatch(/ 0px 4px 0px -1px/);
    expect(getComputedStyle(line.querySelector("[data-fresh-text]")!).fontWeight, `${tone}: the display weight`).toBe(token("--font-weight-display"));
    expect(getComputedStyle(line.querySelector("[data-fresh-detail]")!).fontWeight, `${tone}: the strong weight`).toBe(token("--font-weight-strong"));
  }
  const [fresh] = linesOf(canvasElement, "fresh");
  expect(fresh!.querySelector("[data-fresh-ring]"), "the breathing ring").toBeNull();
  const dot = fresh!.querySelector<HTMLElement>("[data-fresh-dot]");
  expect(dot, "the still dot").not.toBeNull();
  expect(dot!.checkVisibility()).toBe(true);
  expect(dot!.getAnimations({ subtree: true }), "the dot moves").toHaveLength(0);
  for (const tone of ["ageing", "stale", "reconnecting"])
    expect(linesOf(canvasElement, tone)[0]!.querySelector("[data-fresh-dot]"), tone).toBeNull();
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
    expectKawaiiBar(canvasElement, false);
    await parkPointer();
    await finish(canvasElement);
  });

  it("tones, phone", async () => {
    turning.value = freshnessLine(i18n.global.t, 47 * S, "live");
    const canvasElement = await mount(tones(), {
      motion: { rate: 0.000001 },
      viewport: "phone",
    });
    expect(within(canvasElement).getByText("Updated just now")).toBeVisible();
    expectKawaiiBar(canvasElement, true);
    await parkPointer();
    await finish(canvasElement);
  });

  it("tones, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    turning.value = freshnessLine(i18n.global.t, 47 * S, "live");
    const canvasElement = await mount(tones(), {
      globals: MINIMAL_GLOBALS,
      motion: { rate: 0.000001 },
    });
    expect(within(canvasElement).getByText("Updated just now")).toBeVisible();
    await withMotion("full", async () => {
      await frames(2);
      expectMinimalBar(canvasElement);
    });
    await parkPointer();
    await finish(canvasElement);
  });

  it("tones, Minimal, phone", {
    tags: ["look:minimal"],
  }, async () => {
    turning.value = freshnessLine(i18n.global.t, 47 * S, "live");
    const canvasElement = await mount(tones(), {
      globals: MINIMAL_GLOBALS,
      motion: { rate: 0.000001 },
      viewport: "phone",
    });
    expect(within(canvasElement).getByText("Updated just now")).toBeVisible();
    expectMinimalBar(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });
});
