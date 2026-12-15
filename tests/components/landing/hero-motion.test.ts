import type { SignInProvider } from "../../../shared/utils/sign-in-provider";
import type { FakeSource } from "../support/motion-surface";
import { waitFor, within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { defineComponent, h, onBeforeUnmount, ref } from "vue";
import LandingHero from "../../../app/components/landing/landing-hero.vue";
import { useState } from "../nuxt/stubs";
import { expectQuietWhenReduced } from "../support/motion-checks";
import { replayButton } from "../support/motion-kit";
import { frames, layerEl, runningLoops, withMotion } from "../support/motion-play";
import { useMotionStory } from "../support/motion-surface";
import { mount } from "../support/mount";
import { realPointer } from "../support/real-pointer";
import { step } from "../support/step";
import { t } from "../support/words";

// The Landing hero's motion (#459, frame 19e): S03 the wordmark drop and the hero's entrance with it (#650), S04 the
// parallax chips, S05 the sign-in nudge.
// The hero as the Landing shows it, under a surface whose clock the story steers. "Replay after a reload" mounts the
// hero anew as a fresh page load would; "Replay after coming back" mounts it anew in the same page load, as a visit to
// another page and back would.

const DROPPED_KEY = "landing:wordmark-dropped";

/** What a beat of the story's clock met and did: whether the sign-ins' box was hovered at it, and whether Discord's wiggle began. */
interface Beat {
  hovered: boolean;
  nudged: boolean;
}

/**
 * The wiggles on a sign-in button now: its animations that are not the stylesheet's own (a hover's transition).
 *
 * @param provider whose button
 * @returns its wiggles, started or waiting for their turn
 */
function wiggles(provider: SignInProvider): Animation[] {
  return (document.querySelector<HTMLElement>(`[data-nudge] [data-provider="${provider}"]`)?.getAnimations() ?? [])
    .filter(a => !(a instanceof CSSTransition) && !(a instanceof CSSAnimation));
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
      const before = new Set(wiggles("discord"));
      queueMicrotask(() => stage.beats.push({
        hovered,
        nudged: wiggles("discord").some(a => !before.has(a)),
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
        h(LandingHero, { key: mount.value }),
      ]),
    ]);
  },
});

/** The wordmark's letter boxes, which the drop moves. */
function letters(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("h1 [data-wordmark-letter]"),
  ];
}

/** The animations running on the letters now. */
const letterDrops = (canvasElement: HTMLElement) => letters(canvasElement).flatMap(el => el.getAnimations()).filter(a => a.playState === "running");

/** The headline and a sign-in under the wordmark: what drops in while the letters still fall (#650). */
function underTheWordmark(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  return [
    canvas.getByText(t("landing.hero.headline")),
    canvas.getByRole("button", {
      name: t("account.signInWithDiscord"),
    }),
  ];
}

/** Winniebert, who arrives from the right with his chips after the headline and the buttons (#650). */
function winniebert(canvasElement: HTMLElement) {
  return within(canvasElement).getByRole("button", {
    name: t("common.boopWinniebert"),
  });
}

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

/**
 * Waits until neither sign-in wiggles and neither is about to: no wiggle for five frames on end. A wiggle that has just
 * ended has left the button's animations before it hands the turn to Twitch, a frame later, so an empty list for a
 * moment is not the end of the pair's turns. The two nudges of a step can be under way at once, each with its own pair.
 */
async function stillAfterTheirTurns() {
  await waitFor(async () => {
    for (let frame = 0; frame < 5; frame++) {
      expect([
        ...wiggles("discord"),
        ...wiggles("twitch"),
      ]).toHaveLength(0);
      await frames(1);
    }
  }, { timeout: 4000 });
}

/**
 * Moves the test's clock on, and waits for the beat that the move makes.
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

/** The clock stands still unless a test says otherwise, so no nudge comes in between. */
const STILL = { rate: 0.000001 };

