import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import WinnieCompleteArea from "../../app/components/winnie/winnie-complete-area.vue";
import WinnieSummary from "../../app/components/winnie/winnie-summary.vue";
import { playCompleteBurst } from "../../app/utils/complete-burst";
import { page, section } from "../support/motion-kit";
import { animations, clickReplay, frames, live, particleCount, withMotion } from "../support/motion-play";
import { useMotionStory, withMotionSurface } from "../support/motion-surface";
import { COMPLETE_WINNIE } from "../support/run-fixtures";

// The first Complete of a Winnie on the Workspace (C02, #425), on the real summary and Complete area: the area waits
// folded while the completing row would travel, then unfurls, the confetti rains, Winniebert jumps in Party with his
// burst, the progress flashes and the Total Timer's well jellies. `useCompletion` plays it the same way, with
// `playCompleteBurst`, when the response to the Owner's own Won sets first completed at.

const WON = COMPLETE_WINNIE.challenges.length;

const CompleteBurst = defineComponent({
  name: "CompleteBurstStory",
  setup() {
    const { m } = useMotionStory();
    const summary = ref<{ celebrate: () => void } | null>(null);
    const area = ref<{ el: () => HTMLElement | null } | null>(null);

    const replay = () => playCompleteBurst(m, {
      area: area.value?.el(),
      celebrate: () => summary.value?.celebrate(),
      shown: () => true,
    });

    return () => page("Complete", { replay }, [
      section({
        id: "complete",
        title: "First Complete",
        moment: "C02",
        replay,
      }, [
        h("div", { style: "display:flex;flex-direction:column;gap:8px;width:1080px;padding-top:100px" }, [
          h(WinnieSummary, {
            ref: summary,
            name: COMPLETE_WINNIE.name,
            createdAt: COMPLETE_WINNIE.createdAt,
            state: "complete",
            mood: "party",
            total: { accumulatedSeconds: COMPLETE_WINNIE.totalAccumulatedSeconds, runningSince: null },
            won: WON,
            challengeCount: WON,
            runningCount: 0,
          }),
          h(WinnieCompleteArea, {
            ref: area,
            won: WON,
            totalSeconds: COMPLETE_WINNIE.totalAccumulatedSeconds,
          }),
        ]),
      ]),
    ]);
  },
});

const meta = {
  title: "Motion/Complete",
  decorators: [withMotionSurface],
  parameters: { motion: {} },
  render: () => CompleteBurst,
} satisfies Meta;

export default meta;

/** The Complete area's animations: its unfurl. */
function areaAnimations(canvasElement: HTMLElement): Animation[] {
  return within(canvasElement).getByRole("region", { name: "Winnie Complete" }).getAnimations();
}

export const Default: StoryObj<typeof meta> = {
  async play({ canvasElement, step }) {
    // The story mounts one tick after the surface has read its tokens, so the first element has to be waited for.
    await within(canvasElement).findByRole("region", { name: "Winnie Complete" });

    await step("under reduced motion the burst creates nothing: the calm end state is what shows", () => withMotion("reduce", async () => {
      await clickReplay(canvasElement);
      await frames(3);
      expect(animations()).toHaveLength(0);
      expect(particleCount()).toBe(0);
    }));

    await step("the area waits folded, then unfurls as the confetti flies", () => withMotion("full", async () => {
      await clickReplay(canvasElement);
      await frames(2);
      expect(areaAnimations(canvasElement).map(a => a.playState)).toEqual(["paused"]);
      expect(particleCount()).toBe(0);

      await waitFor(() => expect(areaAnimations(canvasElement).map(a => a.playState)).toEqual(["running"]));
      await waitFor(() => expect(particleCount()).toBeGreaterThan(0));
    }));

    await step("reduce cancels the running burst and empties the layer", () => withMotion("full", async () => {
      await clickReplay(canvasElement);
      await waitFor(() => expect(particleCount()).toBeGreaterThan(0));
      await withMotion("reduce", async () => {
        await waitFor(() => expect(live()).toHaveLength(0));
        expect(particleCount()).toBe(0);
      });
    }));
  },
};
