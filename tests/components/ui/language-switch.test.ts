import type { Mock } from "vitest";
import type { Language } from "../../../shared/constants";
import { within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h, ref } from "vue";
import UiLanguageSwitch from "../../../app/components/ui/language-switch.vue";
import { mount } from "../support/mount";
import { page, panel } from "../support/ui-kit";

const labelled = panel({ wrap: false });

type Spy = Mock;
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

describe("UI/Language switch", () => {
  it("english", async () => {
    const args = {
      "onUpdate:modelValue": vi.fn(),
    };
    const canvasElement = await mount({
      setup: () => stage("Language switch, English", "en", args),
    });
    expectRest(canvasElement, "English");
  });

  it("deutsch", async () => {
    const args = {
      "onUpdate:modelValue": vi.fn(),
    };
    const canvasElement = await mount({
      setup: () => stage("Language switch, Deutsch", "de", args),
    });
    expectRest(canvasElement, "Deutsch");
  });

  it("choosing", async () => {
    const args = {
      "onUpdate:modelValue": vi.fn(),
    };
    const canvasElement = await mount({
      setup: () => stage("Language switch, choosing", "en", args),
    });
    const group = within(canvasElement).getByRole("radiogroup", { name: "Language" });
    const english = within(group).getByRole("radio", { name: "English" });
    const deutsch = within(group).getByRole("radio", { name: "Deutsch" });

    // The checked radio does nothing.
    await userEvent.click(english);
    expect(spy(args)).not.toHaveBeenCalled();

    // A click chooses.
    await userEvent.click(deutsch);
    expect(spy(args)).toHaveBeenLastCalledWith("de");
    expectRest(canvasElement, "Deutsch");

    // Arrow keys move the focus and choose, wrapping at both ends.
    deutsch.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(spy(args)).toHaveBeenLastCalledWith("en");
    expect(english).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(spy(args)).toHaveBeenLastCalledWith("de");
    expect(deutsch).toHaveFocus();
    expect(spy(args)).toHaveBeenCalledTimes(3);
    expectRest(canvasElement, "Deutsch");
    deutsch.blur();
  });
});
