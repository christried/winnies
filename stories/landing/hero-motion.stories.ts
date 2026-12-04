import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import { useState } from "../../.storybook/nuxt/stubs";
import LandingHero from "../../app/components/landing/landing-hero.vue";
import { expectQuietWhenReduced } from "../support/motion-checks";
import { replayButton } from "../support/motion-kit";
import { frames, layerEl, live, runningLoops, withMotion } from "../support/motion-play";
import { useMotionStory, withMotionSurface } from "../support/motion-surface";
import { realPointer } from "../support/real-pointer";

// The Landing hero's motion (#459, frame 19e): S03 the wordmark drop, S04 the parallax chips, S05 the sign-in nudge.
// The hero as the Landing shows it, under a surface whose clock the story steers. "Replay after a reload" mounts the
// hero anew as a fresh page load would; "Replay after coming back" mounts it anew in the same page load, as a visit to
// another page and back would.

const DROPPED_KEY = "landing:wordmark-dropped";

const HeroStage = defineComponent({
  name: "HeroMotionStory",
  setup() {
    useMotionStory();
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
    return () => h("div", { style: "display:flex;flex-direction:column;gap:12px;max-width:1440px" }, [
      h("div", { style: "display:flex;gap:8px;padding:0 32px" }, [
        replayButton({ id: "all", label: "after a reload", onClick: reload }),
        replayButton({ id: "back", label: "after coming back", onClick: back }),
      ]),
      h("main", [
        h(LandingHero, { key: mount.value, signingIn: false }),
      ]),
    ]);
  },
});

const meta = {
  title: "Landing/Hero motion",
  decorators: [withMotionSurface],
  parameters: {
    // The clock stands still unless a story says otherwise, so no nudge comes in between.
    motion: { rate: 0.000001 },
  },
  render: () => HeroStage,
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** The wordmark's letter boxes, which the drop moves. */
function letters(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("h1 [data-wordmark-letter]"),
  ];
}

/** The animations running on the letters now. */
const letterDrops = (canvasElement: HTMLElement) => letters(canvasElement).flatMap(el => el.getAnimations()).filter(a => a.playState === "running");

export const WordmarkDrop: Story = {
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);
    await canvas.findByRole("heading", { level: 1, name: "winnies" });

    await step("after a reload the seven letters drop, one after another, and sparkles burst as they land", () => withMotion("full", async () => {
      canvas.getByRole("button", { name: "Replay after a reload" }).click();
      await waitFor(() => expect(letterDrops(canvasElement)).toHaveLength(7));
      const delays = letterDrops(canvasElement).map(a => Number(a.effect!.getComputedTiming().delay));
      expect(delays).toEqual(delays.toSorted((a, b) => a - b));
      await waitFor(() => expect(layerEl().children.length).toBeGreaterThan(0), { timeout: 3000 });
      await waitFor(() => expect(letterDrops(canvasElement)).toHaveLength(0), { timeout: 3000 });
      // At rest: the pose is gone and every letter shows.
      for (const el of letters(canvasElement))
        expect(getComputedStyle(el).opacity).toBe("1");
    }));

    await step("coming back in the same page load drops nothing: the wordmark is there at rest", () => withMotion("full", async () => {
      canvas.getByRole("button", { name: "Replay after coming back" }).click();
      await frames(3);
      expect(letterDrops(canvasElement)).toHaveLength(0);
      for (const el of letters(canvasElement))
        expect(getComputedStyle(el).opacity).toBe("1");
    }));

    await step("under reduced motion nothing drops and nothing bursts", () => expectQuietWhenReduced(canvasElement));
  },
};

/** The five chips' gliding boxes. */
function chipBoxes(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-hero-chip]"),
  ];
}

/** Moves the pointer over the hero, as a fraction of its width and height. */
function pointAt(canvasElement: HTMLElement, x: number, y: number) {
  const hero = canvasElement.querySelector("section")!;
  const r = hero.getBoundingClientRect();
  hero.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: r.left + r.width * x, clientY: r.top + r.height * y }));
}

/** Where a chip has glided to, in px, from its resting place. */
function offset(el: HTMLElement) {
  const t = new DOMMatrixReadOnly(getComputedStyle(el).transform);
  return { x: t.m41, y: t.m42 };
}

