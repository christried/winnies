// Helpers for the play functions of the motion stories (#306). `expect`, `waitFor` and `userEvent` come from
// "storybook/test", in the play function itself.
//
// A play function runs in every variant (.storybook/story-variants.ts), so it never branches on the
// toolbar's value: it takes control with `withMotion` and `withDialect`. `withMotion` also covers the browser's own preference for reduced
// motion, which no attribute overrides: it skips a full-motion step there and says why (variant `browser-prefers-reduced`).

/**
 * Waits for animation frames.
 *
 * @param n how many, default 2
 * @returns when the last has run
 */
export async function frames(n = 2): Promise<void> {
  for (let i = 0; i < n; i++)
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
}

/** How much of a beat a tick may take: the engine clamps every tick, its delay included, to this share (`m.tick`). */
const TICK_SHARE = 0.95;

/**
 * What is wrong with the tick animations a sampler saw, in words; an empty list is a clean run. It asserts what a
 * measure of the overlap between two ticks stood for, without its dependence on the scheduler: a beat's timer can
 * come late by whole frames under load, which moves a tick's start and so the overlap (a late tick plus an on-time one
 * left 20.8 ms against an allowance of 17), but never what the engine hands `animate()`. Per slot: every tick ends
 * within 95% of the beat measured from its own start (delay and duration, the #337 fault), and no two ticks start less
 * than a quarter of a beat apart (a beat ticked the slot twice; real beats are a whole interval apart, give or take
 * a few frames of jitter).
 *
 * @param animations the animations seen on each slot, by the slot's `pos`
 * @param interval the beat in milliseconds, 1000 / the story's rate
 * @returns one sentence per fault, naming the slot; empty when there is none
 */
export function tickFaults(animations: Map<number, Set<Animation>>, interval: number): string[] {
  const faults: string[] = [];
  for (const [slot, set] of animations) {
    // A null start time is an animation a Replay cancelled, or one that never started: nothing to measure.
    const started = [...set]
      .filter(a => a.startTime !== null)
      .toSorted((a, b) => Number(a.startTime) - Number(b.startTime));
    for (const a of started) {
      const end = Number(a.effect!.getComputedTiming().endTime);
      if (end > interval * TICK_SHARE + 0.01)
        faults.push(`slot ${slot}: a tick lasts ${end.toFixed(1)} ms from its start, past ${TICK_SHARE * 100}% of the ${interval} ms beat`);
    }
    started.slice(0, -1).forEach((a, i) => {
      const gap = Number(started[i + 1]!.startTime) - Number(a.startTime);
      if (gap < interval / 4)
        faults.push(`slot ${slot}: two ticks start ${gap.toFixed(1)} ms apart, so one beat ticked it twice (a beat is ${interval} ms)`);
    });
  }
  return faults;
}

/** Sets or removes an attribute, runs `fn`, and puts the attribute back as it was, also when `fn` throws. */
async function withAttribute(el: HTMLElement, name: string, value: string | null, fn: () => Promise<void>): Promise<void> {
  const before = el.getAttribute(name);
  const set = (v: string | null) => {
    if (v === null)
      el.removeAttribute(name);
    else
      el.setAttribute(name, v);
  };
  set(value);
  try {
    // The engine reads the attribute live, and its observer reacts on a microtask: two frames cover both.
    await frames();
    await fn();
  }
  finally {
    set(before);
    await frames();
  }
}

/** The query the engine reads too (`app/utils/motion/env.ts`): `<html data-motion>` cannot override it. */
const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

/** True when the browser itself prefers reduced motion: the person's system setting, or a runner's emulation. */
export function browserPrefersReduced(): boolean {
  return typeof matchMedia === "function" && matchMedia(REDUCED_QUERY).matches;
}

/**
 * Why a check cannot run under a mode, or null when it can. Only full motion can be blocked: under the browser's
 * preference the engine creates no animation whatever `data-motion` says. A check of reduced motion always runs.
 *
 * @param mode the motion preference the check asks for
 * @param prefersReduced whether the browser itself prefers reduced motion
 * @returns the reason, in words a person reading the Interactions panel understands, or null
 */
