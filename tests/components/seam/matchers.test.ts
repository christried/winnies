import { describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";
import { mount } from "../support/mount";

// A ported play function keeps its checks as they were (#810): the element matchers are jest-dom's, as `storybook/test`'s
// were, not Vitest's own, which compare the whole text and take a box of no size for hidden.
const Part = defineComponent({
  name: "SeamPart",
  setup: () => () => h("div", [
    h("p", { "data-testid": "line" }, "Everything new in Winnies, the newest first."),
    h("p", { "data-testid": "faded", "style": "opacity: 0" }, "Faded"),
    h("span", { "data-testid": "empty" }),
  ]),
});

describe("the component run's element matchers", () => {
  it("match part of an element's text, or a pattern, as a story's did", async () => {
    const canvas = await mount(Part);
    const line = canvas.querySelector("[data-testid=line]");
    expect(line).toHaveTextContent("newest first");
    expect(line).toHaveTextContent(/^Everything new/);
    expect(line).not.toHaveTextContent("Changelog");
  });

  it("take an element at no opacity for hidden, and an empty one for shown, as a story's did", async () => {
    const canvas = await mount(Part);
    expect(canvas.querySelector("[data-testid=faded]")).not.toBeVisible();
    expect(canvas.querySelector("[data-testid=empty]")).toBeVisible();
  });
});
