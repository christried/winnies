import type { FakeElement } from "../../../tests/support/fake-motion";
import type { EntranceEnv, EntrancesHad } from "./entrance";
import { describe, expect, it } from "vitest";
import { motionHarness, SHOWCASE } from "../../../tests/support/fake-motion";
import { ENTRANCE_PAGES, startEntrance, takeEntrance } from "./entrance";

// The Landing's parts below the hero (#650): each waits out of sight until it scrolls into view, then comes in once, never
// before the hero clip's turn, and one after another when several come into view together.

/**
 * A browser whose clock and view the test moves: nothing is in view until the test says so.
 * @returns the environment, and the calls that move the clock, bring a part into view or out of it, and ask whether a
 * part is watched
 */
function fakeView() {
  let time = 0;
  const watchers = new Map<HTMLElement, (inView: boolean) => void>();
  const env: EntranceEnv = {
    now: () => time,
    observe: (el, cb) => {
      watchers.set(el, cb);
      return () => watchers.delete(el);
    },
  };
  return {
    env,
    at: (ms: number) => {
      time = ms;
    },
    show: (el: HTMLElement) => watchers.get(el)?.(true),
    hide: (el: HTMLElement) => watchers.get(el)?.(false),
    isObserved: (el: HTMLElement) => watchers.has(el),
  };
}

/**
 * The Landing's entrance over fakes, with parts of the given kinds.
 * @param kinds each part's `data-entrance`, in the page's order
 * @returns the harness, the view, the parts, what to ask of a part, and the call that starts the entrance
 */
function landing(...kinds: string[]) {
  const h = motionHarness({ tokens: SHOWCASE });
  // The surface is live: it hears the motion preference change.
  h.m.watch();
  const view = fakeView();
  const parts = kinds.map(entrance => h.el({
    dataset: { entrance },
  }));
  const waiting = (el: FakeElement) => "entranceWait" in el.dataset;
  const comings = (el: FakeElement) => h.log.filter(c => c.target === el);
  return {
    h,
    view,
    parts,
    waiting,
    comings,
    start: (heroInView?: boolean) => startEntrance(h.m, parts, { env: view.env, heroInView }),
    startFirstScreen: () => startEntrance(h.m, parts, { env: view.env, heroInView: false, firstScreen: true }),
  };
}

describe("the Landing's entrance below the hero (#650)", () => {
  it("holds every part out of sight until it scrolls into view, then brings it in the way it names", () => {
    const { view, parts: [clip, heading], waiting, comings, start } = landing("rise", "drop");
    view.at(0);
    start();
    expect(waiting(clip!) && waiting(heading!)).toBe(true);
    expect(comings(clip!)).toHaveLength(0);

    view.at(5000);
    view.show(heading!);
    expect(waiting(heading!)).toBe(false);
    expect(comings(heading!)).toHaveLength(1);
    expect(comings(heading!)[0]?.keyframes[0]).toEqual({ transform: "translateY(-120px) scale(.94,1.1)", opacity: 0 });
    expect(comings(heading!)[0]?.options).toMatchObject({ delay: 0, fill: "backwards" });
    // The clip, still out of view, still waits.
    expect(waiting(clip!)).toBe(true);
  });

  it("brings nothing in before the hero clip's turn, after the hero's own parts", () => {
    const { view, parts: [clip], comings, start } = landing("rise");
    view.at(0);
    start();
    view.at(100);
    view.show(clip!);
    expect(comings(clip!)[0]?.options.delay).toBe(1150 - 100);
  });

  it("waits for no turn of the clip when the page starts away from the hero, as at a link to a section", () => {
    const { view, parts: [clip, heading, lead], comings, start } = landing("rise", "drop", "rise");
    view.at(0);
    start(false);
    view.at(100);
    view.show(heading!);
    view.show(lead!);
    // At once, one after another as ever.
    expect([heading, lead].map(el => comings(el!)[0]?.options.delay)).toEqual([0, 80]);
    // The clip, scrolled back to later, comes in at once too.
    view.at(600);
    view.show(clip!);
    expect(comings(clip!)[0]?.options.delay).toBe(0);
  });

  it("brings parts in one after another, 80ms apart in the page's order, when they come into view together", () => {
    const { view, parts: [a, b, c, d], comings, start } = landing("drop", "rise", "left", "right");
    view.at(0);
    start();
    view.at(3000);
    view.show(a!);
    view.show(b!);
    view.show(c!);
    expect([a, b, c].map(el => comings(el!)[0]?.options.delay)).toEqual([0, 80, 160]);
    // Later on its own: at once.
    view.at(4000);
    view.show(d!);
    expect(comings(d!)[0]?.options.delay).toBe(0);
  });

  it("brings a part in once: scrolled out of view and back, it stays and plays nothing again", () => {
    const { view, parts: [part], comings, start } = landing("rise");
    view.at(0);
    start();
    view.at(2000);
    view.show(part!);
    expect(view.isObserved(part!)).toBe(false);
    view.hide(part!);
    view.show(part!);
    expect(comings(part!)).toHaveLength(1);
  });

  it("holds and plays nothing under reduced motion: every part is there at once", () => {
    const { h, view, parts: [part], waiting, start } = landing("rise");
    h.env.changeMedia(true);
    start();
    expect(waiting(part!)).toBe(false);
    expect(view.isObserved(part!)).toBe(false);
    expect(h.log).toHaveLength(0);
  });

  it("lets every waiting part show at once when reduced motion comes on, and brings none in after", () => {
    const { h, view, parts: [part], waiting, comings, start } = landing("rise");
    start();
    h.env.setAttr("data-motion", "reduce");
    expect(waiting(part!)).toBe(false);
    expect(view.isObserved(part!)).toBe(false);
    h.env.setAttr("data-motion", null);
    view.show(part!);
    expect(comings(part!)).toHaveLength(0);
  });

  it("lets every waiting part show when the Landing goes", () => {
    const { view, parts: [part], waiting, start } = landing("rise");
    const stop = start();
    stop();
    expect(waiting(part!)).toBe(false);
    expect(view.isObserved(part!)).toBe(false);
  });

  it("leaves a part alone that names no way to come in", () => {
    const { view, parts: [part], waiting, start } = landing("sideways");
    start();
    expect(waiting(part!)).toBe(false);
    expect(view.isObserved(part!)).toBe(false);
  });
});

