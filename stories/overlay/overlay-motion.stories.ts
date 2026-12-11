import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { OverlaySettings } from "../../shared/schemas/overlay-settings";
import type { MotionParameters } from "../support/motion-surface";
import type { OverlayFramePaging } from "../support/overlay-frame";
import { expect, waitFor, within } from "storybook/test";
import { ref } from "vue";
import { overlayMotion } from "../../app/utils/overlay-look/motion";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../shared/schemas/overlay-settings";
import { animations, isLoop, particleCount, runningLoops, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { gamesOnShow, picture, restingCard } from "../support/overlay-checks";
import { COMPLETE_OVERLAY_WINNIE, JUST_WON_ID, JUST_WON_SINGLE_PAGE_WINNIE, OVERLAY_GLOBALS, overlayFrame, PAGES_WINNIE } from "../support/overlay-frame";

// How much the Overlay moves by its Owner's settings (#693, spec #477 stories 48 to 51; Part 9 of 04-motion-and-sound,
// frame 29e): a 1920 × 1080 browser source over the busy stand-in, light and Broadcast whatever the toolbar says. The
// settings sit on the element that holds the surface (`overlayMotion`), as the Overlay page puts them on its <body>.
// Calm: the pages fade, the WON! stamp fades in upright with no card hop, the Complete entrance fades in, its keyline
// stands, and there are no sparkles, no loops and no particles. The confetti off: Full motion and no particle. Reduced
// motion in the browser source still wins.

const meta = {
  title: "Overlay/Motion",
  tags: ["frame:broadcast"],
  decorators: [withMotionSurface],
  globals: OVERLAY_GLOBALS,
  parameters: {
    motion: { rate: 0.000001, reducedIsCalm: true },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Calm, with the confetti on. */
const CALM: OverlaySettings = { ...OVERLAY_SETTINGS_DEFAULTS, motion: "calm" };
/** Full, with the confetti off. */
const CONFETTI_OFF: OverlaySettings = { ...OVERLAY_SETTINGS_DEFAULTS, confetti: false };

/**
 * The surface's parameters for some settings: the meta's, and their attributes on the surface's root.
 * @param settings the Owner's settings
 * @returns the story's `parameters`
 */
function surface(settings: OverlaySettings): { motion: MotionParameters } {
  return {
    motion: {
      rate: 0.000001,
      reducedIsCalm: true,
      rootAttrs: {
        ...overlayMotion(settings),
      },
    },
  };
}

const rowOf = (canvasElement: HTMLElement, id: string) => canvasElement.querySelector<HTMLElement>(`[data-row="${id}"]`)!;
const stampOf = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>("[data-won-stamp]");
const bannerOf = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>("[data-complete-banner]");
function sparklesOf(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-sparkle]"),
  ];
}

/**
 * An element's animations that are no loop.
 * @param el the element
 * @returns them
 */
const played = (el: Element) => el.getAnimations().filter(a => !isLoop(a));

/**
 * What an animation's keyframes set, by property, the offsets left out.
 * @param a the animation
 * @returns the properties
 */
function animated(a: Animation): string[] {
  return [
    ...new Set((a.effect as KeyframeEffect).getKeyframes().flatMap(k => Object.keys(k).filter(key => ![
      "offset",
      "computedOffset",
      "easing",
      "composite",
    ].includes(key)))),
  ];
}

/**
 * Checks that an element plays one calm fade: its opacity alone, over --dur-base.
 * @param el the element
 * @param to the opacity it fades to, as the keyframes spell it
 * @param from the opacity it fades from
 */
function fadesOnce(el: Element, to: string, from = "0") {
  const fades = played(el);
  expect(fades).toHaveLength(1);
  expect(animated(fades[0]!)).toEqual(["opacity"]);
  expect(fades[0]!.effect?.getComputedTiming().duration).toBe(240);
  expect((fades[0]!.effect as KeyframeEffect).getKeyframes().map(k => k.opacity)).toEqual([from, to]);
}

/**
 * Whether an element stands upright: its transform turns it by nothing.
 * @param el the element
 * @returns true when upright
 */
function upright(el: Element) {
  const matrix = new DOMMatrix(getComputedStyle(el).transform);
  return matrix.a === 1 && matrix.b === 0;
}

/** Elden Ring waits for its stamp, its row still open. */
const WAITING: OverlayFramePaging = {
  page: 0,
  turn: 0,
  fill: null,
  queue: [JUST_WON_ID],
};

/** The stamp stories' pages and stamp, which their plays move on. */
const stampPaging = ref<OverlayFramePaging>(WAITING);

/**
 * Moves a stamp story on to a phase of Elden Ring's stamp, or past it.
 * @param phase the stamp's phase, or null once it has left
 */
function stampPhase(phase: "show" | "leave" | null) {
  stampPaging.value = {
    page: 0,
    turn: 0,
    fill: null,
    stamp: phase && { id: JUST_WON_ID, phase, until: 0 },
  };
}

/**
 * Elden Ring's stamp shows.
 * @param canvasElement the story's canvas
 * @returns the stamp
 */
async function stampShows(canvasElement: HTMLElement) {
  stampPaging.value = WAITING;
  await waitFor(() => expect(stampOf(canvasElement)).toBeNull());
  stampPhase("show");
  await waitFor(() => expect(stampOf(canvasElement)).not.toBeNull());
  return stampOf(canvasElement)!;
}

/**
 * The stamp story's frame with some settings.
 * @param settings the Owner's settings
 * @returns the render function
 */
function stampFrame(settings: OverlaySettings) {
  return () => {
    stampPaging.value = WAITING;
    return overlayFrame(JUST_WON_SINGLE_PAGE_WINNIE, "busy", () => stampPaging.value, {}, "en", settings)();
  };
}

export const CalmWon: Story = {
  name: "Calm, Won",
  parameters: surface(CALM),
  render: stampFrame(CALM),
  async play({ canvasElement, step }) {
    const card = await restingCard(canvasElement);

    await step("the stamp fades in upright to .92: no hop and no particles (29e)", () => withMotion("full", async () => {
      const before = particleCount();
      const stamp = await stampShows(canvasElement);
      expect(stamp).toHaveTextContent("WON · Elden Ring");
      fadesOnce(stamp, "0.92");
      expect(upright(stamp)).toBe(true);
      expect(played(card)).toHaveLength(0);
      expect(particleCount()).toBe(before);
      await Promise.all(played(stamp).map(a => a.finished));
      expect(getComputedStyle(stamp).opacity).toBe("0.92");

      // It leaves as it came: a fade from where it rests, still upright.
      stampPhase("leave");
      await waitFor(() => expect(played(stamp)).toHaveLength(1));
      fadesOnce(stamp, "0", "0.92");
      expect(upright(stamp)).toBe(true);
      stampPhase(null);
      await waitFor(() => expect(stampOf(canvasElement)).toBeNull());
      expect(particleCount()).toBe(before);
      await Promise.all(animations().filter(a => !isLoop(a)).map(a => a.finished.catch(() => {})));
    }));

    await step("reduced motion still wins: the same fade at the hand-off's --dur-base, and nothing else", () => withMotion("reduce", async () => {
      const before = particleCount();
      const stamp = await stampShows(canvasElement);
      fadesOnce(stamp, "0.92");
      expect(played(card)).toHaveLength(0);
      expect(played(rowOf(canvasElement, JUST_WON_ID))).toHaveLength(0);
      expect(particleCount()).toBe(before);
      await Promise.all(played(stamp).map(a => a.finished));
    }));

    await withMotion("full", async () => {
      await stampShows(canvasElement);
      await Promise.all(animations().filter(a => !isLoop(a)).map(a => a.finished.catch(() => {})));
    });
    await picture(canvasElement);
  },
};

export const ConfettiOffWon: Story = {
  name: "Confetti off, Won",
  parameters: surface(CONFETTI_OFF),
  render: stampFrame(CONFETTI_OFF),
  async play({ canvasElement, step }) {
    const card = await restingCard(canvasElement);

    await step("Full motion: the stamp comes down tilted, the card hops, the row jellies, and no particle flies", () => withMotion("full", async () => {
      const before = particleCount();
      const stamp = await stampShows(canvasElement);
      const [landing] = played(stamp);
      expect(landing?.effect?.getComputedTiming().duration).toBe(900);
      expect((landing?.effect as KeyframeEffect).getKeyframes()[0]?.transform).toContain("rotate(-20deg)");
      expect(played(card).length).toBeGreaterThan(0);
      expect(played(rowOf(canvasElement, JUST_WON_ID)).length).toBeGreaterThan(0);
      expect(particleCount()).toBe(before);
      expect(getComputedStyle(canvasElement.querySelector("[data-confetti]")!).getPropertyValue("--particle-count").trim()).toBe("0");
      await Promise.all(animations().filter(a => !isLoop(a)).map(a => a.finished.catch(() => {})));
    }));
    await picture(canvasElement);
  },
};

/** The flip story's pages, which its play turns. */
const flipPaging = ref<OverlayFramePaging>({ page: 0, turn: 0, fill: null });

export const CalmPageChange: Story = {
  name: "Calm, page change",
  parameters: surface(CALM),
  render: () => {
    flipPaging.value = {
      page: 0,
      turn: 0,
      fill: { from: 0, ms: 0 },
    };
    return overlayFrame(PAGES_WINNIE, "busy", () => flipPaging.value, {}, "en", CALM)();
  },
  async play({ canvasElement, step }) {
    await restingCard(canvasElement);
    const first = gamesOnShow(canvasElement);

    await step("the page fades: the rows on show fade out, the next ones fade in, and nothing turns", () => withMotion("full", async () => {
      const leaving = canvasElement.querySelector<HTMLElement>("[data-row]")!;
      flipPaging.value = {
        page: 1,
        turn: 1,
        fill: { from: 0, ms: 0 },
      };
      await waitFor(() => expect(played(leaving)).toHaveLength(1));
      fadesOnce(leaving, "0", "1");
      await waitFor(() => expect(gamesOnShow(canvasElement)).not.toEqual(first));
      const arriving = [
        ...canvasElement.querySelectorAll<HTMLElement>("[data-row]"),
      ];
      for (const row of arriving)
        fadesOnce(row, "1");
      await Promise.all(animations().filter(a => !isLoop(a)).map(a => a.finished.catch(() => {})));
    }));
    await picture(canvasElement);
  },
};

/** Frame 18e before its moment: every Challenge Won, Elden Ring's stamp still to come, its row open. */
const BEFORE_COMPLETE: OverlayFramePaging = {
  page: 0,
  turn: 0,
  fill: { from: 0.4, ms: 0 },
  queue: [JUST_WON_ID],
};

/** The entrance stories' pages, stamp and entrance, which their plays move on. */
const completePaging = ref<OverlayFramePaging>(BEFORE_COMPLETE);

/**
 * Plays the last Won of the Winnie as the paging does: its stamp shows, leaves, and the Complete entrance begins.
 * @param canvasElement the story's canvas
 * @returns the banner, once it shows
 */
async function completeTheWinnie(canvasElement: HTMLElement) {
  completePaging.value = BEFORE_COMPLETE;
  await waitFor(() => expect(bannerOf(canvasElement)).toBeNull());
  completePaging.value = {
    ...BEFORE_COMPLETE,
    queue: [],
    stamp: { id: JUST_WON_ID, phase: "show", until: 0 },
  };
  await waitFor(() => expect(stampOf(canvasElement)).not.toBeNull());
  completePaging.value = { ...BEFORE_COMPLETE, queue: [], entrance: true };
  await waitFor(() => expect(bannerOf(canvasElement)).not.toBeNull());
  return bannerOf(canvasElement)!;
}

/**
 * The entrance story's frame with some settings.
 * @param settings the Owner's settings
 * @returns the render function
 */
function completeFrame(settings: OverlaySettings) {
  return () => {
    completePaging.value = BEFORE_COMPLETE;
    return overlayFrame(COMPLETE_OVERLAY_WINNIE, "busy", () => completePaging.value, {}, "en", settings)();
  };
}

/**
 * The Total Timer's digits.
 * @param card the card
 * @returns their elements
 */
function digitsOf(card: HTMLElement) {
  return [
    ...card.querySelectorAll<HTMLElement>("[data-digits] [data-pos]"),
  ];
}

export const CalmComplete: Story = {
  name: "Calm, Complete",
  parameters: surface(CALM),
  render: completeFrame(CALM),
  async play({ canvasElement, step }) {
    const card = await restingCard(canvasElement);

    await step("C03 fades in: the banner and the keyline fade, nothing jellies, waves or morphs, and no particle flies", () => withMotion("full", async () => {
      const before = particleCount();
      const banner = await completeTheWinnie(canvasElement);
      fadesOnce(banner, "1");
      fadesOnce(canvasElement.querySelector("[data-complete-glow]")!, "1");
      expect(played(card)).toHaveLength(0);
      expect(digitsOf(card).every(d => played(d).length === 0)).toBe(true);
      expect(played(card.querySelector("[data-disc]")!)).toHaveLength(0);
      expect(particleCount()).toBe(before);
      await Promise.all(animations().filter(a => !isLoop(a)).map(a => a.finished.catch(() => {})));
    }));

    await step("C04 stands: the keyline and the banner keep still, no sparkles, no sweep, no loop", () => withMotion("full", async () => {
      await waitFor(async () => expect(await runningLoops(card.parentElement!)).toHaveLength(0));
      expect(sparklesOf(canvasElement)).toHaveLength(4);
      expect(sparklesOf(canvasElement).every(s => getComputedStyle(s).display === "none")).toBe(true);
      expect(canvasElement.querySelector("[data-complete-glow]")).toBeVisible();
      expect(within(bannerOf(canvasElement)!).getByText("Complete!")).toBeVisible();
    }));

    await step("the Owner's Full, from the next poll: the keyline breathes, the sparkles show and twinkle at once", () => withMotion("full", async () => {
      const root = canvasElement.querySelector<HTMLElement>("[data-motion-preset]")!;
      root.removeAttribute("data-motion-preset");
      try {
        await waitFor(() => expect(sparklesOf(canvasElement).every(s => getComputedStyle(s).display !== "none")).toBe(true));
        await waitFor(async () => {
          const loops = await runningLoops(card.parentElement!);
          expect(loops.some(a => (a.effect as KeyframeEffect).target === canvasElement.querySelector("[data-complete-glow]")!.firstElementChild)).toBe(true);
          expect(sparklesOf(canvasElement).every(s => loops.some(a => (a.effect as KeyframeEffect).target === s))).toBe(true);
        });
      }
      finally {
        root.setAttribute("data-motion-preset", "calm");
      }
      // And Calm again: the loops stop.
      await waitFor(async () => expect(await runningLoops(card.parentElement!)).toHaveLength(0));
    }));

    if (!bannerOf(canvasElement))
      await completeTheWinnie(canvasElement);
    await picture(canvasElement);
  },
};

export const ConfettiOffComplete: Story = {
  name: "Confetti off, Complete",
  parameters: surface(CONFETTI_OFF),
  render: completeFrame(CONFETTI_OFF),
  async play({ canvasElement, step }) {
    const card = await restingCard(canvasElement);

    await step("Full C03 without the cannons and the rain: the banner drops, the card jellies, the digits wave", () => withMotion("full", async () => {
      const before = particleCount();
      const banner = await completeTheWinnie(canvasElement);
      const [drop] = played(banner);
      expect(drop?.effect?.getComputedTiming().duration).toBe(900);
      expect((drop?.effect as KeyframeEffect).getKeyframes()[0]?.transform).toBe("translateY(-220px) rotate(-12deg)");
      expect(played(card).length).toBeGreaterThan(0);
      expect(digitsOf(card).some(d => played(d).length > 0)).toBe(true);
      expect(particleCount()).toBe(before);
      await Promise.all(animations().filter(a => !isLoop(a)).map(a => a.finished.catch(() => {})));
    }));

    await step("C04 runs as under Full: the sparkles show and twinkle", () => withMotion("full", async () => {
      expect(sparklesOf(canvasElement).every(s => getComputedStyle(s).display !== "none")).toBe(true);
      await waitFor(async () => {
        const loops = await runningLoops(card.parentElement!);
        expect(sparklesOf(canvasElement).every(s => loops.some(a => (a.effect as KeyframeEffect).target === s))).toBe(true);
      });
      expect(particleCount()).toBe(0);
    }));

    if (!bannerOf(canvasElement))
      await completeTheWinnie(canvasElement);
    await picture(canvasElement);
  },
};
