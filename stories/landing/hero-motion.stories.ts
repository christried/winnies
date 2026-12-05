import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { FakeSource } from "../support/motion-surface";
import { expect, waitFor, within } from "storybook/test";
import { defineComponent, h, onBeforeUnmount, ref } from "vue";
import { useState } from "../../.storybook/nuxt/stubs";
import LandingHero from "../../app/components/landing/landing-hero.vue";
import { expectQuietWhenReduced } from "../support/motion-checks";
import { replayButton } from "../support/motion-kit";
import { frames, layerEl, runningLoops, withMotion } from "../support/motion-play";
import { useMotionStory, withMotionSurface } from "../support/motion-surface";
import { realPointer } from "../support/real-pointer";

// The Landing hero's motion (#459, frame 19e): S03 the wordmark drop, S04 the parallax chips, S05 the sign-in nudge.
// The hero as the Landing shows it, under a surface whose clock the story steers. "Replay after a reload" mounts the
// hero anew as a fresh page load would; "Replay after coming back" mounts it anew in the same page load, as a visit to
// another page and back would.

const DROPPED_KEY = "landing:wordmark-dropped";

/** What a beat of the story's clock met and did: whether Sign in's box was hovered at it, and whether it wiggled. */
interface Beat {
  hovered: boolean;
  nudged: boolean;
}

/** The mounted story's clock source and the beats it has had, for the play function to move and read. */
const stage: { source: FakeSource | null; beats: Beat[] } = { source: null, beats: [] };

const HeroStage = defineComponent({
  name: "HeroMotionStory",
  setup() {
    const { clock, source } = useMotionStory();
    stage.source = source;
    stage.beats = [];
    // Each beat is written down once every listener has heard it: the hero's own decides about the nudge in the same
    // turn, so what is read here is what it saw.
    onBeforeUnmount(clock.onBeat(() => {
      const box = document.querySelector<HTMLElement>("[data-nudge]");
      if (!box)
        return;
      const hovered = box.matches(":hover");
      const before = new Set(box.getAnimations());
      queueMicrotask(() => stage.beats.push({
        hovered,
        nudged: box.getAnimations().some(a => !before.has(a)),
      }));
    }));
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

    await step("the five chips bob on their own loops, and the Live chip's dot glows", () => withMotion("full", async () => {
      canvas.getByRole("button", { name: "Replay after a reload" }).click();
      await waitFor(async () => {
        const boxes = chipBoxes(canvasElement);
        expect(boxes).toHaveLength(5);
        // Timer, Counter, Live (its bob and its dot's glow), progress, Face.
        const loops = await Promise.all(boxes.map(async box => (await runningLoops(box)).length));
        expect(loops).toEqual([1, 1, 2, 1, 1]);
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
        // Depths 1.3, 0.9, 1.8, 1.5, 2.2: the Face chip goes furthest, the Counter least.
        expect(moved[4]!.x).toBeGreaterThan(moved[1]!.x);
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

/**
 * Moves the story's clock on, and waits for the beat that the move makes.
 *
 * @param ms how far, in the clock's own time
 * @returns what that beat met and did
 */
async function pass(ms: number): Promise<Beat> {
  const source = stage.source!;
  const heard = stage.beats.length;
  source.set(source.now() + ms);
  await waitFor(() => expect(stage.beats).toHaveLength(heard + 1));
  return stage.beats[heard]!;
}

export const SignInNudge: Story = {
  parameters: {
    // The clock stands still until the story moves it: a beat comes when a step asks for one, never in between.
    motion: { byHand: true },
  },
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);
    const signIn = await canvas.findByRole("button", { name: "Sign in with Discord" });

    await step("Sign in wiggles every 8 s of the clock", () => withMotion("full", async () => {
      // The hero counts from its first beat.
      expect((await pass(1000)).nudged).toBe(false);
      expect((await pass(7000)).nudged).toBe(false);
      expect((await pass(1000)).nudged).toBe(true);
      expect((await pass(7000)).nudged).toBe(false);
      expect((await pass(1000)).nudged).toBe(true);
    }));

    await step("not while it is focused", () => withMotion("full", async () => {
      signIn.focus();
      expect((await pass(8000)).nudged).toBe(false);
      signIn.blur();
    }));

    const pointer = await realPointer();
    if (pointer) {
      await step("not while it is hovered", () => withMotion("full", async () => {
        await pointer.hover(signIn);
        const beat = await pass(8000);
        await pointer.unhover(document.body);
        // The pointer was on the button at the beat itself, and the beat left it alone.
        expect(beat).toEqual({ hovered: true, nudged: false });
      }));
    }

    await step("not under reduced motion", () => withMotion("reduce", async () => {
      // Two beats, the second 8 s after the first: one of them is due whatever the steps before did.
      expect((await pass(8000)).nudged).toBe(false);
      expect((await pass(8000)).nudged).toBe(false);
    }));
  },
};
