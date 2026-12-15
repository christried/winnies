import type { Mock } from "vitest";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h, ref } from "vue";
import UiCounter from "../../../app/components/ui/counter.vue";
import { MAX_COUNT } from "../../../shared/constants";
import { isWonByCounter, nextCount } from "../../../shared/utils/counter";
import { expectHalo, expectQuietAfter, finish, parkPointer, repaint, settled } from "../support/component-checks";
import { animations, frames, particleCount, withDialect, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { expectTooltip } from "../support/tooltip";
import { colourOf, findButton, labelled, page } from "../support/ui-kit";

interface Spied {
  onStep: Mock;
  onSet: Mock;
}
const spied = (args: unknown) => args as Spied;

/** The counter as the story's caller holds it: the props, and the two events the spy takes. */
function counter(args: Spied, props: Record<string, unknown>) {
  return h(UiCounter, { onStep: args.onStep, onSet: args.onSet, ...props });
}

const findInput = (scope: HTMLElement, name = "Counter") => within(scope).findByRole("textbox", { name });

const wellOf = (scope: HTMLElement) => scope.querySelector<HTMLElement>("[data-well]")!;
const countOf = (scope: HTMLElement) => scope.querySelector<HTMLElement>("[data-count]")!;

/**
 * Presses a button at its bound in full motion and checks that the well shakes (R33's shake, the prototype's `step`).
 * Under reduced motion nothing animates, so the check runs in full motion and waits for the shake to end.
 */
async function expectBoundShake(scope: HTMLElement, button: HTMLElement) {
  await withMotion("full", async () => {
    const before = new Set(animations());
    await userEvent.click(button);
    await waitFor(() => expect(animations().some(a => !before.has(a) && (a.effect as KeyframeEffect).target === wellOf(scope))).toBe(true));
    await settled();
  });
}

interface Case {
  id: string;
  value: number;
  target: number;
  subject?: string;
}

const CASES: Case[] = [
  { id: "0 of 5", value: 0, target: 5 },
  { id: "1 of 1", value: 1, target: 1 },
  { id: "2 of 2", value: 2, target: 2 },
  { id: "9999 of 9999", value: 9999, target: 9999 },
  { id: "7 of 5", value: 7, target: 5 },
  {
    id: "3 of 10, with a subject",
    value: 3,
    target: 10,
    subject: "Boss Rush",
  },
];

const caseOf = (canvasElement: HTMLElement, id: string) => within(canvasElement).getByRole("group", { name: id });

describe("UI/Counter", () => {
  it("normal", async () => {
    const args = {
      onStep: vi.fn(),
      onSet: vi.fn(),
    };
    const canvasElement = await mount(() => page("Counter", labelled("value 87, target 120", counter(spied(args), { value: 87, target: 120 }))), {
      motion: {},
    });
    const { onStep } = spied(args);
    onStep.mockClear();
    const input = await findInput(canvasElement);
    const decrease = await findButton(canvasElement, "Decrease");
    const increase = await findButton(canvasElement, "Increase");
    expect(input).toHaveValue("87");
    // The two buttons and the count are one widget, and a screen reader hears them as a group, not three loose controls.
    const group = within(canvasElement).getByRole("group");
    expect(group).toBe(canvasElement.querySelector("[data-counter]"));
    expect(group).not.toHaveAttribute("aria-disabled");

    await expectQuietAfter(async () => {
      await userEvent.click(increase);
      await userEvent.click(decrease);
    });
    expect(onStep).toHaveBeenCalledTimes(2);
    expect(onStep).toHaveBeenNthCalledWith(1, 1);
    expect(onStep).toHaveBeenNthCalledWith(2, -1);
    // The component holds no count of its own: the parent did not change the prop, so nothing moved. In full motion the
    // buttons' own release jelly plays, but the count and the well, which are this component's, are not animated.
    expect(input).toHaveValue("87");
    await withMotion("full", async () => {
      await userEvent.click(increase);
      await frames(3);
      expect(animations().filter(a => [
        wellOf(canvasElement),
        countOf(canvasElement),
      ].includes((a.effect as KeyframeEffect).target as HTMLElement))).toHaveLength(0);
    });
    expect(within(canvasElement).getByText("/ 120")).toHaveAttribute("aria-hidden", "true");

    await parkPointer();
    await finish(canvasElement);
  });

  it("at Target", async () => {
    const args = {
      onStep: vi.fn(),
      onSet: vi.fn(),
    };
    const canvasElement = await mount(() => page("Counter at target", labelled("value 150, target 150", counter(spied(args), { value: 150, target: 150 }))), {
      motion: {},
    });
    const { onStep } = spied(args);
    onStep.mockClear();
    await frames(3);
    // Nothing animates at load: the end state is drawn.
    expect(animations()).toHaveLength(0);
    const increase = await findButton(canvasElement, "Increase");
    const decrease = await findButton(canvasElement, "Decrease");
    expect(getComputedStyle(wellOf(canvasElement)).backgroundColor).toBe(colourOf("--color-won", "backgroundColor"));
    // At its Target the field says so, and there is no Overshoot to show.
    expect(await findInput(canvasElement)).toHaveAccessibleDescription("At target");
    expect(canvasElement.querySelector("[data-over]")).toBeNull();
    // The Target is no bound (#621): + asks for a step past it.
    await userEvent.click(increase);
    expect(onStep).toHaveBeenCalledTimes(1);
    expect(onStep).toHaveBeenLastCalledWith(1);
    await userEvent.click(decrease);
    expect(onStep).toHaveBeenCalledTimes(2);
    expect(onStep).toHaveBeenLastCalledWith(-1);

    await parkPointer();
    await finish(canvasElement);
  });

  // Frame 07a's counter (#621): past its Target the well is Butter, so it never reads as "at target", and a gold sticker
  // carries the Overshoot. The field's description says how far over it is.
  it("past Target", async () => {
    const args = {
      onStep: vi.fn(),
      onSet: vi.fn(),
    };
    const canvasElement = await mount(() => page("Counter past its Target", labelled("value 132, target 120", counter(spied(args), { value: 132, target: 120 }))), {
      motion: {},
    });
    const { onStep } = spied(args);
    onStep.mockClear();
    await frames(3);
    // Nothing animates at load: the end state is drawn.
    expect(animations()).toHaveLength(0);
    const input = await findInput(canvasElement);
    const increase = await findButton(canvasElement, "Increase");
    const decrease = await findButton(canvasElement, "Decrease");
    expect(input).toHaveValue("132");
    expect(within(canvasElement).getByText("/ 120")).toBeVisible();
    expect(input).toHaveAccessibleDescription("12 over target");
    const sticker = canvasElement.querySelector<HTMLElement>("[data-over]")!;
    expect(sticker).toHaveTextContent("+12");
    expect(sticker).toBeVisible();
    expect(sticker).toHaveAttribute("aria-hidden", "true");
    const well = getComputedStyle(wellOf(canvasElement)).backgroundColor;
    expect(well).toBe(colourOf("--color-complete", "backgroundColor"));
    expect(well).not.toBe(colourOf("--color-won", "backgroundColor"));

    // Both buttons ask: it counts on, and back down.
    await userEvent.click(increase);
    await userEvent.click(decrease);
    expect(onStep).toHaveBeenCalledTimes(2);
    expect(onStep).toHaveBeenNthCalledWith(1, 1);
    expect(onStep).toHaveBeenNthCalledWith(2, -1);

    await parkPointer();
    await finish(canvasElement);
  });

  // The count's own bound (#621): 9999, the Target's maximum, whatever the Target is.
  it("at maximum", async () => {
    const args = {
      onStep: vi.fn(),
      onSet: vi.fn(),
    };
    const canvasElement = await mount(() => page("Counter at 9999", labelled("value 9999, target 120", counter(spied(args), { value: 9999, target: 120 }))), {
      motion: {},
    });
    const { onStep } = spied(args);
    onStep.mockClear();
    const increase = await findButton(canvasElement, "Increase");
    const decrease = await findButton(canvasElement, "Decrease");
    expect(await findInput(canvasElement)).toHaveAccessibleDescription("9879 over target");
    expect(canvasElement.querySelector("[data-over]")).toHaveTextContent("+9879");
    // At its bound a button stays a button (#417): it asks nothing and the well shakes instead.
    expect(increase).toBeEnabled();

    await userEvent.click(increase);
    expect(onStep).not.toHaveBeenCalled();
    await userEvent.click(decrease);
    expect(onStep).toHaveBeenCalledTimes(1);
    expect(onStep).toHaveBeenLastCalledWith(-1);

    await expectBoundShake(canvasElement, increase);
    expect(onStep).toHaveBeenCalledTimes(1);

    await parkPointer();
    await finish(canvasElement);
  });

  it("editing", async () => {
    const args = {
      onStep: vi.fn(),
      onSet: vi.fn(),
    };
    const canvasElement = await mount(() => page("Counter editing", labelled("value 88, target 120", counter(spied(args), { value: 88, target: 120 }))), {
      motion: {},
    });
    const { onSet } = spied(args);
    onSet.mockClear();
    const input = await findInput(canvasElement);
    expect(input).toHaveValue("88");

    await expectQuietAfter(async () => {
      // Enter saves, and the shown count goes back to what the parent holds: this parent never takes it.
      await userEvent.clear(input);
      await userEvent.type(input, "95{Enter}");
      expect(onSet).toHaveBeenCalledTimes(1);
      expect(onSet).toHaveBeenLastCalledWith(95);
      await waitFor(() => expect(input).toHaveValue("88"));
      expect(input).not.toHaveFocus();
    });

    // Leaving the field saves too.
    onSet.mockClear();
    await userEvent.clear(input);
    await userEvent.type(input, "96");
    expect(onSet).not.toHaveBeenCalled();
    await userEvent.tab();
    expect(onSet).toHaveBeenCalledTimes(1);
    expect(onSet).toHaveBeenLastCalledWith(96);
    await waitFor(() => expect(input).toHaveValue("88"));

    // Esc gives the edit up: nothing is asked and nothing animates.
    onSet.mockClear();
    await userEvent.clear(input);
    await userEvent.type(input, "97{Escape}");
    await frames(3);
    expect(onSet).not.toHaveBeenCalled();
    expect(input).toHaveValue("88");
    expect(input).not.toHaveFocus();
    expect(animations()).toHaveLength(0);

    // An empty count is not a number: nothing is asked, the count comes back.
    await userEvent.clear(input);
    await userEvent.type(input, "{Enter}");
    expect(onSet).not.toHaveBeenCalled();
    await waitFor(() => expect(input).toHaveValue("88"));

    // The count the parent already holds is not news.
    await userEvent.clear(input);
    await userEvent.type(input, "88{Enter}");
    expect(onSet).not.toHaveBeenCalled();
    expect(input).toHaveValue("88");

    // Enter blurs the field, and that blur must not save a second time.
    await userEvent.clear(input);
    await userEvent.type(input, "99{Enter}");
    await frames(3);
    expect(onSet).toHaveBeenCalledTimes(1);
    expect(onSet).toHaveBeenLastCalledWith(99);
    await waitFor(() => expect(input).toHaveValue("88"));

    // The picture: the count shows Halo, as every control does (#697).
    (document.activeElement as HTMLElement | null)?.blur();
    input.focus();
    await frames(2);
    expect(input).toHaveFocus();
    expect(input.matches(":focus-visible")).toBe(true);
    expectHalo(input);
    expect(animations()).toHaveLength(0);
    await repaint(canvasElement);
    await parkPointer();
  });

  it("disabled", async () => {
    const args = {
      onStep: vi.fn(),
      onSet: vi.fn(),
    };
    const canvasElement = await mount(() => page("Counter disabled", labelled("disabled, value 19, target 19", counter(spied(args), { value: 19, target: 19, disabled: true }))), {
      motion: {},
    });
    const { onStep, onSet } = spied(args);
    onStep.mockClear();
    onSet.mockClear();
    const input = await findInput(canvasElement);
    const decrease = await findButton(canvasElement, "Decrease");
    const increase = await findButton(canvasElement, "Increase");
    for (const el of [decrease, increase, input])
      expect(el).toBeDisabled();

    await userEvent.click(decrease);
    await userEvent.click(increase);
    await userEvent.click(input);
    await userEvent.tab();
    expect(document.activeElement).toBe(document.body);
    expect(onStep).not.toHaveBeenCalled();
    expect(onSet).not.toHaveBeenCalled();

    // The group says it is disabled, which a role-less `div` may not (ARIA 1.2); the dimmed `/ target` is part of it.
    expect(within(canvasElement).getByRole("group")).toHaveAttribute("aria-disabled", "true");

    // The whole counter is dimmed once: the buttons and the count do not dim themselves on top of it.
    expect(getComputedStyle(canvasElement.querySelector("[data-counter]")!).opacity).toBe("0.45");
    for (const el of [decrease, increase, input])
      expect(getComputedStyle(el).opacity).toBe("1");

    await parkPointer();
    await finish(canvasElement);
  });

  it("edges", async () => {
    const args = {
      onStep: vi.fn(),
      onSet: vi.fn(),
    };
    const canvasElement = await mount(() => page("Counter edges", ...CASES.map(({ id, value, target, subject }) =>
      h("div", { "role": "group", "aria-label": id, "data-case": id }, [
        labelled(id, counter(spied(args), { value, target, subject })),
      ]))), {
      motion: {},
    });
    const { onStep } = spied(args);
    onStep.mockClear();
    await frames(3);
    expect(animations()).toHaveLength(0);

    // Nothing to take away at 0: Decrease asks nothing and Increase asks.
    const zero = caseOf(canvasElement, "0 of 5");
    await userEvent.click(await findButton(zero, "Decrease"));
    expect(onStep).not.toHaveBeenCalled();
    await userEvent.click(await findButton(zero, "Increase"));
    expect(onStep).toHaveBeenCalledTimes(1);
    expect(onStep).toHaveBeenLastCalledWith(1);

    // The Target is no bound (#621): at it and past it + still asks, and − too. Only 9999 is one: the button stays a
    // button, and at its bound it shakes the well instead.
    const matcha = colourOf("--color-won", "backgroundColor");
    const butter = colourOf("--color-complete", "backgroundColor");
    for (const [id, asks, well] of [
      ["1 of 1", true, matcha],
      ["2 of 2", true, matcha],
      ["9999 of 9999", false, matcha],
      ["7 of 5", true, butter],
    ] as const) {
      onStep.mockClear();
      const box = caseOf(canvasElement, id);
      await userEvent.click(await findButton(box, "Increase"));
      expect(onStep, id).toHaveBeenCalledTimes(asks
        ? 1
        : 0);
      expect(await findButton(box, "Decrease")).toBeEnabled();
      expect(getComputedStyle(wellOf(box)).backgroundColor, id).toBe(well);
    }
    const past = caseOf(canvasElement, "7 of 5");
    expect(await findInput(past)).toHaveValue("7");
    expect(past.querySelector("[data-over]")).toHaveTextContent("+2");
    expect(getComputedStyle(wellOf(zero)).backgroundColor).not.toBe(matcha);

    // The longest count: the well grows past its minimum and nothing clips, scrolls or runs past the page.
    const longest = caseOf(canvasElement, "9999 of 9999");
    const well = wellOf(longest);
    expect(well.getBoundingClientRect().width).toBeGreaterThan(96);
    expect(well.scrollWidth).toBeLessThanOrEqual(well.clientWidth);
    const input = await findInput(longest);
    expect(input.scrollWidth).toBeLessThanOrEqual(input.clientWidth);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);

    // The subject only changes the names.
    const named = caseOf(canvasElement, "3 of 10, with a subject");
    await findButton(named, "Decrease Boss Rush");
    await findButton(named, "Increase Boss Rush");
    await findInput(named, "Boss Rush count");

    await parkPointer();
    await finish(canvasElement);
  });

  it("wired", async () => {
    const canvasElement = await mount({
      setup() {
        const count = ref(1);
        const target = ref(3);
        const won = ref(false);
        // The caller's rules: today's `nextCount` and `isWonByCounter`, from the shared module.
        const apply = (next: number) => {
          count.value = next;
          won.value = isWonByCounter({ count: next, target: target.value });
        };
        const onStep = (delta: 1 | -1) => apply(nextCount({ count: count.value, target: target.value }, delta));
        const onSet = (n: number) => apply(Math.min(Math.max(n, 0), MAX_COUNT));
        return () => page("Counter wired", labelled("rules of today's counter", h("span", { "data-status": "" }, won.value ? "Won" : "Open"), h(UiCounter, {
          value: count.value,
          target: target.value,
          onStep,
          onSet,
        })));
      },
    }, {
      motion: {},
    });
    const input = await findInput(canvasElement);
    const decrease = await findButton(canvasElement, "Decrease");
    const increase = await findButton(canvasElement, "Increase");
    const well = wellOf(canvasElement);
    const matcha = colourOf("--color-won", "backgroundColor");
    const butter = colourOf("--color-complete", "backgroundColor");
    const stickerOf = () => canvasElement.querySelector<HTMLElement>("[data-over]");
    const status = () => canvasElement.querySelector("[data-status]")!;
    const firstKeyframe = (a: Animation) => (a.effect as KeyframeEffect).getKeyframes()[0]!.transform;
    const rolling = () => animations().find(a => (a.effect as KeyframeEffect).target === countOf(canvasElement));
    expect(input).toHaveValue("1");
    expect(status()).toHaveTextContent("Open");

    // Reduced first: a finished full-motion animation would stay in the document and fail the quiet check.
    await expectQuietAfter(async () => {
      await userEvent.click(increase);
      await userEvent.click(increase);
      await waitFor(() => expect(input).toHaveValue("3"));
      expect(status()).toHaveTextContent("Won");
      expect(getComputedStyle(well).backgroundColor).toBe(matcha);
      expect(input).toHaveAccessibleDescription("At target");
      // Past the Target it counts on (#621): still Won, the well Butter, the sticker with the Overshoot.
      await userEvent.click(increase);
      await waitFor(() => expect(input).toHaveValue("4"));
      expect(status()).toHaveTextContent("Won");
      expect(getComputedStyle(well).backgroundColor).toBe(butter);
      expect(stickerOf()).toHaveTextContent("+1");
      expect(input).toHaveAccessibleDescription("1 over target");

      // Back down: Won down to the Target, Open below it.
      await userEvent.click(decrease);
      await waitFor(() => expect(input).toHaveValue("3"));
      expect(status()).toHaveTextContent("Won");
      expect(getComputedStyle(well).backgroundColor).toBe(matcha);
      expect(stickerOf()).toBeNull();
      await userEvent.click(decrease);
      await waitFor(() => expect(input).toHaveValue("2"));
      expect(status()).toHaveTextContent("Open");
      expect(input).toHaveAccessibleDescription("");
      await userEvent.click(decrease);
      await waitFor(() => expect(input).toHaveValue("1"));
    });

    await withDialect(null, async () => {
      await withMotion("full", async () => {
        // R23: the count rolls up when it goes up.
        await userEvent.click(increase);
        await waitFor(() => {
          const roll = rolling();
          expect(roll).toBeDefined();
          expect(firstKeyframe(roll!)).toBe("translateY(70%)");
        });
        await settled();
        expect(input).toHaveValue("2");

        // R24: reaching the Target jellies the well and sparks on the surface's layer.
        await userEvent.click(increase);
        await waitFor(() => expect(input).toHaveValue("3"));
        await waitFor(() => {
          expect(animations().some(a => (a.effect as KeyframeEffect).target === well && a.playState === "running")).toBe(true);
          expect(particleCount()).toBeGreaterThan(0);
        });
        expect(status()).toHaveTextContent("Won");
        await waitFor(() => expect(particleCount()).toBe(0), { timeout: 4000 });
        await settled();

        // A step past the Target is no second R24 (#621): the well does not jelly and nothing sparks. The sticker pops.
        const beforePast = new Set(animations());
        await userEvent.click(increase);
        await waitFor(() => expect(input).toHaveValue("4"));
        await waitFor(() => expect(animations().some(a => !beforePast.has(a) && stickerOf()?.contains((a.effect as KeyframeEffect).target as Node))).toBe(true));
        expect(animations().some(a => !beforePast.has(a) && (a.effect as KeyframeEffect).target === well)).toBe(false);
        expect(particleCount()).toBe(0);
        await settled();
        // Back down to the Target is no R24 either: it is reached from above.
        const beforeBack = new Set(animations());
        await userEvent.click(decrease);
        await waitFor(() => expect(input).toHaveValue("3"));
        await frames(3);
        expect(animations().some(a => !beforeBack.has(a) && (a.effect as KeyframeEffect).target === well)).toBe(false);
        expect(particleCount()).toBe(0);
        await settled();

        // Taking one away rolls down and un-wins: no jelly, no spark.
        await userEvent.click(decrease);
        await waitFor(() => {
          const roll = rolling();
          expect(roll).toBeDefined();
          expect(firstKeyframe(roll!)).toBe("translateY(-70%)");
        });
        await waitFor(() => expect(input).toHaveValue("2"));
        expect(status()).toHaveTextContent("Open");
        expect(getComputedStyle(well).backgroundColor).not.toBe(matcha);
        expect(particleCount()).toBe(0);
        expect(animations().some(a => (a.effect as KeyframeEffect).target === well)).toBe(false);
        await settled();
      });
    });

    // Typed counts go through the caller's rules too: above the Target is taken, above 9999 is clamped to it, and below
    // nothing is clamped to 0.
    await userEvent.clear(input);
    await userEvent.type(input, "999{Enter}");
    await waitFor(() => expect(input).toHaveValue("999"));
    expect(status()).toHaveTextContent("Won");
    expect(stickerOf()).toHaveTextContent("+996");
    await userEvent.clear(input);
    await userEvent.type(input, "12345{Enter}");
    await waitFor(() => expect(input).toHaveValue("9999"));

    await userEvent.clear(input);
    await userEvent.type(input, "0{Enter}");
    await waitFor(() => expect(input).toHaveValue("0"));
    expect(status()).toHaveTextContent("Open");
    await expectBoundShake(canvasElement, decrease);
    expect(input).toHaveValue("0");

    // Nothing changed, so nothing plays: the caller clamped -3 to the count it already held.
    // (Animations of the steps above that have finished stay in the document, so only a new one counts.)
    await withMotion("full", async () => {
      const before = new Set(animations());
      await userEvent.clear(input);
      await userEvent.type(input, "-3{Enter}");
      await frames(3);
      expect(input).toHaveValue("0");
      expect(animations().filter(a => !before.has(a))).toHaveLength(0);
    });

    await userEvent.clear(input);
    await userEvent.type(input, "1{Enter}");
    await waitFor(() => expect(input).toHaveValue("1"));
    expect(status()).toHaveTextContent("Open");

    await settled();
    await finish(canvasElement);
    await parkPointer();
  });

  // The buttons' tooltips (#510): "Take one off" and "Add one" say what Decrease and Increase say, so they describe nothing.
  it("tooltips", async () => {
    const args = {
      onStep: vi.fn(),
      onSet: vi.fn(),
    };
    const canvasElement = await mount(() => page("Counter tooltips", labelled("value 2, target 5", counter(spied(args), { value: 2, target: 5, subject: "Hades" }))), {
      motion: {},
    });
    await expectTooltip(await findButton(canvasElement, "Decrease Hades"), "Take one off", false);
    await expectTooltip(await findButton(canvasElement, "Increase Hades"), "Add one", false);
    await parkPointer();
    await finish(canvasElement);
  });
});
