import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { MATERIAL_ICON_NAMES } from "./material-icons";
import { resolveTheme, stepIndex, THEME_OPTIONS, THEME_SHOWN_TIMEOUT_MS, themeShown } from "./theme-switch";

describe("resolveTheme", () => {
  it.each([
    ["light", "light", "light"],
    ["light", "dark", "light"],
    ["dark", "light", "dark"],
    ["dark", "dark", "dark"],
    ["system", "light", "light"],
    ["system", "dark", "dark"],
  ] as const)("%s with a %s system is %s", (preference, system, expected) => {
    expect(resolveTheme(preference, system)).toBe(expected);
  });
});

describe("stepIndex", () => {
  // The radios wrap at both ends, and a move is relative to the focused radio.
  it.each([
    ["ArrowRight", 0, 1],
    ["ArrowRight", 1, 2],
    ["ArrowRight", 2, 0],
    ["ArrowDown", 0, 1],
    ["ArrowDown", 1, 2],
    ["ArrowDown", 2, 0],
    ["ArrowLeft", 0, 2],
    ["ArrowLeft", 1, 0],
    ["ArrowLeft", 2, 1],
    ["ArrowUp", 0, 2],
    ["ArrowUp", 1, 0],
    ["ArrowUp", 2, 1],
  ])("%s from %i goes to %i", (key, from, to) => {
    expect(stepIndex(from, key, 3)).toBe(to);
  });

  // Enter and Space are the button's own click; Home and End are not handled.
  it.each(["Home", "End", "Enter", " ", "a"])("%j is not a step", (key) => {
    expect(stepIndex(1, key, 3)).toBeNull();
  });
});

describe("tHEME_OPTIONS", () => {
  it("lists Light, Dark and Match system, in that order, with the handoff's icons", () => {
    const t = translatorFor("en");
    expect(THEME_OPTIONS.map(o => [
      o.value,
      o.icon,
      t(o.label),
    ])).toEqual([
      ["light", "light_mode", "Light"],
      ["dark", "dark_mode", "Dark"],
      ["system", "contrast", "Match system"],
    ]);
  });

  it("reads Hell, Dunkel and Wie das System in German", () => {
    const t = translatorFor("de");
    expect(THEME_OPTIONS.map(o => t(o.label))).toEqual(["Hell", "Dunkel", "Wie das System"]);
  });

  it("only uses icons the app ships", () => {
    for (const { icon } of THEME_OPTIONS)
      expect(MATERIAL_ICON_NAMES).toContain(icon);
  });
});

describe("themeShown", () => {
  // The part of <html> the wait reads, and a MutationObserver the test fires by hand.
  function page(theme: string) {
    const observers = new Set<() => void>();
    vi.stubGlobal("MutationObserver", class {
      constructor(private readonly cb: () => void) {}
      observe() {
        observers.add(this.cb);
      }

      disconnect() {
        observers.delete(this.cb);
      }
    });
    const html = {
      dataset: { theme },
    } as unknown as HTMLElement;
    return {
      html,
      observers,
      show: (next: string) => {
        html.dataset.theme = next;
        [...observers].forEach(cb => cb());
      },
    };
  }
  // Whether the promise has resolved by now.
  async function settled(p: Promise<void>) {
    let done = false;
    void p.then(() => done = true);
    await vi.advanceTimersByTimeAsync(0);
    return done;
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("resolves at once when the page already shows the theme", async () => {
    const { html, observers } = page("dark");
    expect(await settled(themeShown(html, "dark"))).toBe(true);
    expect(observers.size).toBe(0);
  });

  it("waits until <html> shows the theme, then stops observing", async () => {
    const { html, observers, show } = page("light");
    const shown = themeShown(html, "dark");
    expect(await settled(shown)).toBe(false);
    show("dark");
    expect(await settled(shown)).toBe(true);
    expect(observers.size).toBe(0);
  });

  it("gives up after the timeout when the page never shows it, so a reveal is never stuck", async () => {
    const { html, observers } = page("light");
    const shown = themeShown(html, "dark");
    await vi.advanceTimersByTimeAsync(THEME_SHOWN_TIMEOUT_MS - 1);
    expect(await settled(shown)).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await settled(shown)).toBe(true);
    expect(observers.size).toBe(0);
  });
});
