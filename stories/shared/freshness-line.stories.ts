import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { FreshnessLook } from "../../app/utils/freshness-line";
import { expect, waitFor, within } from "storybook/test";
import { h, ref } from "vue";
import { i18n } from "../../.storybook/i18n";
import SharedFreshnessLine from "../../app/components/shared/shared-freshness-line.vue";
import { freshnessLine } from "../../app/utils/freshness-line";
import { expectQuietAfter, finish, parkPointer } from "../support/component-checks";
import { frames, stillLoops, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { page } from "../support/ui-kit";

// The Shared View's freshness line (#437, frames 17b and 17d): its four tones in the bar under the list. The line's
// wording comes from `freshnessLine` and is unit-tested there; this shows how each tone draws, and T10, the clock's
// pop when the data turns stale.

const meta = {
  title: "Shared/Freshness line",
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const S = 1000;

// The third bar turns stale in the play; it starts ageing.
const turning = ref<FreshnessLook>(freshnessLine(i18n.global.t, 12 * S, "live"));

/**
 * The bar of the line whose tone is named.
 * @param canvasElement the story's canvas
 * @param tone the tone
 * @returns the bars with that tone
 */
function linesOf(canvasElement: HTMLElement, tone: string) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>(`[data-freshness][data-tone="${tone}"]`),
  ];
}

export const Tones: Story = {
  render: () => () => page(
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
  ),
  async play({ canvasElement, step }) {
    turning.value = freshnessLine(i18n.global.t, 12 * S, "live");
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
  },
};
