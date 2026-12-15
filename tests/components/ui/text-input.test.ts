import type { Mock } from "vitest";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref } from "vue";
import UiTextInput from "../../../app/components/ui/text-input.vue";
import { expectHalo, expectQuietAfter } from "../support/component-checks";
import { animations, frames, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { realPointer } from "../support/real-pointer";
import { step } from "../support/step";
import { card, colourOf, pageWithoutCaret as page, ringOf } from "../support/ui-kit";

// The app's own UiTextInput (#312): the handoff's pill well with its hover, focus and error rings (03-components.md,
// `text-input`). Every string below is story copy, not product copy.

interface Api { focus: () => void; select: () => void }

// The Default story's instance, from the `ref` callback of its render function.
let api: Api | null = null;

// A text input holds no state: the parent does. This is the smallest parent, and it hands out the input's exposed
// methods. `onModel` sees every value the input emits.
const Stateful = defineComponent({
  name: "StatefulTextInput",
  props: {
    initial: {
      type: [String, Number],
      default: undefined,
    },
    onModel: { type: Function, default: undefined },
  },
  setup(props, { expose }) {
    const value = ref<string | number | undefined>(props.initial);
    const inner = ref<Api | null>(null);
    expose({
      focus: () => inner.value?.focus(),
      select: () => inner.value?.select(),
    });
    return () => h(UiTextInput, {
      "ref": inner,
      "modelValue": value.value,
      "onUpdate:modelValue": (next: string | number | undefined) => {
        value.value = next;
        props.onModel?.(next);
      },
    });
  },
});

interface Spied {
  "onUpdate:modelValue": Mock;
  "onBlur": Mock;
  "onKeydown": Mock;
}

function findBox(canvasElement: HTMLElement, name: string, role: "textbox" | "spinbutton" = "textbox") {
  return within(canvasElement).findByRole(role, { name }) as Promise<HTMLInputElement>;
}

const MESSAGE = "Game is required";
const TOO_LONG_NAME = "A Winnie name that is much too long";
const LONG_MESSAGE = "This Challenge already exists in this Winnie, so the game and the variant together have to "
  + "differ from the one you already added above in this list.";

// A one-field form: the way the add row and Create Winnie submit. Typing clears the error, a submit sets it.
const SubmitForm = defineComponent({
  name: "SubmitForm",
  setup() {
    const value = ref<string | number | undefined>("");
    const error = ref("");
    return () => h("form", {
      onSubmit: (event: Event) => {
        event.preventDefault();
        error.value = value.value
          ? ""
          : "Game is required";
      },
    }, [
      h(UiTextInput, {
        "modelValue": value.value,
        "onUpdate:modelValue": (next: string | number | undefined) => {
          value.value = next;
          error.value = "";
        },
        "label": "Game",
        "hideLabel": true,
        "placeholder": "Game",
        "error": error.value,
      }),
    ]);
  },
});

/**
 * The offsets of a shake in px, from the keyframes of a running animation.
 * @param animation the animation on the input
 * @returns each keyframe's `translateX`
 */
function offsets(animation: Animation): number[] {
  return (animation.effect as KeyframeEffect).getKeyframes().map((frame) => {
    const match = /translateX\((-?[\d.]+)(?:px)?\)/.exec(String(frame.transform));
    return match
      ? Number(match[1])
      : Number.NaN;
  });
}

/**
 * Checks a counter against its limit: Cherry and "over the limit" above it, muted and silent at it or under.
 * @param counter the counter
 * @param over the count is above the limit
 * @param colours the two colours
 * @param colours.cherry above the limit
 * @param colours.muted at it or under
 */
function expectCounterLimit(counter: HTMLElement, over: boolean, { cherry, muted }: { cherry: string; muted: string }) {
  expect(getComputedStyle(counter).color).toBe(over
    ? cherry
    : muted);
  if (over)
    expect(counter).toHaveTextContent("over the limit");
  else
    expect(counter).not.toHaveTextContent("over the limit");
}

describe("UI/Text input", () => {
  it("default", async () => {
    const args = {
      "onUpdate:modelValue": vi.fn(),
      "onBlur": vi.fn(),
      "onKeydown": vi.fn(),
    };
    const canvasElement = await mount({
      setup() {
        const spied = args as unknown as Spied;
        return () => page(
          "Text input default",
          card("empty, placeholder, hidden label", 360, h(Stateful, { label: "Spec", hideLabel: true, placeholder: "Variant" })),
          card(
            "typed into by the play",
            360,
            h(Stateful, {
              label: "Game",
              hideLabel: true,
              placeholder: "Game",
              onModel: spied["onUpdate:modelValue"],
              onBlur: spied.onBlur,
              onKeydown: spied.onKeydown,
              ref: (instance: unknown) => {
                api = instance as Api | null;
              },
            }),
          ),
          card("filled, hidden label", 360, h(Stateful, { initial: "Elden Ring", label: "Winnie name", hideLabel: true })),
          card("visible label", 360, h(Stateful, { initial: "No deaths", label: "Variant" })),
        );
      },
    }, {
      motion: {},
    });
    const spied = args as unknown as Spied;
    const el = await findBox(canvasElement, "Game");
    expect(el).toHaveAttribute("placeholder", "Game");
    expect(el).not.toHaveAttribute("aria-invalid");
    expect(el).not.toHaveAttribute("aria-describedby");
    expect(el).toHaveAttribute("type", "text");
    // The other two are named too: one by `aria-label`, one by its visible label.
    expect(await findBox(canvasElement, "Winnie name")).toHaveValue("Elden Ring");
    expect(await findBox(canvasElement, "Variant")).toHaveValue("No deaths");
    expect(canvasElement.querySelector("label")).toHaveTextContent("Variant");

    await userEvent.type(el, "ab");
    expect(el).toHaveValue("ab");
    expect(spied["onUpdate:modelValue"]).toHaveBeenCalledTimes(2);
    expect(spied["onUpdate:modelValue"]).toHaveBeenNthCalledWith(1, "a");
    expect(spied["onUpdate:modelValue"]).toHaveBeenLastCalledWith("ab");
    // Listeners reach the native input: `blur` and `keydown` are not emits of the component.
    expect(spied.onKeydown).toHaveBeenCalledTimes(2);

    api!.select();
    expect(el.selectionStart).toBe(0);
    expect(el.selectionEnd).toBe(2);
    api!.focus();
    expect(el).toHaveFocus();

    el.blur();
    expect(spied.onBlur).toHaveBeenCalledTimes(1);
  });

  it("number Variant", async () => {
    const args = {
      "onUpdate:modelValue": vi.fn(),
      "onBlur": vi.fn(),
      "onKeydown": vi.fn(),
    };
    const canvasElement = await mount({
      setup() {
        const spied = args as unknown as Spied;
        return () => page(
          "Text input number",
          card(
            "empty, placeholder Target",
            200,
            h(Stateful, {
              label: "Target",
              hideLabel: true,
              variant: "number",
              placeholder: "Target",
              onModel: spied["onUpdate:modelValue"],
            }),
          ),
          card("0", 200, h(Stateful, {
            initial: 0,
            label: "Zero",
            hideLabel: true,
            variant: "number",
          })),
          card("9999", 200, h(Stateful, {
            initial: 9999,
            label: "Count",
            hideLabel: true,
            variant: "number",
          })),
        );
      },
    }, {
      motion: {},
    });
    const spy = (args as unknown as Spied)["onUpdate:modelValue"];
    const el = await findBox(canvasElement, "Target", "spinbutton");
    expect(el).toHaveAttribute("type", "number");
    expect(el.getBoundingClientRect().width).toBeCloseTo(110, 0);
    expect(getComputedStyle(el).textAlign).toBe("center");
    expect(await findBox(canvasElement, "Zero", "spinbutton")).toHaveValue(0);
    expect(await findBox(canvasElement, "Count", "spinbutton")).toHaveValue(9999);

    // A number, never the string: the edit card's `v-model.number` and the add row's `""` handling both depend on it.
    await userEvent.type(el, "12");
    expect(spy).toHaveBeenLastCalledWith(12);
    expect(typeof spy.mock.lastCall![0]).toBe("number");
    await userEvent.clear(el);
    expect(spy).toHaveBeenLastCalledWith("");

    el.blur();
  });

  it("inline", async () => {
    const canvasElement = await mount(() => page(
      "Text input inline",
      card(
        "the edit card: Game, Variant, Target",
        640,
        h("div", { style: "display:flex;align-items:center;gap:8px" }, [
          h(Stateful, {
            initial: "Elden Ring",
            label: "Game",
            hideLabel: true,
            variant: "inline",
            class: "min-w-0 flex-1",
          }),
          h(Stateful, {
            initial: "No deaths",
            label: "Variant",
            hideLabel: true,
            variant: "inline",
            class: "min-w-0 flex-1",
          }),
          h(Stateful, {
            initial: 3,
            label: "Target",
            hideLabel: true,
            variant: "number",
          }),
        ]),
      ),
      card(
        "the rename input",
        360,
        h(Stateful, {
          initial: "Kitty vs. the world",
          label: "Winnie name",
          hideLabel: true,
          variant: "inline",
        }),
      ),
    ), {
      motion: {},
    });
    for (const name of ["Game", "Variant", "Winnie name"]) {
      const el = await findBox(canvasElement, name);
      expect(el.getBoundingClientRect().height).toBeCloseTo(50, 0);
      expect(getComputedStyle(el).paddingLeft).toBe("18px");
    }
    expect((await findBox(canvasElement, "Target", "spinbutton")).getBoundingClientRect().width).toBeCloseTo(110, 0);
  });

  // `bare` (#417): no well, for an input that sits inside another control's well, as the Counter's count does. It takes
  // the font and colour around it, hugs its text, and shows the counter card's 2px outline on focus instead of a ring.
  it("bare", async () => {
    const canvasElement = await mount(() => page(
      "Text input bare",
      card(
        "inside a well that sets the font",
        200,
        h("span", {
          "data-host": "",
          "class": "inline-flex h-(--icon-btn-sm) items-center gap-[5px] rounded-pill bg-surface-sunken px-3 [font-family:var(--font-display)] text-base leading-none [font-weight:var(--font-weight-display)] text-text shadow-well",
        }, [
          h(Stateful, {
            initial: "87",
            label: "Count",
            hideLabel: true,
            variant: "bare",
            inputmode: "numeric",
          }),
          h("span", { "aria-hidden": "true", "class": "text-text-muted" }, "/ 120"),
        ]),
      ),
    ), {
      motion: {},
    });
    const el = await findBox(canvasElement, "Count");
    const host = canvasElement.querySelector<HTMLElement>("[data-host]")!;
    const style = getComputedStyle(el);
    // A text field: what it emits is the text, and the caller reads a number out of it.
    expect(el).toHaveAttribute("type", "text");
    expect(el).toHaveAttribute("inputmode", "numeric");
    expect(style.backgroundColor).toBe("rgba(0, 0, 0, 0)");
    expect(style.boxShadow).toBe("none");
    expect(style.paddingLeft).toBe("0px");
    expect(style.fontFamily).toBe(getComputedStyle(host).fontFamily);
    expect(style.fontSize).toBe(getComputedStyle(host).fontSize);
    expect(style.color).toBe(getComputedStyle(host).color);

    // It hugs its text: one more digit, one digit wider.
    const two = el.getBoundingClientRect().width;
    await userEvent.type(el, "5");
    expect(el).toHaveValue("875");
    expect(el.getBoundingClientRect().width).toBeGreaterThan(two);
    expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth);
    await userEvent.type(el, "{Backspace}");

    // Focus: Halo, as on every control (#697), nothing animated.
    (document.activeElement as HTMLElement | null)?.blur();
    el.focus();
    await frames(2);
    expect(el.matches(":focus-visible")).toBe(true);
    expectHalo(el);
    expect(animations()).toHaveLength(0);
    el.select();
  });

  it("hover", async () => {
    const canvasElement = await mount(() => page(
      "Text input hover",
      card("pointer over the field", 360, h(Stateful, { label: "Game", hideLabel: true, placeholder: "Game" })),
    ), {
      motion: {},
    });
    const el = await findBox(canvasElement, "Game");
    const rest = ringOf(el);
    // Storybook's own UI cannot drive `:hover`; the runner can, and it is where the ring is checked.
    const pointer = (await realPointer())!;
    await pointer.hover(el);
    await waitFor(() => expect(el.matches(":hover")).toBe(true));
    // The well keeps its shadow and gains a 2px ring in `--color-border`.
    expect(ringOf(el)).not.toBe(rest);
    expect(ringOf(el)).toContain(colourOf("--color-border"));
    expect(ringOf(el)).toContain("2px");
    expect(getComputedStyle(el).transitionDuration).toBe("0s");
    // The pointer stays: the picture shows the hover ring.
  });

  it("focus", async () => {
    const canvasElement = await mount(() => page(
      "Text input focus",
      card("keyboard focus", 360, h(Stateful, { initial: "Elden Ring", label: "Game", hideLabel: true })),
    ), {
      motion: {},
    });
    const el = await findBox(canvasElement, "Game");
    // Tab, so the focus is keyboard-driven and `:focus-visible` matches.
    await userEvent.tab();
    expect(el).toHaveFocus();
    expect(el.matches(":focus-visible")).toBe(true);

    const style = getComputedStyle(el);
    // Halo (#697): the ring is the outline, so forced-colors mode keeps it, and the halo sits on top of the well's shadow.
    expectHalo(el);

    // R32: the ring appears at once and never animates. No property has a duration, and nothing is running.
    for (const duration of style.transitionDuration.split(",")) {
      expect(duration.trim()).toBe("0s");
    }
    expect(style.animationName).toBe("none");
    expect(animations()).toHaveLength(0);

    // A pointer over a focused field does not take the ring away: the focus ring wins over the hover ring.
    const pointer = (await realPointer())!;
    await pointer.hover(el);
    await waitFor(() => expect(el.matches(":hover")).toBe(true));
    expectHalo(el);
    await pointer.unhover(el);
    // The ring stays until the story is left: it is the picture.
  });

  it("error State", async () => {
    const canvasElement = await mount(() => page(
      "Text input error",
      card(
        "error with a message",
        360,
        h(Stateful, {
          initial: "",
          label: "Game",
          hideLabel: true,
          placeholder: "Game",
          error: MESSAGE,
        }),
      ),
      card(
        "a 140 character message at 280px",
        280,
        h(Stateful, {
          initial: "Elden Ring",
          label: "Variant",
          hideLabel: true,
          error: LONG_MESSAGE,
        }),
      ),
      card(
        "error and a counter above the limit",
        360,
        h(Stateful, {
          initial: TOO_LONG_NAME,
          label: "Winnie name",
          counter: 30,
          error: "Name is too long",
        }),
      ),
    ), {
      motion: {},
    });
    const canvas = within(canvasElement);

    const game = await findBox(canvasElement, "Game");
    expect(game).toHaveAttribute("aria-invalid", "true");
    expect(game).toHaveAccessibleDescription(MESSAGE);
    const alert = canvas.getByText(MESSAGE).closest("p")!;
    expect(alert).toHaveAttribute("role", "alert");
    // The Cherry ring: `--color-danger`, 3px, on top of the well.
    expect(ringOf(game)).toContain(colourOf("--color-danger"));
    expect(ringOf(game)).toContain("3px");

    // 140 characters at 280px: it wraps, the icon keeps its size, and nothing scrolls sideways.
    expect(LONG_MESSAGE.length).toBeGreaterThanOrEqual(140);
    const long = await findBox(canvasElement, "Variant");
    expect(long).toHaveAccessibleDescription(LONG_MESSAGE);
    const longRoot = long.parentElement!;
    const longMessage = longRoot.querySelector<HTMLElement>("[role=alert]")!;
    const icon = longMessage.querySelector("svg")!;
    expect(longMessage.getBoundingClientRect().height).toBeGreaterThan(Number.parseFloat(getComputedStyle(longMessage).lineHeight) * 2);
    expect(icon.getBoundingClientRect().width).toBeCloseTo(18, 0);
    expect(longRoot.scrollWidth).toBeLessThanOrEqual(longRoot.clientWidth);

    // Error and counter: the description names both, and the count is over.
    const counted = await findBox(canvasElement, "Winnie name");
    expect(counted).toHaveAccessibleDescription(new RegExp(`^Name is too long ${TOO_LONG_NAME.length} / 30`));
    expect(counted.getAttribute("aria-describedby")!.split(" ")).toHaveLength(2);
    expect(ringOf(counted)).toContain(colourOf("--color-danger"));

    // A focused field in error keeps the Cherry ring: the error wins over the focus ring.
    await userEvent.tab();
    expect(game).toHaveFocus();
    expect(ringOf(game)).toContain(colourOf("--color-danger"));
    expect(ringOf(game)).not.toContain(colourOf("--focus-halo"));
    game.blur();
  });

  it("disabled", async () => {
    const canvasElement = await mount(() => page(
      "Text input disabled",
      card("disabled", 360, h(Stateful, {
        initial: "Fifty Challenges",
        label: "Game",
        hideLabel: true,
        disabled: true,
      })),
      card("disabled, says why", 360, h(Stateful, {
        "initial": "Fifty Challenges",
        "label": "Game, full",
        "hideLabel": true,
        "disabled": true,
        "aria-disabled": "true",
      })),
      card("readonly", 360, h(Stateful, {
        initial: "https://winnies.example/s/kitty-vs-the-world-x7k2qp",
        label: "Share link",
        hideLabel: true,
        readonly: true,
      })),
    ), {
      motion: {},
    });
    const disabled = await findBox(canvasElement, "Game");
    const readonly = await findBox(canvasElement, "Share link");
    expect(disabled).toBeDisabled();
    expect(getComputedStyle(disabled).opacity).toBe("0.5");
    // A disabled field that says nothing about why keeps the page's clay arrow, neither the not-allowed (#726) nor the
    // browser's own; one that says why is given the not-allowed, as the add row's full lock is (an `aria-disabled` of its
    // own).
    expect(getComputedStyle(disabled).cursor).toMatch(/cursor-arrow\.png.* auto$/);
    const saysWhy = await findBox(canvasElement, "Game, full");
    expect(saysWhy).toBeDisabled();
    expect(getComputedStyle(saysWhy).cursor).toMatch(/cursor-not-allowed\.png.* not-allowed$/);
    expect(readonly).toHaveAttribute("readonly");
    expect(readonly).toBeEnabled();

    await userEvent.tab();
    expect(disabled).not.toHaveFocus();
    expect(readonly).toHaveFocus();
    expectHalo(readonly);
    readonly.blur();
    // The selection Tab made would stay in the picture.
    readonly.setSelectionRange(0, 0);

    // A disabled well has no hover ring; a readonly one keeps it.
    const pointer = (await realPointer())!;
    const restDisabled = ringOf(disabled);
    const restReadonly = ringOf(readonly);
    await pointer.hover(readonly);
    await waitFor(() => expect(readonly.matches(":hover")).toBe(true));
    expect(ringOf(readonly)).not.toBe(restReadonly);
    expect(ringOf(readonly)).toContain(colourOf("--color-border"));
    await pointer.hover(disabled);
    await waitFor(() => expect(disabled.matches(":hover")).toBe(true));
    expect(ringOf(disabled)).toBe(restDisabled);
    await pointer.unhover(disabled);
  });

  it("counter", async () => {
    const canvasElement = await mount(() => page(
      "Text input counter",
      ...[0, 29, 30, 31, 39].map(n => card(
        `${n} of 30, visible label`,
        360,
        h(Stateful, {
          initial: "a".repeat(n),
          label: `Winnie name ${n}`,
          counter: 30,
        }),
      )),
      ...[0, 29, 30, 31, 39].map(n => card(
        `${n} of 30, hidden label`,
        360,
        h(Stateful, {
          initial: "a".repeat(n),
          label: `Hidden name ${n}`,
          hideLabel: true,
          counter: 30,
        }),
      )),
    ), {
      motion: {},
    });
    const cherry = colourOf("--color-danger-text");
    const muted = colourOf("--color-text-muted");

    for (const prefix of ["Winnie name", "Hidden name"]) {
      for (const n of [0, 29, 30, 31, 39]) {
        const el = await findBox(canvasElement, `${prefix} ${n}`);
        // The counter is part of the field's description, so a screen reader hears the count with the name.
        const counterEl = document.getElementById(el.getAttribute("aria-describedby")!)!;
        expect(counterEl).toHaveTextContent(new RegExp(`^${n} / 30`));
        // Cherry above the limit, never at it.
        expectCounterLimit(counterEl, n > 30, { cherry, muted });
        // The counter does not make the field invalid: the message on submit does.
        expect(el).not.toHaveAttribute("aria-invalid");
      }
    }

    // It follows the typing.
    const typed = await findBox(canvasElement, "Winnie name 30");
    await userEvent.type(typed, "b");
    const counterEl = document.getElementById(typed.getAttribute("aria-describedby")!)!;
    expect(counterEl).toHaveTextContent(/^31 \/ 30/);
    expect(getComputedStyle(counterEl).color).toBe(cherry);
    await userEvent.type(typed, "{Backspace}");
    expect(counterEl).toHaveTextContent(/^30 \/ 30/);
    expect(getComputedStyle(counterEl).color).toBe(muted);

    typed.blur();
  });

  it("long Values", async () => {
    const canvasElement = await mount(() => page(
      "Text input long values",
      card("Game, 30 characters", 320, h(Stateful, { initial: "Teenage Mutant Ninja Turtles 2", label: "Game", hideLabel: true })),
      card("Variant, 40 characters", 320, h(Stateful, { initial: "Beat every boss without taking a hit now", label: "Variant", hideLabel: true })),
      card("Winnie name, 30 characters", 320, h(Stateful, { initial: "Extremely Long Winnie Name Run", label: "Winnie name", hideLabel: true })),
      card(
        "80 characters",
        320,
        h(Stateful, {
          initial: "Beat every single boss in the whole game without taking a hit or ever dying once",
          label: "Eighty",
          hideLabel: true,
        }),
      ),
    ), {
      motion: {},
    });
    for (const name of [
      "Game",
      "Variant",
      "Winnie name",
      "Eighty",
    ]) {
      const el = await findBox(canvasElement, name);
      const root = el.parentElement!;
      // The well keeps its height and the card's width, whatever the text.
      expect(el.getBoundingClientRect().height).toBeCloseTo(54, 0);
      expect(el.getBoundingClientRect().width).toBeCloseTo(root.getBoundingClientRect().width, 0);
      expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
    }
    // The text scrolls inside the well: it does not widen it.
    const eighty = await findBox(canvasElement, "Eighty");
    expect(eighty.value).toHaveLength(80);
    expect(eighty.scrollWidth).toBeGreaterThan(eighty.clientWidth);
  });

  it("submitting", async () => {
    const canvasElement = await mount(() => page(
      "Text input submitting",
      card("empty, Enter", 360, h(SubmitForm)),
    ), {
      motion: {},
    });
    const canvas = within(canvasElement);
    const el = await findBox(canvasElement, "Game");

    // Reduced first: a finished full-motion animation would stay in the document and fail the quiet check.
    await step("reduced: the message appears, nothing moves", async () => {
      await expectQuietAfter(async () => {
        await userEvent.click(el);
        await userEvent.keyboard("{Enter}");
        await waitFor(() => expect(canvas.getByRole("alert")).toHaveTextContent(MESSAGE));
      });
      expect(el).toHaveAttribute("aria-invalid", "true");
      expect(el).toHaveAccessibleDescription(MESSAGE);
    });

    await step("full motion: one shake per new message, on the input (R33)", () => withMotion("full", async () => {
      // Typing takes the error away; emptying the field and submitting again brings it back.
      await userEvent.type(el, "x");
      await waitFor(() => expect(canvas.queryByRole("alert")).toBeNull());
      await userEvent.clear(el);
      expect(animations()).toHaveLength(0);

      await userEvent.keyboard("{Enter}");
      await waitFor(() => expect(animations()).toHaveLength(1));
      const shake = animations()[0]!;
      expect((shake.effect as KeyframeEffect).target).toBe(el);
      expect(offsets(shake)).toEqual([0, -6, 6, -4, 3, 0]);
      expect(canvas.getByRole("alert")).toHaveTextContent(MESSAGE);
      await shake.finished;
      await frames();

      // The same error again is not a new one: no second shake.
      await userEvent.keyboard("{Enter}");
      await frames(3);
      expect(animations()).toHaveLength(0);
      expect(canvas.getByRole("alert")).toHaveTextContent(MESSAGE);

      // A value takes the error and its message away.
      await userEvent.type(el, "Elden Ring");
      await waitFor(() => expect(el).not.toHaveAttribute("aria-invalid"));
      expect(canvas.queryByRole("alert")).toBeNull();
      expect(el).not.toHaveAttribute("aria-describedby");
    }));

    // Ends settled, ring and caret included, so the picture shows the state and not the interaction.
    el.blur();
  });
});
