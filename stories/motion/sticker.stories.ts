import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, waitFor, within } from "storybook/test";
import { defineComponent, ref } from "vue";
import { expectQuietWhenReduced } from "../support/motion-checks";
import { block, page, reset, section } from "../support/motion-kit";
import { clickReplay, live, withMotion } from "../support/motion-play";
import { useMotionStory, withMotionSurface } from "../support/motion-surface";

// The Won sticker's slap (R17's landing, #326's review item): `m.sticker`, the ★ disc a Won row lands with. One element,
// played by the engine's recipe; the list calls it through `travelRows` once the row has travelled to the Won Group.

const Sticker = defineComponent({
  name: "StickerStory",
  setup() {
    const { m } = useMotionStory();
    const sticker = ref<HTMLElement | null>(null);

    const slap = () => {
      reset(sticker.value);
      m.sticker(sticker.value);
    };

    return () => page("Sticker", { replay: slap }, [
      section({
        id: "sticker",
        title: "Sticker",
        moment: "R17",
        replay: slap,
      }, [
        block({
          ref: sticker,
          w: 30,
          h: 30,
          tone: "gold",
          round: true,
          style: "transform:rotate(12deg)",
        }),
      ]),
    ]);
  },
});

const meta = {
  title: "Motion/Sticker",
  decorators: [withMotionSurface],
  parameters: { motion: {} },
  render: () => Sticker,
} satisfies Meta;

export default meta;

export const Default: StoryObj<typeof meta> = {
  async play({ canvasElement, step }) {
    // The story mounts one tick after the surface has read its tokens, so the first element has to be waited for.
    await within(canvasElement).findByRole("button", { name: "Replay" });

    await step("the replay slaps the sticker on once, and it comes to rest", () => withMotion("full", async () => {
      await clickReplay(canvasElement, "sticker");
      await waitFor(() => expect(live()).toHaveLength(1));
      const target = (live()[0]?.effect as KeyframeEffect | null)?.target as HTMLElement;
      expect(target.closest("[data-section=\"sticker\"]")).not.toBeNull();
      await waitFor(() => expect(live()).toHaveLength(0));
    }));

    await step("a replay creates no animation when reduced", () => expectQuietWhenReduced(canvasElement));
  },
};