export function fullMotionBlocker(mode: "full" | "reduce", prefersReduced: boolean): string | null {
  return mode === "full" && prefersReduced
    ? "This browser prefers reduced motion, so the engine plays no animation here and the check that needs one is skipped. Turn reduced motion off in the system's settings to run it."
    : null;
}

/** Puts the reason in the Interactions panel as a call of its own, `skipped("...")`, where whoever opens the story reads it. */
async function showSkipped(reason: string): Promise<void> {
  // Imported here, not at the top: the unit test of this module runs in node, where the instrumenter has no preview to
  // talk to. It is the function `storybook/test` wraps `expect` with, so the call lands in the same panel.
  const { instrument } = await import("storybook/internal/instrumenter");
  instrument({
    skipped: (message: string) => message,
  }).skipped(reason);
}

/**
 * Runs `fn` with `<html data-motion>` set to a mode: "full" removes the attribute, as the toolbar's decorator does.
 * The previous value is restored in `finally`. Under the browser's own preference for reduced motion the engine plays
 * nothing whatever the attribute says, so "full" runs nothing there: the reason is shown in the Interactions panel as
 * a `skipped(...)` call, and the checks of reduced motion still run. A check outside the step that relies on what the
 * step set up (an open menu) fails under that preference: put it in a `withMotion("full", …)` call of its own.
 *
 * @param mode the motion preference to run under
 * @param fn the check
 * @returns when the check has run and the preference is back, or when the skip has been shown
 */
export async function withMotion(mode: "full" | "reduce", fn: () => Promise<void>): Promise<void> {
  const blocker = fullMotionBlocker(mode, browserPrefersReduced());
  if (blocker !== null) {
    await showSkipped(blocker);
    return;
  }
  await withAttribute(document.documentElement, "data-motion", mode === "reduce"
    ? "reduce"
    : null, fn);
}

/**
 * Runs `fn` with `<body data-dialect>` set: null removes the attribute, which is Workspace. The previous value is
 * restored in `finally`.
 *
 * @param value the dialect to run under
 * @param fn the check
 * @returns when the check has run and the dialect is back
 */
export function withDialect(value: "broadcast" | "showcase" | null, fn: () => Promise<void>): Promise<void> {
  return withAttribute(document.body, "data-dialect", value, fn);
}

/**
 * Hides or shows the tab as far as the page can tell: `document.hidden` reads the value and a `visibilitychange` goes
 * out at once, so its listeners (the surface clock, `v-loop`'s host) run before this returns. Showing removes the
 * override, and the document reads its own value again.
 *
 * @param hidden true to hide the tab, false to show it
 */
export function setTabHidden(hidden: boolean): void {
  if (hidden) {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => true,
    });
  }
  else {
    delete (document as { hidden?: boolean }).hidden;
  }
  document.dispatchEvent(new Event("visibilitychange"));
}

/** Every animation in the document, CSS transitions included. */
export const animations = (): Animation[] => document.getAnimations();

/** The animations that are running: not paused, not idle, not finished. A paused animation is not moving. */
export const live = (): Animation[] => animations().filter(a => a.playState === "running");

/** True for an animation that repeats forever, in any play state; false for one that ends by itself. */
export const isLoop = (a: Animation): boolean => a.effect?.getComputedTiming().iterations === Infinity;

/** True for a loop that is running now. A paused loop is still a loop (`isLoop`), and is not moving. */
export const isRunningLoop = (a: Animation): boolean => isLoop(a) && a.playState === "running";

/**
 * Stops every loop on an element and below it at its first frame, so the story ends still: a loop never ends. The rate
 * goes to 0 as well: `v-loop`'s host plays a loop again when its element comes back into view, so a loop that was only
 * paused (or cancelled) would move again.
 *
 * @param root the story's canvas
 */
export function stillLoops(root: Element): void {
  for (const a of root.getAnimations({ subtree: true }).filter(isLoop)) {
    a.pause();
    a.currentTime = 0;
    a.playbackRate = 0;
  }
}

