import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { ICONS } from "./icons";
import { MATERIAL_ICON_NAMES } from "./material-icons";
import { resolveTheme, THEME_OPTIONS, THEME_SHOWN_TIMEOUT_MS, themeShown } from "./theme-switch";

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

describe("tHEME_OPTIONS", () => {
  // System shows Tabler's monitor, not the handoff's yin-yang (#568, `docs/design-deviations.md`).
  it("lists Light, Dark and System, in that order, with a monitor for System", () => {
    const t = translatorFor("en");
    expect(THEME_OPTIONS.map(o => [
      o.value,
      o.icon,
      t(o.label),
    ])).toEqual([
      [
        "light",
        { set: "material", name: "light_mode" },
        "Light",
      ],
      [
        "dark",
        { set: "material", name: "dark_mode" },
        "Dark",
      ],
      [
        "system",
        { set: "tabler", name: "themeSystem" },
        "System",
      ],
    ]);
  });

  it("reads Hell, Dunkel and System in German", () => {
    const t = translatorFor("de");
    expect(THEME_OPTIONS.map(o => t(o.label))).toEqual(["Hell", "Dunkel", "System"]);
  });

  it("only uses icons the app ships", () => {
    const named = (set: "material" | "tabler") => THEME_OPTIONS.flatMap(({ icon }) => icon.set === set
      ? [icon.name]
      : []);
    expect(MATERIAL_ICON_NAMES).toEqual(expect.arrayContaining(named("material")));
    expect(Object.keys(ICONS)).toEqual(expect.arrayContaining(named("tabler")));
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