export const ParallaxChips: Story = {
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);
    await canvas.findByRole("heading", { level: 1, name: "winnies" });

    await step("the five chips bob on their own loops", () => withMotion("full", async () => {
      canvas.getByRole("button", { name: "Replay after a reload" }).click();
      await waitFor(async () => {
        const boxes = chipBoxes(canvasElement);
        expect(boxes).toHaveLength(5);
        for (const box of boxes)
          expect(await runningLoops(box)).toHaveLength(1);
      });
    }));

    await step("the chips glide toward the pointer, the deeper ones further", () => withMotion("full", async () => {
      pointAt(canvasElement, 1, 1);
      await waitFor(() => {
        const moved = chipBoxes(canvasElement).map(offset);
        for (const o of moved) {
          expect(o.x).toBeGreaterThan(0);
          expect(o.y).toBeGreaterThan(0);
        }
        // Depths 1.3, 1.8, 0.9, 1.5, 2.2: the Complete chip goes furthest, the Counter least.
        expect(moved[4]!.x).toBeGreaterThan(moved[2]!.x);
      }, { timeout: 2000 });
      await waitFor(() => expect(chipBoxes(canvasElement).flatMap(el => el.getAnimations()).filter(a => a.playState === "running")).toHaveLength(0));
      expect(offset(chipBoxes(canvasElement)[4]!).x).toBeCloseTo(0.5 * 2.2 * 36, 0);
    }));

    await step("reduced motion puts the chips back at rest, and they stand still", () => withMotion("reduce", async () => {
      await frames(3);
      expect(chipBoxes(canvasElement).map(offset)).toEqual(Array.from({ length: 5 }, () => ({ x: 0, y: 0 })));
      pointAt(canvasElement, 0, 0);
      await frames(3);
      expect(document.getAnimations()).toHaveLength(0);
      expect(chipBoxes(canvasElement).map(offset)).toEqual(Array.from({ length: 5 }, () => ({ x: 0, y: 0 })));
    }));

    await step("under reduced motion a fresh hero has no loop", () => expectQuietWhenReduced(canvasElement));
  },
};

/** The box around the hero's Sign in that wiggles. */
const nudgeBox = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>("[data-nudge]")!;

/** The wiggles the box played or is playing, counted by the animations made on it. */
function countNudges(el: HTMLElement) {
  const seen = new Set<Animation>();
  const timer = setInterval(() => el.getAnimations().forEach(a => seen.add(a)), 50);
  return {
    stop: () => clearInterval(timer),
    get count() {
      el.getAnimations().forEach(a => seen.add(a));
      return seen.size;
    },
  };
}

export const SignInNudge: Story = {
  parameters: {
    // Eight source seconds pass in half a real second: a nudge about every 0.5 s.
    motion: { rate: 16 },
  },
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);
    const signIn = await canvas.findByRole("button", { name: "Sign in with Discord" });

    await step("Sign in wiggles every 8 s of the clock", () => withMotion("full", async () => {
      const nudges = countNudges(nudgeBox(canvasElement));
      try {
        await waitFor(() => expect(nudges.count).toBeGreaterThanOrEqual(2), { timeout: 3000 });
      }
      finally {
        nudges.stop();
      }
    }));

    await step("not while it is focused", () => withMotion("full", async () => {
      signIn.focus();
      await waitFor(() => expect(live().filter(a => (a.effect as KeyframeEffect).target === nudgeBox(canvasElement))).toHaveLength(0));
      const nudges = countNudges(nudgeBox(canvasElement));
      await new Promise(resolve => setTimeout(resolve, 1500));
      nudges.stop();
      expect(nudges.count).toBe(0);
      signIn.blur();
    }));

    const pointer = await realPointer();
    if (pointer) {
      await step("not while it is hovered", () => withMotion("full", async () => {
        await pointer.hover(signIn);
        await waitFor(() => expect(live().filter(a => (a.effect as KeyframeEffect).target === nudgeBox(canvasElement))).toHaveLength(0));
        const nudges = countNudges(nudgeBox(canvasElement));
        await new Promise(resolve => setTimeout(resolve, 1500));
        nudges.stop();
        await pointer.unhover(document.body);
        expect(nudges.count).toBe(0);
      }));
    }

    await step("not under reduced motion", () => withMotion("reduce", async () => {
      await frames(3);
      const nudges = countNudges(nudgeBox(canvasElement));
      await new Promise(resolve => setTimeout(resolve, 1500));
      nudges.stop();
      expect(nudges.count).toBe(0);
    }));
  },
};