/**
 * Fixes every loop on an element and below it at its first frame for good, for a page taller than the viewport.
 * `stillLoops` is not enough there: `v-loop`'s host paused the loops below the fold, and when they come into view it
 * plays them again (at rate 0, so they stay at frame 0), on the compositor (#406: the Faces and zzz of the rows just under
 * 900 px in frames 04, 06a, 06c and 08d). Here the first frame becomes the element's own style and the loop loses its
 * effect, so nothing is left to play: the page stays still.
 *
 * @param root the story's canvas
 */
export function freezeLoops(root: Element): void {
  for (const a of root.getAnimations({ subtree: true }).filter(isLoop)) {
    a.pause();
    a.currentTime = 0;
    a.playbackRate = 0;
    try {
      a.commitStyles();
    }
    catch {
      // An element that is not rendered (`v-show`) has no style to take: it stays paused at frame 0 instead.
      continue;
    }
    a.effect = null;
  }
}

/**
 * The loops running on an element and below it, or in the whole document: infinite, running now, and still running two
 * frames later. `v-loop`'s host pauses a loop when an observer reports its frame off-screen, and the report comes after a
 * frame, so a read taken in the frame the loop was made passes on a loop that is about to be paused (#355). The same
 * animation objects come back, so a story can read their timing. A loop made anew between the two reads (a dialect switch
 * rebuilds it) is not returned: retry with `waitFor`, which takes an async callback.
 *
 * @param root an element (its own animations and its descendants') or the document, by default
 * @returns the running loops, empty when there is none
 */
export async function runningLoops(root: Document | Element = document): Promise<Animation[]> {
  // Document.getAnimations() takes no options; an Element's needs `subtree` to include its children.
  const under = () => root instanceof Document
    ? root.getAnimations()
    : root.getAnimations({ subtree: true });
  const first = under().filter(isRunningLoop);
  await frames();
  const later = new Set(under().filter(isRunningLoop));
  return first.filter(a => later.has(a));
}

/**
 * The surface's particle layer.
 *
 * @returns the element
 * @throws {Error} when no layer is rendered
 */
export function layerEl(): HTMLElement {
  const el = document.querySelector<HTMLElement>("[data-particle-layer]");
  if (!el)
    throw new Error("No [data-particle-layer] in the document: the story is not decorated with withMotionSurface.");
  return el;
}

/** How many particles the layer holds now. */
export const particleCount = (): number => layerEl().children.length;

/**
 * The mark a running theme reveal leaves on `<html>` (#506).
 *
 * @returns "spread" while the circle's View Transition runs, "fade" during the cross-fade, undefined at rest
 */
export const revealMark = (): string | undefined => document.documentElement.dataset.themeReveal;

/**
 * The centre of a running theme reveal's circle, read from the clip the engine animates on the new picture of the page.
 *
 * @returns the centre in viewport pixels, or null while no circle grows
 */
export function revealCentre(): { x: number; y: number } | null {
  const clip = document.getAnimations().find(a =>
    (a.effect as KeyframeEffect | null)?.pseudoElement === "::view-transition-new(root)");
  const from = (clip?.effect as KeyframeEffect | undefined)?.getKeyframes()[0]?.clipPath;
  const at = typeof from === "string"
    ? /at (-?[\d.]+)px (-?[\d.]+)px/.exec(from)
    : null;
  return at
    ? {
        x: Number(at[1]),
        y: Number(at[2]),
      }
    : null;
}

/**
 * Clicks a Replay button.
 *
 * @param canvasElement the story's canvas
 * @param id the button's `data-replay`, "all" (the group button) by default
 * @returns when the click has been dispatched
 * @throws {Error} when there is no such button
 */
export async function clickReplay(canvasElement: HTMLElement, id = "all"): Promise<void> {
  const button = canvasElement.querySelector<HTMLButtonElement>(`button[data-replay="${id}"]`);
  if (!button)
    throw new Error(`No button[data-replay="${id}"] in the story.`);
  button.click();
}
