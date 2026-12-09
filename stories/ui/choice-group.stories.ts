import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { h, ref } from "vue";
import UiChoiceGroup from "../../app/components/ui/choice-group.vue";
import { labelled, page } from "../support/ui-kit";

// The app's own UiChoiceGroup (#614): a radiogroup of a few named choices in the theme switch's look, for any list of
// them. It holds no state: the stage here takes the value, as the caller does in the app.

const meta = {
  title: "UI/Choice group",
  args: {
    "onUpdate:modelValue": fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type Spy = ReturnType<typeof fn>;
const spy = (args: unknown) => (args as { "onUpdate:modelValue": Spy })["onUpdate:modelValue"];

const OPTIONS = [
  { value: "sign-in", label: "Sign-in picture" },
  { value: "upload", label: "Uploaded picture" },
  { value: "initial", label: "Initial" },
];

function stage(title: string, start: string, args: unknown, props: Record<string, unknown> = {}) {
  const value = ref(start);
  return () => page(title, labelled(`modelValue ${value.value}`, h(UiChoiceGroup, {
    "modelValue": value.value,
    "options": OPTIONS,
    "label": "Avatar shown",
    ...props,
    "onUpdate:modelValue": (next: string) => {
      value.value = next;
      spy(args)(next);
    },
  })));
}

/** The group, its radios in order, the checked one and the roving tab stop. */
function expectRest(canvasElement: HTMLElement, checked: string) {
  const group = within(canvasElement).getByRole("radiogroup", { name: "Avatar shown" });
  const radios = within(group).getAllByRole("radio");
  expect(radios.map(r => r.textContent?.trim())).toEqual(OPTIONS.map(o => o.label));
  for (const el of radios) {
    const on = el.textContent?.trim() === checked;
    expect(el).toHaveAttribute("aria-checked", on ? "true" : "false");
    expect(el).toHaveAttribute("tabindex", on ? "0" : "-1");
  }
}

export const Rest: Story = {
  render: args => stage("Choice group", "sign-in", args),
  play: ({ canvasElement }) => expectRest(canvasElement, "Sign-in picture"),
};

export const Choosing: Story = {
  render: args => stage("Choice group, choosing", "sign-in", args),
  async play({ args, canvasElement }) {
    const group = within(canvasElement).getByRole("radiogroup", { name: "Avatar shown" });
    const [signIn, upload, initial] = within(group).getAllByRole("radio") as [HTMLElement, HTMLElement, HTMLElement];

    // The checked radio does nothing.
    await userEvent.click(signIn);
    expect(spy(args)).not.toHaveBeenCalled();

    // A click chooses.
    await userEvent.click(initial);
    expect(spy(args)).toHaveBeenLastCalledWith("initial");
    expectRest(canvasElement, "Initial");

    // Arrow keys move the focus and choose, wrapping at both ends.
    initial.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(spy(args)).toHaveBeenLastCalledWith("sign-in");
    expect(signIn).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(spy(args)).toHaveBeenLastCalledWith("upload");
    expect(upload).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(spy(args)).toHaveBeenLastCalledWith("initial");
    expect(initial).toHaveFocus();
    expectRest(canvasElement, "Initial");
    initial.blur();
  },
};

export const Disabled: Story = {
  render: args => stage("Choice group, disabled", "upload", args, { disabled: true }),
  async play({ args, canvasElement }) {
    const group = within(canvasElement).getByRole("radiogroup", { name: "Avatar shown" });
    expect(group).toHaveAttribute("aria-disabled", "true");

    // It still says what is chosen, and takes the focus; nothing can be chosen.
    expectRest(canvasElement, "Uploaded picture");
    await userEvent.click(within(group).getByRole("radio", { name: "Initial" }));
    within(group).getByRole("radio", { name: "Uploaded picture" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(spy(args)).not.toHaveBeenCalled();
    (document.activeElement as HTMLElement).blur();
  },
};

// Below 640px (#675, `phone-part2.md` "Avatar choice"): a list of 52px rows in the well, each with a radio dot, instead
// of the pills, which wrap on a phone. The chosen row is the raised control with the focus-coloured dot.
export const Phone: Story = {
  parameters: {
    viewport: {
      options: {
        phone: {
          name: "Phone",
          styles: { width: "390px", height: "844px" },
        },
      },
      defaultViewport: "phone",
    },
  },
  render: args => stage("Choice group, phone", "upload", args),
  async play({ args, canvasElement }) {
    expect(document.documentElement.clientWidth).toBe(390);
    expectRest(canvasElement, "Uploaded picture");
    const group = within(canvasElement).getByRole("radiogroup", { name: "Avatar shown" });
    const radios = within(group).getAllByRole("radio");
    const width = group.getBoundingClientRect().width;
    let above = -Infinity;
    for (const radio of radios) {
      const box = radio.getBoundingClientRect();
      // One row each, under the one before, across the well.
      expect(box.height).toBeGreaterThanOrEqual(52);
      expect(box.top).toBeGreaterThanOrEqual(above);
      expect(box.width).toBeGreaterThan(width - 12);
      above = box.bottom;
      const dot = radio.querySelector<HTMLElement>("[data-radio-dot]")!;
      expect(dot).toBeVisible();
      expect(dot).toHaveAttribute("aria-hidden", "true");
      // The dot leads the word.
      expect(dot.getBoundingClientRect().right).toBeLessThan(within(radio).getByText(radio.textContent!.trim()).getBoundingClientRect().right);
    }
    // The chosen one's dot is filled in the focus colour; the others are empty.
    expect(radios[1]!.querySelector("[data-radio-dot] > span")).toBeVisible();
    expect(radios[0]!.querySelector("[data-radio-dot] > span")).toBeNull();

    // A tap chooses, as on the desktop.
    await userEvent.click(radios[2]!);
    expect(spy(args)).toHaveBeenLastCalledWith("initial");
  },
};

// From 640px up the pills keep no dot.
export const NoDotOnDesktop: Story = {
  render: args => stage("Choice group, no dot", "sign-in", args),
  play({ canvasElement }) {
    for (const dot of canvasElement.querySelectorAll("[data-radio-dot]"))
      expect(dot).not.toBeVisible();
  },
};
