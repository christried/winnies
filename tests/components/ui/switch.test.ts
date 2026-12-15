import type { Mock } from "vitest";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h, ref } from "vue";
import UiSwitch from "../../../app/components/ui/switch.vue";
import { expectHalo, expectQuietAfter } from "../support/component-checks";
import { animations, frames, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { step } from "../support/step";
import { page, panel } from "../support/ui-kit";

// The app's own UiSwitch (#316): the handoff's 50 x 30 pill switch (03-components.md, `switch`). No screen uses it
// yet; R3 places it in the add row's counter toggle. The label is a story string: the real copy is R3's.

const LABEL = "Counter";

// Geometry from the reference CSS (`.w-switch`): the knob sits 4px from the track's left edge when off and 20px
// further when on.
const REST = 4;
const TRAVEL = 20;

const labelled = panel({ wrap: false });

interface Spied { "onUpdate:modelValue": Mock }

const findSwitch = (canvasElement: HTMLElement) => within(canvasElement).findByRole("switch", { name: LABEL });

// The left edge of the knob, measured from the track's left edge.
function knobLeft(track: HTMLElement) {
  return track.firstElementChild!.getBoundingClientRect().left - track.getBoundingClientRect().left;
}

describe("UI/Switch", () => {
  it("off", async () => {
    const args = {
      "onUpdate:modelValue": vi.fn(),
    };
    const canvasElement = await mount(() => page("Switch off", labelled("modelValue false", h(UiSwitch, {
      modelValue: false,
      label: LABEL,
      ...args,
    }))), {
      motion: {},
    });
    const spy = (args as unknown as Spied)["onUpdate:modelValue"];
    const el = await findSwitch(canvasElement);
    expect(el).toHaveAttribute("aria-checked", "false");
    // A button shows the clay pointing hand (#630), with no cursor class of its own.
    expect(getComputedStyle(el).cursor).toMatch(/cursor-pointer\.png.* pointer$/);

    await userEvent.click(el);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenLastCalledWith(true);
    // The component holds no state of its own: the parent did not change the prop.
    expect(el).toHaveAttribute("aria-checked", "false");

    await userEvent.keyboard(" ");
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenLastCalledWith(true);
    expect(el).toHaveAttribute("aria-checked", "false");

    // The picture shows the state, not the ring the interaction left: only `Focus` shows the ring.
    el.blur();
  });

  it("on", async () => {
    const args = {
      "onUpdate:modelValue": vi.fn(),
    };
    const canvasElement = await mount(() => page("Switch on", labelled("modelValue true", h(UiSwitch, {
      modelValue: true,
      label: LABEL,
      ...args,
    }))), {
      motion: {},
    });
    const spy = (args as unknown as Spied)["onUpdate:modelValue"];
    const el = await findSwitch(canvasElement);
    expect(el).toHaveAttribute("aria-checked", "true");

    await userEvent.click(el);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenLastCalledWith(false);
    expect(el).toHaveAttribute("aria-checked", "true");

    el.blur();
  });

  it("disabled", async () => {
    const args = {
      "onUpdate:modelValue": vi.fn(),
    };
    const canvasElement = await mount(() => page("Switch disabled", labelled("disabled", h(UiSwitch, {
      modelValue: false,
      label: LABEL,
      disabled: true,
      ...args,
    }))), {
      motion: {},
    });
    const spy = (args as unknown as Spied)["onUpdate:modelValue"];
    const el = await findSwitch(canvasElement);
    expect(el).toBeDisabled();
    // A disabled one that says nothing about why keeps the clay arrow, not the not-allowed (#726).
    expect(getComputedStyle(el).cursor).toMatch(/cursor-arrow\.png.* auto$/);

    await userEvent.click(el);
    await userEvent.keyboard(" ");
    await userEvent.tab();
    expect(el).not.toHaveFocus();
    expect(spy).not.toHaveBeenCalled();
  });

  it("focus", async () => {
    const args = {
      "onUpdate:modelValue": vi.fn(),
    };
    const canvasElement = await mount(() => page("Switch focus", labelled("keyboard focus", h(UiSwitch, {
      modelValue: false,
      label: LABEL,
      ...args,
    }))), {
      motion: {},
    });
    const el = await findSwitch(canvasElement);
    // Tab, so the focus is keyboard-driven and `:focus-visible` matches.
    await userEvent.tab();
    expect(el).toHaveFocus();
    expect(el.matches(":focus-visible")).toBe(true);
    expectHalo(el);
  });

  it("toggling", async () => {
    const canvasElement = await mount({
      setup() {
        const on = ref(false);
        return () => page("Switch toggling", labelled("stateful", h(UiSwitch, {
          "modelValue": on.value,
          "label": LABEL,
          "onUpdate:modelValue": (value: boolean) => {
            on.value = value;
          },
        })));
      },
    }, {
      motion: {},
    });
    const el = await findSwitch(canvasElement);

    // Reduced first: a finished full-motion animation would stay in the document and fail the quiet check.
    await step("reduced: no animation, the knob sits at its end position", async () => {
      await expectQuietAfter(async () => {
        await userEvent.click(el);
        await waitFor(() => expect(el).toHaveAttribute("aria-checked", "true"));
      });
      expect(Math.abs(knobLeft(el) - (REST + TRAVEL))).toBeLessThan(0.5);

      await expectQuietAfter(async () => {
        await userEvent.click(el);
        await waitFor(() => expect(el).toHaveAttribute("aria-checked", "false"));
      });
      expect(Math.abs(knobLeft(el) - REST)).toBeLessThan(0.5);
    });

    await step("full motion: one animation per change, on the knob", () => withMotion("full", async () => {
      const knob = el.firstElementChild!;
      expect(animations()).toHaveLength(0);

      await userEvent.click(el);
      await waitFor(() => expect(animations()).toHaveLength(1));
      const toOn = animations()[0]!;
      expect((toOn.effect as KeyframeEffect).target).toBe(knob);
      await toOn.finished;
      await frames();
      expect(el).toHaveAttribute("aria-checked", "true");
      expect(Math.abs(knobLeft(el) - (REST + TRAVEL))).toBeLessThan(0.5);

      await userEvent.click(el);
      await waitFor(() => expect(animations()).toHaveLength(1));
      const toOff = animations()[0]!;
      expect((toOff.effect as KeyframeEffect).target).toBe(knob);
      await toOff.finished;
      await frames();
      expect(el).toHaveAttribute("aria-checked", "false");
      expect(Math.abs(knobLeft(el) - REST)).toBeLessThan(0.5);
    }));

    // Ends as `Off` does, ring included, so the two pictures match.
    el.blur();
  });
});
