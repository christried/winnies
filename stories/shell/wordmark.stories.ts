import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import { useState } from "../../.storybook/nuxt/stubs";
import AppWordmark from "../../app/components/app-wordmark.vue";
import { expectHalo } from "../support/component-checks";
import { expectQuietWhenReduced } from "../support/motion-checks";
import { replayButton } from "../support/motion-kit";
import { frames, runningLoops, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";

// The living wordmark (#511): the Workspace's nav wordmark, a link home whose letters drop in once per page load and
// then wave. One component draws it on every surface (`WordmarkLetters`), so this story stands for the Shared View's,
// the Landing's and the Changelog's too. "Replay after a reload" mounts it anew as a fresh page load would; "Replay after
// coming back" mounts it anew in the same page load.

const DROPPED_KEY = "wordmark:nav-dropped";

const WordmarkStage = defineComponent({
  name: "WordmarkStory",
  setup() {
    const mount = ref(0);
    const reload = () => {
      useState(DROPPED_KEY).value = false;
      mount.value++;
    };
    const back = () => {
      mount.value++;
    };
    // Each story starts as a fresh page load.
    useState(DROPPED_KEY).value = false;
    return () => h("div", { style: "display:flex;flex-direction:column;gap:16px;padding:16px" }, [
      h("div", { style: "display:flex;gap:8px" }, [
        replayButton({ id: "all", label: "after a reload", onClick: reload }),
        replayButton({ id: "back", label: "after coming back", onClick: back }),
      ]),
      h("header", { "data-wordmark-header": "" }, [
        h(AppWordmark, { key: mount.value }),
      ]),
    ]);
  },
});

const meta = {
  title: "Shell/Wordmark",
  decorators: [withMotionSurface],
  render: () => WordmarkStage,
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** The letter boxes, which the drop moves. */
function boxes(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-wordmark-letter]"),
  ];
}

/** The drops running on the letter boxes now (their own animations, not the letters' wave). */
const drops = (canvasElement: HTMLElement) => boxes(canvasElement).flatMap(el => el.getAnimations()).filter(a => a.playState === "running");

const header = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>("[data-wordmark-header]")!;

export const Default: Story = {
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);
    const link = () => canvas.getByRole("link", { name: "winnies, home" });
    await waitFor(() => expect(link()).toBeVisible());

    await step("seven letters, hidden on their own: the link names the wordmark", () => {
      expect(boxes(canvasElement)).toHaveLength(7);
      expect(link()).toHaveTextContent("winnies");
    });

    await step("after a reload the letters drop one after another, then the wave runs through them", () => withMotion("full", async () => {
      const height = header(canvasElement).offsetHeight;
      canvas.getByRole("button", { name: "Replay after a reload" }).click();
      await waitFor(() => expect(drops(canvasElement)).toHaveLength(7));
      const delays = drops(canvasElement).map(a => Number(a.effect!.getComputedTiming().delay));
      expect(delays).toEqual(delays.toSorted((a, b) => a - b));
      expect(header(canvasElement).offsetHeight).toBe(height);
      await waitFor(() => expect(drops(canvasElement)).toHaveLength(0), { timeout: 3000 });
      await waitFor(async () => expect(await runningLoops(header(canvasElement))).toHaveLength(7), { timeout: 3000 });
      expect(header(canvasElement).offsetHeight).toBe(height);
      for (const el of boxes(canvasElement))
        expect(getComputedStyle(el).opacity).toBe("1");
    }));

    await step("coming back in the same page load drops nothing, and the wave goes on", () => withMotion("full", async () => {
      canvas.getByRole("button", { name: "Replay after coming back" }).click();
      await frames(3);
      expect(drops(canvasElement)).toHaveLength(0);
      await waitFor(async () => expect(await runningLoops(header(canvasElement))).toHaveLength(7), { timeout: 3000 });
    }));

    await step("the link takes the focus and shows its ring while the letters move", async () => {
      // Past the two Replay buttons, as a keyboard reaches it.
      for (let i = 0; i < 5 && document.activeElement !== link(); i++)
        await userEvent.tab();
      expect(link()).toHaveFocus();
      expect(link().matches(":focus-visible")).toBe(true);
      expectHalo(link());
      link().blur();
    });

    await step("under reduced motion nothing drops and nothing waves", () => expectQuietWhenReduced(canvasElement));
  },
};