describe("Landing/Hero motion", () => {
  it("wordmark drop", async () => {
    const canvasElement = await mount(HeroStage, {
      motion: STILL,
    });

    const canvas = within(canvasElement);
    await canvas.findByRole("heading", { level: 1, name: "winnies" });

    await step("after a reload the seven letters drop, one after another, and sparkles burst as they land", () => withMotion("full", async () => {
      canvas.getByRole("button", { name: "Replay after a reload" }).click();
      await waitFor(() => expect(letterDrops(canvasElement)).toHaveLength(7));
      const delays = letterDrops(canvasElement).map(a => Number(a.effect!.getComputedTiming().delay));
      expect(delays).toEqual(delays.toSorted((a, b) => a - b));
      // The headline, the buttons and Winniebert wait out of sight as the letters start to drop (#650).
      for (const el of [
        ...underTheWordmark(canvasElement),
        winniebert(canvasElement),
      ])
        expect(el).not.toBeVisible();
      // The headline and the buttons drop in while the letters still fall: the last one lands 1.4 s in, they show by 0.8 s.
      await waitFor(() => {
        for (const el of underTheWordmark(canvasElement))
          expect(el).toBeVisible();
      }, { timeout: 3000 });
      expect(letterDrops(canvasElement)).not.toHaveLength(0);
      // Then Winniebert arrives.
      await waitFor(() => expect(winniebert(canvasElement)).toBeVisible(), { timeout: 3000 });
      await waitFor(() => expect(layerEl().children.length).toBeGreaterThan(0), { timeout: 3000 });
      await waitFor(() => expect(letterDrops(canvasElement)).toHaveLength(0), { timeout: 3000 });
      // At rest: the pose is gone and every letter shows.
      for (const el of letters(canvasElement))
        expect(getComputedStyle(el).opacity).toBe("1");
    }));

    await step("coming back in the same page load drops nothing: the wordmark, the headline, the buttons and Winniebert are there at rest", () => withMotion("full", async () => {
      canvas.getByRole("button", { name: "Replay after coming back" }).click();
      await frames(3);
      expect(letterDrops(canvasElement)).toHaveLength(0);
      for (const el of letters(canvasElement))
        expect(getComputedStyle(el).opacity).toBe("1");
      for (const el of [
        ...underTheWordmark(canvasElement),
        winniebert(canvasElement),
      ])
        expect(el).toBeVisible();
    }));

    await step("under reduced motion nothing drops and nothing bursts", () => expectQuietWhenReduced(canvasElement));

    await step("under reduced motion a reload shows the headline, the buttons and Winniebert at once", () => withMotion("reduce", async () => {
      canvas.getByRole("button", { name: "Replay after a reload" }).click();
      await frames(3);
      for (const el of [
        ...underTheWordmark(canvasElement),
        winniebert(canvasElement),
      ])
        expect(el).toBeVisible();
    }));
  });

  it("parallax chips", async () => {
    const canvasElement = await mount(HeroStage, {
      motion: STILL,
    });

    const canvas = within(canvasElement);
    await canvas.findByRole("heading", { level: 1, name: "winnies" });

    await step("the five chips bob on their own loops, and the Live chip's dot glows", () => withMotion("full", async () => {
      canvas.getByRole("button", { name: "Replay after a reload" }).click();
      // Once Winniebert has arrived with them (#650): until then the chips furthest right wait outside the view, where
      // their loops pause.
      await waitFor(async () => {
        const boxes = chipBoxes(canvasElement);
        expect(boxes).toHaveLength(5);
        // Timer, Counter, Live (its bob and its dot's glow), progress, Face.
        const loops = await Promise.all(boxes.map(async box => (await runningLoops(box)).length));
        expect(loops).toEqual([1, 1, 2, 1, 1]);
      }, { timeout: 3000 });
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
  });

  it("sign in nudge", async () => {
    const canvasElement = await mount(HeroStage, {
      // The clock stands still until the test moves it: a beat comes when a step asks for one, never in between.
      motion: { ...STILL, byHand: true },
    });

    const canvas = within(canvasElement);
    const signIn = await canvas.findByRole("button", {
      name: t("account.signInWithDiscord"),
    });

    await step("Sign in wiggles every 8 s of the clock", () => withMotion("full", async () => {
      // The hero counts from its first beat.
      expect((await pass(1000)).nudged).toBe(false);
      expect((await pass(7000)).nudged).toBe(false);
      expect((await pass(1000)).nudged).toBe(true);
      expect((await pass(7000)).nudged).toBe(false);
      expect((await pass(1000)).nudged).toBe(true);
      await stillAfterTheirTurns();
    }));

    await step("Twitch wiggles right after Discord's wiggle ends, the same keyframes and 900 ms", () => withMotion("full", async () => {
      expect((await pass(8000)).nudged).toBe(true);
      // Discord goes first and Twitch waits for it.
      expect(wiggles("twitch")).toHaveLength(0);
      const [first] = wiggles("discord");
      expect(first!.effect!.getComputedTiming().duration).toBe(900);
      await first!.finished;
      await waitFor(() => expect(wiggles("twitch")).toHaveLength(1));
      const [second] = wiggles("twitch");
      expect(second!.effect!.getComputedTiming().duration).toBe(900);
      expect((second!.effect as KeyframeEffect).getKeyframes()).toEqual((first!.effect as KeyframeEffect).getKeyframes());
      expect(wiggles("discord")).toHaveLength(0);
      await waitFor(() => expect(wiggles("twitch")).toHaveLength(0), { timeout: 3000 });
    }));

    await step("Twitch holds still when it is focused by the time of its turn", () => withMotion("full", async () => {
      expect((await pass(8000)).nudged).toBe(true);
      const twitch = canvas.getByRole("button", {
        name: t("account.signInWithTwitch"),
      });
      twitch.focus();
      await wiggles("discord")[0]!.finished;
      await frames(5);
      expect(wiggles("twitch")).toHaveLength(0);
      twitch.blur();
    }));

    await step("not while it is focused", () => withMotion("full", async () => {
      signIn.focus();
      expect((await pass(8000)).nudged).toBe(false);
      signIn.blur();
    }));

    const pointer = (await realPointer())!;
    await step("not while it is hovered", () => withMotion("full", async () => {
      await pointer.hover(signIn);
      const beat = await pass(8000);
      await pointer.unhover(document.body);
      // The pointer was on the button at the beat itself, and the beat left it alone.
      expect(beat).toEqual({ hovered: true, nudged: false });
    }));

    await step("not under reduced motion", () => withMotion("reduce", async () => {
      // Two beats, the second 8 s after the first: one of them is due whatever the steps before did.
      expect((await pass(8000)).nudged).toBe(false);
      expect((await pass(8000)).nudged).toBe(false);
    }));
  });
});
