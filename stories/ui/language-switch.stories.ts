import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { Language } from "../../shared/constants";
import { expect, fn, userEvent, within } from "storybook/test";
import { h, ref } from "vue";
import UiLanguageSwitch from "../../app/components/ui/language-switch.vue";
import { page, panel } from "../support/ui-kit";

// The app's own UiLanguageSwitch (spec #483): the radiogroup of the settings controller's third group, English and
// Deutsch, each named in itself and marked with its own `lang`. It holds no state: the stage here takes the value, as
// the Preference does in the app.

const meta = {
  title: "UI/Language switch",
  args: {
    "onUpdate:modelValue": fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const labelled = panel({ wrap: false });

type Spy = ReturnType<typeof fn>;
const spy = (args: unknown) => (args as { "onUpdate:modelValue": Spy })["onUpdate:modelValue"];

function stage(title: string, start: Language, args: unknown) {
  const language = ref<Language>(start);
  return () => page(title, labelled(`modelValue ${language.value}`, h(UiLanguageSwitch, {
    "modelValue": language.value,
    "label": "Language",
    "onUpdate:modelValue": (next: Language) => {
      language.value = next;
      spy(args)(next);
    },
  })));
}

/** What every rest picture checks: the group, its two radios in their own languages, the checked one and the roving tab stop. */
function expectRest(canvasElement: HTMLElement, checked: "English" | "Deutsch") {
  const group = within(canvasElement).getByRole("radiogroup", { name: "Language" });
  const radios = within(group).getAllByRole("radio");
  expect(radios.map(r => [
    r.textContent?.trim(),
    r.getAttribute("lang"),
  ])).toEqual([
    ["English", "en"],
    ["Deutsch", "de"],
  ]);
  for (const el of radios) {
    const on = el.textContent?.trim() === checked;
    expect(el).toHaveAttribute("aria-checked", on ? "true" : "false");
    expect(el).toHaveAttribute("tabindex", on ? "0" : "-1");
  }
}

export const English: Story = {
  render: args => stage("Language switch, English", "en", args),
  play: ({ canvasElement }) => expectRest(canvasElement, "English"),
};

export const Deutsch: Story = {
  render: args => stage("Language switch, Deutsch", "de", args),
  play: ({ canvasElement }) => expectRest(canvasElement, "Deutsch"),
};

export const Choosing: Story = {
  render: args => stage("Language switch, choosing", "en", args),
  async play({ args, canvasElement }) {
    const group = within(canvasElement).getByRole("radiogroup", { name: "Language" });
    const english = within(group).getByRole("radio", { name: "English" });
    const deutsch = within(group).getByRole("radio", { name: "Deutsch" });

    // The checked radio does nothing.
    await userEvent.click(english);
    expect(spy(args)).not.toHaveBeenCalled();

    // A click chooses.
    await userEvent.click(deutsch);
    expect(spy(args)).toHaveBeenLastCalledWith("de");
    await expectRest(canvasElement, "Deutsch");

    // Arrow keys move the focus and choose, wrapping at both ends.
    deutsch.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(spy(args)).toHaveBeenLastCalledWith("en");
    expect(english).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(spy(args)).toHaveBeenLastCalledWith("de");
    expect(deutsch).toHaveFocus();
    expect(spy(args)).toHaveBeenCalledTimes(3);
    await expectRest(canvasElement, "Deutsch");
    deutsch.blur();
  },
};
