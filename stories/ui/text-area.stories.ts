import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import UiTextArea from "../../app/components/ui/text-area.vue";
import { withMotionSurface } from "../support/motion-surface";
import { card, pageWithoutCaret as page } from "../support/ui-kit";

// The app's own UiTextArea (#581): the multi-line well of the edit card's Note (frame 09a, WorkspaceP6 `data-ef="note"`),
// with UiTextInput's label row, info popover, counter and error. Every string below is story copy, not product copy.

// The smallest parent: the text area holds no state.
const Stateful = defineComponent({
  name: "StatefulTextArea",
  props: {
    initial: { type: String, default: "" },
  },
  setup(props, { attrs }) {
    const value = ref(props.initial);
    return () => h(UiTextArea, {
      ...attrs,
      "label": attrs.label as string,
      "modelValue": value.value,
      "onUpdate:modelValue": (next: string | null | undefined) => (value.value = next ?? ""),
    });
  },
});

const meta = {
  title: "UI/Text area",
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const field = (canvasElement: HTMLElement, name: string) => within(canvasElement).getByRole("textbox", { name }) as HTMLTextAreaElement;

export const Default: Story = {
  render: () => () => page(
    "Text area",
    card("empty, placeholder and info", 520, h(Stateful, {
      label: "Note (optional)",
      icon: "sticky_note_2",
      placeholder: "Anything for the reader",
      info: "Shift+Enter for a new line",
    })),
    card("two lines", 520, h(Stateful, {
      label: "Two lines",
      icon: "sticky_note_2",
      initial: "First line\nSecond line",
    })),
    card("over its counter, with an error", 520, h(Stateful, {
      label: "Too long",
      initial: "x".repeat(24),
      counter: 20,
      error: "Keep it to 20 characters. This one has 24.",
    })),
  ),
  async play({ canvasElement }) {
    const empty = field(canvasElement, "Note (optional)");
    expect(empty).toHaveAttribute("placeholder", "Anything for the reader");
    // The explanation is the info popover beside the label (#664), not a line under the field.
    expect(empty).not.toHaveAccessibleDescription();
    expect(within(canvasElement).getByRole("button", { name: "About Note (optional)" })).toHaveAccessibleDescription("Shift+Enter for a new line");
    expect(empty.rows).toBe(2);

    // It takes line breaks as typed.
    await userEvent.type(empty, "One{Shift>}{Enter}{/Shift}Two");
    await waitFor(() => expect(empty).toHaveValue("One\nTwo"));
    expect(field(canvasElement, "Two lines")).toHaveValue("First line\nSecond line");

    // The error names the field and is its description, with the counter's over-limit word.
    const over = field(canvasElement, "Too long");
    expect(over).toHaveAttribute("aria-invalid", "true");
    expect(over).toHaveAccessibleDescription(/^Keep it to 20 characters\. This one has 24\. 24 \/ 20/);
    empty.blur();
  },
};
