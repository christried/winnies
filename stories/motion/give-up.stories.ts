import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { FaceMood } from "../../shared/utils/mood";
import { expect, waitFor, within } from "storybook/test";
import { defineComponent, h, nextTick, ref } from "vue";
import UiFace from "../../app/components/ui/face.vue";
import WinnieSummary from "../../app/components/winnie/winnie-summary.vue";
import { playGiveUpInView, provideGiveUpFaces } from "../../app/composables/use-give-up-faces";
import { GIVE_UP_LEAD } from "../../app/utils/give-up-moment";
import { finish } from "../support/component-checks";
import { page, section } from "../support/motion-kit";
import { clickReplay, frames, isLoop, isRunningLoop, particleCount, withMotion } from "../support/motion-play";
import { useMotionStory, withMotionSurface } from "../support/motion-surface";
import { PAUSED_WINNIE } from "../support/run-fixtures";

// The give-up moment on the Workspace (C06, spec #763; 04-motion-and-sound.md Part 14), on the real summary and Faces:
// a Paused Winnie is given up, and in the render that shows it Glum, every part takes back the Mood it had. 160 ms on,
// the pill pops and Winniebert breathes in, turns Glum at the breath's top and sighs three Mist puffs; from 560 ms the
// Faces droop one by one and turn Glum; then he settles into the Glum loop and his tear wells. `useGiveUpMoment` plays
// it the same way when the Owner gives a Winnie up. A give up the server refuses takes the Winnie back while the moment
// plays: every part stops at once and stands at rest in the Mood it had.

const BEFORE: FaceMood[] = ["snooze", "ready", "won"];

const GiveUp = defineComponent({
  name: "GiveUpStory",
  setup() {
    const { m } = useMotionStory();
    const faces = provideGiveUpFaces();
    const summary = ref<{ sigh: (delay: number) => void } | null>(null);
    const givenUp = ref(true);

    const replay = async () => {
      givenUp.value = false;
      await nextTick();
      givenUp.value = true;
      await nextTick();
      playGiveUpInView(m, faces, GIVE_UP_LEAD.own, summary.value);
    };
    // The server refuses the give up 300 ms in, after the breath has begun: the Winnie goes back to Paused.
    const refuse = async () => {
      await replay();
      await new Promise(resolve => setTimeout(resolve, 300));
      givenUp.value = false;
    };

    return () => page("Give up", { replay }, [
      section({
        id: "give-up",
        title: "Given up",
        moment: "C06",
        replay,
      }, [
        h("div", { style: "display:flex;flex-direction:column;gap:16px;width:1080px" }, [
          h(WinnieSummary, {
            ref: summary,
            name: PAUSED_WINNIE.name,
            state: givenUp.value
              ? "given-up"
              : "paused",
            mood: givenUp.value
              ? "glum"
              : "snooze",
            total: { accumulatedSeconds: PAUSED_WINNIE.totalAccumulatedSeconds, runningSince: null },
            won: 1,
            challengeCount: BEFORE.length,
          }),
          h("div", { "style": "display:flex;flex-direction:column;gap:12px", "data-faces": "" }, BEFORE.map(mood => h(UiFace, {
            mood: givenUp.value
              ? "glum"
              : mood,
          }))),
        ]),
      ]),
      section({
        id: "refused",
        title: "Refused",
        moment: "C06",
        replay: refuse,
      }, []),
    ]);
  },
});

const meta = {
  title: "Motion/Give up",
  decorators: [withMotionSurface],
  parameters: { motion: {} },
  render: () => GiveUp,
} satisfies Meta;

export default meta;

const winniebertOf = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>("[data-hero] [data-winniebert]")!;
function facesOf(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-faces] [data-face]"),
  ];
}
const moodsOf = (canvasElement: HTMLElement) => facesOf(canvasElement).map(face => face.dataset.mood);

export const Default: StoryObj<typeof meta> = {
  async play({ canvasElement, step }) {
    await within(canvasElement).findAllByText(PAUSED_WINNIE.name);

    await step("at rest, Winniebert and every Face are Glum, Won and never-started ones included", async () => {
      expect(winniebertOf(canvasElement)).toHaveAttribute("data-mood", "glum");
      expect(moodsOf(canvasElement)).toEqual(["glum", "glum", "glum"]);
    });

    await step("under reduced motion nothing plays: Glum shows at once, with no puff", () => withMotion("reduce", async () => {
      await clickReplay(canvasElement);
      await frames(3);
      expect(winniebertOf(canvasElement)).toHaveAttribute("data-mood", "glum");
      expect(moodsOf(canvasElement)).toEqual(["glum", "glum", "glum"]);
      expect(document.getAnimations()).toHaveLength(0);
      expect(particleCount()).toBe(0);
    }));

    await step("the old Moods hold, then Winniebert sighs his puffs and turns Glum, and the Faces droop into Glum", () => withMotion("full", async () => {
      await clickReplay(canvasElement);
      await frames(1);
      expect(winniebertOf(canvasElement)).toHaveAttribute("data-mood", "snooze");
      expect(moodsOf(canvasElement)).toEqual(BEFORE);
      // Both of the summary's Given up pills pop, the desktop's and the phone's, of which one shows.
      const pills = [
        ...canvasElement.querySelectorAll<HTMLElement>("[data-hero] [data-state='given-up']"),
      ];
      expect(pills).toHaveLength(2);
      expect(pills.map(pill => pill.getAnimations().length)).toEqual([1, 1]);

      await waitFor(() => expect(particleCount()).toBe(3));
      await waitFor(() => expect(winniebertOf(canvasElement)).toHaveAttribute("data-mood", "glum"));
      await waitFor(() => expect(moodsOf(canvasElement)).toEqual(["glum", "glum", "glum"]), { timeout: 3000 });

      // Settled: the Glum loop breathes him, and his tear wells.
      await waitFor(() => {
        const loops = winniebertOf(canvasElement).getAnimations().filter(isRunningLoop);
        expect(loops.map(a => a.effect!.getComputedTiming().duration)).toEqual([2200 * 1.6]);
        expect(winniebertOf(canvasElement).querySelector("[data-face-accent]")!.getAnimations().filter(isRunningLoop)).toHaveLength(1);
      }, { timeout: 3000 });
      await waitFor(() => expect(particleCount()).toBe(0), { timeout: 3000 });
    }));

    await step("a refused give up stops the moment: every part stands at rest in the Mood it had, with no puff", () => withMotion("full", async () => {
      await clickReplay(canvasElement, "refused");
      await waitFor(() => expect(particleCount()).toBe(3));
      // The puffs would rise until 1.5 s in; the refusal at 300 ms takes them away at once.
      await waitFor(() => expect(particleCount()).toBe(0), { timeout: 500 });
      expect(winniebertOf(canvasElement)).toHaveAttribute("data-mood", "snooze");
      expect(moodsOf(canvasElement)).toEqual(BEFORE);
      // The Faces' jelly back out of Glum is today's change of Mood; nothing of the moment's 1.5 s is left after it.
      await waitFor(() => expect(document.getAnimations().filter(a => !isLoop(a))).toEqual([]), { timeout: 1000 });
      expect(winniebertOf(canvasElement)).toHaveAttribute("data-mood", "snooze");
      expect(moodsOf(canvasElement)).toEqual(BEFORE);
    }));

    await finish(canvasElement);
  },
};
