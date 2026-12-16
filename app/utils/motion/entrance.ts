import type { EntranceKind, WinniesMotion } from "./types";
import { ENTRANCE_KINDS } from "./types";
// The Landing's entrance (#650, docs/design-deviations.md): the page arrives one piece after another, and the parts
// below the hero as they scroll into view. The pieces' recipe is the engine's `m.landingEnter`; this module holds the
// order and when each piece comes in.

/**
 * When the hero's parts start to come in, in ms after the wordmark's drop started (S03, `m.wordmarkDrop`, whose first
 * letter falls at 410ms and its last at 890ms, 80ms apart): the headline with the third letter, the buttons 120ms after
 * it, both while the letters still fall, and Winniebert with his chips once the buttons have landed.
 */
export const HERO_ENTRANCE = {
  headline: 570,
  buttons: 690,
  winniebert: 850,
} as const;

/**
 * The hero clip's turn, in ms after the drop started, once Winniebert is on his way: no part below the hero comes in
 * before it, wherever the page is scrolled, while the page starts at the hero. A page that starts away from it, at a
 * section or a reload's place further down, waits for no turn: its parts come in as they are in view.
 */
export const BELOW_HERO_FROM = 1150;

/** The least time between two parts below the hero coming in, as between S03's letters. */
export const ENTRANCE_STAGGER = 80;

/**
 * Every page with an entrance (spec #763): the Landing (#650), and the Changelog, the Profile, the Shared View and the
 * Workspace (#729). The Overlay, the legal pages, the admin panel and the error page have none.
 */
export const ENTRANCE_PAGES = [
  "landing",
  "changelog",
  "profile",
  "shared",
  "workspace",
] as const;

/** One of `ENTRANCE_PAGES`. */
export type EntrancePage = typeof ENTRANCE_PAGES[number];

/** The pages that have had their entrance in this page load. */
export type EntrancesHad = Partial<Record<EntrancePage, true>>;

/**
 * The once-per-page-load rule: a page plays its entrance on its first visit in a page load, and a later visit in the
 * same load shows everything at once. Each page has its own turn, whatever the others had.
 *
 * @param had the pages that have had their entrance in this page load; the page is added when it takes its turn
 * @param page the page that is visited
 * @returns true when the page plays its entrance now
 */
export function takeEntrance(had: EntrancesHad, page: EntrancePage): boolean {
  if (had[page])
    return false;
  had[page] = true;
  return true;
}

/**
 * How the Workspace's entrance starts (#729, `useWorkspaceEntrance`): no hero to wait for, and only the parts in view at
 * the first paint come in.
 */
export const WORKSPACE_ENTRANCE: Readonly<Pick<EntranceStart, "heroInView" | "firstScreen">> = {
  heroInView: false,
  firstScreen: true,
};

/** The browser, as the entrance needs it, so tests supply their own. */
export interface EntranceEnv {
  /** The time now, in ms. */
  now: () => number;
  /**
   * Calls back with whether the element is in view: once with where it is, then on every change, as the browser's
   * IntersectionObserver does; returns the stop function.
   */
  observe: (el: HTMLElement, cb: (inView: boolean) => void) => () => void;
}

/** How far into the view from its bottom edge a part has to come before it comes in, in px. */
const IN_VIEW_FROM_BOTTOM = 40;

function noop() {}

/**
 * The real browser: `performance.now()` and one IntersectionObserver for every part, each touched only when called. A
 * part is in view once it reaches 40px above the view's bottom edge. Without an IntersectionObserver every part is in
 * view at once.
 *
 * @returns the environment
 */
export function browserEntranceEnv(): EntranceEnv {
  let io: IntersectionObserver | null = null;
  const watchers = new Map<Element, (inView: boolean) => void>();
  return {
    now: () => performance.now(),
    observe: (el, cb) => {
      if (typeof IntersectionObserver === "undefined") {
        cb(true);
        return noop;
      }
      // The entries of one callback come in the order the parts were observed: the page's order.
      io ??= new IntersectionObserver(entries => entries.forEach(e => watchers.get(e.target)?.(e.isIntersecting)), {
        rootMargin: `0px 0px -${IN_VIEW_FROM_BOTTOM}px 0px`,
      });
      watchers.set(el, cb);
      io.observe(el);
      return () => {
        watchers.delete(el);
        io?.unobserve(el);
      };
    },
  };
}