// Every page with an entrance (spec #763): the Landing, the Changelog, the Profile, the Shared View and the Workspace.
describe("each page's entrance plays once per page load (#729)", () => {
  it("names the five pages", () => {
    expect([...ENTRANCE_PAGES].sort()).toEqual([
      "changelog",
      "landing",
      "profile",
      "shared",
      "workspace",
    ]);
  });

  it.each(ENTRANCE_PAGES)("the %s plays it on its first visit in a page load, and not on a later one", (page) => {
    const had: EntrancesHad = {};
    expect(takeEntrance(had, page)).toBe(true);
    expect(takeEntrance(had, page)).toBe(false);
    expect(takeEntrance(had, page)).toBe(false);
  });

  it.each(ENTRANCE_PAGES)("the %s still plays it after every other page has had its own", (page) => {
    const had: EntrancesHad = {};
    for (const other of ENTRANCE_PAGES.filter(p => p !== page))
      expect(takeEntrance(had, other)).toBe(true);
    expect(takeEntrance(had, page)).toBe(true);
  });

  it("a new page load plays every page's entrance again", () => {
    const before: EntrancesHad = {};
    ENTRANCE_PAGES.forEach(page => takeEntrance(before, page));
    const reloaded: EntrancesHad = {};
    expect(ENTRANCE_PAGES.map(page => takeEntrance(reloaded, page))).toEqual(ENTRANCE_PAGES.map(() => true));
  });
});

// The Workspace (#729): the summary and the rows in view at first paint come in one after another; the rest stand at rest.
describe("an entrance of the first screen only (#729)", () => {
  it("brings in the parts in view at the start, one after another, and leaves the others at rest for good", () => {
    const { view, parts: [summary, top, below], waiting, comings, startFirstScreen } = landing("rise", "rise", "rise");
    view.at(0);
    startFirstScreen();
    // Where each part is at the start, as the browser's observer first tells it.
    view.show(summary!);
    view.show(top!);
    view.hide(below!);
    expect([summary, top].map(el => comings(el!)[0]?.options.delay)).toEqual([0, 80]);
    expect(waiting(below!)).toBe(false);
    expect(view.isObserved(below!)).toBe(false);
    // Scrolled into view later, it plays nothing.
    view.show(below!);
    expect(comings(below!)).toHaveLength(0);
  });

  it("ends every entrance under way at rest when it stops, as before a row travels", () => {
    const { view, parts: [summary, top], waiting, comings, startFirstScreen } = landing("rise", "rise");
    view.at(0);
    const stop = startFirstScreen();
    view.show(summary!);
    stop();
    expect(comings(summary!)[0]?.animation.playState).toBe("finished");
    expect(waiting(top!)).toBe(false);
  });
});
