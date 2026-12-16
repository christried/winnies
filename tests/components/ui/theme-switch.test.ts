import type { Mock } from "vitest";
import type { ThemePreference } from "../../../shared/constants";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h, ref } from "vue";
import UiThemeSwitch from "../../../app/components/ui/theme-switch.vue";
import { expectHalo, expectQuietAfter, repaint } from "../support/component-checks";
import { chip } from "../support/html";
import { animations, frames, particleCount, revealCentre, revealMark, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { step } from "../support/step";
import { page, panel } from "../support/ui-kit";

// The app's own UiThemeSwitch (#324): the handoff's three-way radiogroup, Light, Dark and System
// (03-components.md, `theme-switch`). No screen uses it yet; R3 places it in the account popover. The component never
// sets the theme: a choice plays the reveal (#506) and the caller swaps inside it, as `Choosing`'s stage does here.

// System always resolves to this, so the pictures and the emitted values do not depend on the toolbar.
const SYSTEM = "dark";

const labelled = panel({ wrap: false });

type Spy = Mock;
interface Spied { "onUpdate:modelValue": Spy; "swap": Spy }
const spies = (args: unknown) => args as Spied;

const NAMES = ["Light", "Dark", "System"] as const;

const findGroup = (canvasElement: HTMLElement) => within(canvasElement).findByRole("radiogroup", { name: "Theme" });
function radio(canvasElement: HTMLElement, name: typeof NAMES[number]) {
  return within(canvasElement).findByRole("radio", { name });
}

/** What every rest picture checks: the group, its three radios, which one is checked and the roving tab stop. */
async function expectRest(canvasElement: HTMLElement, checked: typeof NAMES[number]) {
  const group = await findGroup(canvasElement);
  const radios = within(group).getAllByRole("radio");
  expect(radios.map(r => r.textContent?.trim())).toEqual([...NAMES]);
  for (const el of radios) {
    const on = el.textContent?.trim() === checked;
    expect(el).toHaveAttribute("aria-checked", on ? "true" : "false");
    expect(el).toHaveAttribute("tabindex", on ? "0" : "-1");
    expect(el.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  }
  // System's tabler monitor takes the Material cut's size, `--icon-sm`, as Light's and Dark's glyphs.
  const sizes = radios.map(r => r.querySelector("svg")!.getBoundingClientRect().width);
  expect(new Set(sizes)).toEqual(new Set([
    Number.parseFloat(getComputedStyle(group).getPropertyValue("--icon-sm")),
  ]));
  expect(within(group).getByRole("radio", { name: checked })).toBeTruthy();
  (document.activeElement as HTMLElement | null)?.blur();
}

/**
 * A test of the switch at rest on `modelValue`.
 * @param title the page's heading
 * @param modelValue the preference shown
 * @param checked the radio that is checked
 * @returns the test
 */
function rest(title: string, modelValue: ThemePreference, checked: typeof NAMES[number]) {
  return async () => {
    const args = {
      "onUpdate:modelValue": vi.fn(),
      "swap": vi.fn(),
    };
    const canvasElement = await mount(() => page(title, labelled(`modelValue ${modelValue}`, h(UiThemeSwitch, {
      modelValue,
      systemTheme: SYSTEM,
      ...args,
    }))), {
      motion: {},
    });
    await expectRest(canvasElement, checked);
  };
}

// A test keeps its own state; the steps put it back through this, so the picture and the end state do not depend on
// the runner. Assigned by the render of the test that ran last.
let reset: (() => void) | undefined;
let setModel: ((value: ThemePreference) => void) | undefined;
let unmount: (() => void) | undefined;

type Stage = "light" | "dark" | undefined;

describe("UI/Theme switch", () => {
  it("light", rest("Theme switch, Light", "light", "Light"));

  it("dark", rest("Theme switch, Dark", "dark", "Dark"));

  it("system", rest("Theme switch, System", "system", "System"));

  it("focus", async () => {
    const args = {
      "onUpdate:modelValue": vi.fn(),
      "swap": vi.fn(),
    };
    const canvasElement = await mount(() => page("Theme switch focus", labelled("keyboard focus", h(UiThemeSwitch, {
      modelValue: "light",
      systemTheme: SYSTEM,
      ...args,
    }))), {
      motion: {},
    });
    const light = await radio(canvasElement, "Light");
    // Tab, so the focus is keyboard-driven and `:focus-visible` matches.
    await userEvent.tab();
    expect(light).toHaveFocus();
    expect(light.matches(":focus-visible")).toBe(true);
    expectHalo(light);
    // R32: no state of a segment animates, the ring and the checked fill included.
    for (const name of NAMES)
      expect(getComputedStyle(await radio(canvasElement, name)).transitionDuration).toBe("0s");
    await repaint(canvasElement);
    expect(light).toHaveFocus();
  });

  it("keyboard", async () => {
    const args = {
      "onUpdate:modelValue": vi.fn(),
      "swap": vi.fn(),
    };
    const canvasElement = await mount({
      setup() {
        const value = ref<ThemePreference>("light");
        reset = () => {
          value.value = "light";
        };
        return () => page("Theme switch keyboard", labelled("stateful", h(UiThemeSwitch, {
          "modelValue": value.value,
          "systemTheme": SYSTEM,
          "swap": spies(args).swap,
          "onUpdate:modelValue": (next: ThemePreference) => {
            value.value = next;
            spies(args)["onUpdate:modelValue"](next);
          },
        }), h("button", {
          type: "button",
          style: "font:var(--font-weight-heavy) var(--text-xs) var(--font-body);color:var(--color-text);padding:8px 12px",
        }, "After")));
      },
    }, {
      motion: {},
    });
    const { "onUpdate:modelValue": update, swap } = spies(args);
    const [light, dark, system] = await Promise.all(NAMES.map(name => radio(canvasElement, name)));
    const after = await within(canvasElement).findByRole("button", { name: "After" });
    const stops = (...expected: number[]) => [light!, dark!, system!].forEach((el, i) =>
      expect(el).toHaveAttribute("tabindex", String(expected[i])));
    const calls = (spy: Spy) => spy.mock.calls.map(call => call[0]);

    // The reveal is not what this checks: reduced motion makes every choice swap at once.
    await withMotion("reduce", async () => {
      update.mockClear();
      swap.mockClear();

      await step("one tab stop: Tab enters on the checked radio and the next Tab leaves the group", async () => {
        await userEvent.tab();
        expect(light).toHaveFocus();
        await userEvent.tab();
        expect(after).toHaveFocus();
        await userEvent.tab({ shift: true });
        expect(light).toHaveFocus();
      });

      await step("ArrowRight moves focus and the choice, and wraps at the end", async () => {
        await userEvent.keyboard("{ArrowRight}");
        expect(dark).toHaveFocus();
        expect(dark).toHaveAttribute("aria-checked", "true");
        expect(light).toHaveAttribute("aria-checked", "false");
        expect(update).toHaveBeenCalledTimes(1);
        expect(update).toHaveBeenLastCalledWith("dark");
        stops(-1, 0, -1);

        await userEvent.keyboard("{ArrowRight}");
        expect(system).toHaveFocus();
        expect(system).toHaveAttribute("aria-checked", "true");
        stops(-1, -1, 0);

        await userEvent.keyboard("{ArrowRight}");
        expect(light).toHaveFocus();
        expect(light).toHaveAttribute("aria-checked", "true");
        stops(0, -1, -1);
      });

      await step("ArrowLeft wraps at the start; ArrowDown is ArrowRight and ArrowUp is ArrowLeft", async () => {
        await userEvent.keyboard("{ArrowLeft}");
        expect(system).toHaveFocus();
        expect(system).toHaveAttribute("aria-checked", "true");

        await userEvent.keyboard("{ArrowLeft}");
        expect(dark).toHaveFocus();
        expect(dark).toHaveAttribute("aria-checked", "true");

        await userEvent.keyboard("{ArrowDown}");
        expect(system).toHaveFocus();
        expect(system).toHaveAttribute("aria-checked", "true");

        await userEvent.keyboard("{ArrowUp}");
        expect(dark).toHaveFocus();
        expect(dark).toHaveAttribute("aria-checked", "true");
      });

      await step("each arrow press chose once, and swapped with the resolved theme", () => {
        expect(calls(update)).toEqual([
          "dark",
          "system",
          "light",
          "system",
          "dark",
          "system",
          "dark",
        ]);
        // System resolves to the dark `systemTheme`.
        expect(calls(swap)).toEqual([
          "dark",
          "dark",
          "light",
          "dark",
          "dark",
          "dark",
          "dark",
        ]);
      });

      await step("the checked radio does nothing: Space, Enter and a click choose nothing", async () => {
        expect(dark).toHaveFocus();
        const before = update.mock.calls.length;
        const swaps = swap.mock.calls.length;
        await userEvent.keyboard(" ");
        await userEvent.keyboard("{Enter}");
        await userEvent.click(dark!);
        expect(update.mock.calls).toHaveLength(before);
        expect(swap.mock.calls).toHaveLength(swaps);
      });
    });

    reset?.();
    await frames();
    (document.activeElement as HTMLElement | null)?.blur();
  });

  it("choosing", async () => {
    const args = {
      "onUpdate:modelValue": vi.fn(),
      "swap": vi.fn(),
    };
    const canvasElement = await mount({
      setup() {
        const value = ref<ThemePreference>("light");
        // Undefined draws no attribute: the stage inherits the toolbar's theme, so the rest picture is right in every
        // variant. The test only ever writes its own stage; `<html data-theme>` belongs to `mount`, which sets the variant's theme.
        const stage = ref<Stage>(undefined);
        const shown = ref(true);
        reset = () => {
          value.value = "light";
          stage.value = undefined;
          shown.value = true;
        };
        unmount = () => {
          shown.value = false;
        };
        setModel = (next) => {
          value.value = next;
        };
        return () => page("Theme switch choosing", h("div", {
          "data-stage": "",
          "data-theme": stage.value,
          "style": "display:flex;padding:24px;background:var(--color-page);border:2px solid var(--color-border);"
            + "border-radius:var(--radius-xl)",
        }, [
          h("div", {
            style: "display:flex;align-items:center;gap:16px;padding:16px;background:var(--color-surface);"
              + "border-radius:var(--radius-xl)",
          }, [
            shown.value
              ? h(UiThemeSwitch, {
                  "modelValue": value.value,
                  "systemTheme": SYSTEM,
                  "swap": (theme: "light" | "dark") => {
                    stage.value = theme;
                    spies(args).swap(theme);
                  },
                  "onUpdate:modelValue": (next: ThemePreference) => {
                    value.value = next;
                    spies(args)["onUpdate:modelValue"](next);
                  },
                })
              : null,
            h("span", {
              "data-swatch": "",
              "aria-hidden": "true",
              "style": "width:32px;height:32px;border-radius:var(--radius-round);background:var(--color-page);"
                + "border:2px solid var(--color-border)",
            }),
            h("div", {
              innerHTML: chip(stage.value ?? "inherited"),
            }),
          ]),
        ]));
      },
    }, {
      motion: {},
    });
    const { "onUpdate:modelValue": update, swap } = spies(args);
    const [light, dark, system] = await Promise.all(NAMES.map(name => radio(canvasElement, name)));
    const stageEl = canvasElement.querySelector<HTMLElement>("[data-stage]")!;
    const stageTheme = () => stageEl.dataset.theme;
    const html = () => document.documentElement.dataset.theme;
    const clear = () => {
      update.mockClear();
      swap.mockClear();
    };

    const centre = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };

    /** A reveal is running, its circle growing from the centre of the radio, and nothing is drawn over the page. */
    async function expectReveal(from: HTMLElement) {
      const at = centre(from);
      await waitFor(() => {
        const c = revealCentre();
        expect(c).not.toBeNull();
        expect(Math.abs(c!.x - at.x)).toBeLessThan(1);
        expect(Math.abs(c!.y - at.y)).toBeLessThan(1);
      });
      expect(revealMark()).toBe("spread");
      expect(particleCount()).toBe(0);
    }
    const revealOver = () => waitFor(() => expect(revealMark()).toBeUndefined(), { timeout: 4000 });

    // Reduced first: a finished full-motion animation stays in the document and would fail the quiet check.
    await step("reduced: the choice and the swap are at once, no animation, no reveal", async () => {
      clear();
      await expectQuietAfter(async () => {
        await userEvent.click(dark!);
        expect(update).toHaveBeenCalledWith("dark");
        expect(swap).toHaveBeenCalledWith("dark");
        expect(stageTheme()).toBe("dark");
      });
      expect(animations()).toHaveLength(0);
      expect(revealMark()).toBeUndefined();
      reset?.();
      await frames();
    });

    await step("full motion: Dark is revealed from its radio, and the stage swaps inside the reveal", () =>
      withMotion("full", async () => {
        clear();
        const before = html();
        await userEvent.click(dark!);
        expect(update).toHaveBeenCalledTimes(1);
        expect(update).toHaveBeenLastCalledWith("dark");
        // The browser takes its picture of the old page first: the swap comes a frame later.
        expect(swap).not.toHaveBeenCalled();
        expect(revealMark()).toBe("spread");
        await waitFor(() => expect(swap).toHaveBeenCalledWith("dark"), { timeout: 4000 });
        expect(stageTheme()).toBe("dark");
        await expectReveal(dark!);

        await revealOver();
        expect(swap).toHaveBeenCalledTimes(1);
        expect(html()).toBe(before);
      }));

    await step("full motion: ArrowLeft from Dark chooses Light and reveals it from the Light radio", () =>
      withMotion("full", async () => {
        clear();
        const before = html();
        dark!.focus();
        await userEvent.keyboard("{ArrowLeft}");
        expect(update).toHaveBeenCalledTimes(1);
        expect(update).toHaveBeenLastCalledWith("light");
        await waitFor(() => expect(swap).toHaveBeenCalledWith("light"), { timeout: 4000 });
        expect(stageTheme()).toBe("light");
        await expectReveal(light!);

        await revealOver();
        expect(html()).toBe(before);
      }));

    await step("full motion: System resolves to the dark systemTheme and reveals dark", () =>
      withMotion("full", async () => {
        clear();
        await userEvent.click(system!);
        expect(update).toHaveBeenLastCalledWith("system");
        await waitFor(() => expect(swap).toHaveBeenCalledWith("dark"), { timeout: 4000 });
        expect(stageTheme()).toBe("dark");
        await expectReveal(system!);
        await revealOver();
      }));

    await step("full motion: a second choice during a reveal wins, and each choice swaps once", () =>
      withMotion("full", async () => {
        reset?.();
        await frames();
        clear();
        await userEvent.click(dark!);
        await waitFor(() => expect(swap).toHaveBeenCalledWith("dark"), { timeout: 4000 });
        await userEvent.click(light!);
        await waitFor(() => expect(swap).toHaveBeenCalledTimes(2), { timeout: 4000 });
        expect(swap.mock.calls.map(call => call[0])).toEqual(["dark", "light"]);
        expect(stageTheme()).toBe("light");
        await expectReveal(light!);
        await revealOver();
        expect(swap).toHaveBeenCalledTimes(2);
        expect(stageTheme()).toBe("light");
      }));

    await step("full motion: the same resolved theme swaps at once and plays no reveal", () =>
      withMotion("full", async () => {
        // System on a dark page, set through the test's own state, not by a click.
        setModel?.("system");
        await frames();
        clear();
        await userEvent.click(dark!);
        expect(update).toHaveBeenCalledTimes(1);
        expect(update).toHaveBeenLastCalledWith("dark");
        expect(swap).toHaveBeenCalledTimes(1);
        expect(swap).toHaveBeenLastCalledWith("dark");
        for (let i = 0; i < 3; i++) {
          expect(revealMark()).toBeUndefined();
          expect(animations()).toHaveLength(0);
          await frames();
        }
      }));

    await step("full motion: the checked radio does nothing", () =>
      withMotion("full", async () => {
        clear();
        await userEvent.click(dark!);
        await frames(3);
        expect(update).not.toHaveBeenCalled();
        expect(swap).not.toHaveBeenCalled();
        expect(animations()).toHaveLength(0);
        expect(revealMark()).toBeUndefined();
      }));

    await step("the swap still lands when the switch is unmounted before the reveal swaps", () =>
      withMotion("full", async () => {
        reset?.();
        await frames();
        clear();
        await userEvent.click(dark!);
        expect(swap).not.toHaveBeenCalled();
        // A popover that closes on choose: the engine outlives the component, so the swap is a prop, not an event.
        unmount?.();
        await waitFor(() => expect(within(canvasElement).queryByRole("radiogroup")).toBeNull());
        await waitFor(() => expect(swap).toHaveBeenCalledTimes(1), { timeout: 4000 });
        expect(swap).toHaveBeenLastCalledWith("dark");
        await revealOver();
        expect(swap).toHaveBeenCalledTimes(1);
      }));

    reset?.();
    await frames();
    (document.activeElement as HTMLElement | null)?.blur();
  });
});