function isEntranceKind(value: string | undefined): value is EntranceKind {
  return (ENTRANCE_KINDS as readonly (string | undefined)[]).includes(value);
}

/** How the entrance starts. */
export interface EntranceStart {
  /**
   * The page starts at the hero, so its parts below wait for the clip's turn; false when it starts away from it, at a
   * section or further down. True when omitted.
   */
  heroInView?: boolean;
  /**
   * Only the parts in view at the start come in, as the browser's observer first tells where each is; every other part
   * stands at rest at once and never comes in (the Workspace, #729). False when omitted: a part comes in when it is
   * reached.
   */
  firstScreen?: boolean;
  /** The browser; the real one when omitted. */
  env?: EntranceEnv;
}

/**
 * Starts the entrance of the Landing's parts below the hero, the hero clip first. Each names how it comes in with
 * `data-entrance`, and waits out of sight (`data-entrance-wait`, main.css) until it scrolls into view; then it comes in
 * with `m.landingEnter`, once: not before the clip's turn when the page starts at the hero, and at least 80ms after the
 * part before it, so parts that come into view together come in one after another. Under reduced motion nothing waits,
 * and reduced motion that comes on lets every waiting part show at once. Call it once per page load, as the hero's drop
 * starts.
 *
 * @param m the surface's engine
 * @param parts the parts, in the page's order; a part with no known `data-entrance` is left alone
 * @param start how it starts
 * @param start.heroInView the page starts at the hero; true when omitted
 * @param start.firstScreen only the parts in view at the start come in; false when omitted
 * @param start.env the browser; the real one when omitted
 * @returns the stop function, which lets every part still waiting show and ends every entrance under way at rest: call
 * it when the page goes
 */
export function startEntrance(m: WinniesMotion, parts: readonly HTMLElement[], { heroInView = true, firstScreen = false, env = browserEntranceEnv() }: EntranceStart = {}): () => void {
  if (!m.on("resp"))
    return noop;
  const from = heroInView
    ? env.now() + BELOW_HERO_FROM
    : Number.NEGATIVE_INFINITY;
  // When the last part came in, or was set to.
  let last = Number.NEGATIVE_INFINITY;
  // Each waiting part and the call that stops watching it.
  const waiting = new Map<HTMLElement, () => void>();
  // The entrances it started, which stopping ends at rest.
  const comings: Animation[] = [];

  function release(el: HTMLElement) {
    waiting.get(el)?.();
    waiting.delete(el);
    delete el.dataset.entranceWait;
  }

  const unsubscribe = m.subscribe(({ reduced }) => {
    if (reduced)
      stop();
  });
  function stop() {
    unsubscribe();
    [
      ...waiting.keys(),
    ].forEach(release);
    comings.splice(0).forEach(a => a.finish());
  }

  for (const el of parts) {
    const kind = el.dataset.entrance;
    if (!isEntranceKind(kind))
      continue;
    el.dataset.entranceWait = "";
    // In the map before it is observed: the observer may call back at once.
    waiting.set(el, noop);
    let first = true;
    const unobserve = env.observe(el, (inView) => {
      const atStart = first;
      first = false;
      if (!waiting.has(el))
        return;
      if (!inView) {
        if (firstScreen && atStart)
          release(el);
        return;
      }
      const now = env.now();
      const at = Math.max(now, from, last + ENTRANCE_STAGGER);
      last = at;
      release(el);
      // In the same task as the wait ends: the entrance's first keyframe holds the part out of sight through its delay.
      const coming = m.landingEnter(el, kind, at - now);
      if (coming)
        comings.push(coming);
    });
    if (waiting.has(el))
      waiting.set(el, unobserve);
    else
      unobserve();
  }
  return stop;
}
